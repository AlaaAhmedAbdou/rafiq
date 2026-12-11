/* رفيق — النسخة الشاملة والاسترجاع (بيانات).
   ملف واحد فيه كل الأجزاء. الاسترجاع بيعرض الأول، وبيضيف بس، ومش بيمسح أي حاجة عندك. */
(function (root) {
  "use strict";

  var VERSION = 1;
  var APP = "rafiq";
  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }

  function S() { return root.RafiqStore; }
  function K() { return root.RafiqKids; }
  function T() { return root.RafiqTraits; }
  function H() { return root.RafiqHabits; }
  function N() { return root.RafiqNotes; }
  function G() { return root.RafiqGoals; }
  function Home() { return root.RafiqHome; }
  function Car() { return root.RafiqCar; }
  function F() { return root.RafiqFamily; }
  function Deb() { return root.RafiqDebts; }
  function Wk() { return root.RafiqWork; }
  function Rem() { return root.RafiqReminders; }
  function PT() { return root.RafiqTasks; }

  var SECTIONS = [
    { id: "app", name: "التاسكات والمزاج وإعدادات المواقيت" },
    { id: "kids", name: "الأولاد ومهامهم ونقاطهم" },
    { id: "traits", name: "السمات والمواضيع" },
    { id: "habits", name: "العادات" },
    { id: "me", name: "مساحتي (ملاحظاتي وأهدافي)" },
    { id: "ptasks", name: "تاسكاتي (قوايم وتواريخ)" },
    { id: "notes", name: "الملاحظات ودفتر اليوم" },
    { id: "goals", name: "الأهداف" },
    { id: "home", name: "البيت والميزانية" },
    { id: "debts", name: "الأقساط والديون" },
    { id: "work", name: "العمل (مهام ومتابعات)" },
    { id: "car", name: "العربية" },
    { id: "family", name: "الأهل وصلة الرحم" },
    { id: "reminders", name: "التنبيهات" },
    { id: "voice", name: "التسجيلات الصوتية (الأسماء والمواعيد)" },
    { id: "scan", name: "صفحات السكانر (الأقسام والمواعيد)" },
    { id: "life", name: "مساحتي الثانية (الصندوق والعبادات والوعود والصحة والدوا والفلوس والرسومات والتعلّم واللعبة)" }
  ];

  function kidList() {
    var k = K();
    return k && k.listKids ? (k.listKids() || []) : [];
  }

  /* ---------- التجميع ---------- */
  var LIFE_KEYS = [
    "rafiq.inbox.v1", "rafiq.worship.v1", "rafiq.promises.v1", "rafiq.health.v1",
    "rafiq.meds.v1", "rafiq.wallet.v1", "rafiq.drawings.v1", "rafiq.learning.v1", "rafiq.game.v1"
  ];
  function readRaw(key) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  /* دمج بيضيف بس: مفيش حاجة عندك بتتمسح */
  function mergeAddOnly(cur, inc) {
    if (Array.isArray(inc)) {
      var base = Array.isArray(cur) ? cur.slice() : [];
      var seen = {};
      base.forEach(function (x) { if (x && x.id) seen[x.id] = true; });
      inc.forEach(function (x) {
        if (x && x.id) { if (!seen[x.id]) { base.push(x); seen[x.id] = true; } }
        else base.push(x);
      });
      return base;
    }
    if (inc && typeof inc === "object") {
      var out = cur && typeof cur === "object" && !Array.isArray(cur) ? Object.assign({}, cur) : {};
      Object.keys(inc).forEach(function (k) {
        if (out[k] === undefined) out[k] = inc[k];
        else out[k] = mergeAddOnly(out[k], inc[k]);
      });
      return out;
    }
    return cur === undefined ? inc : cur;
  }

  function build() {
    var data = { kids: [], perKid: {} };
    ["traits", "habits", "notes", "goals"].forEach(function (id) { data.perKid[id] = []; });
    var s = S();
    if (s && s.buildPayload) data.app = s.buildPayload("all");
    kidList().forEach(function (kid) {
      var k = K();
      if (k && k.payload) {
        var kp = k.payload(kid.id, "all");
        if (kp) data.kids.push(kp);
      }
      if (T() && T().payload) { var tp = T().payload(kid.id, kid.name); if (tp) data.perKid.traits.push(tp); }
      if (H() && H().payload) { var hp = H().payload(kid.id, kid.name); if (hp) data.perKid.habits.push(hp); }
      if (N() && N().payload) { var np = N().payload(kid.id, kid.name); if (np) data.perKid.notes.push(np); }
      if (G() && G().payload) { var gp = G().payload(kid.id, kid.name); if (gp) data.perKid.goals.push(gp); }
    });
    /* مساحتي: مستند معزول بيتحفظ لوحده، ومش تابع لأي ولد */
    if (N() && N().payload) {
      data.me = {
        notes: N().payload("me", "أنا"),
        goals: G() && G().payload ? G().payload("me", "أنا") : null,
        habits: H() && H().payload ? H().payload("me", "أنا") : null
      };
    }
    if (PT() && PT().payload) data.ptasks = PT().payload();
    if (Home() && Home().payload) data.home = Home().payload();
    if (Deb() && Deb().payload) data.debts = Deb().payload();
    if (Wk() && Wk().payload) data.work = Wk().payload();
    if (Car() && Car().payload) data.car = Car().payload();
    if (F() && F().payload) data.family = F().payload();
    try {
      var raw = localStorage.getItem("rafiq.reminders.v1");
      data.reminders = raw ? JSON.parse(raw) : null;
    } catch (e) { data.reminders = null; }
    try {
      var vc = root.RafiqVoice || (typeof RafiqVoice !== "undefined" ? RafiqVoice : null);
      data.voice = vc && vc.payload ? vc.payload() : null;
    } catch (e) { data.voice = null; }
    try {
      var sc = root.RafiqScan || (typeof RafiqScan !== "undefined" ? RafiqScan : null);
      data.scan = sc && sc.payload ? sc.payload() : null;
    } catch (e) { data.scan = null; }
    /* مساحتي الثانية: كل مفاتيح بياناتي الشخصية */
    data.life = {};
    LIFE_KEYS.forEach(function (k) {
      var v = readRaw(k);
      if (v !== null && v !== undefined) data.life[k] = v;
    });
    return {
      app: APP,
      kind: "backup",
      part: "backup",
      version: VERSION,
      exportedAt: new Date().toISOString(),
      data: data
    };
  }
  /* تصفية النسخة حسب اختيار المستخدم: اللي مش متعلّم عليه مبيتحطش في الملف */
  function pruneByScope(data, scope) {
    function on(id) { return !scope || scope[id] !== false; }
    if (!on("tasks")) {
      if (data.app && data.app.data) delete data.app.data.tasks;
      delete data.ptasks;
      (data.kids || []).forEach(function (k) { if (k.data) delete k.data.tasks; });
    }
    if (!on("points")) {
      (data.kids || []).forEach(function (k) {
        if (!k.data) return;
        delete k.data.points;
        delete k.data.claims;
        delete k.data.rewards;
      });
    }
    if (!on("habits")) {
      if (data.perKid) data.perKid.habits = [];
      if (data.me) delete data.me.habits;
    }
    if (!on("notes")) {
      if (data.perKid) data.perKid.notes = [];
      if (data.me) delete data.me.notes;
    }
    if (!on("family")) delete data.family;
    if (!on("home")) delete data.home;
    if (!on("car")) delete data.car;
    if (data.life && typeof data.life === "object") {
      var map = { health: "rafiq.health.v1", wallet: "rafiq.wallet.v1", promises: "rafiq.promises.v1", drawings: "rafiq.drawings.v1", learning: "rafiq.learning.v1" };
      Object.keys(map).forEach(function (sec) { if (!on(sec)) delete data.life[map[sec]]; });
    }
    return data;
  }
  function buildFiltered(scope) {
    var p = build();
    pruneByScope(p.data, scope);
    return p;
  }

  function fileName() {
    var d = new Date();
    return "rafiq-نسخة-شاملة-" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".json";
  }

  /* ---------- القراءة ---------- */
  function parse(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: "الملف مش ملف JSON صالح." }; }
    if (!obj || typeof obj !== "object") return { ok: false, error: "الملف فاضي أو مش مقروء." };
    if (obj.app !== APP) return { ok: false, error: "الملف ده مش من رفيق." };
    if (obj.part !== "backup" && obj.kind !== "backup") return { ok: false, error: "الملف ده مش نسخة شاملة." };
    if (Number(obj.version) > VERSION) return { ok: false, error: "الملف من نسخة أحدث من التطبيق." };
    var data = obj.data && typeof obj.data === "object" ? obj.data : null;
    if (!data) return { ok: false, error: "الملف مفيهوش بيانات." };
    return { ok: true, payload: { data: data, exportedAt: obj.exportedAt || null } };
  }

  /* ---------- المعاينة ---------- */
  function countOf(id, data) {
    var kids = Array.isArray(data.kids) ? data.kids : [];
    if (id === "app") {
      var d = data.app && data.app.data ? data.app.data : {};
      var days = d.tasks && d.tasks.days ? Object.keys(d.tasks.days).length : 0;
      var moodDays = d.mood && d.mood.days ? Object.keys(d.mood.days).length : 0;
      return { rows: [["أيام تاسكات", n(days)], ["أيام مزاج", n(moodDays)], ["إعدادات", d.settings ? "موجودة" : "مفيش"]], total: days + moodDays + (d.settings ? 1 : 0) };
    }
    if (id === "kids") {
      var tasks = 0;
      kids.forEach(function (k) { tasks += (k.data && k.data.tasks ? k.data.tasks.length : 0); });
      return { rows: [["أولاد", n(kids.length)], ["مهام", n(tasks)]], total: kids.length + tasks };
    }
    if (id === "traits" || id === "habits" || id === "notes" || id === "goals") {
      var list = data.perKid && Array.isArray(data.perKid[id]) ? data.perKid[id] : [];
      return { rows: [["ملفات", n(list.length)]], total: list.length };
    }
    if (id === "me") {
      var me = data.me || {};
      var mn = me.notes && me.notes.data && Array.isArray(me.notes.data.notes) ? me.notes.data.notes.length : 0;
      var md = me.notes && me.notes.data && Array.isArray(me.notes.data.diary) ? me.notes.data.diary.length : 0;
      var mg = me.goals && me.goals.data && Array.isArray(me.goals.data.goals) ? me.goals.data.goals.length : 0;
      var mh = 0;
      try {
        var hlog = me.habits && me.habits.data && me.habits.data.log ? me.habits.data.log : {};
        Object.keys(hlog).forEach(function (k) { mh += (hlog[k] || []).length; });
      } catch (e) { mh = 0; }
      return { rows: [["ملاحظات", n(mn)], ["صفحات يوم", n(md)], ["أهداف", n(mg)], ["علامات عاداتك", n(mh)]], total: mn + md + mg + mh };
    }
    if (id === "ptasks") {
      var pt = data.ptasks && data.ptasks.data ? data.ptasks.data : {};
      var ptT = (pt.tasks || []).length, ptL = (pt.lists || []).length;
      var ptOpen = (pt.tasks || []).filter(function (x) { return !x.done; }).length;
      return { rows: [["مهام", n(ptT)], ["مفتوحة", n(ptOpen)], ["قوايم", n(ptL)]], total: ptT + ptL };
    }
    if (id === "home") {
      var h = data.home && data.home.data ? data.home.data : {};
      var hc = (h.categories || []).length, he = (h.entries || []).length, hb = (h.bills || []).length;
      return { rows: [["تصنيفات", n(hc)], ["حركات", n(he)], ["فواتير", n(hb)]], total: hc + he + hb };
    }
    if (id === "car") {
      var c = data.car && data.car.data ? data.car.data : {};
      var cd = (c.dues || []).length, ce = (c.expenses || []).length;
      return { rows: [["مواعيد", n(cd)], ["مصاريف", n(ce)]], total: cd + ce };
    }
    if (id === "debts") {
      var db = data.debts && data.debts.data ? data.debts.data : {};
      var dd = (db.debts || []).length, dp = (db.payments || []).length;
      return { rows: [["أقساط", n(dd)], ["مدفوعات", n(dp)]], total: dd + dp };
    }
    if (id === "work") {
      var wk = data.work && data.work.data ? data.work.data : {};
      var wl = (wk.items || []);
      var wo = wl.filter(function (x) { return x.status !== "done"; }).length;
      return { rows: [["بنود", n(wl.length)], ["مفتوحة", n(wo)]], total: wl.length };
    }
    if (id === "family") {
      var f = data.family && data.family.data ? data.family.data : {};
      var fp = (f.people || []).length, fl = (f.log || []).length;
      return { rows: [["قرايب", n(fp)], ["زيارات", n(fl)]], total: fp + fl };
    }
    if (id === "scan") {
      var sp = data.scan && data.scan.data && Array.isArray(data.scan.data.pages) ? data.scan.data.pages.length : 0;
      return { rows: [["صفحات", n(sp)]], total: sp };
    }
    if (id === "voice") {
      var vi = data.voice && data.voice.data && Array.isArray(data.voice.data.items) ? data.voice.data.items.length : 0;
      return { rows: [["تسجيلات", n(vi)]], total: vi };
    }
    if (id === "life") {
      var LB = data.life && typeof data.life === "object" ? data.life : {};
      function cntOf(key, field) {
        var doc = LB[key];
        if (!doc || typeof doc !== "object") return 0;
        if (Array.isArray(doc)) return doc.length;
        return field && Array.isArray(doc[field]) ? doc[field].length : 0;
      }
      var cInbox = cntOf("rafiq.inbox.v1", "items");
      var cWorship = LB["rafiq.worship.v1"] && LB["rafiq.worship.v1"].days ? Object.keys(LB["rafiq.worship.v1"].days).length : 0;
      var cP = cntOf("rafiq.promises.v1", "items");
      var cH = cntOf("rafiq.health.v1", "items");
      var cM = cntOf("rafiq.meds.v1", "meds");
      var cW = cntOf("rafiq.wallet.v1", "items");
      var cD = cntOf("rafiq.drawings.v1", "items");
      var cLearn = cntOf("rafiq.learning.v1", "items");
      var cGame = LB["rafiq.game.v1"] ? 1 : 0;
      return {
        rows: [["صندوق", n(cInbox)], ["وعود", n(cP)], ["صحة", n(cH)], ["دوا", n(cM)], ["فلوس", n(cW)], ["رسومات", n(cD)], ["تعلّم", n(cLearn)]],
        total: cInbox + cWorship + cP + cH + cM + cW + cD + cLearn + cGame
      };
    }
    if (id === "reminders") {
      return { rows: [["التنبيهات", data.reminders ? "موجودة" : "مفيش"]], total: data.reminders ? 1 : 0 };
    }
    return { rows: [], total: 0 };
  }

  function preview(p) {
    var data = p.data || {};
    var rows = [];
    SECTIONS.forEach(function (sec) {
      var info = countOf(sec.id, data);
      if (!info.total) return;
      rows.push({ id: sec.id, name: sec.name, bits: info.rows.map(function (r) { return r[0] + " " + r[1]; }).join(" · "), hasSettings: sec.id === "app" || sec.id === "reminders" });
    });
    var kidsInFile = Array.isArray(data.kids) ? data.kids.length : 0;
    var kidsHere = kidList().length;
    return { rows: rows, kidsInFile: kidsInFile, kidsHere: kidsHere, exportedAt: p.exportedAt };
  }

  /* ---------- الاسترجاع (إضافة بس) ---------- */
  function apply(p, opts) {
    var data = p.data || {};
    var pick = (opts && opts.sections) || SECTIONS.map(function (s) { return s.id; });
    var withSettings = !!(opts && opts.settings);
    var out = { ok: true, done: [], skipped: [] };
    var map = {}; /* معرّف الولد في الملف ← معرّفه عندك بعد الاسترجاع */
    function want(id) { return pick.indexOf(id) >= 0; }

    if (want("app")) {
      var s = S();
      if (s && s.applyImport && data.app) {
        var res = s.applyImport({ tasks: data.app.data && data.app.data.tasks, mood: data.app.data && data.app.data.mood, settings: withSettings ? (data.app.data && data.app.data.settings) : null }, { useSettings: withSettings });
        out.done.push("التاسكات والمزاج" + (res && res.settingsApplied ? " والإعدادات" : ""));
      }
    }
    if (want("kids")) {
      var k = K();
      if (k && k.applyImport && Array.isArray(data.kids)) {
        var have = {};
        kidList().forEach(function (x) { have[x.id] = true; });
        var addedKids = 0;
        data.kids.forEach(function (kp) {
          var inner = kp && kp.data ? kp.data : null;
          if (!inner) return;
          var target = inner.kid && have[inner.kid.id] ? inner.kid.id : null;
          var res = k.applyImport(inner, target);
          if (res && res.ok) {
            addedKids++;
            if (inner.kid && inner.kid.id && res.kidId) map[inner.kid.id] = res.kidId;
          }
        });
        out.done.push("الأولاد (" + n(addedKids) + ")");
      }
    }
    ["traits", "habits", "notes", "goals"].forEach(function (id) {
      if (!want(id)) return;
      var mod = id === "traits" ? T() : id === "habits" ? H() : id === "notes" ? N() : G();
      if (!mod || !mod.applyImport) return;
      var list = data.perKid && Array.isArray(data.perKid[id]) ? data.perKid[id] : [];
      var have = {};
      kidList().forEach(function (x) { have[x.id] = true; });
      var added = 0;
      list.forEach(function (pp) {
        var kidRaw = pp && pp.data ? pp.data.kid : null;
        var oldId = kidRaw && typeof kidRaw === "object" && kidRaw.id ? kidRaw.id : null;
        var oldName = typeof kidRaw === "string" ? kidRaw : (kidRaw && kidRaw.name ? kidRaw.name : null);
        var kidId = oldId ? (map[oldId] || oldId) : null;
        if (!kidId || !have[kidId]) {
          var hit = kidList().filter(function (x) { return oldName && x.name === oldName; })[0];
          kidId = hit ? hit.id : null;
        }
        if (!kidId || !have[kidId]) return;
        var parsedMod = mod.parseImport ? mod.parseImport(JSON.stringify(pp)) : { ok: false };
        if (!parsedMod.ok) return;
        var res = mod.applyImport(parsedMod.payload, kidId);
        if (res && res.ok !== false) added++;
      });
      if (added) out.done.push(SECTIONS.filter(function (x) { return x.id === id; })[0].name + " (" + n(added) + ")");
    });
    if (want("me") && data.me) {
      var meMod = { notes: N(), goals: G(), habits: H() };
      var meAdded = 0;
      ["notes", "goals", "habits"].forEach(function (k) {
        var mod = meMod[k];
        var doc = data.me[k];
        if (!mod || !doc || !mod.parseImport || !mod.applyImport) return;
        var parsedMe = mod.parseImport(JSON.stringify(doc));
        if (!parsedMe.ok) return;
        var resMe = mod.applyImport(parsedMe.payload, "me");
        if (resMe && resMe.ok !== false) meAdded++;
      });
      if (meAdded) out.done.push("مساحتي");
    }
    if (want("ptasks") && data.ptasks) {
      var ptm = PT();
      if (ptm && ptm.parseImport && ptm.applyImport) {
        var parsedPt = ptm.parseImport(JSON.stringify(data.ptasks));
        if (parsedPt.ok) {
          var resPt = ptm.applyImport(parsedPt.payload);
          if (resPt && resPt.ok !== false) out.done.push("تاسكاتي (" + n(resPt.added || 0) + ")");
        }
      }
    }
    if (want("home")) {
      var hm = Home();
      if (hm && hm.applyImport && data.home) { hm.applyImport(data.home.data); out.done.push("البيت"); }
    }
    if (want("car")) {
      var cr = Car();
      if (cr && cr.applyImport && data.car) { cr.applyImport(data.car.data); out.done.push("العربية"); }
    }
    if (want("debts")) {
      var dbm = Deb();
      if (dbm && dbm.applyImport && data.debts) { dbm.applyImport(data.debts.data); out.done.push("الأقساط"); }
    }
    if (want("work")) {
      var wkm = Wk();
      if (wkm && wkm.applyImport && data.work) { wkm.applyImport(data.work.data); out.done.push("العمل"); }
    }
    if (want("family")) {
      var fm = F();
      if (fm && fm.applyImport && data.family) { fm.applyImport(data.family.data); out.done.push("الأهل"); }
    }
    if (want("reminders") && withSettings && data.reminders) {
      try {
        localStorage.setItem("rafiq.reminders.v1", JSON.stringify(data.reminders));
        out.done.push("التنبيهات");
      } catch (e) { /* مش مشكلة */ }
    }
    if (want("life") && data.life && typeof data.life === "object") {
      var lifeTouched = 0;
      LIFE_KEYS.forEach(function (k) {
        var inc = data.life[k];
        if (inc === null || inc === undefined) return;
        var cur = readRaw(k);
        var merged = mergeAddOnly(cur, inc);
        if (!merged) return;
        try { localStorage.setItem(k, JSON.stringify(merged)); lifeTouched++; } catch (e) { /* مساحة مليانة */ }
      });
      if (lifeTouched) out.done.push("بياناتي الشخصية (" + n(lifeTouched) + " قسم)");
    }
    if (want("voice") && data.voice) {
      var vr = root.RafiqVoice || (typeof RafiqVoice !== "undefined" ? RafiqVoice : null);
      if (vr && vr.applyImport) {
        var vres = vr.applyImport(data.voice);
        if (vres && vres.added) out.done.push("التسجيلات الصوتية (" + n(vres.added) + ")");
      }
    }
    if (want("scan") && data.scan) {
      var scm = root.RafiqScan || (typeof RafiqScan !== "undefined" ? RafiqScan : null);
      if (scm && scm.applyImport) {
        var sres = scm.applyImport(data.scan);
        if (sres && sres.added) out.done.push("صفحات السكانر (" + n(sres.added) + ")");
      }
    }
    if (!out.done.length) out.skipped.push("مفيش حاجة اتضافت");
    return out;
  }

  var api = { VERSION: VERSION, SECTIONS: SECTIONS, build: build, buildFiltered: buildFiltered, pruneByScope: pruneByScope, fileName: fileName, parse: parse, preview: preview, apply: apply };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqBackup = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
