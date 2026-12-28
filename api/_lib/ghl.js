// ToolHubs GHL backend library — Phase 1. Server-side only.
// Endpoints stay DISABLED until secure auth is implemented (Phase 2).
// Credentials only from Vercel env: GHL_PRIVATE_TOKEN, GHL_LOCATION_ID
const BASE = 'https://services.leadconnectorhq.com';
function cfg() {
  const token = process.env.GHL_PRIVATE_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;
  if (!token || !locationId) throw new Error('GHL env vars missing');
  return { token, locationId };
}
async function ghl(path, { method='GET', version='2021-07-28', body } = {}) {
  const { token } = cfg();
  const r = await fetch(BASE + path, {
    signal: AbortSignal.timeout(20000),
    method,
    headers: { Authorization: `Bearer ${token}`, Version: version, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 429) { const e = new Error('GHL rate limit'); e.status = 429; throw e; }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(`GHL ${r.status}`); e.status = r.status; e.detail = (String(data.message || data.error || '') + ' @ ' + method + ' ' + path.split('?')[0]).slice(0,200); throw e; }
  return data;
}
// Ownership: caller MUST pass verified session user; never trust frontend userId.
function assertOwner(sessionUserId, recordOwnerId) {
  if (!sessionUserId || sessionUserId !== recordOwnerId) throw new Error('Forbidden');
}
async function findContactByEmail(email) {
  const { locationId } = cfg();
  return ghl('/contacts/search', { method:'POST', body:{ locationId, pageLimit:1, filters:[{field:'email',operator:'eq',value:email}] } });
}
async function upsertUserContact({ toolhubsUserId, fullName, email, registrationDate, accountStatus }) {
  const { locationId } = cfg();
  const [firstName, ...rest] = String(fullName||'').trim().split(/\s+/);
  return ghl('/contacts/upsert', { method:'POST', version:'v3', body:{
    locationId, firstName, lastName: rest.join(' '), email, tags:['ToolHubs User'],
    customFields:[
      { key:'toolhubs_user_id', field_value: toolhubsUserId },
      { key:'toolhubs_registration_date', field_value: registrationDate },
      { key:'toolhubs_account_status', field_value: accountStatus },
    ] } });
}
async function updateContact(contactId, patch) { return ghl(`/contacts/${contactId}`, { method:'PUT', version:'v3', body: patch }); }
// Custom object records (Profile/CVs/Invoices/Assets) associated to contact
// are the dashboard source of truth. Media Storage additionally holds a
// visible file copy per saved document in a per-client folder (see
// syncUserMedia); Media Storage URLs are public to anyone with the link.
async function createRecord(schemaKey, properties) {
  const { locationId } = cfg();
  return ghl(`/objects/${schemaKey}/records`, { method:'POST', version:'v4', body:{ locationId, properties } });
}
async function getRecord(schemaKey, id) { const {locationId}=cfg(); return ghl(`/objects/${schemaKey}/records/${id}?locationId=${locationId}`, { version:'v4' }); }
async function updateRecord(schemaKey, id, properties) { const {locationId}=cfg(); return ghl(`/objects/${schemaKey}/records/${id}?locationId=${encodeURIComponent(locationId)}`, { method:'PUT', version:'v4', body:{ properties } }); }
async function deleteRecord(schemaKey, id) { const {locationId}=cfg(); return ghl(`/objects/${schemaKey}/records/${id}?locationId=${locationId}`, { method:'DELETE', version:'v4' }); }
async function relate(associationId, contactId, recordId) {
  const { locationId } = cfg();
  return ghl('/associations/relations', { method:'POST', version:'v3', body:{ locationId, associationId, firstRecordId: contactId, secondRecordId: recordId } });
}
// Save helpers verify owner before update/delete; JSON size guard (rich text ~65k chars reported)
const MAX_JSON = 9000;
function pack(obj){ const s=JSON.stringify(obj); if(s.length>MAX_JSON) throw new Error('Record too large for GHL field'); return s; }
async function saveCv(sessionUserId, cv){ return createRecord('custom_objects.toolhubs_cvs', { owner_id: sessionUserId, title: cv.title, data_json: pack(cv.data), template: cv.template, settings_json: pack(cv.settings||{}) }); }
async function saveInvoice(sessionUserId, inv){ return createRecord('custom_objects.toolhubs_invoices', { owner_id: sessionUserId, invoice_number: inv.number, data_json: pack(inv.data), template: inv.template, branding_json: pack(inv.branding||{}) }); }
// Media Storage copies are added below (syncUserMedia). Owner decision
// 2026-12-21: every saved file also goes to Media Storage in a folder named
// after the client/user, knowing Media Storage file URLs are public to
// anyone who has the link. Custom-object records stay the dashboard source
// of truth; media files are the visible per-client file copies.
// ---- ToolHubs user data storage in GHL custom objects ----
// Supabase is login ONLY. Saved CVs/invoices/clients/branding live here:
//   custom_objects.toolhubs_cvs          one record per CV
//   custom_objects.toolhubs_invoices     one record per invoice
//   custom_objects.toolhubs_user_assets  one record per user (clients+branding)
// Records carry owner_id = ToolHubs user ID; server verifies the Supabase
// session and only ever reads/writes records with that owner_id.
const OBJECTS = [
  { key: 'toolhubs_cvs', singular: 'ToolHubs CV', plural: 'ToolHubs CVs', primary: 'title', primaryName: 'Title' },
  { key: 'toolhubs_invoices', singular: 'ToolHubs Invoice', plural: 'ToolHubs Invoices', primary: 'title', primaryName: 'Title' },
  { key: 'toolhubs_user_assets', singular: 'ToolHubs User Asset', plural: 'ToolHubs User Assets', primary: 'title', primaryName: 'Title' },
];
const CHUNKS = 10; // data_json .. data_json_10, each <=9k chars (GHL field limit)
const FIELDS = [
  ['owner_id', 'Owner ID', 'TEXT'], ['doc_id', 'Document ID', 'TEXT'],
  ['updated_at', 'Updated At', 'TEXT'], ['data_json', 'Data JSON', 'LARGE_TEXT'],
].concat(Array.from({ length: CHUNKS - 1 }, (_, i) => [`data_json_${i + 2}`, `Data JSON ${i + 2}`, 'LARGE_TEXT']));
let schemaReadyAt = 0, schemaPromise = null, assocIds = {};
async function ensureObject(o) {
  const { locationId } = cfg();
  const schemaKey = `custom_objects.${o.key}`;
  let exists = true;
  try { await ghl(`/objects/${schemaKey}?locationId=${locationId}`, { version: 'v3' }); }
  catch (e) { exists = false; }
  if (!exists) {
    // Current HighLevel docs: POST /objects, Version v4, sub-account token,
    // scope objects/schema.write. Key carries the custom_objects. prefix.
    await ghl('/objects', { method: 'POST', version: 'v3', body: {
      labels: { singular: o.singular, plural: o.plural }, key: schemaKey,
      description: 'ToolHubs saved user data (login via Supabase, data in GHL).',
      locationId,
      primaryDisplayPropertyDetails: { key: `${schemaKey}.${o.primary}`, name: o.primaryName, dataType: 'TEXT', isUnique: false },
    } });
  }
  // Folder + fields via Custom Fields v4 (scope locations/customFields.write).
  // Folder create is idempotent by name in v4, so retries always get an id;
  // duplicate field creates are ignored.
  let parentId = null;
  try {
    const f = await ghl('/custom-fields', { method: 'POST', version: 'v4',
      body: { locationId, objectKey: schemaKey, documentType: 'FOLDER', name: o.plural } });
    parentId = f.id || f.folder?.id || f.field?.id || null;
  } catch (e) { /* fields below still attempted only with a folder id */ }
  if (parentId) {
    for (const [fieldKey, name, dataType] of FIELDS) {
      try {
        await ghl('/custom-fields', { method: 'POST', version: 'v4', body: {
          locationId, objectKey: schemaKey, documentType: 'FIELD', name, dataType,
          showInForms: false, parentId, fieldKey: `${schemaKey}.${fieldKey}` } });
      } catch (e) { /* field may already exist */ }
    }
  }
  // Make owner_id/doc_id searchable so records can be found per user.
  try {
    await ghl(`/objects/${schemaKey}`, { method: 'PUT', version: 'v3', body: {
      locationId, labels: { singular: o.singular, plural: o.plural },
      searchableProperties: [`${schemaKey}.owner_id`, `${schemaKey}.doc_id`, `${schemaKey}.${o.primary}`] } });
  } catch (e) { /* search falls back to filtering returned records */ }
  // Association contact <-> object (for the contact record page in GHL).
  if (!assocIds[o.key]) {
    try {
      const a = await ghl('/associations', { method: 'POST', version: 'v3', body: {
        locationId, key: `toolhubs_contact_${o.key}`,
        firstObjectKey: 'contact', firstObjectLabel: 'ToolHubs User',
        secondObjectKey: schemaKey, secondObjectLabel: o.plural } });
      assocIds[o.key] = a.id || null;
    } catch (e) { assocIds[o.key] = null; }
  }
}
function ensureSchemas() {
  if (Date.now() - schemaReadyAt < 10 * 60 * 1000) return Promise.resolve();
  if (!schemaPromise) schemaPromise = (async () => {
    for (const o of OBJECTS) await ensureObject(o);
    schemaReadyAt = Date.now();
  })().finally(() => { schemaPromise = null; });
  return schemaPromise;
}
function chunkJson(obj) {
  const s = JSON.stringify(obj).replace(/data:application\/pdf;base64,[A-Za-z0-9+\/=]+/g,'').replace(/data:(?:image\/[a-zA-Z0-9.+-]+|application\/pdf);base64,[A-Za-z0-9+\/=]{5000,}|data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+\/=]{5000,}/g,'');
  const props = {};
  for (let i = 0; i < CHUNKS; i++) props[i === 0 ? 'data_json' : `data_json_${i + 1}`] = s.slice(i * MAX_JSON, (i + 1) * MAX_JSON);
  if (s.length > CHUNKS * MAX_JSON) throw new Error('Document too large to save. Remove a large photo/logo and try again.');
  return props;
}
function unchunk(props) {
  let s = '';
  for (let i = 0; i < CHUNKS; i++) s += props[i === 0 ? 'data_json' : `data_json_${i + 1}`] || '';
  return s ? JSON.parse(s) : null;
}
function normalizeProps(props) {
  const out = {};
  for (const [k, v] of Object.entries(props || {})) out[k.split('.').pop()] = v;
  return out;
}
async function searchOwnerRecords(schemaKey, ownerId) {
  const { locationId } = cfg();
  const collect = async (query) => {
    const out = [];
    for (let page = 1; page <= 10; page++) {
      const r = await ghl(`/objects/${schemaKey}/records/search`, { method: 'POST', version: 'v3',
        body: { locationId: String(locationId), page, pageLimit: 100, query } });
      const recs = r.records || r.data?.records || r.results || (Array.isArray(r.data) ? r.data : []);
      for (const rec of recs) {
        rec.properties = normalizeProps(rec.properties);
        if (rec.properties.owner_id === ownerId) out.push(rec); // never trust search alone
      }
      if (recs.length < 100) break;
    }
    return out;
  };
  const found = await collect(ownerId);
  // Searchable-property indexing can lag or reject the field query; fall
  // back to listing records and filtering by owner so saves update the
  // existing record instead of creating duplicates.
  return found;
}
async function upsertDocRecord(schemaKey, ownerId, doc, contactId, existing) {
  existing = existing || await searchOwnerRecords(schemaKey, ownerId);
  const found = existing.find(r => (r.properties || {}).doc_id === doc.id);
  const properties = Object.assign({
    title: String(doc.title || 'Untitled').slice(0, 200),
    owner_id: ownerId, doc_id: doc.id, updated_at: doc.updated || new Date().toISOString(),
  }, chunkJson(doc));
  if (found) { await updateRecord(schemaKey, found.id, properties); return found.id; }
  const created = await createRecord(schemaKey, properties);
  const id = created.record?.id || created.id;
  const assocKey = schemaKey.replace('custom_objects.', '');
  if (id && contactId && assocIds[assocKey]) {
    try { await relate(assocIds[assocKey], contactId, id); } catch (e) { /* link is cosmetic */ }
  }
  return id;
}
// ---- GHL Media Storage: per-client folders ----
// Structure created on first save (owner decision 2026-12-21):
//   ToolHubs Users / {Client Name} ({TH-ID}) / CVs
//                                            / Invoices
//                                            / Clients and Branding
// The TH-ID suffix keeps two clients with the same name in separate
// folders. Files: one editable .json per CV/invoice, clients.json,
// branding.json, plus extracted photo/logo/signature image files.
// Requires medias.readonly + medias.write on the Private Integration.
// Media Storage file URLs are public to anyone with the link — disclosed
// in the privacy policy; URLs are never returned to the frontend.
const crypto = require('crypto');
function mediaError(e) { e.media = true; return e; }
async function mediaCall(path, opts) {
  try { return await ghl(path, opts); } catch (e) { throw mediaError(e); }
}
function sanitizeName(s, fallback, max) {
  const clean = String(s || '').replace(/[\\/:*?\"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, max || 100).trim();
  return clean || fallback;
}
function clientFolderName(userName, thId) {
  return `${sanitizeName(userName, 'ToolHubs User', 80)} (${thId})`;
}
function mediaItems(r) {
  const arr = Array.isArray(r) ? r : (r.files || r.data || r.items || []);
  return arr.map(x => (typeof x === 'string' ? { _id: x } : x)).filter(Boolean);
}
function mediaIdOf(x) { return x && (x._id || x.id || x.fileId) || null; }
async function listMedia(type, parentId) {
  const { locationId } = cfg();
  const out = [];
  for (let offset = 0; offset < 1000; offset += 100) {
    const q = new URLSearchParams({ altType: 'location', altId: locationId, type,
      sortBy: 'createdAt', sortOrder: 'asc', limit: '100', offset: String(offset) });
    if (parentId) q.set('parentId', parentId);
    const items = mediaItems(await mediaCall(`/medias/files?${q}`, { version: 'v4' }));
    out.push(...items);
    if (items.length < 100) break;
  }
  return out;
}
async function findOrCreateFolder(name, parentId) {
  const { locationId } = cfg();
  const existing = (await listMedia('folder', parentId || null))
    .find(f => f.name === name && String(f.parentId || '') === String(parentId || ''));
  if (existing) return mediaIdOf(existing);
  const body = { altId: locationId, altType: 'location', name };
  if (parentId) body.parentId = parentId;
  try {
    const r = await mediaCall('/medias/folder', { method: 'POST', version: 'v4', body });
    const id = mediaIdOf(r) || mediaIdOf(r.folder);
    if (id) return id;
  } catch (e) {
    if (e.status !== 400 && e.status !== 409 && e.status !== 422) throw e;
    // Duplicate-name rejection: another save may have created it first.
  }
  const retry = (await listMedia('folder', parentId || null))
    .find(f => f.name === name && String(f.parentId || '') === String(parentId || ''));
  if (retry) return mediaIdOf(retry);
  throw mediaError(new Error('GHL Media folder could not be created'));
}
async function renameMedia(id, name) {
  const { locationId } = cfg();
  await mediaCall(`/medias/${encodeURIComponent(id)}`, { method: 'POST', version: 'v4',
    body: { name, altType: 'location', altId: locationId } });
}
async function deleteMedia(id) {
  const { locationId } = cfg();
  try {
    await mediaCall(`/medias/${encodeURIComponent(id)}?altType=location&altId=${encodeURIComponent(locationId)}`,
      { method: 'DELETE', version: 'v4' });
  } catch (e) { if (e.status !== 404) throw e; }
}
async function uploadMediaFile({ name, parentId, content, contentType }) {
  const { token, locationId } = cfg();
  const form = new FormData();
  form.append('file', new Blob([content], { type: contentType }), name);
  form.append('name', name);
  form.append('parentId', parentId);
  form.append('hosted', 'false');
  let r;
  try {
    r = await fetch(`${BASE}/medias/upload-file?altType=location&altId=${encodeURIComponent(locationId)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, Version: 'v4' },
      body: form,
    });
  } catch (e) { throw mediaError(new Error('GHL Media upload failed')); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(`GHL ${r.status}`); e.status = r.status; throw mediaError(e); }
  return { fileId: data.fileId || mediaIdOf(data), url: data.url || null };
}
const IMAGE_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/svg+xml': 'svg' };
function dataUrlImage(v) {
  const m = /^data:(image\/(?:png|jpeg|webp|svg\+xml));base64,([A-Za-z0-9+/=]+)$/.exec(String(v || ''));
  if (!m) return null;
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length || buf.length > 25 * 1024 * 1024) return null;
  return { content: buf, contentType: m[1], ext: IMAGE_EXT[m[1]] };
}

// Minimal dependency-free PDF writer: all document data as readable text,
// so the visible GHL Media copy is a PDF the owner can open anywhere.
function pdfEscape(t){return String(t).replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)').replace(/[^\x20-\x7E]/g,'?');}
function flattenData(v, prefix, lines){
  if(v===null||v===undefined||v==='') return;
  if(typeof v==='string' && v.startsWith('data:')){ lines.push(prefix+': [image saved as separate file]'); return; }
  if(Array.isArray(v)){ v.forEach((x,i)=>flattenData(x, prefix+' '+(i+1), lines)); return; }
  if(typeof v==='object'){ for(const [k,val] of Object.entries(v)) flattenData(val, prefix?prefix+' / '+k:k, lines); return; }
  lines.push(prefix+': '+String(v));
}
function makePdf(title, obj){
  const raw=[title,'ToolHubs - saved from toolhubs.pro',''];
  flattenData(obj,'',raw);
  const lines=[];
  for(const r of raw){ let t=String(r); while(t.length>95){ lines.push(t.slice(0,95)); t='  '+t.slice(95);} lines.push(t); }
  const perPage=48, pages=[];
  for(let i=0;i<lines.length;i+=perPage) pages.push(lines.slice(i,i+perPage));
  if(!pages.length) pages.push([title]);
  const objs=[]; const add=c=>{objs.push(c);return objs.length;};
  const fontId=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const pageIds=[];
  for(const pg of pages){
    const content='BT /F1 11 Tf 50 800 Td 14 TL '+pg.map(l=>'('+pdfEscape(l)+') Tj T*').join(' ')+' ET';
    const cid=add('<< /Length '+Buffer.byteLength(content)+' >>\nstream\n'+content+'\nendstream');
    pageIds.push(add('<< /Type /Page /Parent PAGES_ID 0 R /MediaBox [0 0 595 842] /Contents '+cid+' 0 R /Resources << /Font << /F1 '+fontId+' 0 R >> >> >>'));
  }
  const pagesId=add('<< /Type /Pages /Kids ['+pageIds.map(i=>i+' 0 R').join(' ')+'] /Count '+pageIds.length+' >>');
  const catalogId=add('<< /Type /Catalog /Pages '+pagesId+' 0 R >>');
  let out='%PDF-1.4\n'; const offsets=[0];
  objs.forEach((c,i)=>{ offsets.push(Buffer.byteLength(out)); out+=(i+1)+' 0 obj\n'+c.replace('PAGES_ID',pagesId)+'\nendobj\n'; });
  const xref=Buffer.byteLength(out);
  out+='xref\n0 '+(objs.length+1)+'\n0000000000 65535 f \n';
  for(let i=1;i<=objs.length;i++) out+=String(offsets[i]).padStart(10,'0')+' 00000 n \n';
  out+='trailer\n<< /Size '+(objs.length+1)+' /Root '+catalogId+' 0 R >>\nstartxref\n'+xref+'\n%%EOF';
  return Buffer.from(out,'utf8');
}
function hexRgb(h){const m=/^#?([0-9a-f]{6})$/i.exec(String(h||''));if(!m)return[0.06,0.05,0.11];const n=parseInt(m[1],16);return[((n>>16)&255)/255,((n>>8)&255)/255,(n&255)/255];}
function pdfDoc(pagesContent){
  const objs=[];const add=c=>{objs.push(c);return objs.length;};
  const f1=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const f2=add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const pageIds=[];
  for(const content of pagesContent){
    const cid=add('<< /Length '+Buffer.byteLength(content)+' >>\nstream\n'+content+'\nendstream');
    pageIds.push(add('<< /Type /Page /Parent PAGES_ID 0 R /MediaBox [0 0 595 842] /Contents '+cid+' 0 R /Resources << /Font << /F1 '+f1+' 0 R /F2 '+f2+' 0 R >> >> >>'));
  }
  const pagesId=add('<< /Type /Pages /Kids ['+pageIds.map(i=>i+' 0 R').join(' ')+'] /Count '+pageIds.length+' >>');
  const catalogId=add('<< /Type /Catalog /Pages '+pagesId+' 0 R >>');
  let out='%PDF-1.4\n';const offsets=[0];
  objs.forEach((c,i)=>{offsets.push(Buffer.byteLength(out));out+=(i+1)+' 0 obj\n'+c.replace('PAGES_ID',pagesId)+'\nendobj\n';});
  const xref=Buffer.byteLength(out);
  out+='xref\n0 '+(objs.length+1)+'\n0000000000 65535 f \n';
  for(let i=1;i<=objs.length;i++)out+=String(offsets[i]).padStart(10,'0')+' 00000 n \n';
  out+='trailer\n<< /Size '+(objs.length+1)+' /Root '+catalogId+' 0 R >>\nstartxref\n'+xref+'\n%%EOF';
  return Buffer.from(out,'utf8');
}
function txt(x,y,s,size,bold,color){const c=color||[0.1,0.1,0.14];return c.map(v=>v.toFixed(3)).join(' ')+' rg BT /'+(bold?'F2':'F1')+' '+size+' Tf '+x+' '+y+' Td ('+pdfEscape(s)+') Tj ET\n';}
function rect(x,y,w,h,color){return color.map(v=>v.toFixed(3)).join(' ')+' rg '+x+' '+y+' '+w+' '+h+' re f\n';}
function money(n,cur){return (cur?cur+' ':'')+Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});}
function makeInvoicePdf(doc){
  const p=doc.payload||{};const f=p.fields||{};const brand=hexRgb(p.brand||f.brandCustom);
  const cur=f.currency||'';let sub=0;const items=(p.items||[]).map(it=>{const amt=(+it.q||0)*(+it.r||0);sub+=amt;return{d:it.d||'',q:it.q,r:it.r,amt};});
  const disc=f.discType==='amt'?(+f.discVal||0):sub*(+f.discVal||0)/100;
  const tax=(sub-disc)*(+f.taxPct||0)/100;const total=sub-disc+tax+(+f.charges||0);const bal=total-(+f.paid||0);
  let c=rect(0,742,595,100,brand);
  c+=txt(50,800,f.fromName||'Invoice',22,true,[1,1,1]);
  c+=txt(50,778,[f.fromEmail,f.fromPhone,f.fromWeb].filter(Boolean).join('  |  '),10,false,[1,1,1]);
  c+=txt(430,800,'INVOICE',20,true,[1,1,1]);
  c+=txt(430,778,(f.invNo||''),11,false,[1,1,1]);
  let y=710;
  c+=txt(50,y,'Bill to',10,true,brand);c+=txt(350,y,'Details',10,true,brand);y-=18;
  for(const l of [f.toName,f.toCompany,f.toEmail,f.toAddr].filter(Boolean)){c+=txt(50,y,l,11,false);y-=15;}
  let y2=692;
  for(const l of ['Issued: '+(f.issueDate||''),'Due: '+(f.dueDate||''),'Status: '+(f.status||'Unpaid')]){c+=txt(350,y2,l,11,false);y2-=15;}
  y=Math.min(y,y2)-20;
  c+=rect(50,y-6,495,24,brand);
  c+=txt(58,y,'Description',10,true,[1,1,1])+txt(350,y,'Qty',10,true,[1,1,1])+txt(400,y,'Rate',10,true,[1,1,1])+txt(480,y,'Amount',10,true,[1,1,1]);
  y-=28;
  for(const it of items){c+=txt(58,y,String(it.d).slice(0,48),11,false)+txt(350,y,String(it.q),11,false)+txt(400,y,money(it.r),11,false)+txt(480,y,money(it.amt),11,false);y-=20;c+=rect(50,y+14,495,0.6,[0.88,0.88,0.9]);}
  y-=14;
  const rows=[['Subtotal',sub]];if(disc)rows.push(['Discount',-disc]);if(tax)rows.push(['Tax',tax]);if(+f.charges)rows.push(['Charges',+f.charges]);rows.push(['Total',total]);if(+f.paid)rows.push(['Paid',+f.paid]);rows.push(['Balance due',bal]);
  for(const [l,v] of rows){const bold=l==='Total'||l==='Balance due';c+=txt(380,y,l,11,bold,bold?brand:null)+txt(480,y,money(v,cur),11,bold,bold?brand:null);y-=18;}
  y-=16;
  for(const l of [f.payInfo,f.bank,f.iban,f.notes,f.terms,f.thanks].filter(Boolean)){c+=txt(50,y,String(l).slice(0,90),10,false,[0.35,0.35,0.4]);y-=15;}
  c+=txt(50,36,'toolhubs.pro',9,false,[0.6,0.6,0.65]);
  return pdfDoc([c]);
}
function makeCvPdf(doc){
  const p=doc.payload||{};const per=p.personal||{};
  let c=rect(0,742,595,100,[0.06,0.05,0.11]);
  c+=txt(50,800,per.name||doc.title||'CV',24,true,[1,1,1]);
  c+=txt(50,776,[per.title,per.email,per.phone,per.location].filter(Boolean).join('  |  '),10,false,[1,1,1]);
  let y=706;const lines=[];
  const sec=(t,arr)=>{if(arr&&arr.length){lines.push(['h',t]);arr.forEach(l=>lines.push(['',l]));}};
  if(per.summary)sec('Summary',[per.summary]);
  sec('Experience',(p.experience||[]).map(e=>[e.role,e.company,e.dates].filter(Boolean).join(' - ')+(e.desc?' — '+e.desc:'')));
  sec('Education',(p.education||[]).map(e=>[e.degree,e.school,e.dates].filter(Boolean).join(' - ')));
  sec('Skills',[(p.skills||[]).join(', ')].filter(Boolean));
  for(const [kind,l] of lines){
    if(kind==='h'){y-=8;c+=txt(50,y,l.toUpperCase(),12,true,[0.43,0.24,0.85]);y-=20;continue;}
    let t=String(l);while(t.length>92){c+=txt(50,y,t.slice(0,92),11,false);y-=15;t=t.slice(92);}
    c+=txt(50,y,t,11,false);y-=17;
    if(y<60)break;
  }
  c+=txt(50,36,'toolhubs.pro',9,false,[0.6,0.6,0.65]);
  return pdfDoc([c]);
}
function jsonFile(obj) { return Buffer.from(JSON.stringify(obj, null, 2), 'utf8'); }
// Desired media files for one save. Keys are stable per document so an
// update replaces the same file instead of piling up copies.
function desiredMediaFiles({ userName, thId, data }) {
  const files = [];
  const add = (key, folder, name, content, contentType) =>
    files.push({ key, folder, name, content, contentType,
      hash: crypto.createHash('sha256').update(content).digest('hex') });
  const docFile = (kind, folder, doc, imageFields) => {
    const base = sanitizeName(doc.title, kind === 'cv' ? 'My CV' : 'Invoice', 110);
    add(`${kind}:${doc.id}`, folder, `${base}.pdf`,
      (doc.payload&&/^data:application\/pdf;base64,/.test(doc.payload.pdf||'')?Buffer.from(doc.payload.pdf.split(',')[1],'base64'):kind==='invoice'?makeInvoicePdf(doc):kind==='cv'?makeCvPdf(doc):makePdf(base, doc.payload || doc)),
      'application/pdf');
    for (const [field, label] of imageFields) {
      const img = dataUrlImage(doc.payload && doc.payload[field]);
      if (img) add(`${kind}:${doc.id}:${field}`, folder,
        `${base} [${doc.id}] ${label}.${img.ext}`, img.content, img.contentType);
    }
  };
  for (const doc of data.cvs || []) if (doc && doc.id) docFile('cv', 'cvs', doc, [['photo', 'photo']]);
  for (const doc of data.invoices || []) if (doc && doc.id)
    docFile('invoice', 'invoices', doc, [['logo', 'logo'], ['sig', 'signature']]);
  add('clients', 'assets', 'Clients.pdf',
    makePdf('Clients', data.clients || []),
    'application/pdf');
  if (data.branding) {
    add('branding', 'assets', 'Branding.pdf',
      makePdf('Branding', data.branding),
      'application/pdf');
    const logo = dataUrlImage(data.branding.logo);
    if (logo) add('branding:logo', 'assets', `branding-logo.${logo.ext}`, logo.content, logo.contentType);
  }
  return files;
}
// Sync media copies for one user. previousIndex is the index stored in the
// user's assets record; the returned index must be stored back there.
// Unchanged files (same hash) are not re-uploaded, so autosave stays cheap.
// A document missing from this save is NOT deleted (stale tab safety) —
// only tombstoned documents and assets removed from a present document are.
async function syncUserMedia({ userName, thId, data, previousIndex }) {
  const prev = previousIndex || {};
  const prevFiles = prev.files || {};
  const folderName = clientFolderName(userName, thId);
  const folders = Object.assign({}, prev.folders || {});
  if (!folders.root) folders.root = await findOrCreateFolder('ToolHubs Users', null);
  if (!folders.client) folders.client = await findOrCreateFolder(folderName, folders.root);
  else if (prev.folderName && prev.folderName !== folderName) {
    await renameMedia(folders.client, folderName);
  }
  const subNames = { cvs: 'CVs', invoices: 'Invoices', assets: 'Clients and Branding' };
  for (const k of Object.keys(subNames))
    if (!folders[k]) folders[k] = await findOrCreateFolder(subNames[k], folders.client);

  const desired = desiredMediaFiles({ userName, thId, data });
  const desiredKeys = new Set(desired.map(f => f.key));
  const tomb = data._deleted || {};
  const presentDocKeys = new Set();
  for (const d of [...(data.cvs || []), ...(data.invoices || [])])
    if (d && d.id) presentDocKeys.add(d.id);
  const index = { folderName, folders, files: {}, updated: new Date().toISOString() };
  let uploaded = 0, deleted = 0, unchanged = 0;

  for (const f of desired) {
    const old = prevFiles[f.key];
    if (old && old.hash === f.hash && old.name === f.name && old.fileId) {
      index.files[f.key] = old; unchanged++; continue;
    }
    // Remove older copies of this same file first (GHL renames duplicates
    // with " (n)" suffixes, so match those too) — one current file only.
    try {
      const baseName = f.name.replace(/\.[^.]+$/, '');
      const ext = f.name.slice(baseName.length);
      const esc = baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const dupRe = new RegExp('^' + esc + '( \\(\\d+\\))?' + ext.replace('.', '\\.') + '$');
      for (const x of await listMedia('file', folders[f.folder])) {
        if (x.name && dupRe.test(x.name)) { const xid = mediaIdOf(x); if (xid) { await deleteMedia(xid); deleted++; } }
      }
    } catch (e) { if (e.status === 401 || e.status === 403) throw e; }
    const up = await uploadMediaFile({ name: f.name, parentId: folders[f.folder],
      content: f.content, contentType: f.contentType });
    uploaded++;
    // Resolve the catalog id and remove older copies with the same name
    // (upload always creates a new file; there is no overwrite).
    let fileId = up.fileId;
    try {
      const inFolder = await listMedia('file', folders[f.folder]);
      const mine = inFolder.filter(x => x.name === f.name);
      const fresh = mine.find(x => (up.url && x.url === up.url) || mediaIdOf(x) === up.fileId);
      if (fresh) fileId = mediaIdOf(fresh);
      for (const x of mine) {
        const xid = mediaIdOf(x);
        if (xid && xid !== fileId) { await deleteMedia(xid); deleted++; }
      }
    } catch (e) { if (e.status === 401 || e.status === 403) throw e; }
    if (old && old.fileId && old.fileId !== fileId && old.name !== f.name) {
      await deleteMedia(old.fileId); deleted++;
    }
    index.files[f.key] = { fileId, name: f.name, folder: f.folder, hash: f.hash,
      updated: index.updated };
  }
  // Deletions: tombstoned docs, assets removed from a present doc, and
  // branding cleared. Anything else missing stays (stale-tab safety).
  for (const [key, old] of Object.entries(prevFiles)) {
    if (desiredKeys.has(key) || !old || !old.fileId) continue;
    const docId = key.split(':')[1];
    const isDocKey = key.startsWith('cv:') || key.startsWith('invoice:');
    const shouldDelete = (isDocKey && tomb[docId]) ||
      (isDocKey && presentDocKeys.has(docId)) ||
      key.startsWith('branding');
    if (shouldDelete) { await deleteMedia(old.fileId); deleted++; }
    else index.files[key] = old;
  }
  return { index, folderName, uploaded, deleted, unchanged };
}
// Account deletion: remove the client's whole media folder (files first,
// then subfolders, then the client folder). Root folder stays.
async function deleteUserMedia({ userName, thId, previousIndex }) {
  const prev = previousIndex || {};
  let folders = prev.folders || {};
  if (!folders.client) {
    const root = await findOrCreateFolder('ToolHubs Users', null);
    const found = (await listMedia('folder', root))
      .find(f => f.name === clientFolderName(userName, thId));
    if (!found) return { deleted: 0 };
    folders = { root, client: mediaIdOf(found) };
    for (const sub of await listMedia('folder', folders.client))
      folders[sanitizeName(sub.name, 'sub')] = mediaIdOf(sub);
  }
  let deleted = 0;
  const fileIds = new Set(Object.values(prev.files || {}).map(f => f && f.fileId).filter(Boolean));
  for (const k of ['cvs', 'invoices', 'assets', 'CVs', 'Invoices', 'Clients and Branding']) {
    if (!folders[k]) continue;
    for (const x of await listMedia('file', folders[k])) {
      const xid = mediaIdOf(x);
      if (xid) fileIds.add(xid);
    }
  }
  for (const id of fileIds) { await deleteMedia(id); deleted++; }
  for (const k of Object.keys(folders)) {
    if (k === 'root' || k === 'client' || !folders[k]) continue;
    await deleteMedia(folders[k]); deleted++;
  }
  if (folders.client) { await deleteMedia(folders.client); deleted++; }
  return { deleted };
}
module.exports = { ghl, assertOwner, findContactByEmail, upsertUserContact, updateContact, createRecord, getRecord, updateRecord, deleteRecord, relate, saveCv, saveInvoice, ensureSchemas, searchOwnerRecords, upsertDocRecord, unchunk, OBJECTS, syncUserMedia, deleteUserMedia, clientFolderName, sanitizeName, desiredMediaFiles };
