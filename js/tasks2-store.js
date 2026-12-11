/* رفيق — تاسكاتي: مهام بقوايم وتواريخ وأولوية وتكرار وتذكير (بيانات).
   مستند واحد معزول لصاحب التطبيق في مفتاحه لوحده، ومفيش أي إرسال خارجي. */
(function (root) {
  "use strict";

  var VERSION = 1;
  var KEY = "rafiq.mytasks.v1";
  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function dateKey(d) { var x = d instanceof Date ? d : new Date(); return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()); }
  function parseKey(k) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(k || "")); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null; }
  function iso(v, fallback) { return v && !isNaN(new Date(v).getTime()) ? new Date(v).toISOString() : (fallback || null); }

  /* النهاردة بيبدأ ٤ الصبح زي باقي التطبيق (قابل للتغيير من الإعدادات) */
  function todayKey() {
    var st = root.RafiqStore;
    try { if (st && st.dayKey) return st.dayKey(new Date()); } catch (e) { /* مش مشكلة */ }
    return dateKey(new Date());
  }
  function shiftKey(key, days) {
    var d = parseKey(key) || new Date();
    d.setDate(d.getDate() + days);
    return dateKey(d);
  }

  var PRIORITIES = [
    { v: 1, name: "عادي" },
    { v: 2, name: "مهم" },
    { v: 3, name: "مهم جدًا" }
  ];
  var REPEATS = [
    { v: "none", name: "مرة واحدة" },
    { v: "daily", name: "كل يوم" },
    { v: "weekdays", name: "أيام الشغل" },
    { v: "weekly", name: "كل أسبوع" },
    { v: "monthly", name: "كل شهر" }
  ];
  /* التذكير بالدقايق قبل الموعد: 0 = وقت الموعد نفسه */
  var REMINDS = [
    { v: 0, name: "وقت الموعد" },
    { v: 10, name: "قبل ١٠ دقايق" },
    { v: 30, name: "قبل نص ساعة" },
    { v: 60, name: "قبل ساعة" },
    { v: 1440, name: "قبل يوم" }
  ];

  function defList() { return [{ id: "inbox", name: "عام" }]; }

  function normList(x) {
    if (!x || typeof x !== "object") return null;
    var name = clean(x.name, 24);
    if (!name) return null;
    return { id: typeof x.id === "string" && x.id ? x.id.slice(0, 30) : newId("l"), name: name };
  }
  function normTask(x) {
    if (!x || typeof x !== "object") return null;
    var text = clean(x.text, 140);
    if (!text) return null;
    var due = parseKey(x.due) ? String(x.due) : null;
    var time = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(x.time || "")) ? String(x.time) : null;
    var pr = Number(x.priority);
    var rep = REPEATS.filter(function (r) { return r.v === x.repeat; })[0] ? x.repeat : "none";
    var rem = null;
    if (time && x.remind !== null && x.remind !== undefined && x.remind !== "") {
      var rv = Number(x.remind);
      if (REMINDS.filter(function (r) { return r.v === rv; })[0]) rem = rv;
    }
    var who = null;
    if (x.who && typeof x.who === "object" && x.who.id) {
      var wt = x.who.type === "kid" ? "kid" : (x.who.type === "family" ? "family" : "me");
      who = { type: wt, id: clean(x.who.id, 40), name: clean(x.who.name, 60) || "شخص" };
    }
    return {
      id: typeof x.id === "string" && x.id ? x.id.slice(0, 30) : newId("t"),
      who: who,
      text: text,
      note: clean(x.note, 300),
      listId: clean(x.listId, 30) || "inbox",
      due: due,
      time: due ? time : null,
      priority: PRIORITIES.filter(function (p) { return p.v === pr; })[0] ? pr : 0,
      repeat: rep,
      remind: rem,
      done: !!x.done,
      doneAt: x.done ? iso(x.doneAt, new Date().toISOString()) : null,
      createdAt: iso(x.createdAt, new Date().toISOString()),
      remindedAt: iso(x.remindedAt, null)
    };
  }

  function read() {
    var doc = null;
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) doc = JSON.parse(raw);
    } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object") doc = {};
    var lists = (Array.isArray(doc.lists) ? doc.lists : []).map(normList).filter(Boolean).slice(0, 30);
    if (!lists.length) lists = defList();
    if (!lists.filter(function (l) { return l.id === "inbox"; }).length) lists.unshift({ id: "inbox", name: "عام" });
    var ids = {};
    lists.forEach(function (l) { ids[l.id] = true; });
    var tasks = (Array.isArray(doc.tasks) ? doc.tasks : []).map(normTask).filter(Boolean).slice(0, 1000);
    tasks.forEach(function (t) { if (!ids[t.listId]) t.listId = "inbox"; });
    return { version: VERSION, lists: lists, tasks: tasks };
  }
  function write(doc) {
    doc.version = VERSION;
    try { localStorage.setItem(KEY, JSON.stringify(doc)); return true; }
    catch (e) { return false; }
  }

  /* ---------- القوايم ---------- */
  function lists() { return read().lists; }
  function addList(name) {
    var nm = clean(name, 24);
    if (!nm) return null;
    var doc = read();
    var found = doc.lists.filter(function (l) { return l.name === nm; })[0];
    if (found) return found;
    if (doc.lists.length >= 30) return null;
    var made = { id: newId("l"), name: nm };
    doc.lists.push(made);
    return write(doc) ? made : null;
  }
  function renameList(id, name) {
    var nm = clean(name, 24);
    if (!nm || id === "inbox") return false;
    var doc = read();
    var hit = doc.lists.filter(function (l) { return l.id === id; })[0];
    if (!hit) return false;
    hit.name = nm;
    return write(doc);
  }
  function removeList(id) {
    if (id === "inbox") return false;
    var doc = read();
    var before = doc.lists.length;
    doc.lists = doc.lists.filter(function (l) { return l.id !== id; });
    if (doc.lists.length === before) return false;
    doc.tasks.forEach(function (t) { if (t.listId === id) t.listId = "inbox"; });
    return write(doc);
  }
  function listName(id) {
    var hit = lists().filter(function (l) { return l.id === id; })[0];
    return hit ? hit.name : "عام";
  }

  /* ---------- المهام ---------- */
  function add(text, patch) {
    var p = patch || {};
    var doc = read();
    var made = normTask(Object.assign({}, p, { text: text, done: false, createdAt: new Date().toISOString() }));
    if (!made) return null;
    var ids = {};
    doc.lists.forEach(function (l) { ids[l.id] = true; });
    if (!ids[made.listId]) made.listId = "inbox";
    doc.tasks.unshift(made);
    return write(doc) ? made : null;
  }
  function update(id, patch) {
    var doc = read();
    var hit = null;
    doc.tasks.forEach(function (t) { if (t.id === id) hit = t; });
    if (!hit) return null;
    var merged = normTask(Object.assign({}, hit, patch || {}));
    if (!merged) return null;
    merged.id = hit.id;
    merged.createdAt = hit.createdAt;
    var ids2 = {};
    doc.lists.forEach(function (l) { ids2[l.id] = true; });
    if (!ids2[merged.listId]) merged.listId = "inbox";
    var at = doc.tasks.indexOf(hit);
    doc.tasks[at] = merged;
    return write(doc) ? merged : null;
  }
  function nextDue(due, repeat) {
    var base = parseKey(due) || parseKey(todayKey());
    var d = new Date(base.getTime());
    if (repeat === "daily") d.setDate(d.getDate() + 1);
    else if (repeat === "weekdays") {
      do { d.setDate(d.getDate() + 1); } while (d.getDay() === 5 || d.getDay() === 6);
    } else if (repeat === "weekly") d.setDate(d.getDate() + 7);
    else if (repeat === "monthly") {
      var day = d.getDate();
      d.setDate(1);
      d.setMonth(d.getMonth() + 1);
      var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      d.setDate(Math.min(day, last));
    } else return null;
    return dateKey(d);
  }
  /* علّم عليها: لو متكررة بتتولد نسخة جديدة بالتاريخ اللي بعده */
  function toggle(id) {
    var doc = read();
    var hit = null;
    doc.tasks.forEach(function (t) { if (t.id === id) hit = t; });
    if (!hit) return null;
    var wasDone = hit.done;
    hit.done = !wasDone;
    hit.doneAt = hit.done ? new Date().toISOString() : null;
    if (hit.done) hit.remindedAt = null;
    var made = null;
    if (hit.done && !wasDone && hit.repeat !== "none" && hit.due) {
      var nd = nextDue(hit.due, hit.repeat);
      if (nd) {
        made = normTask(Object.assign({}, hit, {
          id: newId("t"), due: nd, done: false, doneAt: null, remindedAt: null, createdAt: new Date().toISOString()
        }));
        if (made) doc.tasks.unshift(made);
      }
    }
    write(doc);
    return { task: hit, next: made };
  }
  function remove(id) {
    var doc = read();
    var at = -1;
    doc.tasks.forEach(function (t, i) { if (t.id === id) at = i; });
    if (at < 0) return null;
    var gone = doc.tasks.splice(at, 1)[0];
    write(doc);
    return { task: gone, index: at };
  }
  function restore(task, index) {
    if (!task) return false;
    var doc = read();
    var cleanTask = normTask(task);
    if (!cleanTask) return false;
    var at = Math.max(0, Math.min(Number(index) || 0, doc.tasks.length));
    doc.tasks.splice(at, 0, cleanTask);
    return write(doc);
  }

  /* تأجيل سريع */
  function snooze(id, kind) {
    var doc = read();
    var hit = null;
    doc.tasks.forEach(function (t) { if (t.id === id) hit = t; });
    if (!hit) return null;
    var tk = todayKey();
    if (kind === "hour") {
      var now = new Date();
      now.setHours(now.getHours() + 1, 0, 0, 0);
      hit.due = dateKey(now);
      hit.time = pad(now.getHours()) + ":" + pad(now.getMinutes());
    } else if (kind === "evening") {
      hit.due = tk;
      hit.time = "21:00";
    } else if (kind === "tomorrow") {
      hit.due = shiftKey(tk, 1);
      hit.time = hit.time || "09:00";
    } else if (kind === "week") {
      hit.due = shiftKey(tk, 7);
      hit.time = hit.time || "09:00";
    } else return null;
    hit.done = false;
    hit.doneAt = null;
    hit.remindedAt = null;
    var out = normTask(hit);
    if (!out) return null;
    out.id = hit.id;
    out.createdAt = hit.createdAt;
    var at = doc.tasks.indexOf(hit);
    doc.tasks[at] = out;
    return write(doc) ? out : null;
  }

  /* ---------- العرض ---------- */
  function sortOpen(a, b) {
    if (!!a.done !== !!b.done) return a.done ? 1 : -1;
    var ad = a.due || "9999-99-99", bd = b.due || "9999-99-99";
    if (ad !== bd) return ad < bd ? -1 : 1;
    var at = a.time || "99:99", bt = b.time || "99:99";
    if (at !== bt) return at < bt ? -1 : 1;
    if (a.priority !== b.priority) return b.priority - a.priority;
    return a.createdAt < b.createdAt ? -1 : 1;
  }
  function view(name, opts) {
    var o = opts || {};
    var tk = todayKey();
    var doc = read();
    var list = doc.tasks.slice();
    if (o.list && o.list !== "all") list = list.filter(function (t) { return t.listId === o.list; });
    if (o.q) {
      var q = clean(o.q, 60).toLowerCase();
      list = list.filter(function (t) { return (t.text + " " + t.note).toLowerCase().indexOf(q) >= 0; });
    }
    if (name === "today") list = list.filter(function (t) { return !t.done && t.due && t.due <= tk; });
    else if (name === "upcoming") list = list.filter(function (t) { return !t.done && (!t.due || t.due > tk); });
    else if (name === "done") list = list.filter(function (t) { return t.done; });
    else list = list.filter(function (t) { return !t.done; });
    return list.sort(sortOpen);
  }
  function counts() {
    var tk = todayKey();
    var doc = read();
    var out = { today: 0, overdue: 0, upcoming: 0, open: 0, done: 0, lists: doc.lists.length };
    doc.tasks.forEach(function (t) {
      if (t.done) { out.done++; return; }
      out.open++;
      if (t.due && t.due < tk) { out.overdue++; out.today++; }
      else if (t.due && t.due === tk) out.today++;
      else out.upcoming++;
    });
    return out;
  }
  function byId(id) {
    return read().tasks.filter(function (t) { return t.id === id; })[0] || null;
  }

  /* ---------- التذكير (جوه التطبيق بس، من غير أي إرسال) ---------- */
  function dueAt(task) {
    if (!task || !task.due || !task.time) return null;
    var d = parseKey(task.due);
    if (!d) return null;
    var hm = String(task.time).split(":");
    d.setHours(Number(hm[0]) || 0, Number(hm[1]) || 0, 0, 0);
    return d;
  }
  function dueSoon(now) {
    var t0 = now instanceof Date ? now : new Date();
    var out = [];
    read().tasks.forEach(function (t) {
      if (t.done || t.remind === null || t.remind === undefined || t.remindedAt) return;
      var at = dueAt(t);
      if (!at) return;
      var when = new Date(at.getTime() - Number(t.remind) * 60000);
      if (t0.getTime() >= when.getTime() && t0.getTime() - at.getTime() < 3 * 3600 * 1000) out.push(t);
    });
    return out;
  }
  function markReminded(id) {
    var doc = read();
    var hit = null;
    doc.tasks.forEach(function (t) { if (t.id === id) hit = t; });
    if (!hit) return false;
    hit.remindedAt = new Date().toISOString();
    return write(doc);
  }

  /* ---------- التصدير والاسترجاع ---------- */
  function payload() {
    var doc = read();
    return {
      app: "rafiq",
      kind: "ptasks",
      part: "ptasks",
      version: VERSION,
      exportedAt: new Date().toISOString(),
      data: { lists: doc.lists, tasks: doc.tasks }
    };
  }
  function fileName() {
    var d = new Date();
    return "rafiq-تاسكاتي-" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".json";
  }
  function parseImport(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: "الملف مش ملف JSON صالح." }; }
    if (!obj || typeof obj !== "object") return { ok: false, error: "الملف فاضي أو مش مقروء." };
    if (obj.app !== "rafiq") return { ok: false, error: "الملف ده مش من رفيق." };
    if (obj.part !== "ptasks" && obj.kind !== "ptasks") return { ok: false, error: "الملف ده مش ملف تاسكات." };
    if (Number(obj.version) > VERSION) return { ok: false, error: "الملف من نسخة أحدث من التطبيق." };
    var data = obj.data || {};
    var tasks = (Array.isArray(data.tasks) ? data.tasks : []).map(normTask).filter(Boolean);
    var lists = (Array.isArray(data.lists) ? data.lists : []).map(normList).filter(Boolean);
    if (!tasks.length) return { ok: false, error: "الملف مفيهوش أي تاسك." };
    return { ok: true, payload: { tasks: tasks, lists: lists } };
  }
  function previewImport(p) {
    var have = {};
    read().tasks.forEach(function (t) { have[t.id] = true; });
    var add = 0;
    (p.tasks || []).forEach(function (t) { if (!have[t.id]) add++; });
    return { addTasks: add, addLists: (p.lists || []).length, total: (p.tasks || []).length };
  }
  function applyImport(p) {
    var doc = read();
    var haveL = {}, haveT = {};
    doc.lists.forEach(function (l) { haveL[l.name] = true; });
    (p.lists || []).forEach(function (l) {
      if (!haveL[l.name] && doc.lists.length < 30) { doc.lists.push({ id: l.id, name: l.name }); haveL[l.name] = true; }
    });
    var ids = {};
    doc.lists.forEach(function (l) { ids[l.id] = true; });
    doc.tasks.forEach(function (t) { haveT[t.id] = true; });
    var added = 0;
    (p.tasks || []).forEach(function (t) {
      if (haveT[t.id]) return;
      var copy = Object.assign({}, t);
      if (!ids[copy.listId]) copy.listId = "inbox";
      doc.tasks.push(copy);
      haveT[t.id] = true;
      added++;
    });
    write(doc);
    return { ok: true, added: added };
  }

  var api = {
    VERSION: VERSION, PRIORITIES: PRIORITIES, REPEATS: REPEATS, REMINDS: REMINDS,
    dateKey: dateKey, todayKey: todayKey, shiftKey: shiftKey,
    lists: lists, addList: addList, renameList: renameList, removeList: removeList, listName: listName,
    all: function () { return read().tasks; }, view: view, counts: counts, byId: byId,
    add: add, update: update, toggle: toggle, remove: remove, restore: restore, snooze: snooze,
    nextDue: nextDue, dueAt: dueAt, dueSoon: dueSoon, markReminded: markReminded,
    payload: payload, fileName: fileName, parseImport: parseImport, previewImport: previewImport, applyImport: applyImport
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqTasks = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
