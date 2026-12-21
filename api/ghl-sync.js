// POST /api/ghl-sync — after Supabase verified login only.
// Verifies the Supabase access token server-side, then upserts ONE GHL
// contact (tag "ToolHubs User"). Never trusts a frontend user id.
// Env (Vercel only): SUPABASE_URL, SUPABASE_ANON_KEY,
//                    GHL_PRIVATE_TOKEN, GHL_LOCATION_ID
const { upsertUserContact } = require('./_lib/ghl');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;
  if (!token) return res.status(401).json({ error: 'no token' });
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return res.status(503).json({ error: 'supabase env missing' });
  if (!process.env.GHL_PRIVATE_TOKEN || !process.env.GHL_LOCATION_ID)
    return res.status(503).json({ error: 'ghl env missing' });
  try {
    const ur = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
    });
    if (!ur.ok) return res.status(401).json({ error: 'invalid session' });
    const user = await ur.json();
    if (!user.id || !user.email) return res.status(401).json({ error: 'invalid user' });
    if (!user.email_confirmed_at && user.app_metadata?.provider === 'email')
      return res.status(403).json({ error: 'email not verified' });
    // Stable ToolHubs ID stored on the user's own row (RLS: own row only).
    const rest = `${SUPABASE_URL}/rest/v1/user_data`;
    const h = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
    let thId = null;
    const gr = await fetch(`${rest}?user_id=eq.${user.id}&select=toolhubs_user_id`, { headers: h });
    if (gr.ok) { const rows = await gr.json(); thId = rows?.[0]?.toolhubs_user_id || null; }
    if (!thId) {
      thId = 'TH-' + user.id.replace(/-/g, '').slice(0, 8).toUpperCase();
      await fetch(`${rest}?user_id=eq.${user.id}`, { method: 'PATCH', headers: h, body: JSON.stringify({ toolhubs_user_id: thId }) }).catch(() => {});
    }
    const name = user.user_metadata?.full_name || user.user_metadata?.name || user.email;
    try {
      await upsertUserContact({ toolhubsUserId: thId, fullName: name, email: user.email,
        registrationDate: user.created_at, accountStatus: 'active' });
    } catch (e) {
      // Custom fields may not exist yet in GHL — retry plain contact + tag.
      const { ghl } = require('./_lib/ghl');
      const [firstName, ...restName] = String(name).trim().split(/\s+/);
      await ghl('/contacts/upsert', { method: 'POST', version: 'v3', body: {
        locationId: process.env.GHL_LOCATION_ID, firstName, lastName: restName.join(' '),
        email: user.email, tags: ['ToolHubs User'] } });
      return res.status(200).json({ ok: true, toolhubsUserId: thId, customFields: 'pending' });
    }
    return res.status(200).json({ ok: true, toolhubsUserId: thId });
  } catch (e) {
    return res.status(502).json({ error: 'sync failed' }); // no PII/token in logs
  }
};
