/* رفيق — صفحات السكانر (بيانات). الصور نفسها في IndexedDB على الجهاز، والأسماء والمواعيد
   والقسم في localStorage. مفيش أي رفع ولا خدمة خارجية. */
(function (root) {
  "use strict";

  var KEY = "rafiq.scan.v1";
  var DB_NAME = "rafiq-scan";
  var DB_STORE = "pages";
  var VERSION = 1;

  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function newId() { return "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  var SECTIONS = [
    { id: "home", name: "البيت" },
    { id: "car", name: "العربية" },
    { id: "kids", name: "الأولاد" },
    { id: "habits", name: "العادات" },
    { id: "family", name: "الأهل" },
    { id: "me", name: "مساحتي" },
    { id: "goals", name: "الأهداف" },
    { id: "cal", name: "التقويم" }
  ];
  function sectionName(id) {
    for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].id === id) return SECTIONS[i].name;
    return "مساحتي";
  }

  function read() {
    var doc = { version: VERSION, pages: [] };
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && Array.isArray(p.pages)) doc.pages = p.pages.filter(function (x) { return x && typeof x.id === "string"; });
      }
    } catch (e) { /* مش مشكلة */ }
    return doc;
  }
  function write(doc) {
    try { localStorage.setItem(KEY, JSON.stringify(doc)); return true; } catch (e) { return false; }
  }

  var dbPromise = null;
  function db() {
    if (dbPromise) return dbPromise;
    var base = new Promise(function (resolve, reject) {
      if (!root.indexedDB) { reject(new Error("مفيش تخزين")); return; }
      var req = root.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        var d = req.result;
        if (!d.objectStoreNames.contains(DB_STORE)) d.createObjectStore(DB_STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error("مشكلة في التخزين")); };
      req.onblocked = function () { reject(new Error("التخزين مش متاح دلوقتي")); };
    });
    var guard = new Promise(function (_, reject) { setTimeout(function () { reject(new Error("التخزين واخد وقت طويل")); }, 8000); });
    dbPromise = Promise.race([base, guard]).catch(function (e) { dbPromise = null; throw e; });
    return dbPromise;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (resolve, reject) {
        var t = d.transaction(DB_STORE, mode);
        var store = t.objectStore(DB_STORE);
        var out = fn(store);
        t.oncomplete = function () { resolve(out && out.result !== undefined ? out.result : out); };
        t.onerror = function () { reject(t.error || new Error("مشكلة في التخزين")); };
        t.onabort = function () { reject(t.error || new Error("اتقفل")); };
      });
    });
  }
  function putBlob(id, blob) { return tx("readwrite", function (s) { s.put(blob, id); return null; }).then(function () { return true; }); }
  function getBlob(id) { return tx("readonly", function (s) { return s.get(id); }); }
  function delBlob(id) { return tx("readwrite", function (s) { s.delete(id); return null; }).then(function () { return true; }); }

  function all() { return read().pages.slice().sort(function (a, b) { return (b.at || 0) - (a.at || 0); }); }
  function bySection(sec) { return all().filter(function (x) { return x.section === sec; }); }
  function count() { return read().pages.length; }
  function countOf(sec) { return read().pages.filter(function (x) { return x.section === sec; }).length; }
  function byId(id) { return read().pages.filter(function (x) { return x.id === id; })[0] || null; }

  function add(blob, opts) {
    if (!blob) return Promise.reject(new Error("مفيش صورة"));
    var o = opts || {};
    var id = newId();
    var item = {
      id: id,
      section: clean(o.section, 12) || "me",
      title: clean(o.title, 60) || "",
      mode: clean(o.mode, 10) || "color",
      marked: !!o.marked,
      w: Number(o.w) || 0,
      h: Number(o.h) || 0,
      bytes: blob.size || 0,
      at: Date.now()
    };
    return putBlob(id, blob).then(function () {
      var doc = read();
      doc.pages.push(item);
      if (!write(doc)) return delBlob(id).then(function () { throw new Error("مساحة الجهاز مليانة"); });
      return item;
    });
  }
  function update(id, patch) {
    var doc = read(), hit = null;
    doc.pages = doc.pages.map(function (x) {
      if (x.id !== id) return x;
      var p = Object.assign({}, patch || {});
      if (p.section) p.section = clean(p.section, 12);
      if (p.title !== undefined) p.title = clean(p.title, 60);
      hit = Object.assign({}, x, p, { id: id });
      return hit;
    });
    write(doc);
    return hit;
  }
  function remove(id) {
    var doc = read();
    doc.pages = doc.pages.filter(function (x) { return x.id !== id; });
    write(doc);
    return delBlob(id).catch(function () { return false; }).then(function () { return true; });
  }

  function payload() {
    return { app: "rafiq", kind: "backup", part: "scan", version: VERSION, exportedAt: new Date().toISOString(), data: { pages: read().pages } };
  }
  function parseImport(text) {
    var obj = null;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: "الملف مش مقروء." }; }
    if (!obj || !obj.data || !Array.isArray(obj.data.pages)) return { ok: false, error: "الملف مفيهوش صفحات." };
    return { ok: true, payload: obj };
  }
  function previewImport(p) {
    var have = {};
    read().pages.forEach(function (x) { have[x.id] = true; });
    var add = (p.data.pages || []).filter(function (x) { return x && !have[x.id]; }).length;
    return { add: add, total: (p.data.pages || []).length };
  }
  function applyImport(p) {
    var doc = read(), have = {}, added = 0;
    doc.pages.forEach(function (x) { have[x.id] = true; });
    (p.data.pages || []).forEach(function (x) {
      if (!x || !x.id || have[x.id]) return;
      doc.pages.push({
        id: x.id, section: clean(x.section, 12) || "me", title: clean(x.title, 60), mode: clean(x.mode, 10) || "color",
        marked: !!x.marked, w: Number(x.w) || 0, h: Number(x.h) || 0, bytes: Number(x.bytes) || 0, at: Number(x.at) || Date.now()
      });
      have[x.id] = true; added++;
    });
    write(doc);
    return { ok: true, added: added };
  }

  var api = {
    VERSION: VERSION, KEY: KEY, SECTIONS: SECTIONS, sectionName: sectionName,
    all: all, bySection: bySection, byId: byId, count: count, countOf: countOf,
    add: add, update: update, remove: remove, getBlob: getBlob,
    payload: payload, parseImport: parseImport, previewImport: previewImport, applyImport: applyImport
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqScan = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
