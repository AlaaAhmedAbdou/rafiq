/* رفيق — قسم «العمل» (البيانات).
   مساحة مستقلة (rafiq.work.v1): بنود شغل بس، كل بند ليه جهة/شخص وحالة
   (مفتوح / مستني رد / خلص) ونوع (مهمة، متابعة، اجتماع) ولينك مرجع اختياري.
   مفصول عن مهام البيت ومصاريفه: مفيش رقم بيتنقل بينهم.
   كل حاجة على التليفون: مفيش إرسال ولا مشاركة تلقائية. */
(function (root) {
  "use strict";

  var KEY = "rafiq.work.v1";
  var VERSION = 1;
  var KINDS = [
    { id: "task", name: "مهمة شغل" },
    { id: "follow", name: "متابعة" },
    { id: "meeting", name: "اجتماع / مكالمة" }
  ];
  var STATUS = [
    { id: "open", name: "مفتوح" },
    { id: "waiting", name: "مستني رد" },
    { id: "done", name: "خلص" }
  ];

  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function newId() { return "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  function dateKey(d) {
    var x = d instanceof Date ? d : new Date();
    return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate());
  }
  function isKey(k) { return /^\d{4}-\d{2}-\d{2}$/.test(String(k || "")); }
  function parseKey(k) {
    var p = String(k || "").split("-");
    if (p.length !== 3) return new Date();
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function daysBetween(a, b) { return Math.round((parseKey(a) - parseKey(b)) / 86400000); }

  function kindName(id) {
    for (var i = 0; i < KINDS.length; i++) if (KINDS[i].id === id) return KINDS[i].name;
    return KINDS[0].name;
  }
  function statusName(id) {
    for (var i = 0; i < STATUS.length; i++) if (STATUS[i].id === id) return STATUS[i].name;
    return STATUS[0].name;
  }

  /* ---------- تخزين ---------- */
  function read() {
    var doc = null;
    try { doc = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object" || !Array.isArray(doc.items)) doc = { v: VERSION, items: [] };
    doc.v = VERSION;
    doc.items = doc.items.map(norm).filter(Boolean);
    return doc;
  }
  function write(doc) {
    try { localStorage.setItem(KEY, JSON.stringify({ v: VERSION, items: doc.items })); } catch (e) { /* مش مشكلة */ }
  }
  function norm(it) {
    if (!it || typeof it !== "object") return null;
    var text = clean(it.text, 200);
    if (!text) return null;
    var kind = it.kind === "follow" || it.kind === "meeting" ? it.kind : "task";
    var status = it.status === "waiting" || it.status === "done" ? it.status : "open";
    return {
      id: typeof it.id === "string" && it.id ? it.id.slice(0, 40) : newId(),
      text: text,
      kind: kind,
      who: clean(it.who, 40),
      status: status,
      due: isKey(it.due) ? String(it.due) : "",
      ref: clean(it.ref, 300),
      createdAt: typeof it.createdAt === "string" ? it.createdAt : new Date().toISOString(),
      doneAt: typeof it.doneAt === "string" && it.doneAt ? it.doneAt : null
    };
  }

  /* ---------- قراءة ---------- */
  function items(kind) {
    var list = read().items.slice();
    if (kind) list = list.filter(function (x) { return kind === "follow" ? x.kind === "follow" : x.kind !== "follow"; });
    list.sort(function (a, b) {
      if (a.status === "done" && b.status !== "done") return 1;
      if (b.status === "done" && a.status !== "done") return -1;
      var ad = a.due || "9999-99-99", bd = b.due || "9999-99-99";
      if (ad !== bd) return ad < bd ? -1 : 1;
      return a.createdAt < b.createdAt ? 1 : -1;
    });
    return list;
  }
  function byId(id) {
    var list = read().items;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  /* ---------- كتابة ---------- */
  function add(o) {
    o = o || {};
    var text = clean(o.text, 200);
    if (!text) return null;
    var doc = read();
    var made = norm({
      id: newId(), text: text, kind: o.kind, who: o.who, status: o.status,
      due: o.due, ref: o.ref, createdAt: new Date().toISOString()
    });
    if (!made) return null;
    doc.items.push(made);
    write(doc);
    return made;
  }
  function update(id, patch) {
    var doc = read();
    var it = null;
    for (var i = 0; i < doc.items.length; i++) if (doc.items[i].id === id) it = doc.items[i];
    if (!it) return null;
    var merged = norm({
      id: it.id, text: patch && patch.text != null ? patch.text : it.text,
      kind: patch && patch.kind ? patch.kind : it.kind,
      who: patch && patch.who != null ? patch.who : it.who,
      status: patch && patch.status ? patch.status : it.status,
      due: patch && patch.due != null ? patch.due : it.due,
      ref: patch && patch.ref != null ? patch.ref : it.ref,
      createdAt: it.createdAt, doneAt: it.doneAt
    });
    if (!merged) return null;
    write({ v: VERSION, items: doc.items.map(function (x) { return x.id === id ? merged : x; }) });
    return merged;
  }
  function setStatus(id, status) {
    var it = byId(id);
    if (!it) return null;
    var st = status === "waiting" || status === "done" ? status : "open";
    var doc = read();
    doc.items = doc.items.map(function (x) {
      if (x.id !== id) return x;
      x.status = st;
      x.doneAt = st === "done" ? new Date().toISOString() : null;
      return x;
    });
    write(doc);
    return byId(id);
  }
  /* دورة الحالة عند الضغط: مفتوح ← مستني رد ← خلص ← مفتوح */
  function cycle(id) {
    var it = byId(id);
    if (!it) return null;
    return setStatus(id, it.status === "open" ? "waiting" : it.status === "waiting" ? "done" : "open");
  }
  function remove(id) {
    var doc = read();
    var before = doc.items.length;
    doc.items = doc.items.filter(function (x) { return x.id !== id; });
    if (doc.items.length === before) return false;
    write(doc);
    return true;
  }
  function restore(item) {
    var made = norm(item);
    if (!made) return null;
    var doc = read();
    for (var i = 0; i < doc.items.length; i++) if (doc.items[i].id === made.id) return doc.items[i];
    doc.items.push(made);
    write(doc);
    return made;
  }

  /* ---------- ملخص ---------- */
  function summary(now) {
    var today = dateKey(now || new Date());
    var list = read().items;
    var out = { total: list.length, open: 0, waiting: 0, done: 0, doneWeek: 0, soon: 0, late: 0, tasks: 0, follows: 0 };
    var weekAgo = new Date((now instanceof Date ? now : new Date()).getTime() - 6 * 86400000);
    var weekKey = dateKey(weekAgo);
    list.forEach(function (x) {
      if (x.kind === "follow") out.follows++; else out.tasks++;
      if (x.status === "done") {
        out.done++;
        if (x.doneAt && dateKey(new Date(x.doneAt)) >= weekKey) out.doneWeek++;
        return;
      }
      if (x.status === "waiting") out.waiting++; else out.open++;
      if (x.due) {
        var d = daysBetween(x.due, today);
        if (d < 0) out.late++;
        else if (d <= 3) out.soon++;
      }
    });
    out.active = out.open + out.waiting;
    return out;
  }

  /* ---------- النسخة الاحتياطية ---------- */
  function payload() { return { v: VERSION, data: { items: read().items } }; }
  function count() {
    var list = read().items;
    return { total: list.length, open: list.filter(function (x) { return x.status !== "done"; }).length };
  }
  function applyImport(data) {
    var out = { ok: true, addItems: 0 };
    var src = data && Array.isArray(data.items) ? data.items : [];
    var doc = read();
    var have = {};
    doc.items.forEach(function (x) { have[x.id] = true; });
    src.forEach(function (raw) {
      var made = norm(raw);
      if (!made || have[made.id]) return;
      doc.items.push(made);
      have[made.id] = true;
      out.addItems++;
    });
    write(doc);
    return out;
  }

  var api = {
    KEY: KEY, VERSION: VERSION, KINDS: KINDS, STATUS: STATUS,
    dateKey: dateKey, kindName: kindName, statusName: statusName,
    items: items, byId: byId, add: add, update: update, setStatus: setStatus, cycle: cycle,
    remove: remove, restore: restore, summary: summary,
    payload: payload, count: count, applyImport: applyImport
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqWork = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
