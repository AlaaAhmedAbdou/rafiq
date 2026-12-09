/* رفيق — إعدادات العرض والراحة (بيانات).
   حجم الخط وتقليل الحركة والتباين. كلها على الجهاز وبتنطبق على طول. */
(function (root) {
  "use strict";

  var VERSION = 1;
  var KEY = "rafiq.a11y.v1";
  var SIZES = [
    { id: "m", name: "عادي", zoom: 1 },
    { id: "l", name: "كبير", zoom: 1.12 },
    { id: "xl", name: "أكبر", zoom: 1.24 }
  ];

  function sizeById(id) {
    for (var i = 0; i < SIZES.length; i++) if (SIZES[i].id === id) return SIZES[i];
    return SIZES[0];
  }
  function read() {
    var doc = null;
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) doc = JSON.parse(raw);
    } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object") doc = {};
    return {
      version: VERSION,
      size: sizeById(doc.size).id,
      calm: !!doc.calm,
      contrast: !!doc.contrast
    };
  }
  function write(doc) {
    doc.version = VERSION;
    try { localStorage.setItem(KEY, JSON.stringify(doc)); return true; }
    catch (e) { return false; }
  }
  function settings() { return read(); }
  function save(patch) {
    var doc = read();
    if (patch && typeof patch === "object") {
      if (patch.size !== undefined) doc.size = sizeById(patch.size).id;
      if (patch.calm !== undefined) doc.calm = !!patch.calm;
      if (patch.contrast !== undefined) doc.contrast = !!patch.contrast;
    }
    write(doc);
    return doc;
  }
  function restoreDefaults() {
    write({ version: VERSION, size: "m", calm: false, contrast: false });
    return read();
  }

  /* التطبيق على الصفحة */
  function apply(doc) {
    var st = doc || read();
    var el = document.documentElement;
    if (!el) return st;
    var zoom = sizeById(st.size).zoom;
    el.style.setProperty("--a11y-zoom", String(zoom));
    el.setAttribute("data-a11y-size", st.size);
    if (st.calm) el.setAttribute("data-a11y-calm", "on"); else el.removeAttribute("data-a11y-calm");
    if (st.contrast) el.setAttribute("data-a11y-contrast", "on"); else el.removeAttribute("data-a11y-contrast");
    return st;
  }

  var api = { VERSION: VERSION, SIZES: SIZES, sizeById: sizeById, settings: settings, save: save, restoreDefaults: restoreDefaults, apply: apply };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqA11y = api;
  try { if (typeof document !== "undefined") apply(); } catch (e) { /* مش مشكلة */ }
})(typeof globalThis !== "undefined" ? globalThis : this);
