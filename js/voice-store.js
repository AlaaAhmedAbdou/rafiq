/* رفيق — التسجيلات الصوتية (بيانات). كل حاجة على الجهاز: الأسماء والمواعيد في localStorage،
   والصوت نفسه في IndexedDB. مفيش أي رفع ولا خدمة خارجية ولا تحويل صوت لنص. */
(function (root) {
  "use strict";

  var KEY = "rafiq.voice.v1";
  var DB_NAME = "rafiq-voice";
  var DB_STORE = "clips";
  var VERSION = 1;

  var ARF = new Intl.NumberFormat("ar-EG");
  var ARF2 = new Intl.NumberFormat("ar-EG", { minimumIntegerDigits: 2, useGrouping: false });
  function n(v) { return ARF.format(v); }
  function pad(v) { return ARF2.format(Number(v) || 0); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function newId() { return "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  function emptyDoc() { return { version: VERSION, items: [] }; }

  function read() {
    var doc = emptyDoc();
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && Array.isArray(p.items)) {
          doc.items = p.items.filter(function (x) { return x && typeof x.id === "string"; });
        }
      }
    } catch (e) { /* مش مشكلة */ }
    return doc;
  }
  function write(doc) {
    try { localStorage.setItem(KEY, JSON.stringify(doc)); return true; }
    catch (e) { return false; }
  }

  /* ---------- IndexedDB للصوت ---------- */
  var dbPromise = null;
  function db() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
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
    /* لو التخزين ما ردّش في ٨ ثواني منفضلش مستنيين للأبد */
    var guard = new Promise(function (_, reject) {
      setTimeout(function () { reject(new Error("التخزين واخد وقت طويل")); }, 8000);
    });
    dbPromise = Promise.race([dbPromise, guard]).catch(function (e) { dbPromise = null; throw e; });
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
  function putBlob(id, blob) {
    return tx("readwrite", function (store) { store.put(blob, id); return null; }).then(function () { return true; });
  }
  function getBlob(id) {
    return tx("readonly", function (store) { return store.get(id); });
  }
  function delBlob(id) {
    return tx("readwrite", function (store) { store.delete(id); return null; }).then(function () { return true; });
  }

  /* ---------- عمليات ---------- */
  function list() {
    return read().items.slice().sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
  }
  function byId(id) {
    return read().items.filter(function (x) { return x.id === id; })[0] || null;
  }
  function count() { return read().items.length; }
  function totalMs() {
    return read().items.reduce(function (s, x) { return s + (Number(x.ms) || 0); }, 0);
  }
  function defaultName(ms) {
    var d = new Date();
    var hh = d.getHours(), mm = d.getMinutes();
    var ampm = hh < 12 ? "ص" : "م";
    var h12 = hh % 12 === 0 ? 12 : hh % 12;
    return "تسجيل " + n(d.getDate()) + "/" + n(d.getMonth() + 1) + " · " + n(h12) + ":" + pad(mm) + " " + ampm;
  }
  function add(blob, ms, name) {
    if (!blob) return Promise.reject(new Error("مفيش تسجيل"));
    var id = newId();
    var item = {
      id: id,
      name: clean(name, 60) || defaultName(ms),
      ms: Math.max(0, Math.round(Number(ms) || 0)),
      bytes: blob.size || 0,
      mime: clean(blob.type, 40) || "audio/webm",
      at: Date.now(),
      noteId: null
    };
    return putBlob(id, blob).then(function () {
      var doc = read();
      doc.items.push(item);
      if (!write(doc)) {
        return delBlob(id).then(function () { throw new Error("مساحة الجهاز مليانة"); });
      }
      return item;
    });
  }
  function rename(id, name) {
    var doc = read(), hit = null;
    doc.items = doc.items.map(function (x) {
      if (x.id !== id) return x;
      hit = Object.assign({}, x, { name: clean(name, 60) || x.name });
      return hit;
    });
    write(doc);
    return hit;
  }
  function setNote(id, noteId) {
    var doc = read(), hit = null;
    doc.items = doc.items.map(function (x) {
      if (x.id !== id) return x;
      hit = Object.assign({}, x, { noteId: noteId || null });
      return hit;
    });
    write(doc);
    return hit;
  }
  function remove(id) {
    var doc = read();
    doc.items = doc.items.filter(function (x) { return x.id !== id; });
    write(doc);
    return delBlob(id).catch(function () { return false; }).then(function () { return true; });
  }

  /* نسخة احتياطية: الأسماء والمواعيد بس (الصوت نفسه بيفضل على الجهاز) */
  function payload() {
    return { app: "rafiq", kind: "backup", part: "voice", version: VERSION, exportedAt: new Date().toISOString(), data: { items: read().items } };
  }
  function parseImport(text) {
    var obj = null;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: "الملف مش مقروء." }; }
    if (!obj || !obj.data || !Array.isArray(obj.data.items)) return { ok: false, error: "الملف مفيهوش تسجيلات." };
    return { ok: true, payload: obj };
  }
  function previewImport(p) {
    var have = {};
    read().items.forEach(function (x) { have[x.id] = true; });
    var add = (p.data.items || []).filter(function (x) { return x && !have[x.id]; }).length;
    return { add: add, total: (p.data.items || []).length };
  }
  function applyImport(p) {
    var doc = read(), have = {}, added = 0;
    doc.items.forEach(function (x) { have[x.id] = true; });
    (p.data.items || []).forEach(function (x) {
      if (!x || !x.id || have[x.id]) return;
      doc.items.push({ id: x.id, name: clean(x.name, 60) || "تسجيل", ms: Number(x.ms) || 0, bytes: Number(x.bytes) || 0, mime: clean(x.mime, 40) || "audio/webm", at: Number(x.at) || Date.now(), noteId: x.noteId || null });
      have[x.id] = true; added++;
    });
    write(doc);
    return { ok: true, added: added };
  }

  var api = {
    VERSION: VERSION, KEY: KEY, list: list, byId: byId, count: count, totalMs: totalMs,
    add: add, rename: rename, remove: remove, setNote: setNote,
    getBlob: getBlob, defaultName: defaultName,
    payload: payload, parseImport: parseImport, previewImport: previewImport, applyImport: applyImport
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqVoice = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
