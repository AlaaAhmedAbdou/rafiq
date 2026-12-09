/* رفيق — لوحة النظرة العامة: ملخص محايد لكل مساحة، من غير ترتيب ولا مقارنة */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function n(v) { return AR.format(v); }
  function num0(v) { var x = Number(v); return AR.format(isFinite(x) ? Math.round(x) : 0); }
  function egp(v) { return num0(v) + " ج"; }

  function S() { return window.RafiqStore || null; }
  function kids() { return window.RafiqKids || null; }
  function habits() { return window.RafiqHabits || null; }
  function home() { return window.RafiqHome || null; }
  function car() { return window.RafiqCar || null; }
  function fam() { return window.RafiqFamily || null; }
  function goals() { return window.RafiqGoals || null; }
  function notes() { return window.RafiqNotes || null; }
  function rem() { return window.RafiqReminders || null; }

  function tabJump(tab) {
    var b = $("tab" + tab.charAt(0).toUpperCase() + tab.slice(1));
    if (b) b.click();
  }

  /* ---------- كروت صغيرة فوق ---------- */
  function tile(label, val, tab) {
    var el = document.createElement(tab ? "button" : "div");
    el.className = "home-stat ov-tile";
    if (tab) { el.type = "button"; el.addEventListener("click", function () { tabJump(tab); }); }
    var l = document.createElement("span");
    l.className = "home-stat-label";
    l.textContent = label;
    var v = document.createElement("span");
    v.className = "home-stat-val";
    v.textContent = val;
    el.appendChild(l);
    el.appendChild(v);
    return el;
  }

  function renderTiles(now) {
    var wrap = $("ovTiles");
    wrap.textContent = "";
    var st = S(), k = kids(), h = habits(), g = goals();

    var sc = st && st.score ? st.score(st.dayKey(now)) : null;
    wrap.appendChild(tile("تاسكات النهاردة", sc ? num0(sc.done) + " من " + num0(sc.total) : "—", "today"));
    wrap.appendChild(tile("سكور النهاردة", sc ? num0(sc.shown) + " من ١٠٠" : "—", "today"));

    var act = 0;
    try { act = g && g.summary ? g.summary().active : 0; } catch (e) { act = 0; }
    wrap.appendChild(tile("أهداف نشطة", num0(act), "today"));

    var kidsList = k && k.listKids ? (k.listKids() || []) : [];
    var left = 0;
    kidsList.forEach(function (kid) {
      try {
        var sum = k.todaySummary(kid.id);
        left += Math.max(0, (sum.daily || 0) - (sum.done || 0));
        if (h && h.dayScore) {
          var hs = h.dayScore(kid.id, h.dateKey(now));
          left += Math.max(0, (hs.total || 0) - (hs.done || 0));
        }
      } catch (e) { /* مش مشكلة */ }
    });
    wrap.appendChild(tile("مستني من الأولاد", num0(left), "kids"));
  }

  /* ---------- اللي مستني ---------- */
  var TAB_OF = { tasks: "kids", habits: "kids", bills: "home", car: "car", family: "family" };

  function renderPending(now) {
    var ul = $("ovPending");
    ul.textContent = "";
    var list = [];
    try { list = rem() && rem().pending ? (rem().pending(now) || []) : []; } catch (e) { list = []; }
    var total = 0;
    list.forEach(function (p) { total += p.count || 1; });
    $("ovPendCount").textContent = total ? num0(total) + " بند" : "٠";
    $("ovPendEmpty").hidden = list.length > 0;

    list.forEach(function (p) {
      var li = document.createElement("li");
      var b = document.createElement("button");
      b.type = "button";
      b.className = "home-row ov-row";
      b.addEventListener("click", function () { tabJump(TAB_OF[p.kind] || "today"); });

      var main = document.createElement("span");
      main.className = "home-row-main";
      var top = document.createElement("span");
      top.className = "home-row-top";
      var t = document.createElement("b");
      t.textContent = p.title || "مستني";
      top.appendChild(t);
      main.appendChild(top);
      /* الأولاد: من غير أرقام جنب بعض — كل ولد بيشوف عدّاده في مساحته */
      var body = (p.kind === "tasks" || p.kind === "habits")
        ? "العدد مجموع كل الولاد، وكل ولد له عدّاده في مساحته."
        : p.body;
      if (body) {
        var small = document.createElement("small");
        small.textContent = body;
        main.appendChild(small);
      }
      b.appendChild(main);

      var badge = document.createElement("span");
      badge.className = "kid-points";
      badge.textContent = num0(p.count || 1);
      b.appendChild(badge);

      li.appendChild(b);
      ul.appendChild(li);
    });
  }

  /* ---------- كارت مساحة ---------- */
  function areaCard(title, tab, rows, emptyLine) {
    var sec = document.createElement("section");
    sec.className = "card ov-area";

    var head = document.createElement("div");
    head.className = "card-head";
    var h = document.createElement("h2");
    h.textContent = title;
    head.appendChild(h);
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "link-btn";
    btn.textContent = "افتح";
    btn.addEventListener("click", function () { tabJump(tab); });
    head.appendChild(btn);
    sec.appendChild(head);

    if (!rows.length) {
      var p = document.createElement("p");
      p.className = "hint";
      p.textContent = emptyLine || "مفيش حاجة مسجّلة هنا لسه.";
      sec.appendChild(p);
      return sec;
    }

    var box = document.createElement("div");
    box.className = "ov-kv-list";
    rows.forEach(function (r) {
      var line = document.createElement("div");
      line.className = "ov-kv";
      var k = document.createElement("span");
      k.className = "ov-k";
      k.textContent = r.k;
      var v = document.createElement("span");
      v.className = "ov-v";
      v.textContent = r.v;
      line.appendChild(k);
      line.appendChild(v);
      box.appendChild(line);
    });
    sec.appendChild(box);
    return sec;
  }

  function renderAreas(now) {
    var wrap = $("ovAreas");
    wrap.textContent = "";
    var H = home(), C = car(), F = fam(), K = kids(), HB = habits(), N = notes(), G = goals();

    /* البيت */
    var homeRows = [];
    try {
      if (H && H.monthStats) {
        var ms = H.monthStats(H.monthKey(now), now);
        var due = (ms.billsUnpaid || 0);
        var billCount = H.bills ? (H.bills() || []).length : 0;
        if (due) homeRows.push({ k: "فواتير مستنية", v: num0(due) + " فاتورة" });
        else if (billCount) homeRows.push({ k: "الفواتير", v: "كله متسجّل" });
        homeRows.push({ k: "مصروف الشهر", v: egp(ms.expense) });
        homeRows.push({ k: "بنود مسجّلة الشهر", v: num0(ms.count) + " بند" });
      }
    } catch (e) { /* مش مشكلة */ }
    wrap.appendChild(areaCard("البيت", "home", homeRows, "لسه مفيش بنود في البيت. ابدأ من تبويب «البيت»."));

    /* العربية */
    var carRows = [];
    try {
      if (C && C.totals) {
        var ct = C.totals(now);
        var carDoc = C.car ? C.car() : null;
        if (carDoc && carDoc.odo) carRows.push({ k: "عداد الكيلومترات", v: num0(carDoc.odo) + " كم" });
        var soon = 0;
        if (C.duesStatus) {
          (C.duesStatus(now) || []).forEach(function (r) {
            if (r.status && (r.status.state === "late" || r.status.state === "soon")) soon++;
          });
        }
        if (soon) carRows.push({ k: "مواعيد قريبة", v: num0(soon) + " موعد" });
        else carRows.push({ k: "مواعيد الصيانة", v: "مفيش حاجة قريبة" });
        carRows.push({ k: "مصاريف الشهر", v: egp(ct.month) });
      }
    } catch (e) { /* مش مشكلة */ }
    wrap.appendChild(areaCard("العربية", "car", carRows, "لسه مفيش حاجة متسجّلة للعربية."));

    /* الأولاد — كل ولد في سطره، بترتيب الإضافة، من غير نقاط ولا ترتيب */
    var kidRows = [];
    var list = K && K.listKids ? (K.listKids() || []) : [];
    list.forEach(function (kid) {
      var bits = [];
      try {
        var sum = K.todaySummary(kid.id);
        bits.push("مهام النهاردة " + num0(sum.done) + " من " + num0(sum.daily));
      } catch (e) { /* مش مشكلة */ }
      try {
        if (HB && HB.dayScore) {
          var hs = HB.dayScore(kid.id, HB.dateKey(now));
          bits.push("عادات " + num0(hs.done) + " من " + num0(hs.total));
        }
      } catch (e) { /* مش مشكلة */ }
      kidRows.push({ k: kid.name, v: bits.join(" · ") });
    });
    var kidsCard = areaCard("الأولاد", "kids", kidRows, "لسه مفيش أولاد. ضيفهم من تبويب «الأولاد».");
    if (kidRows.length) {
      var note = document.createElement("p");
      note.className = "hint";
      note.textContent = "كل ولد في سطره بترتيب الإضافة، من غير ترتيب ولا مقارنة.";
      kidsCard.appendChild(note);
    }
    wrap.appendChild(kidsCard);

    /* الأهل */
    var famRows = [];
    try {
      var peopleCount = (F && F.people) ? (F.people() || []).length : 0;
      if (F && peopleCount) {
        var dueP = 0;
        if (F.peopleStatus) {
          (F.peopleStatus(now) || []).forEach(function (r) {
            if (r.status && (r.status.state === "late" || r.status.state === "soon")) dueP++;
          });
        }
        if (dueP) famRows.push({ k: "وقت صلة الرحم", v: num0(dueP) + " حد" });
        else famRows.push({ k: "صلة الرحم", v: "كله تمام" });
        var occ = F.upcoming ? (F.upcoming(60, now) || []).length : 0;
        famRows.push({ k: "مناسبات في ٦٠ يوم", v: occ ? num0(occ) + " مناسبة" : "مفيش" });
      }
    } catch (e) { /* مش مشكلة */ }
    wrap.appendChild(areaCard("الأهل", "family", famRows, "لسه مفيش أهل مسجّلين."));

    /* الأهداف والملاحظات */
    var gmRows = [];
    try {
      if (G && G.summary) {
        var gs = G.summary();
        gmRows.push({ k: "أهداف نشطة", v: num0(gs.active) + " هدف" });
        if (gs.stepsTotal) gmRows.push({ k: "خطوات متعملة", v: num0(gs.stepsDone) + " من " + num0(gs.stepsTotal) });
      }
      if (N) {
        if (N.notesCount) gmRows.push({ k: "ملاحظات", v: num0(N.notesCount()) + " ملاحظة" });
        if (N.diaryCount) gmRows.push({ k: "صفحات اليوميات", v: num0(N.diaryCount()) + " يوم" });
      }
    } catch (e) { /* مش مشكلة */ }
    wrap.appendChild(areaCard("الأهداف والملاحظات", "today", gmRows, "لسه مفيش أهداف ولا ملاحظات."));
  }

  function refresh() {
    var now = new Date();
    try {
      var st = S();
      var label = $("ovDate");
      if (label) label.textContent = "النهاردة";
    } catch (e) { /* مش مشكلة */ }
    try { renderTiles(now); } catch (e) { /* مش مشكلة */ }
    try { renderPending(now); } catch (e) { /* مش مشكلة */ }
    try { renderAreas(now); } catch (e) { /* مش مشكلة */ }
  }

  window.RafiqOverviewUI = { refresh: refresh };

  /* لو التطبيق فتح على تبويب «نظرة» قبل ما الملف ده يتحمّل */
  function boot() {
    try {
      if (localStorage.getItem("rafiq.tab.v1") === "overview") refresh();
    } catch (e) { /* مش مشكلة */ }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
