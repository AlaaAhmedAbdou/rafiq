/* رفيق — الأهل وصلة الرحم (البيانات).
   مساحة مستقلة تمامًا (rafiq.family.v1): قايمة الأقارب، سجل الزيارات والمكالمات،
   تذكير صلة الرحم، والمناسبات (أعياد ميلاد وذكريات).
   كل حاجة على التليفون: مفيش إرسال ولا مشاركة تلقائية، والملف بينزل بس لما صاحب التليفون يدوس. */
(function (root) {
  "use strict";

  var KEY = "rafiq.family.v1";
  var VERSION = 1;

  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  var RELATIONS = {
    father: "أب",
    mother: "أم",
    brother: "أخ",
    sister: "أخت",
    uncle_p: "عم",
    uncle_m: "خال",
    aunt_p: "عمة",
    aunt_m: "خالة",
    grandpa: "جد",
    grandma: "جدة",
    other: "غير كده"
  };

  var CADENCES = [
    { days: 0, label: "من غير تذكير" },
    { days: 7, label: "كل أسبوع" },
    { days: 14, label: "كل أسبوعين" },
    { days: 30, label: "كل شهر" },
    { days: 60, label: "كل شهرين" },
    { days: 90, label: "كل ٣ شهور" }
  ];
  var CADENCE_DAYS = { 0: 1, 7: 1, 14: 1, 30: 1, 60: 1, 90: 1 };
  var SOON_DAYS = 7;

  /* ---------- تخزين ---------- */
  function read() {
    var doc = null;
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) doc = JSON.parse(raw);
    } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object") doc = {};
    if (Number(doc.version) !== VERSION) doc.version = VERSION;
    if (!Array.isArray(doc.people)) doc.people = [];
    if (!Array.isArray(doc.log)) doc.log = [];
    doc.people = doc.people.map(normPerson).filter(Boolean);
    doc.log = doc.log.map(normLog).filter(Boolean);
    doc.defaultCadence = CADENCE_DAYS[Number(doc.defaultCadence)] ? Number(doc.defaultCadence) : 30;
    return doc;
  }
  function write(doc) {
    try { localStorage.setItem(KEY, JSON.stringify(doc)); return true; }
    catch (e) { return false; }
  }
  function save(doc) { doc.version = VERSION; return write(doc); }

  /* ---------- تواريخ ---------- */
  function dateKey(d) {
    var x = d instanceof Date ? d : new Date();
    return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate());
  }
  function parseKey(k) {
    var p = String(k || "").split("-");
    if (p.length !== 3) return new Date();
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function isKey(k) { return /^\d{4}-\d{2}-\d{2}$/.test(String(k || "")); }
  function daysBetween(a, b) { return Math.round((parseKey(a) - parseKey(b)) / 86400000); }

  /* ---------- القريب ---------- */
  function normMD(o) {
    o = o && typeof o === "object" ? o : {};
    var m = Number(o.m), d = Number(o.d), y = Number(o.y);
    if (!(m >= 1 && m <= 12)) return { m: 0, d: 0, y: 0 };
    if (!(d >= 1 && d <= 31)) return { m: 0, d: 0, y: 0 };
    return {
      m: m,
      d: d,
      y: Number.isFinite(y) && y > 1900 && y < 2200 ? Math.round(y) : 0
    };
  }
  function normPerson(p) {
    if (!p || typeof p !== "object") return null;
    var name = clean(p.name, 40);
    if (!name) return null;
    return {
      id: typeof p.id === "string" && p.id ? p.id.slice(0, 40) : newId("p"),
      name: name,
      relation: RELATIONS[p.relation] ? p.relation : "other",
      phone: clean(p.phone, 20),
      note: clean(p.note, 160),
      cadence: CADENCE_DAYS[Number(p.cadence)] ? Number(p.cadence) : 0,
      birth: normMD(p.birth),
      anniv: normMD(p.anniv)
    };
  }
  function people() { return read().people; }
  function personById(id) {
    var list = people();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function addPerson(o) {
    var p = normPerson(o);
    if (!p) return null;
    var doc = read();
    if (!p.cadence) p.cadence = doc.defaultCadence;
    doc.people.push(p);
    if (!save(doc)) return null;
    return p;
  }
  function updatePerson(id, patch) {
    var doc = read();
    for (var i = 0; i < doc.people.length; i++) {
      if (doc.people[i].id !== id) continue;
      var merged = normPerson(Object.assign({}, doc.people[i], patch || {}, { id: id }));
      if (!merged) return null;
      doc.people[i] = merged;
      save(doc);
      return merged;
    }
    return null;
  }
  /* مسح قريب بيمسح سجل تواصله معاه، والتراجع بيرجّع الاتنين */
  function removePerson(id) {
    var doc = read();
    for (var i = 0; i < doc.people.length; i++) {
      if (doc.people[i].id !== id) continue;
      var gone = doc.people.splice(i, 1)[0];
      var log = [];
      doc.log = doc.log.filter(function (e) {
        if (e.personId === id) { log.push(e); return false; }
        return true;
      });
      save(doc);
      return { person: gone, index: i, log: log };
    }
    return null;
  }
  function restorePerson(person, index, log) {
    var p = normPerson(person);
    if (!p) return null;
    var doc = read();
    var at = Math.max(0, Math.min(Number(index) || 0, doc.people.length));
    doc.people.splice(at, 0, p);
    (Array.isArray(log) ? log : []).forEach(function (e) {
      var norm = normLog(e);
      if (norm && norm.personId === p.id) doc.log.push(norm);
    });
    save(doc);
    return p;
  }
  function defaultCadence() { return read().defaultCadence; }
  function setDefaultCadence(days) {
    var doc = read();
    var v = Number(days);
    if (!CADENCE_DAYS[v]) return null;
    doc.defaultCadence = v;
    save(doc);
    return v;
  }

  /* ---------- سجل التواصل ---------- */
  function normLog(e) {
    if (!e || typeof e !== "object") return null;
    if (!e.personId) return null;
    var kind = e.kind === "call" ? "call" : "visit";
    return {
      id: typeof e.id === "string" && e.id ? e.id.slice(0, 40) : newId("l"),
      personId: String(e.personId).slice(0, 40),
      kind: kind,
      date: isKey(e.date) ? String(e.date) : dateKey(new Date()),
      note: clean(e.note, 120)
    };
  }
  function log(personId) {
    var list = read().log.slice().sort(function (a, b) {
      var c = String(b.date).localeCompare(String(a.date));
      if (c !== 0) return c;
      return String(b.id).localeCompare(String(a.id));
    });
    if (!personId) return list;
    return list.filter(function (e) { return e.personId === personId; });
  }
  function addLog(personId, kind, date, note) {
    if (!personById(personId)) return null;
    var e = normLog({ personId: personId, kind: kind, date: date, note: note });
    if (!e) return null;
    var doc = read();
    doc.log.push(e);
    if (!save(doc)) return null;
    return e;
  }
  function removeLog(id) {
    var doc = read();
    for (var i = 0; i < doc.log.length; i++) {
      if (doc.log[i].id !== id) continue;
      var gone = doc.log.splice(i, 1)[0];
      save(doc);
      return { entry: gone, index: i };
    }
    return null;
  }
  function restoreLog(entry, index) {
    var e = normLog(entry);
    if (!e) return null;
    var doc = read();
    var at = Math.max(0, Math.min(Number(index) || 0, doc.log.length));
    doc.log.splice(at, 0, e);
    save(doc);
    return e;
  }

  /* ---------- صلة الرحم: مين فات عليه ومين قريب ---------- */
  function contactStatus(person, today) {
    var d = today instanceof Date ? today : new Date();
    var todayKey = dateKey(d);
    var entries = log(person.id);
    var lastVisit = "", lastCall = "", last = "";
    entries.forEach(function (e) {
      if (e.kind === "visit" && (!lastVisit || e.date > lastVisit)) lastVisit = e.date;
      if (e.kind === "call" && (!lastCall || e.date > lastCall)) lastCall = e.date;
      if (!last || e.date > last) last = e.date;
    });
    var st = { lastVisit: lastVisit, lastCall: lastCall, last: last, daysSince: null, left: null, over: 0, state: "off" };
    if (!person.cadence) { st.state = "off"; return st; }
    if (!last) { st.state = "none"; return st; }
    var since = daysBetween(todayKey, last);
    if (since < 0) since = 0;
    st.daysSince = since;
    if (since > person.cadence) {
      st.state = "late";
      st.over = since - person.cadence;
      return st;
    }
    st.left = person.cadence - since;
    st.state = st.left <= SOON_DAYS ? "soon" : "ok";
    return st;
  }
  function peopleStatus(today) {
    return people().map(function (p) {
      return { person: p, status: contactStatus(p, today) };
    }).sort(function (a, b) {
      var order = { late: 0, soon: 1, none: 2, ok: 3, off: 4 };
      var ra = order[a.status.state] === undefined ? 9 : order[a.status.state];
      var rb = order[b.status.state] === undefined ? 9 : order[b.status.state];
      if (ra !== rb) return ra - rb;
      if (a.status.state === "late" && b.status.state === "late") return b.status.over - a.status.over;
      return String(a.person.name).localeCompare(String(b.person.name));
    });
  }
  function summary(today) {
    var rows = peopleStatus(today);
    var out = { total: rows.length, late: 0, soon: 0, none: 0, ok: 0, off: 0 };
    rows.forEach(function (r) { if (out[r.status.state] !== undefined) out[r.status.state]++; });
    return out;
  }

  /* ---------- المناسبات ---------- */
  function occFor(part, year, person) {
    if (!part || !part.m || !part.d) return null;
    var age = part.y ? year - part.y : 0;
    return { m: part.m, d: part.d, age: age > 0 && age < 130 ? age : 0 };
  }
  /* كل المناسبات اللي بتحل في يوم معيّن (نفس الشهر واليوم) */
  function occasionsOn(key) {
    if (!isKey(key)) return [];
    var d = parseKey(key);
    var m = d.getMonth() + 1, day = d.getDate(), year = d.getFullYear();
    var out = [];
    people().forEach(function (p) {
      var b = occFor(p.birth, year, p);
      if (b && b.m === m && b.d === day) {
        out.push({ personId: p.id, personName: p.name, kind: "birthday", title: "عيد ميلاد " + p.name, age: b.age, relation: RELATIONS[p.relation] || "" });
      }
      var a = occFor(p.anniv, year, p);
      if (a && a.m === m && a.d === day) {
        out.push({ personId: p.id, personName: p.name, kind: "anniv", title: "ذكرى " + p.name, age: a.age, relation: RELATIONS[p.relation] || "" });
      }
    });
    return out;
  }
  /* المناسبات الجاية خلال عدد أيام (بتحسب السنة الجديدة كمان) */
  function upcoming(days, today) {
    var d = today instanceof Date ? today : new Date();
    var count = Math.max(1, Math.min(366, Number(days) || 60));
    var out = [];
    for (var i = 0; i <= count; i++) {
      var key = dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + i));
      occasionsOn(key).forEach(function (o) {
        o.date = key;
        o.inDays = i;
        out.push(o);
      });
    }
    return out;
  }

  /* ---------- التصدير والاستيراد (لوحده) ---------- */
  function payload() {
    var doc = read();
    return {
      app: "rafiq",
      kind: "family",
      part: "family",
      version: VERSION,
      exportedAt: new Date().toISOString(),
      data: { people: doc.people, log: doc.log, defaultCadence: doc.defaultCadence }
    };
  }
  function fileName() {
    var d = new Date();
    return "rafiq-الأهل-" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".json";
  }
  function parseImport(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: "الملف مش ملف JSON صالح." }; }
    if (!obj || typeof obj !== "object") return { ok: false, error: "الملف فاضي أو مش مقروء." };
    if (obj.app !== "rafiq") return { ok: false, error: "الملف ده مش من رفيق." };
    if (obj.part !== "family") return { ok: false, error: "الملف ده مش ملف الأهل." };
    if (Number(obj.version) > VERSION) return { ok: false, error: "الملف من نسخة أحدث من التطبيق." };
    var data = obj.data && typeof obj.data === "object" ? obj.data : {};
    var ps = (Array.isArray(data.people) ? data.people : []).map(normPerson).filter(Boolean).slice(0, 300);
    var ls = (Array.isArray(data.log) ? data.log : []).map(normLog).filter(Boolean).slice(0, 5000);
    if (!ps.length && !ls.length) return { ok: false, error: "الملف مفيهوش أي بيانات." };
    return { ok: true, payload: { people: ps, log: ls } };
  }
  function previewImport(p) {
    var doc = read();
    var haveP = {}, haveL = {};
    doc.people.forEach(function (x) { haveP[x.id] = true; });
    doc.log.forEach(function (x) { haveL[x.id] = true; });
    var addP = 0, addL = 0;
    (p.people || []).forEach(function (x) { if (!haveP[x.id]) addP++; });
    (p.log || []).forEach(function (x) { if (!haveL[x.id]) addL++; });
    return { addPeople: addP, addLog: addL, total: addP + addL };
  }
  function applyImport(p) {
    var doc = read();
    var haveP = {}, haveL = {};
    doc.people.forEach(function (x) { haveP[x.id] = true; });
    doc.log.forEach(function (x) { haveL[x.id] = true; });
    var addP = 0, addL = 0;
    (p.people || []).forEach(function (x) { if (!haveP[x.id]) { doc.people.push(x); haveP[x.id] = true; addP++; } });
    (p.log || []).forEach(function (x) { if (!haveL[x.id] && haveP[x.personId]) { doc.log.push(x); haveL[x.id] = true; addL++; } });
    save(doc);
    return { ok: true, addPeople: addP, addLog: addL, total: addP + addL };
  }

  var api = {
    VERSION: VERSION, RELATIONS: RELATIONS, CADENCES: CADENCES, SOON_DAYS: SOON_DAYS,
    dateKey: dateKey, parseKey: parseKey, isKey: isKey, daysBetween: daysBetween,
    people: people, personById: personById, addPerson: addPerson, updatePerson: updatePerson, removePerson: removePerson, restorePerson: restorePerson,
    defaultCadence: defaultCadence, setDefaultCadence: setDefaultCadence,
    log: log, addLog: addLog, removeLog: removeLog, restoreLog: restoreLog,
    contactStatus: contactStatus, peopleStatus: peopleStatus, summary: summary,
    occasionsOn: occasionsOn, upcoming: upcoming,
    payload: payload, fileName: fileName, parseImport: parseImport, previewImport: previewImport, applyImport: applyImport
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqFamily = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
