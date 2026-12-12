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

    guard(function () { if (root.RafiqStore) root.RafiqStore.addTask(today, "مراجعة تقرير الأسبوع"); });
    guard(function () { if (root.RafiqTasks) root.RafiqTasks.add("اجتماع مع العميل", { due: today, time: "10:00" }); });

    var kidId = null;
    guard(function () {
      if (!root.RafiqKids) return;
      var k = root.RafiqKids.addKid("يوسف");
      kidId = k && k.id;
      if (!kidId) return;
      var t = root.RafiqKids.addTask(kidId, { title: "واجب الرياضة", type: "daily", points: 10 });
      if (t) {
        root.RafiqKids.markDone(kidId, t.id, today);
        root.RafiqKids.approve(kidId, t.id, today);
      }
    });
    guard(function () { if (root.RafiqPoints) root.RafiqPoints.seedIfEmpty(); });
    guard(function () {
      if (!root.RafiqHabits) return;
      root.RafiqHabits.seedIfEmpty();
      root.RafiqHabits.toggle("me", today, "fajr");
    });
    guard(function () {
      if (!root.RafiqTraits) return;
      root.RafiqTraits.seedIfEmpty();
      root.RafiqTraits.addGeneral("الأدب في الكلام", "بيتكلم بهدوء وبيسمع قبل ما يرد.");
    });
    guard(function () {
      if (!root.RafiqFamily) return;
      var p = root.RafiqFamily.addPerson({ name: "أمي", relation: "mother" });
      if (p) root.RafiqFamily.addLog(p.id, "visit", today, "زيارة تجربة");
      var p2 = root.RafiqFamily.addPerson({ name: "خالد", relation: "brother" });
      if (p2) root.RafiqFamily.addLog(p2.id, "call", today, "مكالمة تجربة");
    });
    guard(function () { if (root.RafiqHome) root.RafiqHome.addEntry({ kind: "out", amount: 250, category: "c-other", note: "بقالة تجربة", date: today }); });
    guard(function () { if (root.RafiqCar) root.RafiqCar.addExpense({ kind: "k-fuel", amount: 300, note: "بنزين تجربة", date: today }); });
    guard(function () {
      if (!root.RafiqLife) return;
      root.RafiqLife.addHealth({ weight: 80, date: today });
      root.RafiqLife.addHealth({ sleep: 7, date: today });
      root.RafiqLife.addWallet({ kind: "out", amount: 60, note: "قهوة تجربة", date: today });
      root.RafiqLife.addPromise({ text: "أبعت التقرير لأحمد", person: "أحمد", dir: "i_promised" });
      root.RafiqLife.addSadaqahPledge("صدقة تجربة", 50);
    });
    guard(function () { if (root.RafiqNotes) root.RafiqNotes.addNote("me", "ملاحظة تجربة: أفكار الأسبوع", "يومية"); });
    guard(function () {
      if (!root.RafiqGoals) return;
      root.RafiqGoals.addGoal("me", { title: "أتعلم القيادة", area: "مهارة", steps: [{ text: "أقرأ كتاب المرور" }, { text: "درس عملي" }] });
      var g2 = root.RafiqGoals.addGoal("me", { title: "أخلص كتاب", area: "مهارة", steps: [{ text: "فصل ١" }] });
      if (g2) root.RafiqGoals.updateGoal("me", g2.id, { done: true });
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
