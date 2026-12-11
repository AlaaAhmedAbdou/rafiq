/* رفيق — الفلوس الشخصية (البيانات).
   مساحة مستقلة تمامًا (rafiq.mymoney.v1): دخل شخصي ومصروف شخصي،
   مفيش أي رابط بمصاريف البيت ولا بالأولاد ولا بالعربية.
   كل حاجة على التليفون. */
(function (root) {
  "use strict";

  var KEY = "rafiq.mymoney.v1";
  var VERSION = 1;
  var KINDS = [{ id: "in", name: "دخل" }, { id: "out", name: "مصروف" }];

  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function newId() { return "mm" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function money(v) {
    var x = Number(v);
    if (!Number.isFinite(x) || x < 0) return 0;
    return Math.round(x * 100) / 100;
  }
  function dateKey(d) {
    var x = d instanceof Date ? d : new Date();
    return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate());
  }
  function isKey(k) { return /^\d{4}-\d{2}-\d{2}$/.test(String(k || "")); }
  function monthKey(d) {
    var x = d instanceof Date ? d : new Date();
    return x.getFullYear() + "-" + pad(x.getMonth() + 1);
  }

  var DEFAULT_CATS = ["مرتب", "شغل حر", "مكافأة", "هدية", "أكل", "مواصلات", "شخصي", "تليفون", "تعليم", "صحة", "ترفيه", "أخرى"];

  function read() {
    var doc = null;
    try { doc = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object") doc = { v: VERSION, entries: [], cats: DEFAULT_CATS.slice() };
    if (!Array.isArray(doc.entries)) doc.entries = [];
    if (!Array.isArray(doc.cats) || !doc.cats.length) doc.cats = DEFAULT_CATS.slice();
    doc.v = VERSION;
    doc.entries = doc.entries.map(norm).filter(Boolean);
    return doc;
  }
  function write(doc) {
    try { localStorage.setItem(KEY, JSON.stringify({ v: VERSION, entries: doc.entries, cats: doc.cats })); } catch (e) { /* مش مشكلة */ }
  }
  function norm(e) {
    if (!e || typeof e !== "object") return null;
    var amount = money(e.amount);
    if (!amount) return null;
    var kind = e.kind === "in" ? "in" : "out";
    return {
      id: typeof e.id === "string" && e.id ? e.id.slice(0, 40) : newId(),
      date: isKey(e.date) ? String(e.date) : dateKey(),
      kind: kind,
      amount: amount,
      cat: clean(e.cat, 30) || "أخرى",
      note: clean(e.note, 120),
      createdAt: typeof e.createdAt === "string" ? e.createdAt : new Date().toISOString()
    };
  }

  function cats() { return read().cats.slice(); }
  function addCat(name) {
    var nm = clean(name, 30);
    if (!nm) return null;
    var doc = read();
    if (doc.cats.indexOf(nm) >= 0) return nm;
    doc.cats.push(nm);
    write(doc);
    return nm;
  }
  function entries(month) {
    var list = read().entries.slice();
    if (month) list = list.filter(function (e) { return e.date.slice(0, 7) === month; });
    list.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    return list;
  }
  function add(o) {
    var made = norm({ id: newId(), date: o && o.date, kind: o && o.kind, amount: o && o.amount, cat: o && o.cat, note: o && o.note });
    if (!made) return null;
    var doc = read();
    doc.entries.push(made);
    if (made.cat && doc.cats.indexOf(made.cat) < 0) doc.cats.push(made.cat);
    write(doc);
    return made;
  }
  function remove(id) {
    var doc = read();
    var at = -1;
    for (var i = 0; i < doc.entries.length; i++) if (doc.entries[i].id === id) at = i;
    if (at < 0) return null;
    var gone = doc.entries.splice(at, 1)[0];
    write(doc);
    return { entry: gone, index: at };
  }
  function restore(entry) {
    var made = norm(entry);
    if (!made) return null;
    var doc = read();
    for (var i = 0; i < doc.entries.length; i++) if (doc.entries[i].id === made.id) return doc.entries[i];
    doc.entries.push(made);
    write(doc);
    return made;
  }

  /* ملخص شهر: دخل، مصروف، فاضل — بأرقامك انت بس */
  function summary(now) {
    var mk = monthKey(now || new Date());
    var list = entries(mk);
    var inn = 0, out = 0;
    list.forEach(function (e) { if (e.kind === "in") inn += e.amount; else out += e.amount; });
    return { month: mk, count: list.length, inn: inn, out: out, left: inn - out };
  }
  /* فاضل من أول الشهر لحد النهاردة (لو عايز تشوف إنت واقف فين) */
  function balanceToDate(now) {
    var mk = monthKey(now || new Date());
    var today = dateKey(now || new Date());
    var inn = 0, out = 0;
    entries(mk).forEach(function (e) {
      if (e.date > today) return;
      if (e.kind === "in") inn += e.amount; else out += e.amount;
    });
    return { inn: inn, out: out, left: inn - out };
  }

  function payload() { var doc = read(); return { v: VERSION, data: { entries: doc.entries, cats: doc.cats } }; }
  function count() { var doc = read(); return { entries: doc.entries.length }; }
  function applyImport(data) {
    var out = { ok: true, addEntries: 0 };
    var doc = read();
    var have = {};
    doc.entries.forEach(function (e) { have[e.id] = true; });
    (data && Array.isArray(data.entries) ? data.entries : []).forEach(function (raw) {
      var made = norm(raw);
      if (!made || have[made.id]) return;
      doc.entries.push(made); have[made.id] = true; out.addEntries++;
    });
    (data && Array.isArray(data.cats) ? data.cats : []).forEach(function (c) {
      var nm = clean(c, 30);
      if (nm && doc.cats.indexOf(nm) < 0) doc.cats.push(nm);
    });
    write(doc);
    return out;
  }

  var api = {
    KEY: KEY, VERSION: VERSION, KINDS: KINDS, DEFAULT_CATS: DEFAULT_CATS,
    dateKey: dateKey, monthKey: monthKey, cats: cats, addCat: addCat,
    entries: entries, add: add, remove: remove, restore: restore,
    summary: summary, balanceToDate: balanceToDate,
    payload: payload, count: count, applyImport: applyImport
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqMyMoney = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
