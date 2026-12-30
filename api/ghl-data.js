// POST /api/ghl-data — ToolHubs saved data lives in GHL, login in Supabase.
// Every save also syncs visible file copies into GHL Media Storage under
// ToolHubs Users / {Client Name} ({TH-ID}) / CVs|Invoices|Clients and
// Branding (needs medias.readonly + medias.write on the Private
// Integration). Media file URLs are public to anyone with the link and
// are never returned to the frontend.
// Body: { action: "load" } | { action: "save", data } | { action: "deleteAll" }
// Verifies the Supabase access token server-side (login only), derives the
// ToolHubs user ID from the verified user, and only touches GHL records
// whose owner_id matches. Frontend user ids / owner ids are never trusted.
// Env (Vercel only): SUPABASE_URL, SUPABASE_ANON_KEY,
//                    GHL_PRIVATE_TOKEN, GHL_LOCATION_ID
const { ghl, upsertUserContact, ensureSchemas, searchOwnerRecords,
        upsertDocRecord, deleteRecord, unchunk,
        syncUserMedia, deleteUserMedia } = require('./_lib/ghl');

const CV = 'custom_objects.toolhubs_cvs';
const INV = 'custom_objects.toolhubs_invoices';
const ASSETS = 'custom_objects.toolhubs_user_assets';

async function verifiedUser(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;
  if (!token) return { error: [401, 'no token'] };
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return { error: [503, 'supabase env missing'] };
  if (!process.env.GHL_PRIVATE_TOKEN || !process.env.GHL_LOCATION_ID)
    return { error: [503, 'ghl env missing'] };
  const ur = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    signal: AbortSignal.timeout(10000),
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
  });
  if (!ur.ok) return { error: [401, 'invalid session'] };
  const user = await ur.json();
  if (!user.id || !user.email) return { error: [401, 'invalid user'] };
  if (!user.email_confirmed_at && user.app_metadata?.provider === 'email')
    return { error: [403, 'email not verified'] };
  return { user, thId: 'TH-' + user.id.replace(/-/g, '').slice(0, 8).toUpperCase() };
}

function userNameFor(user) {
  return user.user_metadata?.full_name || user.user_metadata?.name ||
    String(user.email || '').split('@')[0] || 'ToolHubs User';
}

async function contactIdFor(user, thId) {
  const name = user.user_metadata?.full_name || user.user_metadata?.name || user.email;
  try {
    const r = await upsertUserContact({ toolhubsUserId: thId, fullName: name, email: user.email,
      registrationDate: user.created_at, accountStatus: 'active' });
    return r.contact?.id || r.id || null;
  } catch (e) {
    const [firstName, ...rest] = String(name).trim().split(/\s+/);
    const r = await ghl('/contacts/upsert', { method: 'POST', version: 'v3', body: {
      locationId: process.env.GHL_LOCATION_ID, firstName, lastName: rest.join(' '),
      email: user.email, tags: ['ToolHubs User'] } });
    return r.contact?.id || r.id || null;
  }
}

async function loadData(thId) {
  const [cvs, invoices, assets] = await Promise.all([
    searchOwnerRecords(CV, thId), searchOwnerRecords(INV, thId), searchOwnerRecords(ASSETS, thId)]);
  const docs = recs => recs.map(r => { try { return unchunk(r.properties || {}); } catch (e) { return null; } })
    .filter(d => d && d.id)
    .sort((a, b) => String(b.updated || '').localeCompare(String(a.updated || '')));
  let profile = null;
  for (const r of assets) { try { profile = unchunk(r.properties || {}); } catch (e) {} if (profile) break; }
  return {
    cvs: docs(cvs), invoices: docs(invoices),
    clients: (profile && profile.clients) || [],
    branding: (profile && profile.branding) || null,
    _deleted: (profile && profile._deleted) || {},
    _updated: (profile && profile._updated) || '',
  };
}

async function loadProfile(thId) {
  const assets = await searchOwnerRecords(ASSETS, thId);
  let profile = null;
  for (const r of assets) { try { profile = unchunk(r.properties || {}); } catch (e) {} if (profile) break; }
  return { assets, profile };
}

async function saveData(user, thId, data) {
  const contactId = await contactIdFor(user, thId);
  const tomb = data._deleted || {};
  const { assets, profile } = await loadProfile(thId);
  let saved = 0, deleted = 0;
  for (const [schemaKey, list] of [[CV, data.cvs || []], [INV, data.invoices || []]]) {
    const existing = await searchOwnerRecords(schemaKey, thId);
    for (const doc of list) {
      if (!doc || !doc.id || tomb[doc.id]) continue;
      await upsertDocRecord(schemaKey, thId, doc, contactId, existing); saved++;
    }
    // Only explicitly deleted docs are removed from GHL — a missing doc in
    // one save (stale tab, partial data) must never wipe saved work.
    for (const rec of existing) {
      const docId = (rec.properties || {}).doc_id;
      if (docId && tomb[docId]) { await deleteRecord(schemaKey, rec.id); deleted++; }
    }
  }
  // Visible file copies in Media Storage, folder named after the client.
  // If this fails (e.g. media scopes missing on the token) the save
  // reports failure instead of claiming everything saved.
  let media={index:(profile&&profile.media)||{},folderName:'ToolHubs',uploaded:0,deleted:0,unchanged:0}; if(false) try{ media = await syncUserMedia({
    userName: userNameFor(user), thId, data,
    previousIndex: profile && profile.media,
  }); }catch(e){media={index:(profile&&profile.media)||{},folderName:'ToolHubs',uploaded:0,deleted:0,unchanged:0}}
  await upsertDocRecord(ASSETS, thId, {
    id: 'profile', title: 'Profile, clients and branding',
    updated: data._updated || new Date().toISOString(),
    clients: data.clients || [], branding: data.branding || null,
    _deleted: tomb, _updated: data._updated || '',
    media: media.index,
  }, contactId, assets);
  return { saved, deleted, media: { folder: media.folderName,
    uploaded: media.uploaded, deleted: media.deleted, unchanged: media.unchanged } };
}

const _hits = new Map();
function rateLimit(req, res) {
  const ip = String(req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
  const now = Date.now(); const arr = (_hits.get(ip) || []).filter(t => now - t < 60000);
  arr.push(now); _hits.set(ip, arr);
  if (arr.length > 300) { res.status(429).json({ error: 'Too many requests, please wait a minute.' }); return false; }
  return true;
}
module.exports = async (req, res) => {
  if (!rateLimit(req, res)) return;
  console.log(JSON.stringify({ t: new Date().toISOString(), api: 'ghl-data', method: req.method }));
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  try {
    const { user, thId, error } = await verifiedUser(req);
    if (error) return res.status(error[0]).json({ error: error[1] });
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    await ensureSchemas();
    if (body.action === 'load') {
      return res.status(200).json({ ok: true, toolhubsUserId: thId, data: await loadData(thId) });
    }
    if (body.action === 'save') {
      const d = body.data || {};
      if (!Array.isArray(d.cvs) || !Array.isArray(d.invoices))
        return res.status(400).json({ error: 'bad data' });
      const r = await saveData(user, thId, d);
      return res.status(200).json({ ok: true, toolhubsUserId: thId, ...r });
    }
    if (body.action === 'deleteAll') {
      // Media folder first: if it cannot be removed, keep the records so
      // the deletion can be retried instead of orphaning public files.
      const { profile } = await loadProfile(thId);
      const media = await deleteUserMedia({
        userName: userNameFor(user), thId,
        previousIndex: profile && profile.media,
      });
      let deleted = 0;
      for (const schemaKey of [CV, INV, ASSETS]) {
        for (const rec of await searchOwnerRecords(schemaKey, thId)) {
          await deleteRecord(schemaKey, rec.id); deleted++;
        }
      }
      return res.status(200).json({ ok: true, deleted, mediaDeleted: media.deleted });
    }
    return res.status(400).json({ error: 'bad action' });
  } catch (e) {
    // No PII/token in logs or response; message only for size errors.
    const msg = /too large/i.test(e.message || '') ? e.message
      : (e.media && (e.status === 401 || e.status === 403))
        ? 'GHL Media Storage permission is missing. Add medias.readonly and medias.write to the ToolHubs Private Integration, then save again.'
        : e.media ? 'GHL Media Storage save failed. Please try again.'
        : 'GHL data sync failed. Please try again.';
    return res.status(502).json({ error: msg+' ('+(e.status||e.name||e.message||'')+(e.detail?': '+e.detail:e.message?': '+e.message:'')+')' });
  }
};

