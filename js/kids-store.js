/* رفيق — قسم «الأولاد»: بيانات كل ولد لوحده، التقييم، والتصدير.
   كل ولد له مفتاح تخزين مستقل (rafiq.kid.<id>.v1) عشان بياناته ما تتلخبطش مع حد تاني. */
(function (root) {
  "use strict";

  var S = root.RafiqStore;
  var VERSION = 1;
  var IDX = "rafiq.kids.v1";
  var PREFIX = "rafiq.kid.";

  /* المحاور الخمسة وتحت كل واحد ٤ سمات — المجموع ٢٠ */
  var AXES = [
    { id: "iman",  name: "إيماني",      traits: ["الصلاة في وقتها", "ذكر وقرآن", "صدق الحديث", "احترام الحلال والحرام"] },
    { id: "suluk", name: "سلوكي",       traits: ["بر الوالدين", "أدب مع الناس", "هدوء عند الغضب", "أمانة وصدق"] },
    { id: "aql",   name: "عقلي",        traits: ["مذاكرة ومهام دراسية", "قراءة", "تركيز وانتباه", "سؤال وفهم"] },
    { id: "usra",  name: "أسري",        traits: ["مساعدة في البيت", "صلة الأرحام", "مشاركة إخوته", "احترام كبير البيت"] },
    { id: "nafs",  name: "إدارة الذات", traits: ["ترتيب حاجاته", "النوم في وقته", "الشاشة في حدودها", "يعتمد على نفسه"] }
  ];
  /* سلّم من ٠ لـ ٣ — كله في الاتجاه الموجب، مفيش سالب ولا خصم */
  var SCALE = [
    { v: 0, label: "لا" },
    { v: 1, label: "أحيانًا" },
    { v: 2, label: "غالبًا" },
    { v: 3, label: "دائمًا" }
  ];
  var AXIS_MAX = 12;   /* ٤ سمات × ٣ */
  var TOTAL_MAX = 60;  /* ٥ محاور × ١٢ */

  var TYPES = { daily: "كل يوم", weekly: "كل أسبوع" };
  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  var POINT_CHOICES = [5, 10, 15, 20];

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
  function newId() { return "k" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }

  /* ---------- مفاتيح الفترة: اليوم بيبدأ الساعة اللي المستخدم يختارها، والأسبوع بيبدأ السبت ---------- */
  function pad(v) { return String(v).padStart(2, "0"); }
  function weekKey(date, dayStart) {
    var d = new Date((date instanceof Date ? date : new Date()).getTime());
    d.setHours(d.getHours() - (Number.isFinite(Number(dayStart)) ? Number(dayStart) : 4));
    var diff = (d.getDay() + 1) % 7; /* السبت = ٠ */
    d.setDate(d.getDate() - diff);
    return "w" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function periodKeyFor(task, date, dayStart) {
    return task && task.type === "weekly" ? weekKey(date, dayStart) : S.dayKey(date || new Date(), dayStart);
  }

  function validRewardMonth(value) {
    return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
  }
  function rewardMonth(value) {
    if (!value) return null;
    var d = new Date(value);
    return Number.isFinite(d.getTime()) ? S.dayKey(d, S.getSettings().dayStart).slice(0, 7) : null;
  }
  function previousRewardMonth(month) {
    if (!validRewardMonth(month)) return null;
    var year = Number(month.slice(0, 4)), m = Number(month.slice(5));
    return m === 1 ? String(year - 1).padStart(4, "0") + "-12" : month.slice(0, 5) + pad(m - 1);
  }
  function rolloverSourceMonth(entry) {
    if (!entry || entry.itemId !== "rollover" || entry.status !== "approved") return null;
    if (validRewardMonth(entry.sourceMonth)) return entry.sourceMonth;
    // السجل القديم مفيهوش شهر استحقاق: نعتبر شهر تسجيله شهر الصرف، من غير خصم أو إعادة كتابة.
    return previousRewardMonth(rewardMonth(entry.at));
  }
  function cleanRolloverMonths(value) {
    var clean = {};
    Object.keys(value && typeof value === "object" ? value : {}).forEach(function (month) {
      if (validRewardMonth(month) && value[month] === true) clean[month] = true;
    });
    return clean;
  }

  /* ---------- فهرس الأولاد ---------- */
  function index() {
    var idx = read(IDX, null);
    if (!idx || !Array.isArray(idx.order)) idx = { version: VERSION, order: [], pin: null };
    idx.order = idx.order.filter(function (x) { return typeof x === "string"; });
    return idx;
  }
  function saveIndex(idx) { idx.version = VERSION; write(IDX, idx); }

  function listKids() {
    return index().order.map(function (id) {
      var doc = read(PREFIX + id + ".v1", null);
      if (!doc || !doc.id) return null;
      return { id: doc.id, name: doc.name || "ولد", createdAt: doc.createdAt || null };
    }).filter(Boolean);
  }

  function emptyKid(id, name) {
    return {
      version: VERSION,
      id: id,
      name: name,
      createdAt: new Date().toISOString(),
      tasks: [],
      eval: { scores: {}, updatedAt: null, history: [] }
    };
  }

  function getKid(id) {
    var doc = read(PREFIX + id + ".v1", null);
    if (!doc || doc.id !== id) return null;
    if (!Array.isArray(doc.tasks)) doc.tasks = [];
    if (!doc.eval || typeof doc.eval !== "object") doc.eval = { scores: {}, updatedAt: null, history: [] };
    if (!doc.eval.scores || typeof doc.eval.scores !== "object") doc.eval.scores = {};
    if (!Array.isArray(doc.eval.history)) doc.eval.history = [];
    return doc;
  }
  function saveKid(doc) {
    if (!doc || !doc.id) return false;
    doc.version = VERSION;
    doc.updatedAt = new Date().toISOString();
    return write(PREFIX + doc.id + ".v1", doc);
  }

  function addKid(name) {
    var cleanName = clean(name, 40);
    if (!cleanName) return null;
    var id = newId();
    var doc = emptyKid(id, cleanName);
    if (!saveKid(doc)) return null;
    var idx = index();
    idx.order.push(id);
    saveIndex(idx);
    return { id: id, name: cleanName };
  }
  function renameKid(id, name) {
    var doc = getKid(id);
    if (!doc) return null;
    var cleanName = clean(name, 40);
    if (!cleanName) return null;
    doc.name = cleanName;
    saveKid(doc);
    return doc;
  }
  function restoreKid(doc) {
    if (!doc || !doc.id) return false;
    saveKid(doc);
    var idx = index();
    if (idx.order.indexOf(doc.id) < 0) { idx.order.push(doc.id); saveIndex(idx); }
    return true;
  }
  function removeKid(id) {
    var idx = index();
    var before = idx.order.length;
    idx.order = idx.order.filter(function (x) { return x !== id; });
    if (idx.order.length === before) return false;
    saveIndex(idx);
    try { localStorage.removeItem(PREFIX + id + ".v1"); } catch (e) { /* مش مشكلة */ }
    return true;
  }

  /* ---------- المهام ---------- */
  function addTask(id, opts) {
    var doc = getKid(id);
    if (!doc) return null;
    var o = opts || {};
    var title = clean(o.title, 80);
    if (!title) return null;
    var type = o.type === "weekly" ? "weekly" : "daily";
    var points = Number(o.points);
    if (POINT_CHOICES.indexOf(points) < 0) points = type === "weekly" ? 15 : 10;
    var task = { id: "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), title: title, type: type, points: points, createdAt: new Date().toISOString(), checks: {} };
    doc.tasks.push(task);
    saveKid(doc);
    return task;
  }
  function removeTask(id, taskId) {
    var doc = getKid(id);
    if (!doc) return null;
    var at = -1;
    for (var i = 0; i < doc.tasks.length; i++) if (doc.tasks[i].id === taskId) { at = i; break; }
    if (at < 0) return null;
    var task = doc.tasks.splice(at, 1)[0];
    saveKid(doc);
    return { task: task, index: at };
  }
  function restoreTask(id, task, at) {
    var doc = getKid(id);
    if (!doc || !task) return false;
    doc.tasks.splice(Math.max(0, Math.min(at || 0, doc.tasks.length)), 0, task);
    return saveKid(doc);
  }
  function markDone(id, taskId, periodKey) {
    var doc = getKid(id);
    if (!doc) return null;
    var task = null;
    for (var i = 0; i < doc.tasks.length; i++) if (doc.tasks[i].id === taskId) { task = doc.tasks[i]; break; }
    if (!task) return null;
    if (!task.checks || typeof task.checks !== "object") task.checks = {};
    var entry = task.checks[periodKey] || null;
    if (entry && entry.approved) return task; /* بعد الموافقة مفيش رجوع: النقطة بتفضل */
    if (entry && entry.done) delete task.checks[periodKey];
    else task.checks[periodKey] = { done: true, approved: false, doneAt: new Date().toISOString(), approvedAt: null };
    saveKid(doc);
    return task;
  }
  function approve(id, taskId, periodKey) {
    var doc = getKid(id);
    if (!doc) return null;
    var task = null;
    for (var i = 0; i < doc.tasks.length; i++) if (doc.tasks[i].id === taskId) { task = doc.tasks[i]; break; }
    if (!task || !task.checks || !task.checks[periodKey]) return null;
    var entry = task.checks[periodKey];
    if (entry.approved) return task;
    entry.approved = true;
    entry.approvedAt = new Date().toISOString();
    saveKid(doc);
    return task;
  }

  function stateOf(task, periodKey) {
    var e = task && task.checks ? task.checks[periodKey] : null;
    return { done: !!(e && e.done), approved: !!(e && e.approved), at: e && e.doneAt ? e.doneAt : null };
  }

  /* ---------- النقاط: بتزيد بس ---------- */
  function points(id) {
    var doc = getKid(id);
    if (!doc) return { total: 0, today: 0 };
    var today = S.dayKey(new Date(), S.getSettings().dayStart);
    var total = 0, todayPts = 0;
    doc.tasks.forEach(function (t) {
      Object.keys(t.checks || {}).forEach(function (key) {
        var e = t.checks[key];
        if (!e || !e.approved) return;
        total += Number(t.points) || 0;
        if (key === today) todayPts += Number(t.points) || 0;
      });
    });
    return { total: total, today: todayPts };
  }

  /* ملخّص النهاردة: كام مهمة يومية، كام خلص، كام مستنية موافقة */
  function todaySummary(id) {
    var doc = getKid(id);
    var dayStart = S.getSettings().dayStart;
    if (!doc) return { daily: 0, done: 0, approved: 0, pending: 0, weeklyDone: 0, weekly: 0 };
    var dayK = S.dayKey(new Date(), dayStart);
    var weekK = weekKey(new Date(), dayStart);
    var out = { daily: 0, done: 0, approved: 0, pending: 0, weekly: 0, weeklyDone: 0 };
    doc.tasks.forEach(function (t) {
      var key = t.type === "weekly" ? weekK : dayK;
      var st = stateOf(t, key);
      if (t.type === "weekly") {
        out.weekly++;
        if (st.done) out.weeklyDone++;
      } else {
        out.daily++;
        if (st.done) out.done++;
      }
      if (st.done && !st.approved) out.pending++;
      if (st.approved) out.approved++;
    });
    return out;
  }

  /* ---------- التقييم (لك إنت بس) ---------- */
  function evalOf(id) {
    var doc = getKid(id);
    var scores = (doc && doc.eval && doc.eval.scores) || {};
    var axes = AXES.map(function (ax) {
      var arr = Array.isArray(scores[ax.id]) ? scores[ax.id] : [];
      var vals = [];
      var sum = 0;
      for (var i = 0; i < 4; i++) {
        var v = Number(arr[i]);
        v = Number.isFinite(v) ? Math.max(0, Math.min(3, Math.round(v))) : 0;
        vals.push(v);
        sum += v;
      }
      return { id: ax.id, name: ax.name, traits: ax.traits, values: vals, sum: sum, max: AXIS_MAX, filled: vals.some(function (x) { return x > 0; }) };
    });
    var total = axes.reduce(function (n, a) { return n + a.sum; }, 0);
    return {
      axes: axes,
      total: total,
      max: TOTAL_MAX,
      updatedAt: (doc && doc.eval && doc.eval.updatedAt) || null,
      filled: !!((doc && doc.eval && doc.eval.updatedAt))
    };
  }

  function setScore(id, axisId, index, value) {
    var doc = getKid(id);
    if (!doc) return null;
    var ax = null;
    for (var i = 0; i < AXES.length; i++) if (AXES[i].id === axisId) { ax = AXES[i]; break; }
    if (!ax) return null;
    var idx = Number(index);
    if (!(idx >= 0 && idx < 4)) return null;
    var v = Math.max(0, Math.min(3, Math.round(Number(value) || 0)));
    if (!Array.isArray(doc.eval.scores[ax.id])) doc.eval.scores[ax.id] = [0, 0, 0, 0];
    doc.eval.scores[ax.id][idx] = v;
    doc.eval.updatedAt = new Date().toISOString();
    var e = evalOfDoc(doc);
    doc.eval.history.unshift({ at: doc.eval.updatedAt, total: e.total, axes: JSON.parse(JSON.stringify(doc.eval.scores)) });
    doc.eval.history = doc.eval.history.slice(0, 30);
    saveKid(doc);
    return e;
  }
  function evalOfDoc(doc) {
    var scores = (doc && doc.eval && doc.eval.scores) || {};
    var total = 0;
    AXES.forEach(function (ax) {
      var arr = Array.isArray(scores[ax.id]) ? scores[ax.id] : [];
      for (var i = 0; i < 4; i++) {
        var v = Number(arr[i]);
        total += Number.isFinite(v) ? Math.max(0, Math.min(3, Math.round(v))) : 0;
      }
    });
    return { total: total, max: TOTAL_MAX };
  }

  /* ---------- رقم سري بسيط (ستارة مش خزنة) ---------- */
  function hash(text) {
    var h = 2166136261;
    var s = String(text);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }
  function hasPin() { var idx = index(); return !!(idx.pin && idx.pin.hash); }
  function setPin(pin) {
    var p = clean(pin, 8).replace(/\D/g, "");
    if (p.length < 4) return false;
    var idx = index();
    idx.pin = { hash: hash("rafiq:" + p), at: new Date().toISOString() };
    saveIndex(idx);
    return true;
  }
  function checkPin(pin) {
    var idx = index();
    if (!idx.pin || !idx.pin.hash) return false;
    return hash("rafiq:" + clean(pin, 8).replace(/\D/g, "")) === idx.pin.hash;
  }
  function clearPin() { var idx = index(); idx.pin = null; saveIndex(idx); }

  /* ---------- تصدير جزء جزء ---------- */
  var PART_NAMES = { tasks: "مهامه", eval: "تقييمه", points: "نقاطه ومكافآته", money: "مصروفه وجراره", cal: "تقويمه ودروسه", all: "كل حاجة" };
  function payload(id, part) {
    var doc = getKid(id);
    if (!doc) return null;
    var p = part === "tasks" || part === "eval" || part === "points" || part === "money" || part === "cal" ? part : "all";
    var data = { kid: { id: doc.id, name: doc.name } };
    if (p === "tasks" || p === "all") data.tasks = doc.tasks;
    if (p === "eval" || p === "all") data.eval = doc.eval;
    if (p === "points" || p === "all") data.points = doc.points || { log: [], claims: [] };
    if (p === "money" || p === "all") data.money = doc.money || { entries: [] };
    if (p === "cal" || p === "all") data.cal = doc.cal || { events: [], lessons: [], attendance: {} };
    return {
      app: "rafiq",
      kind: "kid-part",
      part: "kids-" + p,
      version: VERSION,
      exportedAt: new Date().toISOString(),
      data: data
    };
  }
  function fileName(id, part) {
    var doc = getKid(id);
    var name = (doc ? doc.name : "walad").replace(/[\\/:*?"<>|\s]+/g, "-").slice(0, 24) || "walad";
    var d = new Date();
    var stamp = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    var tag = part === "tasks" ? "مهام" : part === "eval" ? "تقييم" : part === "points" ? "نقاط" : part === "money" ? "مصروف" : part === "cal" ? "تقويم" : "كل-حاجة";
    return "rafiq-" + name + "-" + tag + "-" + stamp + ".json";
  }

  /* ---------- استيراد: دمج من غير مسح ---------- */
  function parseImport(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: "الملف مش ملف JSON صالح." }; }
    if (!obj || typeof obj !== "object") return { ok: false, error: "الملف فاضي أو مش مقروء." };
    if (obj.app !== "rafiq") return { ok: false, error: "الملف ده مش من رفيق." };
    if (String(obj.part || "").indexOf("kids-") !== 0) return { ok: false, error: "الملف ده مش من قسم الأولاد." };
    if (Number(obj.version) > VERSION) return { ok: false, error: "الملف من نسخة أحدث من التطبيق." };
    var data = obj.data;
    if (!data || typeof data !== "object") return { ok: false, error: "الملف مفيهوش بيانات." };
    var out = { part: obj.part, exportedAt: obj.exportedAt || null, kid: { id: null, name: "ولد" }, tasks: [], eval: null, points: null, money: null, cal: null };
    if (data.cal && typeof data.cal === "object") {
      var calEvents = [], calLessons = [], calAtt = {};
      (Array.isArray(data.cal.events) ? data.cal.events : []).forEach(function (e) {
        if (!e || typeof e !== "object") return;
        var title = clean(e.title, 80);
        if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(String(e.date || ""))) return;
        calEvents.push({
          id: typeof e.id === "string" && e.id ? e.id.slice(0, 40) : "e" + Math.random().toString(36).slice(2, 8),
          title: title,
          date: String(e.date),
          time: /^([01]\d|2[0-3]):[0-5]\d$/.test(String(e.time || "")) ? String(e.time) : "",
          place: clean(e.place, 60),
          note: clean(e.note, 200),
          repeat: ["none", "weekly", "monthly", "yearly"].indexOf(e.repeat) >= 0 ? e.repeat : "none",
          createdAt: typeof e.createdAt === "string" ? e.createdAt : null
        });
      });
      (Array.isArray(data.cal.lessons) ? data.cal.lessons : []).forEach(function (l) {
        if (!l || typeof l !== "object") return;
        var subject = clean(l.subject, 60);
        if (!subject) return;
        var day = Number(l.day);
        calLessons.push({
          id: typeof l.id === "string" && l.id ? l.id.slice(0, 40) : "l" + Math.random().toString(36).slice(2, 8),
          subject: subject,
          day: Number.isFinite(day) && day >= 0 && day <= 6 ? Math.round(day) : 6,
          time: /^([01]\d|2[0-3]):[0-5]\d$/.test(String(l.time || "")) ? String(l.time) : "16:00",
          teacher: clean(l.teacher, 40),
          place: clean(l.place, 40),
          createdAt: typeof l.createdAt === "string" ? l.createdAt : null
        });
      });
      var att = data.cal.attendance && typeof data.cal.attendance === "object" ? data.cal.attendance : {};
      Object.keys(att).forEach(function (k) {
        if (!/^[A-Za-z0-9_-]{1,40}@\d{4}-\d{2}-\d{2}$/.test(k)) return;
        if (att[k] === "present" || att[k] === "absent") calAtt[k] = att[k];
      });
      if (calEvents.length || calLessons.length || Object.keys(calAtt).length) {
        out.cal = { events: calEvents.slice(0, 800), lessons: calLessons.slice(0, 200), attendance: calAtt };
      }
    }
    if (data.money && typeof data.money === "object" && Array.isArray(data.money.entries)) {
      out.money = { entries: data.money.entries.filter(function (e) { return e && typeof e === "object" && e.id; }).slice(0, 500) };
    }
    if (data.points && typeof data.points === "object") {
      var pl = Array.isArray(data.points.log) ? data.points.log : [];
      var pc = Array.isArray(data.points.claims) ? data.points.claims : [];
      out.points = { log: pl.filter(function (x) { return x && typeof x === "object" && x.id; }),
                     claims: pc.filter(function (x) { return x && typeof x === "object" && x.id; }),
                     rolloverMonths: cleanRolloverMonths(data.points.rolloverMonths) };
    }
    if (data.kid && typeof data.kid === "object") {
      if (typeof data.kid.id === "string") out.kid.id = data.kid.id.slice(0, 40);
      var nm = clean(data.kid.name, 40);
      if (nm) out.kid.name = nm;
    }
    if (Array.isArray(data.tasks)) {
      data.tasks.forEach(function (t) {
        if (!t || typeof t !== "object") return;
        var title = clean(t.title, 80);
        if (!title) return;
        var checks = {};
        if (t.checks && typeof t.checks === "object") {
          Object.keys(t.checks).forEach(function (key) {
            if (!/^(\d{4}-\d{2}-\d{2}|w\d{4}-\d{2}-\d{2})$/.test(key)) return;
            var e = t.checks[key];
            if (!e || typeof e !== "object") return;
            checks[key] = {
              done: !!e.done,
              approved: !!e.approved,
              doneAt: typeof e.doneAt === "string" ? e.doneAt : null,
              approvedAt: typeof e.approvedAt === "string" ? e.approvedAt : null
            };
          });
        }
        var pts = Number(t.points);
        out.tasks.push({
          id: typeof t.id === "string" && t.id ? t.id.slice(0, 40) : "m" + Math.random().toString(36).slice(2, 8),
          title: title,
          type: t.type === "weekly" ? "weekly" : "daily",
          points: POINT_CHOICES.indexOf(pts) >= 0 ? pts : (t.type === "weekly" ? 15 : 10),
          createdAt: typeof t.createdAt === "string" ? t.createdAt : null,
          checks: checks
        });
      });
    }
    if (data.eval && typeof data.eval === "object") {
      var scores = {};
      AXES.forEach(function (ax) {
        var arr = data.eval.scores && Array.isArray(data.eval.scores[ax.id]) ? data.eval.scores[ax.id] : null;
        if (!arr) return;
        scores[ax.id] = [0, 1, 2, 3].map(function (i) {
          var v = Number(arr[i]);
          return Number.isFinite(v) ? Math.max(0, Math.min(3, Math.round(v))) : 0;
        });
      });
      out.eval = { scores: scores, updatedAt: typeof data.eval.updatedAt === "string" ? data.eval.updatedAt : null };
    }
    if (!out.tasks.length && !out.eval && !(out.points && (out.points.log.length || out.points.claims.length || Object.keys(out.points.rolloverMonths).length)) && !(out.money && out.money.entries.length) && !out.cal) return { ok: false, error: "الملف مفيهوش أي بيانات معروفة." };
    return { ok: true, payload: out };
  }

  /* المعاينة: بتورّي هيتضاف إيه، ومش بتغيّر حاجة */
  function previewImport(payload, targetId) {
    var doc = targetId ? getKid(targetId) : null;
    var rows = [];
    if (payload.tasks && payload.tasks.length) {
      var existing = {};
      (doc ? doc.tasks : []).forEach(function (t) { existing[t.id] = t; });
      var add = 0, skip = 0, extraChecks = 0;
      payload.tasks.forEach(function (t) {
        var cur = existing[t.id];
        if (!cur) { add++; return; }
        skip++;
        Object.keys(t.checks || {}).forEach(function (k) {
          if (t.checks[k].approved && !(cur.checks && cur.checks[k])) extraChecks++;
        });
      });
      rows.push({
        part: "tasks",
        name: "مهام " + payload.kid.name,
        summary: n(payload.tasks.length) + " مهمة في الملف",
        detail: n(add) + " هتتضاف" + (skip ? " · " + n(skip) + " موجودة عندك بالفعل" : ""),
        add: add, skip: skip
      });
    }
    if (payload.eval) {
      var hasEval = !!(doc && doc.eval && doc.eval.updatedAt);
      rows.push({
        part: "eval",
        name: "تقييم " + payload.kid.name,
        summary: n(20) + " سمة في " + n(5) + " محاور",
        detail: hasEval ? "عندك تقييم محفوظ — مش هيتغيّر" : "هيتضاف تقييم من الملف",
        add: hasEval ? 0 : 1, skip: hasEval ? 1 : 0
      });
    }
    if (payload.cal) {
      var cdoc = doc && doc.cal ? doc.cal : { events: [], lessons: [], attendance: {} };
      var haveEv = {}, haveLs = {};
      (cdoc.events || []).forEach(function (e) { haveEv[e.id] = true; });
      (cdoc.lessons || []).forEach(function (l) { haveLs[l.id] = true; });
      var addEv = 0, addLs = 0;
      (payload.cal.events || []).forEach(function (e) { if (!haveEv[e.id]) addEv++; });
      (payload.cal.lessons || []).forEach(function (l) { if (!haveLs[l.id]) addLs++; });
      rows.push({
        part: "cal",
        name: "تقويم " + payload.kid.name + " ودروسه",
        summary: n((payload.cal.events || []).length) + " حدث و " + n((payload.cal.lessons || []).length) + " حصة في الملف",
        detail: n(addEv + addLs) + " هيتضاف" + (addEv + addLs < (payload.cal.events || []).length + (payload.cal.lessons || []).length ? " · الباقي موجود عندك" : ""),
        add: addEv + addLs, skip: 0
      });
    }
    return { rows: rows, targetId: targetId || null, kidName: payload.kid.name };
  }

  function applyImport(payload, targetId) {
    try { if (root.RafiqStore && root.RafiqStore.saveSectionSafety) root.RafiqStore.saveSectionSafety("kids", ["rafiq.kid."]); } catch (e) {}
    var doc = targetId ? getKid(targetId) : null;
    var created = false;
    if (!doc) {
      var made = addKid(payload.kid.name);
      if (!made) return { ok: false, error: "مش قادر أعمل مساحة للولد." };
      doc = getKid(made.id);
      created = true;
    }
    var added = 0, skipped = 0, evalApplied = false;
    (payload.tasks || []).forEach(function (t) {
      var cur = null;
      for (var i = 0; i < doc.tasks.length; i++) if (doc.tasks[i].id === t.id) { cur = doc.tasks[i]; break; }
      if (!cur) { doc.tasks.push(t); added++; return; }
      skipped++;
      /* الموجود بيفضل زي ما هو، والناقص بس بيتضاف */
      if (!cur.checks || typeof cur.checks !== "object") cur.checks = {};
      Object.keys(t.checks || {}).forEach(function (k) {
        if (!cur.checks[k]) cur.checks[k] = t.checks[k];
      });
    });
    if (payload.eval && !(doc.eval && doc.eval.updatedAt)) {
      doc.eval = { scores: payload.eval.scores || {}, updatedAt: payload.eval.updatedAt || new Date().toISOString(), history: [] };
      evalApplied = true;
    }
    var pointsAdded = 0;
    if (payload.points) {
      if (!doc.points || typeof doc.points !== "object") doc.points = { log: [], claims: [] };
      if (!Array.isArray(doc.points.log)) doc.points.log = [];
      if (!Array.isArray(doc.points.claims)) doc.points.claims = [];
      var seenLog = Object.create(null), seenClaim = Object.create(null);
      var paid = cleanRolloverMonths(doc.points.rolloverMonths);
      doc.points.log.forEach(function (e) {
        seenLog[e.id] = true;
        var month = rolloverSourceMonth(e);
        if (month) paid[month] = true;
      });
      doc.points.claims.forEach(function (c) { seenClaim[c.id] = true; });
      var legacyMonths = {};
      (payload.points.log || []).forEach(function (e) {
        var month = rolloverSourceMonth(e);
        if (seenLog[e.id] || (month && paid[month])) return;
        doc.points.log.push(e); seenLog[e.id] = true; pointsAdded++;
        // بنحافظ على النسخة القديمة زي ما هي في الاستيراد الأول؛ الصفوف الجديدة ما تتكررش بالشهر.
        if (month && validRewardMonth(e.sourceMonth)) paid[month] = true;
        else if (month) legacyMonths[month] = true;
      });
      doc.points.rolloverMonths = Object.assign(paid, legacyMonths, cleanRolloverMonths(payload.points.rolloverMonths));
      (payload.points.claims || []).forEach(function (c) {
        if (!seenClaim[c.id]) { doc.points.claims.push(c); seenClaim[c.id] = true; pointsAdded++; }
      });
    }
    var moneyAdded = 0;
    if (payload.money && Array.isArray(payload.money.entries)) {
      if (!doc.money || typeof doc.money !== "object") doc.money = { entries: [] };
      if (!Array.isArray(doc.money.entries)) doc.money.entries = [];
      var seenMoney = {};
      doc.money.entries.forEach(function (e) { seenMoney[e.id] = true; });
      payload.money.entries.forEach(function (e) { if (!seenMoney[e.id]) { doc.money.entries.push(e); moneyAdded++; } });
    }
    var calAdded = 0;
    if (payload.cal) {
      if (!doc.cal || typeof doc.cal !== "object") doc.cal = { events: [], lessons: [], attendance: {} };
      if (!Array.isArray(doc.cal.events)) doc.cal.events = [];
      if (!Array.isArray(doc.cal.lessons)) doc.cal.lessons = [];
      if (!doc.cal.attendance || typeof doc.cal.attendance !== "object") doc.cal.attendance = {};
      var seenEv = {}, seenLs = {};
      doc.cal.events.forEach(function (e) { seenEv[e.id] = true; });
      doc.cal.lessons.forEach(function (l) { seenLs[l.id] = true; });
      (payload.cal.events || []).forEach(function (e) { if (!seenEv[e.id]) { doc.cal.events.push(e); seenEv[e.id] = true; calAdded++; } });
      (payload.cal.lessons || []).forEach(function (l) { if (!seenLs[l.id]) { doc.cal.lessons.push(l); seenLs[l.id] = true; calAdded++; } });
      Object.keys(payload.cal.attendance || {}).forEach(function (k) {
        if (!doc.cal.attendance[k]) { doc.cal.attendance[k] = payload.cal.attendance[k]; calAdded++; }
      });
    }
    saveKid(doc);
    return { ok: true, kidId: doc.id, kidName: doc.name, created: created, added: added, skipped: skipped, evalApplied: evalApplied, pointsAdded: pointsAdded, moneyAdded: moneyAdded, calAdded: calAdded };
  }

  var api = {
    VERSION: VERSION, AXES: AXES, SCALE: SCALE, AXIS_MAX: AXIS_MAX, TOTAL_MAX: TOTAL_MAX,
    TYPES: TYPES, POINT_CHOICES: POINT_CHOICES, PART_NAMES: PART_NAMES,
    weekKey: weekKey, periodKeyFor: periodKeyFor,
    rewardMonth: rewardMonth, previousRewardMonth: previousRewardMonth,
    rolloverSourceMonth: rolloverSourceMonth, cleanRolloverMonths: cleanRolloverMonths,
    listKids: listKids, getKid: getKid, saveKid: saveKid, addKid: addKid, renameKid: renameKid, removeKid: removeKid, restoreKid: restoreKid,
    addTask: addTask, removeTask: removeTask, restoreTask: restoreTask,
    markDone: markDone, approve: approve, stateOf: stateOf, points: points, todaySummary: todaySummary,
    evalOf: evalOf, setScore: setScore,
    hasPin: hasPin, setPin: setPin, checkPin: checkPin, clearPin: clearPin,
    payload: payload, fileName: fileName,
    parseImport: parseImport, previewImport: previewImport, applyImport: applyImport
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqKids = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
