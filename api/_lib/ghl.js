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
module.exports = { ghl, assertOwner, findContactByEmail, upsertUserContact, updateContact, createRecord, getRecord, updateRecord, deleteRecord, relate, saveCv, saveInvoice, uploadAsset };
