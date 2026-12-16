/* ToolHubs bulk tools — Batch 15.
   Bulk compress / convert with one ZIP download, plus a shared ZIP helper
   used by the favicon package. Everything runs in the browser: files are
   decoded with canvas and never uploaded. JSZip 3.10.1 is self-hosted
   and loaded lazily only when a ZIP is requested (dual-licensed MIT/GPLv3;
   ToolHubs uses it under the MIT licence — see /credits). */
(function () {
  "use strict";
  var JSZIP_URL = "/jszip.min.js";
  var MAX_FILES = 50;
  var zipPromise = null;

  function loadZip() {
    if (window.JSZip) return Promise.resolve(window.JSZip);
    if (!zipPromise) {
      zipPromise = new Promise(function (res, rej) {
        var s = document.createElement("script");
        s.src = JSZIP_URL;
        s.onload = function () { res(window.JSZip); };
        s.onerror = function () { zipPromise = null; rej(new Error("jszip")); };
        document.head.appendChild(s);
      });
    }
    return zipPromise;
  }

  /* entries: [{name, blob}] -> downloads one ZIP file. */
  function zipDownload(entries, filename) {
    return loadZip().then(function (JSZip) {
      var zip = new JSZip(), seen = {};
      entries.forEach(function (e) {
        var name = e.name, n = 2;
        while (seen[name]) {
          var dot = e.name.lastIndexOf(".");
          name = dot > 0 ? e.name.slice(0, dot) + "-" + n + e.name.slice(dot) : e.name + "-" + n;
          n++;
        }
        seen[name] = true;
        zip.file(name, e.blob);
      });
      return zip.generateAsync({ type: "blob", compression: "STORE" });
    }).then(function (blob) {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      return blob;
    });
  }

  function fmtSize(n) {
    if (n < 1000) return n + " B";
    if (n < 1000000) return (Math.round(n / 100) / 10) + " KB";
    return (n / 1000000).toFixed(2) + " MB";
  }
  function ev(name, tool) {
    try { window.dataLayer = window.dataLayer || []; window.dataLayer.push({ event: name, tool: tool }); } catch (e) {}
  }
  function decode(file) {
    return new Promise(function (res, rej) {
      function viaImg() {
        var url = URL.createObjectURL(file), im = new Image();
        im.onload = function () { URL.revokeObjectURL(url); res(im); };
        im.onerror = function () { URL.revokeObjectURL(url); rej(new Error("decode")); };
        im.src = url;
      }
      if (window.createImageBitmap) createImageBitmap(file).then(res, viaImg);
      else viaImg();
    });
  }
  function canvasOf(img, scale, whiteBg) {
    var w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
    var h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var x = c.getContext("2d");
    if (whiteBg) { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); }
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high";
    x.drawImage(img, 0, 0, w, h);
    return c;
  }
  function encode(c, mime, q) {
    return new Promise(function (res) { c.toBlob(function (b) { res(b); }, mime, q); });
  }

  /* Encode one image. opts: {mime, quality 5-95, targetKB or 0}.
     With a target, binary-search quality, then shrink dimensions in
     steps if quality alone cannot fit — same approach as the editor.
     Returns {blob, quality, scale, fits}. */
  async function processOne(file, opts) {
    var img = await decode(file);
    var white = opts.mime === "image/jpeg";
    if (!opts.targetKB || opts.mime === "image/png") {
      var c0 = canvasOf(img, 1, white);
      var b0 = await encode(c0, opts.mime, opts.quality / 100);
      if (!b0) throw new Error("encode");
      return { blob: b0, quality: opts.quality, scale: 1, fits: !opts.targetKB || b0.size <= opts.targetKB * 1000 };
    }
    var limit = opts.targetKB * 1000, scale = 1, best = null;
    for (var step = 0; step < 12; step++) {
      var c = canvasOf(img, scale, white);
      var lo = 5, hi = 95, fit = null;
      for (var i = 0; i < 8; i++) {
        var mid = Math.round((lo + hi) / 2);
        var b = await encode(c, opts.mime, mid / 100);
        if (!b) throw new Error("encode");
        if (b.size <= limit) { fit = { blob: b, quality: mid, scale: scale, fits: true }; lo = mid + 1; }
        else hi = mid - 1;
        if (lo > hi) break;
      }
      if (fit) return fit;
      var smallest = await encode(c, opts.mime, 0.05);
      if (!best || smallest.size < best.blob.size) best = { blob: smallest, quality: 5, scale: scale, fits: false };
      if (c.width <= 64 || c.height <= 64) break;
      scale *= 0.85;
    }
    return best;
  }

  var CSS = ".thb{display:flex;flex-direction:column;gap:12px;text-align:left}" +
    ".thb-drop{border:2px dashed rgba(59,63,219,.45);border-radius:16px;padding:22px 14px;text-align:center;cursor:pointer;background:#FAF8F4;color:#14161C}" +
    ".thb-drop:hover,.thb-drop.on{border-color:#3B3FDB;background:#F1EEE7}" +
    ".thb-drop strong{display:block;font-size:15px}.thb-drop span{display:block;font-size:13px;color:#5B6270;margin-top:4px}" +
    ".thb-row{display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap}" +
    ".thb-lab{font-size:14px;font-weight:600;color:#14161C;display:flex;flex-direction:column;gap:6px}" +
    ".thb-lab select,.thb-lab input[type=number]{padding:8px;border:1px solid #E7E2D9;border-radius:8px;font:inherit;background:#fff}" +
    ".thb-lab input[type=number]{width:110px}.thb-lab input[type=range]{width:160px}" +
    ".thb-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}" +
    ".thb-list li{display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:14px;color:#14161C;background:#fff;border:1px solid #E7E2D9;border-radius:10px;padding:8px 12px;overflow-wrap:anywhere}" +
    ".thb-list .thb-name{font-weight:600;flex:1 1 180px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".thb-ok{color:#15803D;font-weight:600}.thb-bad{color:#B45309;font-weight:600}" +
    ".thb-note{font-size:13px;color:#5B6270;margin:0;line-height:1.55}" +
    ".thb-status{font-size:14px;line-height:1.55;color:#14161C;margin:0}" +
    ".thb button{cursor:pointer}.thb button:disabled{opacity:.45;cursor:not-allowed}";
  var cssDone = false;
  function injectCss() {
    if (cssDone) return; cssDone = true;
    var st = document.createElement("style"); st.textContent = CSS;
    document.head.appendChild(st);
  }

  var EXT = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };

  function mount(el) {
    injectCss();
    var mode = el.getAttribute("data-bulk") || "compress";
    var slug = el.getAttribute("data-slug") || "bulk";
    var presetTarget = parseInt(el.getAttribute("data-target") || "0", 10) || 0;
    var files = [], results = [];

    el.innerHTML =
      '<div class="thb">' +
      '<input type="file" accept="image/*" multiple hidden>' +
      '<div class="thb-drop" tabindex="0" role="button" aria-label="Upload multiple images">' +
      "<strong>Drop multiple images here, or click to browse</strong>" +
      "<span>Up to " + MAX_FILES + " images at once &middot; JPG, PNG, WebP, AVIF, GIF</span></div>" +
      '<div class="thb-row">' +
      '<label class="thb-lab">Output format<select class="thb-fmt">' +
      '<option value="image/webp">WebP</option><option value="image/jpeg">JPEG</option>' +
      (mode === "convert" ? '<option value="image/png">PNG</option>' : "") +
      "</select></label>" +
      (mode === "compress"
        ? '<label class="thb-lab">Target size each (KB)<input type="number" class="thb-target" min="1" step="1" value="' +
          (presetTarget || "") + '" placeholder="No target"></label>'
        : "") +
      '<label class="thb-lab">Quality <span class="thb-qv">80</span><input type="range" class="thb-q" min="5" max="95" value="80"></label>' +
      '<button type="button" class="btn thb-run" disabled>' + (mode === "convert" ? "Convert all" : "Compress all") + "</button>" +
      '<button type="button" class="btn thb-zip" disabled>Download all as ZIP</button>' +
      "</div>" +
      '<p class="thb-status" role="status"></p>' +
      '<ul class="thb-list"></ul>' +
      '<p class="thb-note">Everything runs in your browser — files are never uploaded. Very large batches use your device memory: ' +
      "if the browser slows down, split the batch into smaller groups. Each file shows its exact final size before you download.</p>" +
      "</div>";

    var input = el.querySelector("input[type=file]"), drop = el.querySelector(".thb-drop"),
      fmt = el.querySelector(".thb-fmt"), q = el.querySelector(".thb-q"), qv = el.querySelector(".thb-qv"),
      targetEl = el.querySelector(".thb-target"), runBtn = el.querySelector(".thb-run"),
      zipBtn = el.querySelector(".thb-zip"), status = el.querySelector(".thb-status"),
      list = el.querySelector(".thb-list");

    q.addEventListener("input", function () { qv.textContent = q.value; });
    drop.addEventListener("click", function () { input.click(); });
    drop.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); }
    });
    ["dragover", "dragenter"].forEach(function (n) {
      drop.addEventListener(n, function (e) { e.preventDefault(); drop.classList.add("on"); });
    });
    ["dragleave", "drop"].forEach(function (n) {
      drop.addEventListener(n, function (e) { e.preventDefault(); drop.classList.remove("on"); });
    });
    drop.addEventListener("drop", function (e) { addFiles(e.dataTransfer.files); });
    input.addEventListener("change", function () { addFiles(input.files); input.value = ""; });

    function addFiles(fl) {
      var picked = Array.prototype.slice.call(fl || []).filter(function (f) {
        return f.type && f.type.indexOf("image/") === 0;
      });
      if (!picked.length) { status.textContent = "Those were not image files. Choose JPG, PNG or WebP images."; return; }
      files = picked.slice(0, MAX_FILES);
      results = [];
      zipBtn.disabled = true;
      runBtn.disabled = false;
      var total = files.reduce(function (a, f) { return a + f.size; }, 0);
      status.textContent = files.length + (files.length === 1 ? " image" : " images") + " ready (" + fmtSize(total) + " total)" +
        (picked.length > MAX_FILES ? " — only the first " + MAX_FILES + " were kept." : "") +
        (total > 150000000 ? " That is a large batch; it may be slow on this device." : "");
      renderList();
    }
    function outName(f, mime) {
      var base = (f.name || "image").replace(/\.[^.]+$/, "");
      return base + "." + EXT[mime];
    }
    function renderList() {
      list.innerHTML = "";
      files.forEach(function (f, i) {
        var li = document.createElement("li");
        var r = results[i];
        var html = '<span class="thb-name"></span><span>' + fmtSize(f.size) + "</span>";
        if (r && r.error) html += '<span class="thb-bad">Could not be opened in this browser</span>';
        else if (r) {
          html += "<span>→ <strong>" + fmtSize(r.blob.size) + "</strong> (" + r.blob.size.toLocaleString("en-US") + " bytes)</span>";
          if (r.targetKB) html += r.fits
            ? '<span class="thb-ok">Under ' + r.targetKB + " KB</span>"
            : '<span class="thb-bad">Still over ' + r.targetKB + " KB — smallest possible shown</span>";
          html += '<a href="#" class="thb-dl">Download</a>';
        } else html += "<span>Waiting</span>";
        li.innerHTML = html;
        li.querySelector(".thb-name").textContent = f.name;
        var dl = li.querySelector(".thb-dl");
        if (dl) dl.addEventListener("click", function (e) {
          e.preventDefault();
          var a = document.createElement("a");
          a.href = URL.createObjectURL(r.blob); a.download = r.name;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        });
        list.appendChild(li);
      });
    }

    runBtn.addEventListener("click", async function () {
      if (!files.length) return;
      ev("tool_start", slug + "-bulk");
      runBtn.disabled = true; zipBtn.disabled = true;
      var opts = {
        mime: fmt.value,
        quality: parseInt(q.value, 10) || 80,
        targetKB: targetEl ? (parseInt(targetEl.value, 10) || 0) : 0
      };
      results = [];
      var done = 0, failed = 0;
      for (var i = 0; i < files.length; i++) {
        status.textContent = "Working on " + (i + 1) + " of " + files.length + "…";
        try {
          var r = await processOne(files[i], opts);
          r.name = outName(files[i], opts.mime);
          r.targetKB = opts.targetKB;
          results[i] = r; done++;
        } catch (e) {
          results[i] = { error: true }; failed++;
        }
        renderList();
      }
      runBtn.disabled = false;
      zipBtn.disabled = done === 0;
      status.textContent = done + " of " + files.length + " done" +
        (failed ? " — " + failed + " could not be opened in this browser (HEIC files need Safari, or convert them first)." : ".") +
        (done ? " Download them one by one, or all together as one ZIP." : "");
      if (done) ev("tool_success", slug + "-bulk"); else ev("tool_error", slug + "-bulk");
    });

    zipBtn.addEventListener("click", async function () {
      var entries = results.filter(function (r) { return r && r.blob; })
        .map(function (r) { return { name: r.name, blob: r.blob }; });
      if (!entries.length) return;
      zipBtn.disabled = true;
      status.textContent = "Making your ZIP…";
      try {
        var blob = await zipDownload(entries, "toolhubs-" + slug + ".zip");
        ev("export_click", slug + "-bulk");
        status.textContent = "Downloaded one ZIP with " + entries.length + " files (" + fmtSize(blob.size) + ").";
        window.__thBulkZip = { size: blob.size, count: entries.length, names: entries.map(function (e) { return e.name; }) };
      } catch (e) {
        status.textContent = "The ZIP could not be made (the ZIP library could not load). Download the files one by one instead.";
      }
      zipBtn.disabled = false;
    });

    el.__thBulk = {
      addFiles: addFiles,
      run: function () { runBtn.click(); },
      state: function () {
        return {
          files: files.length,
          results: results.map(function (r) {
            return r && r.blob ? { name: r.name, size: r.blob.size, fits: r.fits } : { error: true };
          }),
          status: status.textContent
        };
      }
    };
  }

  function init() {
    document.querySelectorAll("[data-bulk]").forEach(mount);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  window.THBulk = { zipDownload: zipDownload, loadZip: loadZip, processOne: processOne, fmtSize: fmtSize };
})();
