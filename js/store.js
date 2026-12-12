/* رفيق — التخزين المحلي والنسخ الاحتياطية. مفيش أي رفع لأي مكان: كل حاجة في localStorage على الجهاز. */
(function (root) {
  "use strict";

  var APP = "rafiq";
  var VERSION = 1;
  var K = {
    tasks: "rafiq.tasks.v1",
    mood: "rafiq.mood.v1",
    settings: "rafiq.settings.v1",
    safety: "rafiq.safety.v1"
  };

  /* أي فشل في الحفظ (مساحة مليانة مثلًا) لازم يوصل للمستخدم، مش يعدي في السكوت */
  var storeWarnAt = 0;
  function notifyStoreFail(key) {
    var now = Date.now();
    if (now - storeWarnAt < 4000) return;
    storeWarnAt = now;
    var msg = "مساحة الجهاز مليانة، آخر حاجة مش اتحفظت. امسح حاجات قديمة وجرب تاني.";
    try {
      if (root.RafiqUI && root.RafiqUI.toast) { root.RafiqUI.toast(msg); return; }
    } catch (e) { /* مفيش واجهة لسه */ }
    try { console.error("rafiq: فشل الحفظ في " + key); } catch (e) {}
  }
  (function wrapSetItem() {
    try {
      var proto = root.Storage && root.Storage.prototype;
      if (!proto || proto.__rafiqWrapped) return;
      var orig = proto.setItem;
      proto.setItem = function (key, value) {
        try {
          return orig.call(this, key, value);
        } catch (err) {
          notifyStoreFail(key);
          throw err;
        }
      };
      proto.__rafiqWrapped = true;
    } catch (e) { /* متصفح قديم */ }
  })();

  var AR = new Intl.NumberFormat("ar-EG");
  function n(v) { return AR.format(v); }

  var PART_NAMES = { tasks: "التاسكات", mood: "المزاج", settings: "إعدادات المواقيت" };

  var DEFAULT_SETTINGS = {
    version: VERSION,
    dayStart: 4,
    city: "cairo",
    lat: 30.0444,
    lng: 31.2357,
    method: "egypt",
    madhab: "shafii",
    offsets: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
    hijriAdjust: 0,
    theme: "auto",
    updatedAt: null
  };

  var MOODS = [
    { id: "great", emoji: "😄", label: "مبسوط" },
    { id: "good",  emoji: "🙂", label: "مرتاح" },
    { id: "ok",    emoji: "😐", label: "عادي" },
    { id: "low",   emoji: "😔", label: "متضايق" },
    { id: "tired", emoji: "😴", label: "تعبان" }
  ];

  /* ---------- storage ---------- */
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

  /* ---------- اليوم يبدأ الساعة اللي المستخدم يختارها (٤ الصبح افتراضيًا) ---------- */
  function dayKey(date, dayStart) {
    var d = date instanceof Date ? new Date(date.getTime()) : new Date();
    var start = Number.isFinite(Number(dayStart)) ? Number(dayStart) : 4;
    d.setHours(d.getHours() - start);
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }
  function keyToDate(key) {
    var p = String(key).split("-").map(Number);
    return new Date(p[0], (p[1] || 1) - 1, p[2] || 1);
  }
  var dayFmt = null;
  function dayLabel(key) {
    if (!dayFmt) dayFmt = new Intl.DateTimeFormat("ar-EG", { weekday: "long", day: "numeric", month: "long" });
    return dayFmt.format(keyToDate(key));
  }

  /* ---------- settings ---------- */
  function getSettings() {
    var s = read(K.settings, {});
    return Object.assign({}, DEFAULT_SETTINGS, s, { offsets: Object.assign({}, DEFAULT_SETTINGS.offsets, s.offsets || {}) });
  }
  function saveSettings(patch) {
    var next = Object.assign(getSettings(), patch || {});
    next.version = VERSION;
    next.updatedAt = new Date().toISOString();
    write(K.settings, next);
    return next;
  }

  /* ---------- tasks ---------- */
  function tasksDoc() {
    var doc = read(K.tasks, {});
    if (!doc.days || typeof doc.days !== "object") doc = { version: VERSION, days: {} };
    doc.version = VERSION;
    return doc;
  }
  function getTasks(key) {
    var list = tasksDoc().days[key];
    return Array.isArray(list) ? list : [];
  }
  function saveTasks(doc) {
    doc.version = VERSION;
    doc.updatedAt = new Date().toISOString();
    write(K.tasks, doc);
  }
  function newId() {
    return "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function addTask(key, text) {
    var clean = String(text || "").trim().slice(0, 140);
    if (!clean) return null;
    var doc = tasksDoc();
    if (!Array.isArray(doc.days[key])) doc.days[key] = [];
    var task = { id: newId(), text: clean, done: false, createdAt: new Date().toISOString(), doneAt: null };
    doc.days[key].push(task);
    saveTasks(doc);
    return task;
  }
  function toggleTask(key, id) {
    var doc = tasksDoc();
    var list = doc.days[key] || [];
    var found = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) {
        list[i].done = !list[i].done;
        list[i].doneAt = list[i].done ? new Date().toISOString() : null;
        found = list[i];
        break;
      }
    }
    if (found) saveTasks(doc);
    return found;
  }
  function deleteTask(key, id) {
    var doc = tasksDoc();
    var list = doc.days[key] || [];
    var idx = -1;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) { idx = i; break; }
    if (idx < 0) return null;
    var removed = list.splice(idx, 1)[0];
    if (!list.length) delete doc.days[key];
    saveTasks(doc);
    return { task: removed, index: idx };
  }
  function restoreTask(key, task, index) {
    var doc = tasksDoc();
    if (!Array.isArray(doc.days[key])) doc.days[key] = [];
    doc.days[key].splice(Math.max(0, Math.min(index, doc.days[key].length)), 0, task);
    saveTasks(doc);
  }

  /* ---------- mood ---------- */
  function moodDoc() {
    var doc = read(K.mood, {});
    if (!doc.days || typeof doc.days !== "object") doc = { version: VERSION, days: {} };
    doc.version = VERSION;
    return doc;
  }
  function getMood(key) {
    var m = moodDoc().days[key];
    return m && MOODS.some(function (x) { return x.id === m.id; }) ? m : null;
  }
  function setMood(key, id) {
    var doc = moodDoc();
    if (!MOODS.some(function (x) { return x.id === id; })) return null;
    var prev = doc.days[key] || null;
    if (prev && prev.id === id) {
      delete doc.days[key];
      doc.updatedAt = new Date().toISOString();
      write(K.mood, doc);
      return null;
    }
    doc.days[key] = { id: id, at: new Date().toISOString() };
    doc.updatedAt = new Date().toISOString();
    write(K.mood, doc);
    return doc.days[key];
  }
  function moodLabel(id) {
    for (var i = 0; i < MOODS.length; i++) if (MOODS[i].id === id) return MOODS[i].label;
    return "";
  }
  function moodEmoji(id) {
    for (var i = 0; i < MOODS.length; i++) if (MOODS[i].id === id) return MOODS[i].emoji;
    return "";
  }

  /* ---------- سكور اليوم: نقاط بتزيد بس، مفيش خصم ومفيش سالب ---------- */
  function score(key) {
    var list = getTasks(key);
    var total = list.length;
    var done = list.filter(function (t) { return t.done; }).length;
    var mood = getMood(key);
    var taskPoints = done * 10;
    var moodPoints = mood ? 10 : 0;
    var allDone = total >= 3 && done === total;
    var bonus = allDone ? 10 : 0;
    var points = taskPoints + moodPoints + bonus;
    return {
      points: points,
      shown: Math.min(100, points),
      extra: Math.max(0, points - 100),
      total: total,
      done: done,
      hasMood: !!mood,
      moodId: mood ? mood.id : null,
      allDone: allDone,
      empty: total === 0 && !mood
    };
  }

  /* ---------- تصدير ---------- */
  function buildPayload(part) {
    var data = {};
    if (part === "all" || part === "tasks") data.tasks = tasksDoc();
    if (part === "all" || part === "mood") data.mood = moodDoc();
    if (part === "all" || part === "settings") data.settings = getSettings();
    return {
      app: APP,
      kind: part === "all" ? "backup" : "part",
      part: part,
      version: VERSION,
      exportedAt: new Date().toISOString(),
      timezone: (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return null; } })(),
      data: data
    };
  }
  function fileName(part) {
    var d = new Date();
    var stamp = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    var tag = part === "all" ? "backup" : part;
    return "rafiq-" + tag + "-" + stamp + ".json";
  }

  /* ---------- استيراد: تحقق + معاينة + دمج من غير مسح ---------- */
  function cleanText(v, max) {
    return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
  }
  function parseImport(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: "الملف مش ملف JSON صالح." }; }
    if (!obj || typeof obj !== "object") return { ok: false, error: "الملف فاضي أو مش مقروء." };
    if (obj.app !== APP) return { ok: false, error: "الملف ده مش من رفيق." };
    if (Number(obj.version) > VERSION) return { ok: false, error: "الملف من نسخة أحدث من التطبيق." };
    var data = obj.data;
    if (!data || typeof data !== "object") return { ok: false, error: "الملف مفيهوش بيانات." };

    var out = { app: APP, kind: obj.kind || "part", exportedAt: obj.exportedAt || null, data: {} };

    if (data.tasks && typeof data.tasks === "object") {
      var days = {};
      var rawDays = data.tasks.days && typeof data.tasks.days === "object" ? data.tasks.days : {};
      Object.keys(rawDays).forEach(function (key) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !Array.isArray(rawDays[key])) return;
        var list = [];
        rawDays[key].forEach(function (t) {
          if (!t || typeof t !== "object") return;
          var text = cleanText(t.text, 140);
          if (!text) return;
          list.push({
            id: typeof t.id === "string" && t.id ? t.id.slice(0, 40) : newId(),
            text: text,
            done: !!t.done,
            createdAt: typeof t.createdAt === "string" ? t.createdAt : null,
            doneAt: typeof t.doneAt === "string" ? t.doneAt : null
          });
        });
        if (list.length) days[key] = list;
      });
      out.data.tasks = { version: VERSION, days: days };
    }

    if (data.mood && typeof data.mood === "object") {
      var mdays = {};
      var rawM = data.mood.days && typeof data.mood.days === "object" ? data.mood.days : {};
      Object.keys(rawM).forEach(function (key) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
        var m = rawM[key];
        if (!m || !MOODS.some(function (x) { return x.id === m.id; })) return;
        mdays[key] = { id: m.id, at: typeof m.at === "string" ? m.at : null };
      });
      out.data.mood = { version: VERSION, days: mdays };
    }

    if (data.settings && typeof data.settings === "object") {
      var s = data.settings;
      var clean = Object.assign({}, DEFAULT_SETTINGS);
      if (Number.isFinite(Number(s.dayStart))) clean.dayStart = Math.min(6, Math.max(0, Math.round(Number(s.dayStart))));
      if (typeof s.city === "string") clean.city = s.city;
      if (Number.isFinite(Number(s.lat))) clean.lat = Number(s.lat);
      if (Number.isFinite(Number(s.lng))) clean.lng = Number(s.lng);
      if (["egypt", "makkah", "mwl", "isna", "karachi"].indexOf(s.method) >= 0) clean.method = s.method;
      if (s.madhab === "hanafi" || s.madhab === "shafii") clean.madhab = s.madhab;
      if (s.theme === "auto" || s.theme === "light" || s.theme === "dark") clean.theme = s.theme;
      if (s.offsets && typeof s.offsets === "object") {
        ["fajr", "dhuhr", "asr", "maghrib", "isha"].forEach(function (p) {
          var v = Number(s.offsets[p]);
          clean.offsets[p] = Number.isFinite(v) ? Math.max(-30, Math.min(30, Math.round(v))) : 0;
        });
      }
      out.data.settings = clean;
    }

    if (!out.data.tasks && !out.data.mood && !out.data.settings) {
      return { ok: false, error: "الملف مفيهوش أي بيانات معروفة." };
    }
    return { ok: true, payload: out };
  }

  function count(v, one, two, few, many) {
    if (v === 1) return one;
    if (v === 2) return two;
    if (v >= 3 && v <= 10) return n(v) + " " + few;
    return n(v) + " " + many;
  }

  function previewImport(payload) {
    var rows = [];
    var d = payload.data || {};

    if (d.tasks) {
      var cur = tasksDoc().days;
      var add = 0, skip = 0, daysNew = 0;
      var keys = Object.keys(d.tasks.days);
      keys.forEach(function (key) {
        var existing = Array.isArray(cur[key]) ? cur[key] : [];
        var ids = {};
        existing.forEach(function (t) { ids[t.id] = true; });
        var before = add;
        d.tasks.days[key].forEach(function (t) { if (ids[t.id]) skip++; else add++; });
        if (add > before) daysNew++;
      });
      rows.push({
        part: "tasks", name: PART_NAMES.tasks,
        summary: count(keys.length, "يوم", "يومين", "أيام", "يوم") + " · " + count(add + skip, "تاسك", "تاسكين", "تاسكات", "تاسك") + " في الملف",
        detail: n(add) + " هيتضاف" + (skip ? " · " + n(skip) + " موجود عندك بالفعل" : ""),
        add: add, skip: skip, applies: add > 0
      });
    }

    if (d.mood) {
      var curM = moodDoc().days;
      var fill = 0, keep = 0;
      var mkeys = Object.keys(d.mood.days);
      mkeys.forEach(function (key) { if (curM[key]) keep++; else fill++; });
      rows.push({
        part: "mood", name: PART_NAMES.mood,
        summary: count(mkeys.length, "يوم", "يومين", "أيام", "يوم") + " متسجل في الملف",
        detail: n(fill) + " هيتضاف" + (keep ? " · " + n(keep) + " عندك مزاج مسجل فيه ومش هيتغير" : ""),
        add: fill, skip: keep, applies: fill > 0
      });
    }

    if (d.settings) {
      rows.push({
        part: "settings", name: PART_NAMES.settings,
        summary: "إعدادات مواقيت وبداية يوم",
        detail: "هتتطبق بس لو اخترت تحت",
        add: 0, skip: 0, applies: true
      });
    }

    return { rows: rows, hasSettings: !!d.settings, hasTasks: !!d.tasks, hasMood: !!d.mood };
  }

  function applyImport(payload, opts) {
    var options = opts || {};
    var result = { tasksAdded: 0, tasksSkipped: 0, moodAdded: 0, moodKept: 0, settingsApplied: false, days: [] };
    saveSafety("قبل الاستيراد");

    var d = payload.data || {};

    if (d.tasks) {
      var doc = tasksDoc();
      Object.keys(d.tasks.days).forEach(function (key) {
        var existing = Array.isArray(doc.days[key]) ? doc.days[key] : [];
        var ids = {};
        existing.forEach(function (t) { ids[t.id] = true; });
        var addedHere = 0;
        d.tasks.days[key].forEach(function (t) {
          if (ids[t.id]) { result.tasksSkipped++; return; }
          existing.push(t);
          ids[t.id] = true;
          result.tasksAdded++;
          addedHere++;
        });
        if (existing.length) doc.days[key] = existing;
        if (addedHere) result.days.push(key);
      });
      saveTasks(doc);
    }

    if (d.mood) {
      var mdoc = moodDoc();
      Object.keys(d.mood.days).forEach(function (key) {
        if (mdoc.days[key]) { result.moodKept++; return; }
        mdoc.days[key] = d.mood.days[key];
        result.moodAdded++;
      });
      mdoc.updatedAt = new Date().toISOString();
      write(K.mood, mdoc);
    }

    if (options.useSettings && d.settings) {
      saveSettings(d.settings);
      result.settingsApplied = true;
    }

    return result;
  }

  /* استرجاع كامل من نسخة (للتراجع عن استيراد) */
  function replaceAll(payload) {
    var d = (payload && payload.data) || {};
    if (d.tasks && d.tasks.days) write(K.tasks, { version: VERSION, days: d.tasks.days, updatedAt: new Date().toISOString() });
    if (d.mood && d.mood.days) write(K.mood, { version: VERSION, days: d.mood.days, updatedAt: new Date().toISOString() });
    if (d.settings) write(K.settings, Object.assign({}, DEFAULT_SETTINGS, d.settings));
    return true;
  }

  /* ---------- نسخة أمان داخلية (آخر ٣) ---------- */
  function saveSafety(reason) {
    var list = read(K.safety, []);
    if (!Array.isArray(list)) list = [];
    list.unshift({ at: new Date().toISOString(), reason: reason || "", payload: buildPayload("all") });
    write(K.safety, list.slice(0, 3));
  }
  /* ---------- نسخة أمان للأقسام قبل أي استرجاع (أولاد، سمات، عادات، بيت) ---------- */
  var SEC_SAFETY = "rafiq.safety.sections.v1";
  function snapshotPrefixes(prefixes) {
    var out = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k) continue;
        for (var j = 0; j < (prefixes || []).length; j++) {
          if (k.indexOf(prefixes[j]) === 0) { out[k] = localStorage.getItem(k); break; }
        }
      }
    } catch (e) { /* مساحة مليانة */ }
    return out;
  }
  function saveSectionSafety(section, prefixes) {
    try {
      var list = read(SEC_SAFETY, []);
      if (!Array.isArray(list)) list = [];
      list.unshift({ at: new Date().toISOString(), section: section, keys: snapshotPrefixes(prefixes) });
      write(SEC_SAFETY, list.slice(0, 3));
      return true;
    } catch (e) { return false; }
  }
  function lastSectionSafety() {
    var list = read(SEC_SAFETY, []);
    return Array.isArray(list) && list.length ? list[0] : null;
  }
  function restoreSectionSafety(entry) {
    if (!entry || !entry.keys) return false;
    try {
      Object.keys(entry.keys).forEach(function (k) { localStorage.setItem(k, entry.keys[k]); });
      return true;
    } catch (e) { return false; }
  }
  function lastSafety() {
    var list = read(K.safety, []);
    return Array.isArray(list) && list.length ? list[0] : null;
  }

  /* ---------- تنزيل / مشاركة ---------- */
  function download(obj, name) {
    var text = typeof obj === "string" ? obj : JSON.stringify(obj, null, 2);
    var blob = new Blob([text], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function canShareFiles(file) {
    try { return !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { return false; }
  }
  function shareOrDownload(obj, name, title) {
    var text = JSON.stringify(obj, null, 2);
    var file = new File([text], name, { type: "application/json" });
    if (canShareFiles(file)) {
      return navigator.share({ files: [file], title: title || name }).then(function () { return "shared"; })
        .catch(function (err) { if (err && err.name === "AbortError") return "cancelled"; download(obj, name); return "downloaded"; });
    }
    download(obj, name);
    return Promise.resolve("downloaded");
  }

  var api = {
    K: K, APP: APP, VERSION: VERSION, PART_NAMES: PART_NAMES, MOODS: MOODS, DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    dayKey: dayKey, dayLabel: dayLabel, keyToDate: keyToDate,
    getSettings: getSettings, saveSettings: saveSettings,
    getTasks: getTasks, addTask: addTask, toggleTask: toggleTask, deleteTask: deleteTask, restoreTask: restoreTask,
    getMood: getMood, setMood: setMood, moodLabel: moodLabel, moodEmoji: moodEmoji,
    score: score,
    buildPayload: buildPayload, fileName: fileName,
    parseImport: parseImport, previewImport: previewImport, applyImport: applyImport,
    saveSafety: saveSafety, lastSafety: lastSafety, replaceAll: replaceAll,
    saveSectionSafety: saveSectionSafety, lastSectionSafety: lastSectionSafety, restoreSectionSafety: restoreSectionSafety,
    download: download, shareOrDownload: shareOrDownload
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqStore = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
