/* رفيق — العادات والسكور (البيانات).
   كروت أقسام، وكل قسم فيه عادات بتتعلّم كل يوم، ومع كل عادة هدف شهري (كام يوم في الشهر).
   المحتوى مكتوب من عندنا. المكتبة عامة، وعلامات كل ولد في مفتاحه لوحده (rafiq.habits.<id>.v1). */
(function (root) {
  "use strict";

  var KEY = "rafiq.habits.v1";
  var KID_PREFIX = "rafiq.habits.";
  var VERSION = 1;

  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }

  function defaultCategories() {
    return [
      { id: "prayer", name: "الصلاة", habits: [
        { id: "fajr", name: "الفجر", goal: 30 },
        { id: "dhuhr", name: "الظهر", goal: 30 },
        { id: "asr", name: "العصر", goal: 30 },
        { id: "maghrib", name: "المغرب", goal: 30 },
        { id: "isha", name: "العشاء", goal: 30 }
      ] },
      { id: "quran", name: "القرآن", habits: [
        { id: "ward", name: "ورد يومي", goal: 20 }
      ] },
      { id: "athkar", name: "الأذكار", habits: [
        { id: "morning", name: "أذكار الصباح", goal: 20 },
        { id: "evening", name: "أذكار المساء", goal: 20 }
      ] },
      { id: "sport", name: "الرياضة", habits: [
        { id: "move", name: "حركة ٢٠ دقيقة", goal: 15 }
      ] },
      { id: "reading", name: "القراءة", habits: [
        { id: "read", name: "قراءة ١٠ دقايق", goal: 15 }
      ] },
      { id: "home", name: "البيت", habits: [
        { id: "help", name: "مساعدة في البيت", goal: 20 }
      ] },
      { id: "sleep", name: "النوم", habits: [
        { id: "early", name: "نوم بدري", goal: 25 }
      ] }
    ];
  }

  /* ---------- أدوات ---------- */
  function pad(v) { return String(v).padStart(2, "0"); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function dateKey(d) { var x = d instanceof Date ? d : new Date(); return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()); }
  function parseKey(k) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(k || ""));
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  /* الأسبوع يبدأ السبت */
  function weekStart(d) {
    var x = d instanceof Date ? d : new Date();
    var day = x.getDay(); /* 0=الأحد .. 6=السبت */
    var back = (day + 1) % 7;
    return addDays(new Date(x.getFullYear(), x.getMonth(), x.getDate()), -back);
  }
  function weekKeys(d) {
    var s = weekStart(d), out = [];
    for (var i = 0; i < 7; i++) out.push(dateKey(addDays(s, i)));
    return out;
  }
  function monthKey(d) { var x = d instanceof Date ? d : new Date(); return x.getFullYear() + "-" + pad(x.getMonth() + 1); }

  /* ---------- المكتبة ---------- */
  function normHabit(h) {
    if (!h || typeof h !== "object") return null;
    var name = clean(h.name, 40);
    if (!name) return null;
    return {
      id: typeof h.id === "string" && h.id ? h.id.slice(0, 30) : newId("h"),
      name: name,
      goal: Math.max(0, Math.min(31, Number(h.goal) || 0)),
      scope: h.scope === "me" ? "me" : ""
    };
  }
  function normCategory(c) {
    if (!c || typeof c !== "object") return null;
    var name = clean(c.name, 30);
    if (!name) return null;
    return {
      id: typeof c.id === "string" && c.id ? c.id.slice(0, 30) : newId("c"),
      name: name,
      habits: (Array.isArray(c.habits) ? c.habits : []).map(normHabit).filter(Boolean).slice(0, 12)
    };
  }
  function readLib() {
    var doc = null;
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) doc = JSON.parse(raw);
    } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object" || !Array.isArray(doc.categories) || !doc.categories.length) {
      return { version: VERSION, categories: defaultCategories() };
    }
    var cats = doc.categories.map(normCategory).filter(Boolean);
    if (!cats.length) cats = defaultCategories();
    return { version: VERSION, categories: cats };
  }
  function saveLib(lib) {
    lib.version = VERSION;
    try { localStorage.setItem(KEY, JSON.stringify(lib)); return true; }
    catch (e) { return false; }
  }
  function seedIfEmpty() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
    if (raw) return false;
    return saveLib({ version: VERSION, categories: defaultCategories() });
  }
  /* شاشة الأولاد بتشوف المكتبة المشتركة بس؛ «أنا» بيشوف الكل */
  function categories(scope) {
    var cats = readLib().categories;
    if (scope === "me") return cats;
    return cats.map(function (c) {
      return { id: c.id, name: c.name, habits: c.habits.filter(function (h) { return h.scope !== "me"; }) };
    });
  }
  /* العادات الشخصية (scope:"me") متظهرش في شاشة الأولاد، والعكس */
  function habits(scope) {
    var out = [];
    var wantMe = scope === "me";
    categories(scope).forEach(function (c) {
      c.habits.forEach(function (h) {
        if (!wantMe && h.scope === "me") return;
        out.push({ cat: c.id, catName: c.name, habit: h });
      });
    });
    return out;
  }
  function scopeOf(kidId) { return kidId === "me" ? "me" : ""; }
  function habitById(id) {
    var all = habits("me");
    for (var i = 0; i < all.length; i++) if (all[i].habit.id === id) return all[i];
    return null;
  }
  function addCategory(name) {
    var c = normCategory({ name: name, habits: [] });
    if (!c) return null;
    var lib = readLib();
    lib.categories.push(c);
    if (!saveLib(lib)) return null;
    return c;
  }
  function updateCategory(id, patch) {
    var lib = readLib(), out = null;
    lib.categories = lib.categories.map(function (c) {
      if (c.id !== id) return c;
      var merged = normCategory(Object.assign({}, c, patch || {}, { id: id }));
      if (merged) out = merged;
      return merged || c;
    });
    if (!out) return null;
    saveLib(lib);
    return out;
  }
  function removeCategory(id) {
    var lib = readLib(), at = -1, gone = null;
    lib.categories = lib.categories.filter(function (c, i) { if (c.id === id) { at = i; gone = c; return false; } return true; });
    if (!gone) return null;
    saveLib(lib);
    return { category: gone, index: at };
  }
  function restoreCategory(cat, index) {
    var c = normCategory(cat);
    if (!c) return null;
    var lib = readLib();
    lib.categories.splice(Math.max(0, Math.min(Number(index) || 0, lib.categories.length)), 0, c);
    saveLib(lib);
    return c;
  }
  function addHabit(catId, name, goal, scope) {
    var h = normHabit({ name: name, goal: goal, scope: scope });
    if (!h) return null;
    var lib = readLib(), cat = null;
    lib.categories.forEach(function (c) { if (c.id === catId) cat = c; });
    if (!cat) return null;
    cat.habits.push(h);
    if (!saveLib(lib)) return null;
    return h;
  }
  function updateHabit(catId, habitId, patch) {
    var lib = readLib(), out = null;
    lib.categories.forEach(function (c) {
      if (c.id !== catId) return;
      c.habits = c.habits.map(function (h) {
        if (h.id !== habitId) return h;
        var merged = normHabit(Object.assign({}, h, patch || {}, { id: habitId }));
        if (merged) out = merged;
        return merged || h;
      });
    });
    if (!out) return null;
    saveLib(lib);
    return out;
  }
  function removeHabit(catId, habitId) {
    var lib = readLib(), gone = null, at = -1;
    lib.categories.forEach(function (c) {
      if (c.id !== catId) return;
      var i = c.habits.findIndex(function (h) { return h.id === habitId; });
      if (i >= 0) { gone = c.habits[i]; at = i; c.habits.splice(i, 1); }
    });
    if (!gone) return null;
    saveLib(lib);
    return { habit: gone, catId: catId, index: at };
  }
  function restoreHabit(catId, habit, index) {
    var h = normHabit(habit);
    if (!h) return null;
    var lib = readLib();
    lib.categories.forEach(function (c) {
      if (c.id !== catId) return;
      var i = Math.max(0, Math.min(Number(index) || 0, c.habits.length));
      c.habits.splice(i, 0, h);
    });
    saveLib(lib);
    return h;
  }
  function restoreDefaults() {
    var lib = readLib(), added = 0;
    defaultCategories().forEach(function (dc) {
      var cat = null;
      lib.categories.forEach(function (c) { if (c.id === dc.id) cat = c; });
      if (!cat) { lib.categories.push(dc); added += dc.habits.length; return; }
      dc.habits.forEach(function (dh) {
        var has = cat.habits.some(function (h) { return h.id === dh.id; });
        if (!has) { cat.habits.push(dh); added++; }
      });
    });
    if (added) saveLib(lib);
    return added;
  }

  /* ---------- علامات كل ولد ---------- */
  function kidKey(kidId) { return KID_PREFIX + String(kidId || "").slice(0, 40) + ".v1"; }
  function kidRead(kidId) {
    var doc = null;
    try {
      var raw = localStorage.getItem(kidKey(kidId));
      if (raw) doc = JSON.parse(raw);
    } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object") doc = {};
    var log = {};
    Object.keys(doc.log || {}).forEach(function (k) {
      if (!parseKey(k)) return;
      var arr = Array.isArray(doc.log[k]) ? doc.log[k] : [];
      var seen = {};
      log[k] = arr.filter(function (id) { if (typeof id !== "string" || seen[id]) return false; seen[id] = true; return true; }).slice(0, 40);
    });
    return { version: VERSION, log: log };
  }
  function kidWrite(kidId, doc) {
    doc.version = VERSION;
    try { localStorage.setItem(kidKey(kidId), JSON.stringify(doc)); return true; }
    catch (e) { return false; }
  }
  function isDone(kidId, dayKey, habitId) {
    var doc = kidRead(kidId);
    return (doc.log[dayKey] || []).indexOf(habitId) >= 0;
  }
  function toggle(kidId, dayKey, habitId) {
    if (!parseKey(dayKey) || !habitById(habitId)) return null;
    var doc = kidRead(kidId);
    var arr = doc.log[dayKey] || [];
    var i = arr.indexOf(habitId);
    if (i >= 0) arr.splice(i, 1); else arr.push(habitId);
    if (arr.length) doc.log[dayKey] = arr; else delete doc.log[dayKey];
    kidWrite(kidId, doc);
    return { done: i < 0, day: dayKey, habit: habitId };
  }
  function totalHabits(scope) { return habits(scope).length; }
  function dayScore(kidId, dayKey) {
    var sc = scopeOf(kidId);
    var total = totalHabits(sc);
    var doc = kidRead(kidId);
    var done = (doc.log[dayKey] || []).filter(function (id) { var h = habitById(id); return !!h && (sc === "me" || h.habit.scope !== "me"); }).length;
    return { day: dayKey, done: done, total: total, pct: total ? Math.round((done / total) * 100) : 0 };
  }
  function weekScore(kidId, today) {
    var keys = weekKeys(today || new Date());
    var total = 0, days = 0, best = 0, done = 0;
    keys.forEach(function (k) {
      var d = dayScore(kidId, k);
      if (d.done > 0) days++;
      total += d.done;
      done += d.total;
      if (d.done > best) best = d.done;
    });
    return { keys: keys, done: total, total: done, days: days, best: best, pct: done ? Math.round((total / done) * 100) : 0 };
  }
  function monthProgress(kidId, habitId, today) {
    var h = habitById(habitId);
    if (!h) return null;
    var now = today instanceof Date ? today : new Date();
    var prefix = monthKey(now);
    var doc = kidRead(kidId);
    var done = 0;
    Object.keys(doc.log).forEach(function (k) {
      if (k.indexOf(prefix) !== 0) return;
      if ((doc.log[k] || []).indexOf(habitId) >= 0) done++;
    });
    var goal = h.habit.goal || 0;
    return { habit: h.habit, catName: h.catName, done: done, goal: goal, pct: goal ? Math.min(100, Math.round((done / goal) * 100)) : 0 };
  }
  function monthAll(kidId, today) {
    return habits(scopeOf(kidId)).map(function (x) { return monthProgress(kidId, x.habit.id, today); }).filter(Boolean);
  }
  function monthScore(kidId, today) {
    var rows = monthAll(kidId, today);
    var done = 0, goal = 0;
    rows.forEach(function (r) { done += r.done; goal += r.goal; });
    return { done: done, goal: goal, pct: goal ? Math.min(100, Math.round((done / goal) * 100)) : 0 };
  }
  function streak(kidId, habitId, today) {
    var doc = kidRead(kidId);
    var d = today instanceof Date ? new Date(today.getFullYear(), today.getMonth(), today.getDate()) : new Date();
    var count = 0;
    for (var i = 0; i < 400; i++) {
      var k = dateKey(addDays(d, -i));
      var has = (doc.log[k] || []).indexOf(habitId) >= 0;
      if (has) count++;
      else if (i === 0) continue; /* النهاردة لسه ما اتعلّمش، بنحسب من امبارح */
      else break;
    }
    return count;
  }
  function totalCount(kidId, habitId) {
    var doc = kidRead(kidId);
    var c = 0;
    Object.keys(doc.log).forEach(function (k) { if ((doc.log[k] || []).indexOf(habitId) >= 0) c++; });
    return c;
  }
  function counters(kidId, today) {
    return habits(scopeOf(kidId)).map(function (x) {
      return { habit: x.habit, catName: x.catName, streak: streak(kidId, x.habit.id, today), total: totalCount(kidId, x.habit.id) };
    });
  }

  /* ---------- التصدير والاستيراد (لكل ولد لوحده) ---------- */
  function payload(kidId, kidName) {
    var doc = kidRead(kidId);
    return {
      app: "rafiq",
      kind: "habits",
      part: "habits",
      version: VERSION,
      exportedAt: new Date().toISOString(),
      data: { kid: clean(kidName, 40), log: doc.log }
    };
  }
  function fileName(kidName) {
    var d = new Date();
    return "rafiq-عادات-" + clean(kidName, 20) + "-" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".json";
  }
  function parseImport(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: "الملف مش ملف JSON صالح." }; }
    if (!obj || typeof obj !== "object") return { ok: false, error: "الملف فاضي أو مش مقروء." };
    if (obj.app !== "rafiq") return { ok: false, error: "الملف ده مش من رفيق." };
    if (obj.part !== "habits") return { ok: false, error: "الملف ده مش ملف عادات." };
    if (Number(obj.version) > VERSION) return { ok: false, error: "الملف من نسخة أحدث من التطبيق." };
    var log = {};
    var src = (obj.data && obj.data.log) || {};
    Object.keys(src).forEach(function (k) {
      if (!parseKey(k) || !Array.isArray(src[k])) return;
      var arr = src[k].filter(function (id) { return typeof id === "string" && !!habitById(id); }).slice(0, 40);
      if (arr.length) log[k] = arr;
    });
    if (!Object.keys(log).length) return { ok: false, error: "الملف مفيهوش أي علامات." };
    return { ok: true, payload: { log: log } };
  }
  function previewImport(p, kidId) {
    var have = kidRead(kidId).log;
    var addDays_ = 0, addMarks = 0, change = 0;
    Object.keys(p.log || {}).forEach(function (k) {
      var cur = have[k] || [];
      var fresh = p.log[k].filter(function (id) { return cur.indexOf(id) < 0; });
      if (fresh.length) { addDays_++; addMarks += fresh.length; }
      if (p.log[k].some(function (id) { return cur.indexOf(id) >= 0; })) change++;
    });
    return { addDays: addDays_, addMarks: addMarks, overlapDays: change, total: addMarks };
  }
  function applyImport(p, kidId) {
    try { if (root.RafiqStore && root.RafiqStore.saveSectionSafety) root.RafiqStore.saveSectionSafety("habits", ["rafiq.habits"]); } catch (e) {}
    var doc = kidRead(kidId);
    var addMarks = 0;
    Object.keys(p.log || {}).forEach(function (k) {
      var cur = doc.log[k] || [];
      p.log[k].forEach(function (id) {
        if (cur.indexOf(id) < 0) { cur.push(id); addMarks++; }
      });
      if (cur.length) doc.log[k] = cur;
    });
    kidWrite(kidId, doc);
    return { ok: true, addMarks: addMarks };
  }

  var api = {
    VERSION: VERSION, dateKey: dateKey, weekStart: weekStart, weekKeys: weekKeys, monthKey: monthKey,
    defaultCategories: defaultCategories, seedIfEmpty: seedIfEmpty, categories: categories, habits: habits, habitById: habitById,
    addCategory: addCategory, updateCategory: updateCategory, removeCategory: removeCategory, restoreCategory: restoreCategory,
    addHabit: addHabit, updateHabit: updateHabit, removeHabit: removeHabit, restoreHabit: restoreHabit, restoreDefaults: restoreDefaults,
    kidRead: kidRead, isDone: isDone, toggle: toggle, totalHabits: totalHabits,
    dayScore: dayScore, weekScore: weekScore, monthProgress: monthProgress, monthAll: monthAll, monthScore: monthScore,
    streak: streak, totalCount: totalCount, counters: counters,
    payload: payload, fileName: fileName, parseImport: parseImport, previewImport: previewImport, applyImport: applyImport
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqHabits = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
