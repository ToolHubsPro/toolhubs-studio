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
    method,
    headers: { Authorization: `Bearer ${token}`, Version: version, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 429) throw new Error('GHL rate limit');
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`GHL ${r.status}`); // never log token/body with PII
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
// Logical folders = custom object records (Profile/CVs/Invoices/Assets) associated to contact.
// Media Storage folders are NOT guaranteed private (public URLs) — do not store sensitive files there.
async function createRecord(schemaKey, properties) {
  const { locationId } = cfg();
  return ghl(`/objects/${schemaKey}/records`, { method:'POST', version:'v3', body:{ locationId, properties } });
}
async function getRecord(schemaKey, id) { const {locationId}=cfg(); return ghl(`/objects/${schemaKey}/records/${id}?locationId=${locationId}`, { version:'v3' }); }
async function updateRecord(schemaKey, id, properties) { const {locationId}=cfg(); return ghl(`/objects/${schemaKey}/records/${id}`, { method:'PUT', version:'v3', body:{ locationId, properties } }); }
async function deleteRecord(schemaKey, id) { const {locationId}=cfg(); return ghl(`/objects/${schemaKey}/records/${id}?locationId=${locationId}`, { method:'DELETE', version:'v3' }); }
async function relate(associationId, contactId, recordId) {
  const { locationId } = cfg();
  return ghl('/associations/relations', { method:'POST', version:'v3', body:{ locationId, associationId, firstRecordId: contactId, secondRecordId: recordId } });
}
// Save helpers verify owner before update/delete; JSON size guard (rich text ~65k chars reported)
const MAX_JSON = 60000;
function pack(obj){ const s=JSON.stringify(obj); if(s.length>MAX_JSON) throw new Error('Record too large for GHL field'); return s; }
async function saveCv(sessionUserId, cv){ return createRecord('custom_objects.toolhubs_cvs', { owner_id: sessionUserId, title: cv.title, data_json: pack(cv.data), template: cv.template, settings_json: pack(cv.settings||{}) }); }
async function saveInvoice(sessionUserId, inv){ return createRecord('custom_objects.toolhubs_invoices', { owner_id: sessionUserId, invoice_number: inv.number, data_json: pack(inv.data), template: inv.template, branding_json: pack(inv.branding||{}) }); }
// Upload photo/logo: BLOCKED until private storage verified — see Phase 1 report.
async function uploadAsset(){ throw new Error('Private asset storage not verified in GHL Media — do not upload sensitive files'); }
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
const CHUNKS = 10; // data_json .. data_json_10, each <=60k chars (~600k total)
const FIELDS = [
  ['owner_id', 'Owner ID', 'TEXT'], ['doc_id', 'Document ID', 'TEXT'],
  ['updated_at', 'Updated At', 'TEXT'], ['data_json', 'Data JSON', 'LARGE_TEXT'],
].concat(Array.from({ length: CHUNKS - 1 }, (_, i) => [`data_json_${i + 2}`, `Data JSON ${i + 2}`, 'LARGE_TEXT']));
let schemaReadyAt = 0, schemaPromise = null, assocIds = {};
async function ensureObject(o) {
  const { locationId } = cfg();
  const schemaKey = `custom_objects.${o.key}`;
  let exists = true;
  try { await ghl(`/objects/${schemaKey}?locationId=${locationId}`, { version: '2021-07-28' }); }
  catch (e) { exists = false; }
  if (!exists) {
    await ghl('/objects', { method: 'POST', version: '2021-04-15', body: {
      labels: { singular: o.singular, plural: o.plural }, key: schemaKey,
      description: 'ToolHubs saved user data (login via Supabase, data in GHL).',
      locationId,
      primaryDisplayPropertyDetails: { key: `${schemaKey}.${o.primary}`, name: o.primaryName, dataType: 'TEXT', isUnique: false },
    } });
  }
  // Folder + fields (duplicates ignored — create is not idempotent in GHL).
  let parentId = null;
  try {
    const f = await ghl('/custom-fields/folder', { method: 'POST', version: 'v3',
      body: { objectKey: `custom_object.${o.key}`, name: o.plural, locationId } });
    parentId = f.id || f.folder?.id || null;
  } catch (e) { /* folder may already exist */ }
  if (parentId) {
    for (const [fieldKey, name, dataType] of FIELDS) {
      try {
        await ghl('/custom-fields', { method: 'POST', version: 'v3', body: {
          locationId, name, dataType, showInForms: false, parentId,
          objectKey: `custom_object.${o.key}`,
          fieldKey: `custom_object.${o.key}.${fieldKey}` } });
      } catch (e) { /* field may already exist */ }
    }
  }
  // Make owner_id/doc_id searchable so records can be found per user.
  try {
    await ghl(`/objects/${schemaKey}`, { method: 'PUT', version: '2021-07-28', body: {
      locationId, labels: { singular: o.singular, plural: o.plural },
      searchableProperties: ['owner_id', 'doc_id', o.primary] } });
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
  const s = JSON.stringify(obj);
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
async function searchOwnerRecords(schemaKey, ownerId) {
  const { locationId } = cfg();
  const out = [];
  for (let page = 1; page <= 10; page++) {
    const r = await ghl(`/objects/${schemaKey}/records/search`, { method: 'POST', version: '2021-07-28',
      body: { locationId, page, pageLimit: 100, query: `owner_id:${ownerId}` } });
    const recs = r.records || r.data || [];
    for (const rec of recs) {
      const p = rec.properties || {};
      if (p.owner_id === ownerId) out.push(rec); // never trust search alone
    }
    if (recs.length < 100) break;
  }
  return out;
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
module.exports = { ghl, assertOwner, findContactByEmail, upsertUserContact, updateContact, createRecord, getRecord, updateRecord, deleteRecord, relate, saveCv, saveInvoice, uploadAsset, ensureSchemas, searchOwnerRecords, upsertDocRecord, unchunk, OBJECTS };
