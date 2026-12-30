/* ToolHubs account (preview build)
   Free account to save CVs, invoices, clients and branding.
   Preview: accounts + data are stored only in this browser (localStorage),
   passwords are salted + SHA-256 hashed, never stored in plain text.
   Production: Supabase is LOGIN ONLY (auth). Saved CVs/invoices/clients/
   branding are stored in GoHighLevel custom objects via /api/ghl-data.
   Google sign-in: set googleClientId below (free, from Google Cloud Console
   > APIs & Services > Credentials > OAuth client ID, origin toolhubs.pro).
   Until then the Google button explains the one-time setup instead of faking it. */
(function () {
  "use strict";
  var CONFIG = { googleClientId: "" };
  var SB = (window.TH_AUTH_CONFIG || {});
  var sbClient = null, sbPromise = null, cloudUser = null, readyPromise = null, syncTimer = null, syncError = null, ghlSyncedFor = null, pullPromise = null, pullFor = null, pendingSync = false;
  // Capture the recovery marker BEFORE supabase-js loads: detectSessionInUrl
  // consumes and clears the #...&type=recovery hash, so checking
  // location.hash after ready() misses it and the user is simply logged in
  // with no set-new-password prompt (reported bug). ?recovery=1 is our own
  // marker on new reset emails; type=recovery covers already-sent emails.
  var initialUrl = location.hash + location.search;
  var recoveryLink = /[?&#]recovery=1\b/.test(location.search) || /type=recovery/.test(initialUrl);
  var recoveryErr = /error=|error_code=/.test(initialUrl)
    ? decodeURIComponent((initialUrl.match(/error_description=([^&?]+)/) || [])[1] || "").replace(/\+/g, " ") : "";
  function supabaseConfigured(){ return !!(SB.supabaseUrl && SB.supabaseAnonKey); }
  function loadSupabase(){
    if (sbClient) return Promise.resolve(sbClient);
    if (sbPromise) return sbPromise;
    sbPromise = new Promise(function(resolve,reject){
      function init(){ try{ sbClient = window.supabase.createClient(SB.supabaseUrl, SB.supabaseAnonKey, { auth:{ persistSession:true, autoRefreshToken:true, detectSessionInUrl:true, storage:window.localStorage } }); resolve(sbClient); }catch(e){ sbPromise=null; reject(e); } }
      if (window.supabase && window.supabase.createClient) return init();
      var sc=document.createElement("script");
      sc.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js";
      sc.onload=init; sc.onerror=function(){sbPromise=null;reject(new Error("Could not load Supabase. Check your connection."))};
      document.head.appendChild(sc);
    });
    return sbPromise;
  }
  function cloudPublic(u){ return u ? { id:u.id, name:(u.user_metadata&&(u.user_metadata.full_name||u.user_metadata.name))||u.email, email:u.email, provider:(u.app_metadata&&u.app_metadata.provider)||"email", hasPassword:!!(u.user_metadata&&u.user_metadata.has_password), created:u.created_at } : null; }
  function cacheCloudData(d){ var db=load(); db.data[cloudUser.id]=d; save(db); }
  function canon(v){ if (Array.isArray(v)) return "["+v.map(canon).join(",")+"]";
    if (v && typeof v==="object") return "{"+Object.keys(v).sort().map(function(k){
      return JSON.stringify(k)+":"+canon(v[k]); }).join(",")+"}";
    return JSON.stringify(v); }
  function mergeList(localList, cloudList, tomb){
    var byId = {};
    (cloudList||[]).forEach(function(x){ if(x&&x.id) byId[x.id]=x; });
    (localList||[]).forEach(function(x){ if(!x||!x.id) return;
      var c=byId[x.id];
      if(!c || String(x.updated||"") >= String(c.updated||"")) byId[x.id]=x; });
    return Object.keys(byId).map(function(k){ return byId[k]; })
      .filter(function(x){ return !(tomb && tomb[x.id] && String(tomb[x.id]) >= String(x.updated||"")); })
      .sort(function(a,b){ return String(b.updated||"").localeCompare(String(a.updated||"")); });
  }
  function mergeData(local, cloud){
    local = local || blankData(); cloud = cloud || blankData();
    var tomb = Object.assign({}, cloud._deleted||{}, local._deleted||{});
    Object.keys(cloud._deleted||{}).forEach(function(k){
      if(!tomb[k] || String(cloud._deleted[k]) > String(tomb[k])) tomb[k]=cloud._deleted[k]; });
    var localNewer = String(local._updated||"") >= String(cloud._updated||"");
    var merged = {
      cvs: mergeList(local.cvs, cloud.cvs, tomb),
      invoices: mergeList(local.invoices, cloud.invoices, tomb),
      clients: mergeList(local.clients, cloud.clients, tomb),
      branding: localNewer ? (local.branding||cloud.branding||null) : (cloud.branding||local.branding||null),
      _deleted: tomb,
      _updated: localNewer ? (local._updated||now()) : (cloud._updated||now())
    };
    return merged;
  }
  /* Login = Supabase only. Saved data = GHL (via /api/ghl-data, which
     verifies the Supabase session server-side and stores records in the
     ToolHubs GHL sub-account custom objects). Supabase holds no user data;
     the only read of the old user_data table is a one-time migration below
     for accounts created before this change, then it is never read again. */
  function ghlDataCall(action, payload){
    function attempt(){
      return sbClient.auth.getSession().then(function(r){
        var t=r.data&&r.data.session&&r.data.session.access_token;
        if(!t) throw new Error("Your session expired. Please sign in again, then save.");
        return fetch("/api/ghl-data",{method:"POST",
          headers:{Authorization:"Bearer "+t,"Content-Type":"application/json"},
          body:JSON.stringify(Object.assign({action:action},payload||{}))});
      }).then(function(r){ return r.json().catch(function(){return {};}).then(function(j){
        if(!r.ok){ var e=new Error(j.error||"GHL data sync failed. Please try again."); e.status=r.status; throw e; }
        return j; }); });
    }
    return attempt().catch(function(e){
      if(e.status!==401) throw e;
      return sbClient.auth.refreshSession().then(function(r){
        if(r.error||!r.data||!r.data.session)
          throw new Error("Your session expired. Please sign in again, then save.");
        cloudUser=r.data.session.user; return attempt();
      });
    });
  }
  function pullCloud(){
    if (pullPromise && pullFor === cloudUser.id) return pullPromise;
    pullFor = cloudUser.id;
    pullPromise = ghlDataCall("load").then(function(j){
      var ghlData = j.data || blankData();
      var local=(load().data||{})[cloudUser.id];
      var ghlEmpty = !(ghlData.cvs||[]).length && !(ghlData.invoices||[]).length &&
                     !(ghlData.clients||[]).length && !ghlData.branding;
      var localEmpty = !local || (!(local.cvs||[]).length && !(local.invoices||[]).length &&
                     !(local.clients||[]).length && !local.branding);
      if (ghlEmpty && localEmpty && !localStorage.getItem("th-ghl-migrated-"+cloudUser.id)) {
        /* One-time migration of pre-GHL accounts: read the old Supabase row
           once, save it into GHL, never read Supabase data again. */
        return sbClient.from("user_data").select("data").eq("user_id",cloudUser.id).maybeSingle()
          .then(function(r){
            try{ localStorage.setItem("th-ghl-migrated-"+cloudUser.id,"1"); }catch(e){}
            var old = r && r.data && r.data.data;
            if (old && ((old.cvs||[]).length || (old.invoices||[]).length || (old.clients||[]).length || old.branding)) {
              cacheCloudData(mergeData(local, old));
              return pushCloudNow();
            }
            if(!local){ var db=load(); db.data[cloudUser.id]=blankData(); save(db); }
          }).catch(function(){ if(!local){ var db=load(); db.data[cloudUser.id]=blankData(); save(db); } });
      }
      /* Merge, never blind-overwrite: a stale/blank copy (or a second
         tab/device) must not make saved CVs/invoices/clients disappear. */
      var merged = mergeData(local, ghlData);
      cacheCloudData(merged);
      if (canon(merged) !== canon(ghlData)) return pushCloudNow();
    }).then(function(v){ pullPromise=null; return v; }, function(e){ pullPromise=null; throw e; });
    return pullPromise;
  }
  function pushCloudNow(){
    clearTimeout(syncTimer);
    if (!supabaseConfigured()) return Promise.resolve(false);
    if (!cloudUser || !sbClient)
      return Promise.reject(new Error("Your session expired. Please sign in again, then save."));
    var db=load(), d=db.data[cloudUser.id]||blankData();
    return ghlDataCall("save",{data:d}).then(function(){
      syncError=null; pendingSync=false; return true;
    }, function(e){ syncError=String((e&&e.message)||e); throw new Error(syncError); });
  }
  function scheduleSync(){ if(!cloudUser) return; pendingSync=true; clearTimeout(syncTimer); syncTimer=setTimeout(function(){ pushCloudNow().catch(function(){}); },600); }
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", function(){
    if (document.visibilityState === "hidden" && pendingSync) pushCloudNow().catch(function(){}); });
  function ghlSync(){
    if (!cloudUser || !sbClient || ghlSyncedFor===cloudUser.id) return;
    ghlSyncedFor=cloudUser.id;
    sbClient.auth.getSession().then(function(r){
      var t=r.data&&r.data.session&&r.data.session.access_token; if(!t) return;
      return fetch("/api/ghl-sync",{method:"POST",headers:{Authorization:"Bearer "+t,"Content-Type":"application/json"},body:"{}"});
    }).catch(function(){ ghlSyncedFor=null; });
  }
  function setCloudSession(user){
    cloudUser=user||null;
    if (!cloudUser) return Promise.resolve(null);
    pullCloud().catch(function(){}).then(function(){ghlSync()}); return Promise.resolve(cloudPublic(cloudUser));
  }
  function ready(){
    if (!supabaseConfigured()) return Promise.resolve(currentUser());
    if (!readyPromise) readyPromise = loadSupabase().then(function(sb){
      return new Promise(function(resolve){
        var done=false;
        function finish(session){ if(done) return; done=true;
          setCloudSession(session?session.user:null).then(resolve).catch(function(){ resolve(currentUser()); }); }
        sb.auth.onAuthStateChange(function(event,session){
          if(event==="PASSWORD_RECOVERY") recoveryLink=true;
          if(session&&session.user){ if(!cloudUser||cloudUser.id!==session.user.id) setCloudSession(session.user).catch(function(){}); finish(session); }
          else if(event==="SIGNED_OUT"){ cloudUser=null; readyPromise=null; finish(null); }
          else if(event==="INITIAL_SESSION" && !/access_token=|code=/.test(location.hash+location.search)) finish(null);
        });
        sb.auth.getSession().then(function(r){ var sess=r.data&&r.data.session;
          if(sess) finish(sess);
          else if(!/access_token=|code=/.test(location.hash+location.search)) finish(null);
          else setTimeout(function(){ sb.auth.getSession().then(function(r2){ finish(r2.data&&r2.data.session); }); },4000);
        }).catch(function(){ finish(null); });
      });
    }).catch(function(e){ syncError=e.message; return currentUser(); });
    return readyPromise;
  }
  var DB_KEY = "th-accounts-v1", SES_KEY = "th-session-v1";

  function uid() { return "id" + Date.now().toString(36) + Math.random().toString(36).slice(2, 9); }
  function now() { return new Date().toISOString(); }
  function load() {
    try { var d = JSON.parse(localStorage.getItem(DB_KEY) || "null"); if (d && d.users && d.data) return d; } catch (e) {}
    return { users: [], data: {} };
  }
  function save(db) { try { var c=JSON.parse(JSON.stringify(db)); Object.values(c.data||{}).forEach(function(d){["cvs","invoices"].forEach(function(k){d[k]=(d[k]||[]).slice(0,20);(d[k]||[]).forEach(function(x){delete x.pdf; if(x.payload){delete x.payload.pdf; if(x.payload.photo&&x.payload.photo.length>50000)x.payload.photo=""}})})}); localStorage.setItem(DB_KEY, JSON.stringify(c)); } catch(e){ throw new Error("This device storage is full, so the save could not be kept. Remove a large photo/logo and try again."); } }
  function blankData() { return { cvs: [], invoices: [], clients: [], branding: null }; }
  function normEmail(e) { return String(e || "").trim().toLowerCase(); }

  function hash(text) {
    if (window.crypto && crypto.subtle && crypto.subtle.digest) {
      return crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
      });
    }
    var h1 = 0x811c9dc5, h2 = 0x01000193, i;
    for (i = 0; i < text.length; i++) { h1 = Math.imul(h1 ^ text.charCodeAt(i), 0x01000193) >>> 0; h2 = Math.imul(h2 + text.charCodeAt(i), 31) >>> 0; }
    return Promise.resolve("fb" + h1.toString(16) + h2.toString(16));
  }

  function publicUser(u) { return u ? { id: u.id, name: u.name, email: u.email, provider: u.provider, created: u.created } : null; }
  function currentUser() {
    if (cloudUser) return cloudPublic(cloudUser);
    var id = null; try { id = localStorage.getItem(SES_KEY); } catch (e) {}
    if (!id) return null;
    var db = load();
    for (var i = 0; i < db.users.length; i++) if (db.users[i].id === id) return publicUser(db.users[i]);
    return null;
  }
  function startSession(id) { try { localStorage.setItem(SES_KEY, id); } catch (e) {} }

  function signup(name, email, password) {
    name = String(name || "").trim(); email = normEmail(email);
    if (supabaseConfigured()) {
      if (!name) return Promise.reject(new Error("Please enter your name."));
      if (!password || password.length < 8) return Promise.reject(new Error("Password must be at least 8 characters."));
      return loadSupabase().then(function(sb){ return sb.auth.signUp({ email:email, password:password, options:{ data:{ full_name:name }, emailRedirectTo: location.origin + "/dashboard" } }); })
        .then(function(r){ if(r.error) throw new Error(r.error.message);
          if (!r.data.session) return { needsConfirmation:true, email:email };
          return setCloudSession(r.data.user); });
    }
    if (!name) return Promise.reject(new Error("Please enter your name."));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Promise.reject(new Error("Please enter a valid email address."));
    if (!password || password.length < 6) return Promise.reject(new Error("Password must be at least 6 characters."));
    var db = load();
    if (db.users.some(function (u) { return u.email === email; }))
      return Promise.reject(new Error("An account with this email already exists. Please log in."));
    var salt = uid() + uid();
    return hash(salt + ":" + password).then(function (h) {
      var user = { id: uid(), name: name, email: email, salt: salt, hash: h, provider: "email", created: now() };
      db.users.push(user); db.data[user.id] = blankData(); save(db); startSession(user.id);
      return publicUser(user);
    });
  }

  function login(email, password) {
    email = normEmail(email);
    if (supabaseConfigured()) return loadSupabase().then(function(sb){ return sb.auth.signInWithPassword({ email:email, password:String(password||"") }); })
      .then(function(r){ if(r.error) throw new Error(r.error.message); return setCloudSession(r.data.user); });
    var db = load(), user = null;
    db.users.forEach(function (u) { if (u.email === email) user = u; });
    if (!user) return Promise.reject(new Error("No account found with this email. Please sign up first."));
    if (user.provider === "google") return Promise.reject(new Error("This account uses Google sign-in. Tap Continue with Google."));
    return hash(user.salt + ":" + String(password || "")).then(function (h) {
      if (h !== user.hash) throw new Error("Wrong password. Please try again.");
      startSession(user.id); return publicUser(user);
    });
  }

  function clearSupabaseStorage(){ try { var keys=[]; for (var i=0;i<localStorage.length;i++){ var k=localStorage.key(i); if (k && /^sb-.*-auth-token/.test(k)) keys.push(k); } keys.forEach(function(k){ localStorage.removeItem(k); }); } catch (e) {} }
  function logout() { try { localStorage.removeItem(SES_KEY); } catch (e) {}
    cloudUser=null; ghlSyncedFor=null; readyPromise=null;
    if (!supabaseConfigured()) { clearSupabaseStorage(); return Promise.resolve(); }
    // Wait for Supabase sign-out AND clear the stored session before returning,
    // otherwise the login page sees the old session and bounces back to dashboard.
    return loadSupabase().then(function(sb){ return sb.auth.signOut(); }).catch(function(){})
      .then(function(){ clearSupabaseStorage(); cloudUser=null; ghlSyncedFor=null; readyPromise=null; }); }
  function resetPassword(email){
    email=normEmail(email);
    if (!supabaseConfigured()) return Promise.reject(new Error("Password reset email needs the Supabase setup first (preview)."));
    return loadSupabase().then(function(sb){ return sb.auth.resetPasswordForEmail(email,{ redirectTo: location.origin + "/login?recovery=1" }); })
      .then(function(r){ if(r.error) throw new Error(r.error.message); return true; });
  }

  function setPassword(password){
    if (!password || password.length < 8) return Promise.reject(new Error("Password must be at least 8 characters."));
    if (!supabaseConfigured()) return Promise.reject(new Error("Password set needs the Supabase setup first."));
    // Do not trust the cached ready()/cloudUser: after a sign-out (e.g. in
    // another tab, which revokes the session globally) the dashboard can
    // still show the user while the real Supabase session is gone, and
    // updateUser then fails with the raw "Auth session missing!".
    // Verify a live session first, try one refresh, else fail friendly.
    return loadSupabase().then(function(sb){
      return sb.auth.getSession().then(function(r){
        var sess=r.data&&r.data.session;
        if (sess) return sess;
        return sb.auth.refreshSession().then(function(r2){ return r2.data&&r2.data.session; }).catch(function(){ return null; });
      }).then(function(sess){
        if (!sess) { cloudUser=null; readyPromise=null;
          throw new Error("Your session expired. Please sign in again, then set your password."); }
        cloudUser=sess.user;
        return sb.auth.updateUser({ password:password, data:{ has_password:true } });
      });
    }).then(function(r){ if(r.error) throw new Error(/auth session missing/i.test(r.error.message)
        ? "Your session expired. Please sign in again, then set your password." : r.error.message);
      if(r.data&&r.data.user) cloudUser=r.data.user; return true; });
  }
  function googleSignIn() {
    if (supabaseConfigured()) return loadSupabase().then(function(sb){
      return sb.auth.signInWithOAuth({ provider:"google", options:{ redirectTo: location.origin + "/dashboard" } });
    }).then(function(r){ if(r.error) throw new Error(r.error.message); return { redirecting:true }; });
    if (!CONFIG.googleClientId) {
      return Promise.reject(new Error("Google sign-in needs a one-time free setup: create a Google OAuth Client ID for toolhubs.pro and add it in th-account.js. Email signup works right now."));
    }
    return new Promise(function (resolve, reject) {
      function init() {
        try {
          google.accounts.id.initialize({
            client_id: CONFIG.googleClientId,
            callback: function (resp) {
              try {
                var payload = JSON.parse(atob(resp.credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
                var db = load(), email = normEmail(payload.email), user = null;
                db.users.forEach(function (u) { if (u.email === email) user = u; });
                if (!user) {
                  user = { id: uid(), name: payload.name || email, email: email, salt: "", hash: "", provider: "google", googleSub: payload.sub, created: now() };
                  db.users.push(user); db.data[user.id] = blankData(); save(db);
                }
                startSession(user.id); resolve(publicUser(user));
              } catch (e) { reject(new Error("Google sign-in could not be completed.")); }
            }
          });
          google.accounts.id.prompt(function (n) {
            if (n.isNotDisplayed && n.isNotDisplayed()) reject(new Error("Google sign-in popup was blocked. Please allow popups and try again."));
          });
        } catch (e) { reject(new Error("Google sign-in could not start.")); }
      }
      if (window.google && google.accounts) { init(); return; }
      var s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client"; s.async = true; s.defer = true;
      s.onload = init; s.onerror = function () { reject(new Error("Could not load Google sign-in. Check your connection.")); };
      document.head.appendChild(s);
    });
  }

  function requireUser() { var u = currentUser(); if (!u) throw new Error("Please log in first."); return u; }
  function data() {
    var u = requireUser(), db = load();
    if (!db.data[u.id]) { db.data[u.id] = blankData(); save(db); }
    return JSON.parse(JSON.stringify(db.data[u.id]));
  }
  function mutate(fn) {
    var u = requireUser(), db = load();
    if (!db.data[u.id]) db.data[u.id] = blankData();
    var out = fn(db.data[u.id]); db.data[u.id]._updated = now(); save(db); scheduleSync(); return out;
  }

  function saveDoc(type, title, payload, id) {
    return mutate(function (d) {
      var list = d[type]; if (!list) throw new Error("Unknown document type.");
      var existing = null;
      list.forEach(function (x) { if (x.id === id) existing = x; });
      if (existing) { existing.title = title || existing.title; existing.payload = payload; existing.updated = now(); return existing.id; }
      var doc = { id: uid(), title: title || "Untitled", payload: payload, created: now(), updated: now() };
      list.unshift(doc); return doc.id;
    });
  }
  function getDoc(type, id) {
    var d = data(), found = null;
    (d[type] || []).forEach(function (x) { if (x.id === id) found = x; });
    return found;
  }
  function deleteDoc(type, id) { mutate(function (d) { d[type] = (d[type] || []).filter(function (x) { return x.id !== id; }); d._deleted = d._deleted || {}; d._deleted[id] = now(); }); }
  function duplicateDoc(type, id) {
    return mutate(function (d) {
      var src = null; d[type].forEach(function (x) { if (x.id === id) src = x; });
      if (!src) throw new Error("Document not found.");
      var copy = JSON.parse(JSON.stringify(src));
      copy.id = uid(); copy.title = src.title + " (copy)"; copy.created = now(); copy.updated = now();
      d[type].unshift(copy); return copy.id;
    });
  }
  function renameDoc(type, id, title) { mutate(function (d) { d[type].forEach(function (x) { if (x.id === id) { x.title = title; x.updated = now(); } }); }); }

  function saveClient(client) {
    return mutate(function (d) {
      var existing = null;
      d.clients.forEach(function (c) { if (c.id === client.id) existing = c; });
      if (existing) { Object.assign(existing, client); existing.updated = now(); return existing.id; }
      client.id = uid(); client.created = now(); client.updated = now();
      d.clients.unshift(client); return client.id;
    });
  }
  function getClient(id) { var d = data(), f = null; d.clients.forEach(function (c) { if (c.id === id) f = c; }); return f; }
  function deleteClient(id) { mutate(function (d) { d.clients = d.clients.filter(function (c) { return c.id !== id; }); d._deleted = d._deleted || {}; d._deleted[id] = now(); }); }
  function saveBranding(branding) { mutate(function (d) { d.branding = branding; }); }

  function exportAll() { return JSON.stringify({ app: "toolhubs-account", version: 1, exported: now(), data: data() }, null, 2); }
  function importAll(json) {
    var parsed = JSON.parse(json);
    var incoming = parsed && parsed.data ? parsed.data : parsed;
    if (!incoming || !Array.isArray(incoming.cvs) || !Array.isArray(incoming.invoices))
      throw new Error("That file is not a ToolHubs account backup.");
    mutate(function (d) {
      d.cvs = incoming.cvs; d.invoices = incoming.invoices;
      d.clients = Array.isArray(incoming.clients) ? incoming.clients : [];
      d.branding = incoming.branding || null;
    });
  }
  function setDocFlag(type,id,flag,val){mutate(function(d){d[type].forEach(function(x){if(x.id===id){x[flag]=val===undefined?!x[flag]:val;x.updated=now()}})})}
  function deleteAccount() {
    var u = requireUser(), db = load();
    var cloudDelete = (cloudUser && sbClient) ? ghlDataCall("deleteAll").catch(function(){}) : Promise.resolve();
    db.users = db.users.filter(function (x) { return x.id !== u.id; });
    delete db.data[u.id]; save(db);
    return cloudDelete.then(function(){ return logout(); });
  }

  if (supabaseConfigured()) ready();
  window.THAccount = {
    config: CONFIG, currentUser: currentUser, signup: signup, login: login, logout: logout,
    googleSignIn: googleSignIn, data: data, saveDoc: saveDoc, getDoc: getDoc, deleteDoc: deleteDoc,
    duplicateDoc: duplicateDoc, renameDoc: renameDoc, saveClient: saveClient, getClient: getClient,
    deleteClient: deleteClient, saveBranding: saveBranding, exportAll: exportAll, importAll: importAll,
    deleteAccount: deleteAccount, setDocFlag: setDocFlag, ready: ready, resetPassword: resetPassword, setPassword: setPassword,
    supabaseConfigured: supabaseConfigured, flushSync: pushCloudNow,
    isRecoveryLink: function(){ return recoveryLink; },
    recoveryError: function(){ return recoveryErr; },
    syncState: function(){ return { cloud: !!cloudUser, error: syncError }; }
  };
})();
