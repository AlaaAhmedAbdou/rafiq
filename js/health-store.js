/* رفيق — المتابعة الصحية الشخصية (البيانات).
   مساحة مستقلة (rafiq.health.v1): الوزن، الضغط، النوم في سجل يومي،
   والدوا اللي بتاخده باسمه وجرعته ومواعيده مع علامة «خدته النهاردة».
   أرقام بسيطة وسجل بس — مفيش نصائح طبية ولا تشخيص ولا تحذيرات ملوّنة.
   كل حاجة على التليفون. */
(function (root) {
  "use strict";

  var KEY = "rafiq.health.v1";
  var VERSION = 1;

  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function newId(p) { return (p || "h") + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function num(v, min, max) {
    if (v === "" || v == null) return null;
    var x = Number(v);
    if (!Number.isFinite(x)) return null;
    if (x < min || x > max) return null;
    return Math.round(x * 10) / 10;
  }
  function dateKey(d) {
    var x = d instanceof Date ? d : new Date();
    return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate());
  }
  function isKey(k) { return /^\d{4}-\d{2}-\d{2}$/.test(String(k || "")); }

  function read() {
    var doc = null;
    try { doc = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object") doc = { v: VERSION, readings: [], meds: [], taken: {} };
    if (!Array.isArray(doc.readings)) doc.readings = [];
    if (!Array.isArray(doc.meds)) doc.meds = [];
    if (!doc.taken || typeof doc.taken !== "object") doc.taken = {};
    doc.v = VERSION;
    doc.readings = doc.readings.map(normReading).filter(Boolean);
    doc.meds = doc.meds.map(normMed).filter(Boolean);
    return doc;
  }
  function write(doc) {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        v: VERSION,
        readings: doc.readings.map(function (r) { return { id: r.id, date: r.date, weight: r.weight, sys: r.sys, dia: r.dia, sleep: r.sleep, note: r.note }; }),
        meds: doc.meds.map(function (m) { return { id: m.id, name: m.name, dose: m.dose, times: m.times, active: m.active, createdAt: m.createdAt }; }),
        taken: doc.taken
      }));
    } catch (e) { /* مش مشكلة */ }
  }
  function normReading(r) {
    if (!r || typeof r !== "object") return null;
    var date = isKey(r.date) ? String(r.date) : dateKey();
    var out = {
      id: typeof r.id === "string" && r.id ? r.id.slice(0, 40) : newId("r"),
      date: date,
      weight: num(r.weight, 20, 300),
      sys: num(r.sys, 60, 260),
      dia: num(r.dia, 30, 200),
      sleep: num(r.sleep, 0, 24),
      note: clean(r.note, 120)
    };
    if (out.weight == null && out.sys == null && out.dia == null && out.sleep == null && !out.note) return null;
    return out;
  }
  function normMed(m) {
    if (!m || typeof m !== "object") return null;
    var name = clean(m.name, 60);
    if (!name) return null;
    var times = Array.isArray(m.times) ? m.times.filter(function (t) { return /^\d{1,2}:\d{2}$/.test(String(t)); }).slice(0, 6) : [];
    return {
      id: typeof m.id === "string" && m.id ? m.id.slice(0, 40) : newId("m"),
      name: name,
      dose: clean(m.dose, 40),
      times: times,
      active: m.active !== false,
      createdAt: typeof m.createdAt === "string" ? m.createdAt : new Date().toISOString()
    };
  }

  /* ---------- قراءة ---------- */
  function readings() {
    return read().readings.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  }
  function readingOn(key) {
    var list = read().readings;
    for (var i = 0; i < list.length; i++) if (list[i].date === key) return list[i];
    return null;
  }
  function meds(onlyActive) {
    var list = read().meds;
    return (onlyActive ? list.filter(function (m) { return m.active; }) : list).slice();
  }
  function takenOn(key) {
    var doc = read();
    var arr = doc.taken[key];
    return Array.isArray(arr) ? arr.slice() : [];
  }
  function latest() {
    var list = readings();
    var out = { weight: null, sys: null, dia: null, sleep: null, date: null };
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (out.weight == null && r.weight != null) out.weight = { v: r.weight, date: r.date };
      if (out.sys == null && r.sys != null) out.sys = { v: r.sys, date: r.date };
      if (out.dia == null && r.dia != null) out.dia = { v: r.dia, date: r.date };
      if (out.sleep == null && r.sleep != null) out.sleep = { v: r.sleep, date: r.date };
    }
    return out;
  }

  /* ---------- كتابة ---------- */
  function addReading(o) {
    o = o || {};
    var made = normReading({ id: newId("r"), date: o.date, weight: o.weight, sys: o.sys, dia: o.dia, sleep: o.sleep, note: o.note });
    if (!made) return null;
    var doc = read();
    var idx = -1;
    for (var i = 0; i < doc.readings.length; i++) if (doc.readings[i].date === made.date) idx = i;
    if (idx >= 0) {
      /* نفس اليوم: بنكمّل الناقص، ومش بنمسح اللي اتسجل قبل كده */
      var old = doc.readings[idx];
      doc.readings[idx] = {
        id: old.id, date: old.date,
        weight: made.weight != null ? made.weight : old.weight,
        sys: made.sys != null ? made.sys : old.sys,
        dia: made.dia != null ? made.dia : old.dia,
        sleep: made.sleep != null ? made.sleep : old.sleep,
        note: made.note || old.note
      };
      write(doc);
      return doc.readings[idx];
    }
    doc.readings.push(made);
    write(doc);
    return made;
  }
  function removeReading(id) {
    var doc = read();
    var at = -1;
    for (var i = 0; i < doc.readings.length; i++) if (doc.readings[i].id === id) at = i;
    if (at < 0) return null;
    var gone = doc.readings.splice(at, 1)[0];
    write(doc);
    return { reading: gone, index: at };
  }
  function restoreReading(reading) {
    var made = normReading(reading);
    if (!made) return null;
    var doc = read();
    for (var i = 0; i < doc.readings.length; i++) if (doc.readings[i].id === made.id) return doc.readings[i];
    doc.readings.push(made);
    write(doc);
    return made;
  }
  function addMed(o) {
    var made = normMed({ id: newId("m"), name: o && o.name, dose: o && o.dose, times: o && o.times, active: true });
    if (!made) return null;
    var doc = read();
    doc.meds.push(made);
    write(doc);
    return made;
  }
  function updateMed(id, patch) {
    var doc = read();
    for (var i = 0; i < doc.meds.length; i++) {
      if (doc.meds[i].id !== id) continue;
      var m = doc.meds[i];
      var merged = normMed({
        id: m.id, name: patch && patch.name != null ? patch.name : m.name,
        dose: patch && patch.dose != null ? patch.dose : m.dose,
        times: patch && patch.times ? patch.times : m.times,
        active: patch && patch.active != null ? patch.active : m.active,
        createdAt: m.createdAt
      });
      if (!merged) return null;
      doc.meds[i] = merged;
      write(doc);
      return merged;
    }
    return null;
  }
  function removeMed(id) {
    var doc = read();
    var at = -1;
    for (var i = 0; i < doc.meds.length; i++) if (doc.meds[i].id === id) at = i;
    if (at < 0) return null;
    var gone = doc.meds.splice(at, 1)[0];
    write(doc);
    return { med: gone, index: at };
  }
  function restoreMed(med) {
    var made = normMed(med);
    if (!made) return null;
    var doc = read();
    for (var i = 0; i < doc.meds.length; i++) if (doc.meds[i].id === made.id) return doc.meds[i];
    doc.meds.push(made);
    write(doc);
    return made;
  }
  function toggleTaken(key, medId) {
    var doc = read();
    var k = isKey(key) ? key : dateKey();
    var arr = Array.isArray(doc.taken[k]) ? doc.taken[k].slice() : [];
    var i = arr.indexOf(medId);
    if (i >= 0) arr.splice(i, 1); else arr.push(medId);
    if (arr.length) doc.taken[k] = arr; else delete doc.taken[k];
    write(doc);
    return i < 0;
  }

  /* ---------- ملخص ---------- */
  function summary(now) {
    var today = dateKey(now || new Date());
    var list = readings();
    var activeMeds = meds(true);
    var took = takenOn(today);
    var takenCount = activeMeds.filter(function (m) { return took.indexOf(m.id) >= 0; }).length;
    var week = [];
    for (var i = 0; i < 7; i++) {
      var d = new Date((now instanceof Date ? now : new Date()).getTime() - i * 86400000);
      var r = readingOn(dateKey(d));
      if (r && r.sleep != null) week.push(r.sleep);
    }
    var sleepAvg = week.length ? Math.round((week.reduce(function (a, b) { return a + b; }, 0) / week.length) * 10) / 10 : null;
    return {
      readings: list.length,
      today: readingOn(today),
      latest: latest(),
      meds: activeMeds.length,
      takenToday: takenCount,
      sleepAvg: sleepAvg,
      sleepDays: week.length
    };
  }

  /* ---------- النسخة الاحتياطية ---------- */
  function payload() {
    var doc = read();
    return { v: VERSION, data: { readings: doc.readings, meds: doc.meds, taken: doc.taken } };
  }
  function count() {
    var doc = read();
    return { readings: doc.readings.length, meds: doc.meds.length };
  }
  function applyImport(data) {
    var out = { ok: true, addReadings: 0, addMeds: 0, addTaken: 0 };
    var doc = read();
    var haveR = {}, haveM = {};
    doc.readings.forEach(function (r) { haveR[r.id] = true; });
    doc.meds.forEach(function (m) { haveM[m.id] = true; });
    (data && Array.isArray(data.readings) ? data.readings : []).forEach(function (raw) {
      var made = normReading(raw);
      if (!made || haveR[made.id]) return;
      doc.readings.push(made); haveR[made.id] = true; out.addReadings++;
    });
    (data && Array.isArray(data.meds) ? data.meds : []).forEach(function (raw) {
      var made = normMed(raw);
      if (!made || haveM[made.id]) return;
      doc.meds.push(made); haveM[made.id] = true; out.addMeds++;
    });
    var taken = (data && data.taken && typeof data.taken === "object") ? data.taken : {};
    Object.keys(taken).forEach(function (k) {
      if (!isKey(k) || !Array.isArray(taken[k])) return;
      var cur = Array.isArray(doc.taken[k]) ? doc.taken[k].slice() : [];
      taken[k].forEach(function (id) {
        if (typeof id === "string" && cur.indexOf(id) < 0) { cur.push(id); out.addTaken++; }
      });
      if (cur.length) doc.taken[k] = cur;
    });
    write(doc);
    return out;
  }

  var api = {
    KEY: KEY, VERSION: VERSION, dateKey: dateKey,
    readings: readings, readingOn: readingOn, meds: meds, takenOn: takenOn, latest: latest,
    addReading: addReading, removeReading: removeReading, restoreReading: restoreReading,
    addMed: addMed, updateMed: updateMed, removeMed: removeMed, restoreMed: restoreMed,
    toggleTaken: toggleTaken, summary: summary,
    payload: payload, count: count, applyImport: applyImport
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqHealth = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
