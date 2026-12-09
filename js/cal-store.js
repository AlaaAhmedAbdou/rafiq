/* رفيق — التقويم والدروس (البيانات).
   أحداث العيلة في مساحة مستقلة (rafiq.family.v1)، وأحداث ودروس كل ولد جوه مساحته (doc.cal).
   مفيش سيرفر: كله على التليفون، وكل جزء ينفع يتنزل ويتبعت لوحده. */
(function (root) {
  "use strict";

  var K = root.RafiqKids;
  var FAM = "rafiq.family.v1";
  var CAL = "rafiq.cal.v1";
  var VERSION = 1;

  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      var v = JSON.parse(raw);
      return v && typeof v === "object" ? v : fallback;
    } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }

  /* ---------- التواريخ: التقويم بالتاريخ الميلادي العادي، مش ببداية اليوم ---------- */
  function dateKey(d) {
    var x = d instanceof Date ? d : new Date();
    return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate());
  }
  function parseKey(key) {
    var p = String(key || "").split("-");
    if (p.length !== 3) return new Date();
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function isKey(k) { return /^\d{4}-\d{2}-\d{2}$/.test(String(k || "")); }
  function isTime(t) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || "")); }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function dayNum(d) { return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }
  /* الأسبوع بيبدأ السبت */
  function startOfWeek(d) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return addDays(x, -((x.getDay() + 1) % 7)); }
  function startOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
  function daysInMonth(d) { return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); }

  var DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  var REPEATS = { none: "مرة واحدة", weekly: "كل أسبوع", monthly: "كل شهر", yearly: "كل سنة" };

  /* ---------- إعدادات التقويم ---------- */
  function settings() {
    var doc = read(CAL, {});
    var st = doc.settings && typeof doc.settings === "object" ? doc.settings : {};
    if (typeof st.remind !== "boolean") st.remind = true;
    var rb = Number(st.remindBefore);
    st.remindBefore = Number.isFinite(rb) ? Math.max(5, Math.min(240, Math.round(rb))) : 30;
    return st;
  }
  function saveSettings(patch) {
    var doc = read(CAL, {});
    if (!doc.settings || typeof doc.settings !== "object") doc.settings = {};
    Object.keys(patch || {}).forEach(function (k) { doc.settings[k] = patch[k]; });
    doc.version = VERSION;
    write(CAL, doc);
    return settings();
  }

  /* ---------- الأحداث ---------- */
  function normEvent(e) {
    if (!e || typeof e !== "object") return null;
    var title = clean(e.title, 80);
    if (!title) return null;
    if (!isKey(e.date)) return null;
    return {
      id: typeof e.id === "string" && e.id ? e.id.slice(0, 40) : newId("e"),
      title: title,
      date: String(e.date),
      time: isTime(e.time) ? String(e.time) : "",
      place: clean(e.place, 60),
      note: clean(e.note, 200),
      repeat: REPEATS[e.repeat] ? e.repeat : "none",
      createdAt: typeof e.createdAt === "string" ? e.createdAt : new Date().toISOString()
    };
  }

  /* ---------- أحداث العيلة (مساحة مستقلة) ---------- */
  function familyDoc() {
    var d = read(FAM, null);
    if (!d || typeof d !== "object") d = { version: VERSION, events: [] };
    if (!Array.isArray(d.events)) d.events = [];
    d.events = d.events.map(normEvent).filter(Boolean);
    return d;
  }
  function familyEvents() { return familyDoc().events; }
  function saveFamily(doc) { doc.version = VERSION; return write(FAM, doc); }

  function addFamilyEvent(o) {
    var ev = normEvent(o);
    if (!ev) return null;
    var d = familyDoc();
    d.events.push(ev);
    if (!saveFamily(d)) return null;
    return ev;
  }
  function updateFamilyEvent(id, patch) {
    var d = familyDoc();
    for (var i = 0; i < d.events.length; i++) {
      if (d.events[i].id !== id) continue;
      var merged = normEvent(Object.assign({}, d.events[i], patch || {}, { id: id }));
      if (!merged) return null;
      d.events[i] = merged;
      saveFamily(d);
      return merged;
    }
    return null;
  }
  function removeFamilyEvent(id) {
    var d = familyDoc();
    for (var i = 0; i < d.events.length; i++) {
      if (d.events[i].id !== id) continue;
      var ev = d.events.splice(i, 1)[0];
      saveFamily(d);
      return { event: ev, index: i };
    }
    return null;
  }
  function restoreFamilyEvent(ev, at) {
    if (!ev || !ev.id) return false;
    var d = familyDoc();
    d.events.splice(Math.max(0, Math.min(at || 0, d.events.length)), 0, ev);
    return saveFamily(d);
  }

  /* ---------- تقويم الولد جوه مساحته ---------- */
  function ensureCal(doc) {
    if (!doc.cal || typeof doc.cal !== "object") doc.cal = {};
    var c = doc.cal;
    if (!Array.isArray(c.events)) c.events = [];
    if (!Array.isArray(c.lessons)) c.lessons = [];
    if (!c.attendance || typeof c.attendance !== "object") c.attendance = {};
    c.events = c.events.map(normEvent).filter(Boolean);
    c.lessons = c.lessons.map(normLesson).filter(Boolean);
    return c;
  }
  function kidCal(id) {
    var doc = K.getKid(id);
    if (!doc) return { events: [], lessons: [], attendance: {} };
    return ensureCal(doc);
  }
  function withKid(id, fn) {
    var doc = K.getKid(id);
    if (!doc) return null;
    var cal = ensureCal(doc);
    var res = fn(cal, doc);
    K.saveKid(doc);
    return res;
  }

  function addKidEvent(id, o) {
    var ev = normEvent(o);
    if (!ev) return null;
    return withKid(id, function (cal) { cal.events.push(ev); return ev; });
  }
  function updateKidEvent(id, evId, patch) {
    return withKid(id, function (cal) {
      for (var i = 0; i < cal.events.length; i++) {
        if (cal.events[i].id !== evId) continue;
        var merged = normEvent(Object.assign({}, cal.events[i], patch || {}, { id: evId }));
        if (!merged) return null;
        cal.events[i] = merged;
        return merged;
      }
      return null;
    });
  }
  function removeKidEvent(id, evId) {
    return withKid(id, function (cal) {
      for (var i = 0; i < cal.events.length; i++) {
        if (cal.events[i].id !== evId) continue;
        var ev = cal.events.splice(i, 1)[0];
        return { event: ev, index: i };
      }
      return null;
    });
  }
  function restoreKidEvent(id, ev, at) {
    return withKid(id, function (cal) {
      cal.events.splice(Math.max(0, Math.min(at || 0, cal.events.length)), 0, ev);
      return true;
    });
  }

  /* ---------- الدروس (حصة أسبوعية ثابتة) ---------- */
  function normLesson(l) {
    if (!l || typeof l !== "object") return null;
    var subject = clean(l.subject, 60);
    if (!subject) return null;
    var day = Number(l.day);
    if (!Number.isFinite(day) || day < 0 || day > 6) day = 6;
    return {
      id: typeof l.id === "string" && l.id ? l.id.slice(0, 40) : newId("l"),
      subject: subject,
      day: Math.round(day),
      time: isTime(l.time) ? String(l.time) : "16:00",
      teacher: clean(l.teacher, 40),
      place: clean(l.place, 40),
      createdAt: typeof l.createdAt === "string" ? l.createdAt : new Date().toISOString()
    };
  }
  function lessonsOf(id) { return kidCal(id).lessons.slice().sort(function (a, b) { return a.day - b.day || a.time.localeCompare(b.time); }); }
  function addLesson(id, o) {
    var l = normLesson(o);
    if (!l) return null;
    return withKid(id, function (cal) { cal.lessons.push(l); return l; });
  }
  function updateLesson(id, lessonId, patch) {
    return withKid(id, function (cal) {
      for (var i = 0; i < cal.lessons.length; i++) {
        if (cal.lessons[i].id !== lessonId) continue;
        var merged = normLesson(Object.assign({}, cal.lessons[i], patch || {}, { id: lessonId }));
        if (!merged) return null;
        cal.lessons[i] = merged;
        return merged;
      }
      return null;
    });
  }
  function removeLesson(id, lessonId) {
    return withKid(id, function (cal) {
      for (var i = 0; i < cal.lessons.length; i++) {
        if (cal.lessons[i].id !== lessonId) continue;
        var l = cal.lessons.splice(i, 1)[0];
        Object.keys(cal.attendance).forEach(function (k) { if (k.indexOf(l.id + "@") === 0) delete cal.attendance[k]; });
        return { lesson: l, index: i };
      }
      return null;
    });
  }
  function restoreLesson(id, lesson, at) {
    return withKid(id, function (cal) {
      cal.lessons.splice(Math.max(0, Math.min(at || 0, cal.lessons.length)), 0, lesson);
      return true;
    });
  }

  /* ---------- الحضور ---------- */
  function attKey(lessonId, key) { return lessonId + "@" + key; }
  function attendanceOf(id, lessonId, key) {
    var cal = kidCal(id);
    var v = cal.attendance[attKey(lessonId, key)];
    return v === "present" || v === "absent" ? v : null;
  }
  function setAttendance(id, lessonId, key, status) {
    if (!isKey(key)) return null;
    var val = status === "present" || status === "absent" ? status : null;
    return withKid(id, function (cal) {
      if (!val) delete cal.attendance[attKey(lessonId, key)];
      else cal.attendance[attKey(lessonId, key)] = val;
      return val;
    });
  }
  function attendanceSummary(id, fromKey, toKey) {
    var cal = kidCal(id);
    var out = { present: 0, absent: 0 };
    Object.keys(cal.attendance).forEach(function (k) {
      var parts = k.split("@");
      var key = parts[1];
      if (!isKey(key)) return;
      if (fromKey && key < fromKey) return;
      if (toKey && key > toKey) return;
      if (cal.attendance[k] === "present") out.present++;
      else if (cal.attendance[k] === "absent") out.absent++;
    });
    return out;
  }

  /* ---------- التكرار ---------- */
  function occursOn(ev, key) {
    if (!ev || !isKey(key) || !isKey(ev.date)) return false;
    if (ev.date === key) return true;
    if (ev.repeat === "none" || !REPEATS[ev.repeat]) return false;
    var start = parseKey(ev.date);
    var d = parseKey(key);
    if (dayNum(d) < dayNum(start)) return false;
    if (ev.repeat === "weekly") return (dayNum(d) - dayNum(start)) % 7 === 0;
    if (ev.repeat === "monthly") {
      var want = Math.min(start.getDate(), daysInMonth(d));
      return d.getDate() === want;
    }
    if (ev.repeat === "yearly") {
      if (d.getMonth() !== start.getMonth()) return false;
      return d.getDate() === Math.min(start.getDate(), daysInMonth(d));
    }
    return false;
  }

  function ownerName(owner) {
    if (owner === "family") return "العيلة";
    var kids = K.listKids();
    for (var i = 0; i < kids.length; i++) if (kids[i].id === owner) return kids[i].name;
    return "—";
  }

  /* كل الأحداث في يوم واحد، مع صاحب الحدث */
  function eventsOn(key, owner) {
    var out = [];
    if (!owner || owner === "family" || owner === "all") {
      familyEvents().forEach(function (e) {
        if (occursOn(e, key)) out.push(Object.assign({}, e, { owner: "family", ownerName: "العيلة" }));
      });
    }
    K.listKids().forEach(function (k) {
      if (owner && owner !== "all" && owner !== k.id) return;
      kidCal(k.id).events.forEach(function (e) {
        if (occursOn(e, key)) out.push(Object.assign({}, e, { owner: k.id, ownerName: k.name }));
      });
    });
    out.sort(function (a, b) {
      var at = a.time || "99:99", bt = b.time || "99:99";
      return at.localeCompare(bt) || a.title.localeCompare(b.title);
    });
    return out;
  }

  /* حصص يوم معيّن، لكل الأولاد */
  function lessonsOn(key, owner) {
    var day = parseKey(key).getDay();
    var out = [];
    K.listKids().forEach(function (k) {
      if (owner && owner !== "all" && owner !== k.id) return;
      kidCal(k.id).lessons.forEach(function (l) {
        if (l.day !== day) return;
        out.push(Object.assign({}, l, { kidId: k.id, kidName: k.name, dateKey: key, status: attendanceOf(k.id, l.id, key) }));
      });
    });
    out.sort(function (a, b) { return a.time.localeCompare(b.time); });
    return out;
  }

  /* ---------- التنبيه قبل الحصة ---------- */
  function nowMinutes(d) { return d.getHours() * 60 + d.getMinutes(); }
  function toMinutes(hhmm) { var p = String(hhmm).split(":"); return Number(p[0]) * 60 + Number(p[1]); }

  function upcoming(now) {
    var st = settings();
    if (!st.remind) return [];
    var d = now instanceof Date ? now : new Date();
    var key = dateKey(d);
    var cur = nowMinutes(d);
    var win = st.remindBefore;
    var out = [];
    lessonsOn(key, "all").forEach(function (l) {
      var diff = toMinutes(l.time) - cur;
      if (diff < 0 || diff > win) return;
      out.push({ kind: "lesson", at: l.time, mins: diff, kidId: l.kidId, kidName: l.kidName, title: l.subject, place: l.place, id: l.id });
    });
    eventsOn(key, "all").forEach(function (e) {
      if (!e.time) return;
      var diff = toMinutes(e.time) - cur;
      if (diff < 0 || diff > win) return;
      out.push({ kind: "event", at: e.time, mins: diff, owner: e.owner, kidName: e.ownerName, title: e.title, place: e.place, id: e.id });
    });
    out.sort(function (a, b) { return a.mins - b.mins; });
    return out;
  }

  /* ---------- تصدير أحداث العيلة لوحدها ---------- */
  function familyPayload() {
    return {
      app: "rafiq",
      kind: "family-cal",
      part: "family-cal",
      version: VERSION,
      exportedAt: new Date().toISOString(),
      data: { events: familyEvents() }
    };
  }
  function familyFileName() {
    var d = new Date();
    return "rafiq-أحداث-العيلة-" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".json";
  }
  function parseFamilyImport(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: "الملف مش ملف JSON صالح." }; }
    if (!obj || typeof obj !== "object") return { ok: false, error: "الملف فاضي أو مش مقروء." };
    if (obj.app !== "rafiq") return { ok: false, error: "الملف ده مش من رفيق." };
    if (obj.part !== "family-cal") return { ok: false, error: "الملف ده مش ملف أحداث العيلة." };
    if (Number(obj.version) > VERSION) return { ok: false, error: "الملف من نسخة أحدث من التطبيق." };
    var data = obj.data && typeof obj.data === "object" ? obj.data : {};
    var events = (Array.isArray(data.events) ? data.events : []).map(normEvent).filter(Boolean).slice(0, 800);
    if (!events.length) return { ok: false, error: "الملف مفيهوش أحداث." };
    return { ok: true, payload: { events: events } };
  }
  function applyFamilyImport(payload) {
    var d = familyDoc();
    var seen = {};
    d.events.forEach(function (e) { seen[e.id] = true; });
    var added = 0, skipped = 0;
    (payload && payload.events ? payload.events : []).forEach(function (e) {
      if (seen[e.id]) { skipped++; return; }
      seen[e.id] = true;
      d.events.push(e);
      added++;
    });
    saveFamily(d);
    return { ok: true, added: added, skipped: skipped };
  }

  var api = {
    VERSION: VERSION, DAYS: DAYS, REPEATS: REPEATS,
    dateKey: dateKey, parseKey: parseKey, addDays: addDays, startOfWeek: startOfWeek, startOfMonth: startOfMonth, daysInMonth: daysInMonth, isKey: isKey, isTime: isTime,
    settings: settings, saveSettings: saveSettings,
    familyEvents: familyEvents, addFamilyEvent: addFamilyEvent, updateFamilyEvent: updateFamilyEvent, removeFamilyEvent: removeFamilyEvent, restoreFamilyEvent: restoreFamilyEvent,
    kidCal: kidCal, addKidEvent: addKidEvent, updateKidEvent: updateKidEvent, removeKidEvent: removeKidEvent, restoreKidEvent: restoreKidEvent,
    lessonsOf: lessonsOf, addLesson: addLesson, updateLesson: updateLesson, removeLesson: removeLesson, restoreLesson: restoreLesson,
    attendanceOf: attendanceOf, setAttendance: setAttendance, attendanceSummary: attendanceSummary,
    occursOn: occursOn, eventsOn: eventsOn, lessonsOn: lessonsOn, ownerName: ownerName, upcoming: upcoming,
    familyPayload: familyPayload, familyFileName: familyFileName, parseFamilyImport: parseFamilyImport, applyFamilyImport: applyFamilyImport
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqCal = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
