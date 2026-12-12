/* رفيق — وضع التجربة: بيانات وهمية في مساحة تخزين لوحدها.
   كل مفاتيح رفيق بتتحول لمساحة «rafiq.demo.» وانت في الوضع ده، فبياناتك الحقيقية ما بتتقراش ولا بتتكتب،
   والتصدير والنسخ بيتقفلوا عشان بيانات التجربة ما تدخلش تقاريرك. كله على الجهاز. */
(function (root) {
  "use strict";

  var FLAG = "rafiq.demo-flag";
  var PREFIX = "rafiq.demo.";
  var SEEDED = PREFIX + "seeded";

  /* بنحتفظ بالدوال الأصلية قبل أي لف، عشان القراءة والكتابة الحقيقية تفضل ممكنة */
  var orig = { get: null, set: null, del: null };
  function rawGet(k) {
    try { return orig.get ? orig.get.call(window.localStorage, k) : window.localStorage.getItem(k); }
    catch (e) { return null; }
  }
  function rawSet(k, v) {
    try {
      if (orig.set) { orig.set.call(window.localStorage, k, v); return true; }
      window.localStorage.setItem(k, v); return true;
    } catch (e) { return false; }
  }

  var on = rawGet(FLAG) === "1";

  function mapKey(k) {
    var s = String(k == null ? "" : k);
    if (!on) return s;
    if (s === FLAG) return s;
    if (s.indexOf(PREFIX) === 0) return s;
    if (s.indexOf("rafiq.") === 0) return PREFIX + s.slice(6);
    return s;
  }

  /* التحويل بيحصل على مستوى التخزين نفسه، فكل المخازن بتستخدم مساحة التجربة تلقائيًا */
  (function wrapStorage() {
    var proto = root.Storage && root.Storage.prototype;
    if (!proto || proto.__rafiqDemoWrapped) return;
    var get = proto.getItem, set = proto.setItem, del = proto.removeItem;
    orig.get = get; orig.set = set; orig.del = del;
    proto.getItem = function (k) { return get.call(this, mapKey(k)); };
    proto.setItem = function (k, v) { return set.call(this, mapKey(k), v); };
    proto.removeItem = function (k) { return del.call(this, mapKey(k)); };
    proto.__rafiqDemoWrapped = true;
  })();

  function toast(t) { try { if (root.RafiqUI && root.RafiqUI.toast) root.RafiqUI.toast(t); } catch (e) {} }

  /* ---------- المسح ---------- */
  function clearDemoData() {
    var keys = [];
    try {
      for (var i = 0; i < window.localStorage.length; i++) {
        var k = window.localStorage.key(i);
        if (k && k.indexOf(PREFIX) === 0) keys.push(k);
      }
    } catch (e) { keys = []; }
    keys.forEach(function (k) { try { window.localStorage.removeItem(k); } catch (e) {} });
    return keys.length;
  }

  /* ---------- الداتا الوهمية ---------- */
  function seed() {
    var today = "";
    try { today = root.RafiqStore.dayKey(new Date(), root.RafiqStore.getSettings().dayStart); } catch (e) { today = new Date().toISOString().slice(0, 10); }
    function guard(fn) { try { fn(); } catch (e) { /* بنكمل الباقي */ } }
    function dayAgo(n) {
      var d = new Date();
      d.setDate(d.getDate() - n);
      try { return root.RafiqStore.dayKey(d, root.RafiqStore.getSettings().dayStart); } catch (e) { return d.toISOString().slice(0, 10); }
    }

    /* --- مهام اليومي: نشاط على ٦ أيام من الأسبوع ده --- */
    var dayPlan = [
      { n: 0, tasks: ["مراجعة تقرير الأسبوع", "مكالمة العميل", "تمرين ٢٠ دقيقة", "قراءة ١٠ دقايق", "تسجيل مصروف اليوم", "متابعة الواجبات", "مراجعة خطة الغد", "ترتيب المكتب"], done: 8, mood: "good" },
      { n: 1, tasks: ["تقرير الجودة", "مكالمة العميل", "تمرين ٢٠ دقيقة", "قراءة ١٠ دقايق"], done: 3, mood: "ok" },
      { n: 2, tasks: ["متابعة المصنع", "تمرين ٢٠ دقيقة", "قراءة ١٠ دقايق", "دفع فاتورة"], done: 4, mood: "great" },
      { n: 3, tasks: ["اجتماع الفريق", "تمرين ٢٠ دقيقة", "قراءة ١٠ دقايق"], done: 2, mood: "good" },
      { n: 4, tasks: ["مراجعة الخطة", "تمرين ٢٠ دقيقة", "قراءة ١٠ دقايق"], done: 3, mood: "ok" },
      { n: 5, tasks: ["مكالمة العميل", "تمرين ٢٠ دقيقة"], done: 2, mood: "low" }
    ];
    dayPlan.forEach(function (d) {
      var key = dayAgo(d.n);
      var ids = [];
      guard(function () {
        if (!root.RafiqStore) return;
        d.tasks.forEach(function (t) {
          var made = root.RafiqStore.addTask(key, t);
          if (made && made.id) ids.push(made.id);
        });
        ids.slice(0, d.done).forEach(function (id) {
          try { root.RafiqStore.toggleTask(key, id); } catch (e) {}
        });
        if (d.mood && root.RafiqStore.setMood) root.RafiqStore.setMood(key, d.mood);
      });
    });

    /* --- عادات على كام يوم --- */
    guard(function () {
      if (!root.RafiqHabits) return;
      root.RafiqHabits.seedIfEmpty();
      [0, 1, 2, 3, 4].forEach(function (n) {
        try { root.RafiqHabits.toggle("me", dayAgo(n), "fajr"); } catch (e) {}
      });
      [0, 2, 4].forEach(function (n) {
        try { root.RafiqHabits.toggle("me", dayAgo(n), "move"); } catch (e) {}
      });
      [1, 3].forEach(function (n) {
        try { root.RafiqHabits.toggle("me", dayAgo(n), "read"); } catch (e) {}
      });
    });

    /* --- صحة على كام يوم --- */
    guard(function () {
      if (!root.RafiqLife) return;
      [0, 2, 4, 6].forEach(function (n) {
        root.RafiqLife.addHealth({ weight: Math.round((80 + n * 0.4) * 10) / 10, date: dayAgo(n) });
      });
      root.RafiqLife.addHealth({ bp: "120/80", date: dayAgo(1) });
      root.RafiqLife.addHealth({ sleep: 7, date: dayAgo(0) });
    });

    /* --- فلوس شخصية --- */
    guard(function () {
      if (!root.RafiqLife) return;
      [0, 1, 2, 3].forEach(function (n) {
        root.RafiqLife.addWallet({ kind: "out", amount: 60 + n * 25, note: "مصروف تجربة", date: dayAgo(n) });
      });
      root.RafiqLife.addWallet({ kind: "in", amount: 1500, note: "دخل تجربة", date: dayAgo(3) });
    });

    /* --- أهل --- */
    var momId = null, broId = null;
    guard(function () {
      if (!root.RafiqFamily) return;
      var p = root.RafiqFamily.addPerson({ name: "أمي", relation: "mother" });
      momId = p && p.id;
      var p2 = root.RafiqFamily.addPerson({ name: "خالد", relation: "brother" });
      broId = p2 && p2.id;
      if (momId) root.RafiqFamily.addLog(momId, "visit", dayAgo(0), "زيارة تجربة");
      if (broId) root.RafiqFamily.addLog(broId, "call", dayAgo(2), "مكالمة تجربة");
      if (momId) root.RafiqFamily.addLog(momId, "call", dayAgo(5), "مكالمة تجربة");
    });

    /* --- بيت وعربية --- */
    guard(function () { if (root.RafiqHome) [0, 3].forEach(function (n) { root.RafiqHome.addEntry({ kind: "out", amount: 250 + n * 40, category: "c-other", note: "مصروف بيت تجربة", date: dayAgo(n) }); }); });
    guard(function () { if (root.RafiqCar) [0, 4].forEach(function (n) { root.RafiqCar.addExpense({ kind: "k-fuel", amount: 300, note: "بنزين تجربة", date: dayAgo(n) }); }); });

    /* --- وعود وصدقة وتعلّم --- */
    guard(function () {
      if (!root.RafiqLife) return;
      root.RafiqLife.addPromise({ text: "أبعت التقرير لأحمد", person: "أحمد", dir: "i_promised" });
      root.RafiqLife.addSadaqahPledge("صدقة تجربة", 50);
      [0, 1, 2].forEach(function (n) { try { root.RafiqLife.markLearnedToday("مراجعة سريعة", dayAgo(n)); } catch (e) {} });
    });

    /* --- ولد بمهام معتمدة على كام يوم --- */
    guard(function () {
      if (!root.RafiqKids) return;
      var k = root.RafiqKids.addKid("يوسف");
      var kidId = k && k.id;
      if (!kidId) return;
      var t = root.RafiqKids.addTask(kidId, { title: "واجب الرياضة", type: "daily", points: 10 });
      var t2 = root.RafiqKids.addTask(kidId, { title: "ترتيب الأوضة", type: "daily", points: 10 });
      var tw = root.RafiqKids.addTask(kidId, { title: "قراءة قصة", type: "weekly", points: 15 });
      [0, 1, 2].forEach(function (n) {
        [t, t2].forEach(function (task) {
          if (!task) return;
          try { root.RafiqKids.markDone(kidId, task.id, dayAgo(n)); root.RafiqKids.approve(kidId, task.id, dayAgo(n)); } catch (e) {}
        });
      });
      if (tw) { try { root.RafiqKids.markDone(kidId, tw.id, today); root.RafiqKids.approve(kidId, tw.id, today); } catch (e) {} }
      if (root.RafiqPoints) { try { root.RafiqPoints.seedIfEmpty(); } catch (e) {} }
    });

    /* --- سمات وملاحظات وأهداف --- */
    guard(function () {
      if (!root.RafiqTraits) return;
      root.RafiqTraits.seedIfEmpty();
      root.RafiqTraits.addGeneral("الأدب في الكلام", "بيتكلم بهدوء وبيسمع قبل ما يرد.");
    });
    guard(function () { if (root.RafiqNotes) root.RafiqNotes.addNote("me", "ملاحظة تجربة: أفكار الأسبوع", "يومية"); });
    guard(function () { if (root.RafiqTasks) { root.RafiqTasks.add("اجتماع مع العميل", { due: today, time: "10:00" }); root.RafiqTasks.add("مراجعة عقد المورد", { due: dayAgo(-2), time: "12:00" }); } });
    guard(function () {
      if (!root.RafiqGoals) return;
      root.RafiqGoals.addGoal("me", { title: "أتعلم القيادة", area: "مهارة", steps: [{ text: "أقرأ كتاب المرور" }, { text: "درس عملي" }] });
      var g2 = root.RafiqGoals.addGoal("me", { title: "أخلص كتاب", area: "مهارة", steps: [{ text: "فصل ١" }] });
      if (g2) root.RafiqGoals.updateGoal("me", g2.id, { done: true });
    });
    /* --- أهدافي: جوانب برؤية تجريبية وأدوار --- */
    guard(function () {
      if (!root.RafiqPlan) return;
      root.RafiqPlan.saveVision("body", "مشي ٣ مرات في الأسبوع ونوم قبل ١٢.");
      root.RafiqPlan.saveVision("mind", "كتاب كل شهر، ومراجعة أسبوعية للي اتعلمته.");
      root.RafiqPlan.saveVision("soul", "ورد يومي بعد الفجر، ووقفة صغيرة للامتنان.");
      root.RafiqPlan.saveVision("social", "مكالمة أسبوعية لأمي وأبوي، وزيارة كل شهر.");
      root.RafiqPlan.addRole("أب");
      root.RafiqPlan.addRole("نفسي");
      root.RafiqPlan.addRole("ابن");
      /* السلم: هدف سنة ← هدف شهر ← أهداف أسبوع */
      root.RafiqPlan.addYearly({ title: "أخلص دبلومة الإدارة", side: "mind", measure: "شهادة + مشروع تخرج" });
      root.RafiqPlan.addYearly({ title: "أبني لياقة ثابتة", side: "body", measure: "٣ تمارين في الأسبوع" });
      var yr = root.RafiqPlan.read().yearly;
      var ymind = yr.filter(function (y) { return y.title === "أخلص دبلومة الإدارة"; })[0];
      root.RafiqPlan.addMonthly({ title: "أخلص الفصل الأول", side: "mind", yearlyId: ymind ? ymind.id : "", month: root.RafiqPlan.monthKey(new Date()) });
      var mn = root.RafiqPlan.read().monthly[0];
      root.RafiqPlan.addGoal({ title: "أخلص ٢٠ صفحة", side: "mind", measure: "٢٠ صفحة في الأسبوع", next: "السبت ٩ الصبح على المكتب", outcome: "أبقى فاهم الفصل قبل المحاضرة", obstacle: "التليفون والواتس", plan: "لو مسكت التليفون، يبقى أسيبه في أوضة تانية", monthlyId: mn ? mn.id : "" });
      root.RafiqPlan.addGoal({ title: "أمشي ٣ مرات", side: "body", measure: "٣ مرات في الأسبوع", next: "السبت ٧ الصبح أمام البيت", outcome: "أحس جسمي أخف وأنا يقظان", obstacle: "النوم المتأخر", plan: "لو جالي نوم، يبقى ألبس وأطلع ١٠ دقايق بس" });
      root.RafiqPlan.addGoal({ title: "مكالمة أسبوعية لأمي", side: "social", measure: "مكالمة واحدة", next: "الجمعة بعد المغرب", outcome: "أطمن عليهم وأسمع أخبارهم", obstacle: "زحمة آخر اليوم", plan: "لو اليوم اتزحم، يبقى أكلم صبح السبت" });
      var w = root.RafiqPlan.week(root.RafiqPlan.weekStart(new Date()));
      if (w.goals[0]) root.RafiqPlan.setGoalState(w.goals[0].id, "done");
      if (w.goals[1]) root.RafiqPlan.setGoalState(w.goals[1].id, "part", "اليومين اللي فاتوا اتزحموا");
      root.RafiqPlan.setDose("body", { text: "مشي ٢٠ دقيقة بعد الفجر", state: "done" });
      root.RafiqPlan.setDose("mind", { text: "١٠ صفحات بعد العشاء" });
      root.RafiqPlan.setDose("soul", { text: "ورد بعد الفجر" });
      root.RafiqPlan.setDose("social", { text: "مكالمة ١٠ دقايق لأمي", state: "done" });
      root.RafiqPlan.saveReview(root.RafiqPlan.weekStart(new Date()), { q1: "مشيت مرتين من ٣، وخلصت فصل من الكتاب.", q2: "القراءة اتعطلت لأني بفتح التليفون على السرير.", q3: "هكمّل القراءة، وهسيّب تمرين النادي للأسبوع الجاي." });
    });
    rawSet(SEEDED, "1");
  }

  /* ---------- الشريط ---------- */
  function showBanner() {
    if (!document.body || document.getElementById("demoBar")) return;
    var bar = document.createElement("div");
    bar.id = "demoBar";
    bar.className = "demo-bar";
    bar.appendChild(document.createTextNode("وضع تجربة — البيانات دي وهمية، ومش بتتحسب في بياناتك ولا تقاريرك"));
    var out = document.createElement("button");
    out.type = "button";
    out.className = "demo-bar-btn";
    out.textContent = "اطلع";
    out.addEventListener("click", function () { exitDemo(); });
    bar.appendChild(out);
    document.body.insertBefore(bar, document.body.firstChild);
    document.body.classList.add("demo-on");
  }

  /* ---------- منع التصدير في وضع التجربة ---------- */
  function guardExports() {
    var S = root.RafiqStore, L = root.RafiqLife;
    if (S && typeof S.download === "function" && !S.download.__demoGuard) {
      S.download = function () { toast("النسخ والتصدير مقفولين في وضع التجربة — اطلع من الوضع الأول."); };
      S.download.__demoGuard = true;
    }
    if (L && typeof L.downloadText === "function" && !L.downloadText.__demoGuard) {
      L.downloadText = function () { toast("التصدير مقفول في وضع التجربة — اطلع من الوضع الأول."); };
      L.downloadText.__demoGuard = true;
    }
    if (L && typeof L.waShareUrl === "function" && !L.waShareUrl.__demoGuard) {
      L.waShareUrl = function () { toast("المشاركة مقفولة في وضع التجربة — اطلع من الوضع الأول."); };
      L.waShareUrl.__demoGuard = true;
    }
  }

  /* ---------- التشغيل والإطفاء ---------- */
  function loadDemo() {
    rawSet(FLAG, "1");
    window.location.reload();
  }
  function exitDemo() {
    rawSet(FLAG, "0");
    window.location.reload();
  }
  function clearDemo() {
    clearDemoData();
    rawSet(FLAG, "0");
    window.location.reload();
  }

  function boot() {
    if (!on) return;
    try { guardExports(); } catch (e) { /* مش مشكلة */ }
    if (rawGet(SEEDED) !== "1") { seed(); window.location.reload(); return; }
    try { showBanner(); } catch (e) { window.__demoErr = String(e && e.message || e); }
  }

  function bind() {
    var l = document.getElementById("btnDemoLoad");
    if (l) l.addEventListener("click", function () { loadDemo(); });
    var c = document.getElementById("btnDemoClear");
    if (c) c.addEventListener("click", function () { clearDemo(); });
    boot();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();

  root.RafiqDemo = {
    isOn: function () { return on; },
    showBanner: showBanner, rawGet: rawGet, rawSet: rawSet,
    load: loadDemo, clear: clearDemo, exit: exitDemo,
    clearDemoData: clearDemoData, seed: seed, mapKey: mapKey
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
