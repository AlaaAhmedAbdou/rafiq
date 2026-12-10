/* رفيق — خريطة أيام السنة في «نظرة».
   ١٢ شهر كاملة مقسومة أربع أرباع (كل ربع ٣ شهور متتالية)، وكل مربع يوم،
   ولونه بيغمق على قد اللي اتعمل فيه (مهام اليومي + عاداتك + تاسكاتك + المزاج).
   وبعد الأرباع بيجي الشهر الحالي (اللي لسه مكمّل) في بلوك صغير لوحده.
   من غير أي مقارنة ولا ترتيب، وكل حاجة بتتحسب على الجهاز من بياناتك. */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  var ARD = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", year: "numeric" });
  var ARM = new Intl.DateTimeFormat("ar-EG", { month: "long" });
  var ARMY = new Intl.DateTimeFormat("ar-EG", { month: "long", year: "numeric" });

  function pad(v) { return String(v).padStart(2, "0"); }
  function keyOf(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function startOfMonth(d, offset) { return new Date(d.getFullYear(), d.getMonth() + (offset || 0), 1); }
  function endOfMonth(d) { return new Date(d.getFullYear(), d.getMonth() + 1, 0); }
  function sameMonth(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth(); }

  /* ---------- عدّ النشاط لكل يوم ---------- */
  function buildCounts(now) {
    var counts = {};
    function bump(k, v) { if (!k) return; counts[k] = (counts[k] || 0) + (v || 1); }

    try {
      var S = window.RafiqStore;
      if (S && S.getTasks && S.getMood) {
        var d = new Date(now.getTime());
        for (var i = 0; i < 366; i++) {
          var k = S.dayKey(d);
          (S.getTasks(k) || []).forEach(function (t) { if (t.done) bump(k); });
          if (S.getMood(k)) bump(k);
          d.setDate(d.getDate() - 1);
        }
      }
    } catch (e) { /* مش مشكلة */ }

    try {
      var HB = window.RafiqHabits;
      if (HB && HB.kidRead) {
        var doc = HB.kidRead("me") || {};
        var log = doc.log || {};
        Object.keys(log).forEach(function (k) { bump(k, (log[k] || []).length); });
      }
    } catch (e) { /* مش مشكلة */ }

    try {
      var T = window.RafiqTasks;
      if (T && T.all) {
        (T.all() || []).forEach(function (t) {
          if (!t.done || !t.doneAt) return;
          var dd = new Date(t.doneAt);
          if (!isNaN(dd.getTime())) bump(keyOf(dd));
        });
      }
    } catch (e) { /* مش مشكلة */ }

    return counts;
  }

  /* أول يوم فيه أي بيانات حقيقية — الأيام اللي قبله بتفضل فاضية ومش بتتحسب */
  function firstDayOf(now) {
    var first = null;
    function take(d) { if (!d || isNaN(d.getTime())) return; if (!first || d < first) first = new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
    try {
      var S = window.RafiqStore;
      if (S && S.getTasks) {
        var d = new Date(now.getTime());
        for (var i = 0; i < 400; i++) {
          var k = S.dayKey(d);
          var list = S.getTasks(k) || [];
          var has = list.length > 0 || (S.getMood && S.getMood(k));
          if (has) take(d);
          d.setDate(d.getDate() - 1);
        }
      }
    } catch (e) { /* مش مشكلة */ }
    try {
      var HB = window.RafiqHabits;
      if (HB && HB.kidRead) {
        var log = (HB.kidRead("me") || {}).log || {};
        Object.keys(log).forEach(function (k) { if ((log[k] || []).length) take(new Date(k + "T00:00:00")); });
      }
    } catch (e) { /* مش مشكلة */ }
    try {
      var T = window.RafiqTasks;
      if (T && T.all) {
        (T.all() || []).forEach(function (t) {
          if (t.doneAt) take(new Date(t.doneAt));
          if (t.createdAt) take(new Date(t.createdAt));
        });
      }
    } catch (e) { /* مش مشكلة */ }
    return first;
  }

  function levelOf(v) {
    if (!v) return 0;
    if (v <= 2) return 1;
    if (v <= 4) return 2;
    if (v <= 7) return 3;
    return 4;
  }

  /* بلوك واحد = مدة من أول يوم لآخر يوم، الأسبوع فيه بيبدأ السبت */
  function blockOf(from, to, counts, todayKey, stats, firstDate) {
    var grid = document.createElement("div");
    grid.className = "heat-grid";

    var day = new Date(from.getTime());
    while (day.getDay() !== 6) day.setDate(day.getDate() - 1); /* نرجع لأقرب سبت */

    var cols = 0;
    var cellCount = 0;
    var cells = [];
    while (day <= to) {
      cols++;
      for (var r = 0; r < 7; r++) {
        var inRange = day >= from && day <= to;
        if (firstDate && day < firstDate) inRange = false;
        var future = day > new Date();
        var k = keyOf(day);
        var v = inRange && !future ? (counts[k] || 0) : 0;
        if (inRange && !future) { stats.days++; if (v > 0) { stats.activeDays++; stats.totalMarks += v; } }
        cells.push({ date: new Date(day.getTime()), key: k, v: v, inRange: inRange, future: future, today: k === todayKey });
        day.setDate(day.getDate() + 1);
        cellCount++;
      }
    }
    grid.style.gridTemplateColumns = "repeat(" + cols + ", 1fr)";
    grid.style.maxWidth = (cols * 26 + Math.max(0, cols - 1) * 3) + "px";

    cells.forEach(function (cell) {
      if (!cell.inRange) {
        var gap = document.createElement("span");
        gap.className = "heat-cell pad";
        gap.setAttribute("aria-hidden", "true");
        grid.appendChild(gap);
        return;
      }
      var el = document.createElement("button");
      el.type = "button";
      el.className = "heat-cell lv" + levelOf(cell.v) + (cell.future ? " future" : "") + (cell.today ? " today" : "");
      el.setAttribute("aria-label", ARD.format(cell.date) + (cell.future ? "" : " · " + num(cell.v) + " نشاط"));
      el.dataset.key = cell.key;
      el.dataset.v = String(cell.v);
      if (cell.future) el.disabled = true;
      else el.addEventListener("click", function () { showDay(cell); });
      grid.appendChild(el);
    });
    return grid;
  }

  function labelFor(from, to) {
    if (from.getFullYear() === to.getFullYear()) {
      return ARM.format(from) + " – " + ARM.format(to) + " " + new Intl.NumberFormat("ar-EG", { useGrouping: false }).format(from.getFullYear());
    }
    return ARMY.format(from) + " – " + ARMY.format(to);
  }

  /* ---------- رسم الشبكة ---------- */
  function render() {
    var wrap = $("ovHeat");
    if (!wrap) return;
    var now = new Date();
    var todayKey = keyOf(now);
    var counts = buildCounts(now);
    var stats = { activeDays: 0, totalMarks: 0, days: 0 };
    var firstDate = firstDayOf(now);

    /* ١٢ شهر كاملة قبل الشهر الحالي: نبدأ من أول الشهر قبل ١١ شهر */
    var firstMonth = startOfMonth(now, -12); /* أربع أرباع كاملة تنتهي بالشهر اللي فات */
    wrap.textContent = "";
    if (!firstDate) {
      var none = document.createElement("p");
      none.className = "hint";
      none.textContent = "لسه مفيش أيام فيها نشاط. أول ما تعلّم مهمة أو عادة، الخريطة هتبدأ من اليوم اللي بدأت فيه.";
      wrap.appendChild(none);
      var l0x = $("ovHeatLine"); if (l0x) l0x.textContent = "الخريطة بتبدأ من أول يوم تستخدم فيه رفيق.";
      var c0x = $("ovHeatCount"); if (c0x) c0x.textContent = "٠";
      var o0x = $("ovHeatDay"); if (o0x) { o0x.hidden = true; o0x.textContent = ""; }
      return;
    }

    for (var q = 0; q < 4; q++) {
      var from = startOfMonth(firstMonth, q * 3);
      var to = endOfMonth(startOfMonth(firstMonth, q * 3 + 2));
      if (to < firstDate) continue; /* ربع كامل قبل أول استخدام: مش بنعرضه */
      var head = document.createElement("p");
      head.className = "heat-range";
      head.textContent = labelFor(from, to);
      wrap.appendChild(head);
      wrap.appendChild(blockOf(from, to, counts, todayKey, stats, firstDate));
    }

    /* الشهر الحالي (لسه مكمّل) في بلوك صغير لوحده */
    var curFrom = startOfMonth(now, 0);
    var head2 = document.createElement("p");
    head2.className = "heat-range now";
    head2.textContent = ARMY.format(curFrom) + " — لسه مكمّل";
    wrap.appendChild(head2);
    wrap.appendChild(blockOf(curFrom, now, counts, todayKey, stats, firstDate));

    var legend = document.createElement("div");
    legend.className = "heat-legend";
    var l0 = document.createElement("span");
    l0.textContent = "أقل";
    legend.appendChild(l0);
    [0, 1, 2, 3, 4].forEach(function (lv) {
      var s = document.createElement("i");
      s.className = "heat-cell lv" + lv;
      legend.appendChild(s);
    });
    var l4 = document.createElement("span");
    l4.textContent = "أكتر";
    legend.appendChild(l4);
    wrap.appendChild(legend);

    var line = $("ovHeatLine");
    if (line) line.textContent = stats.activeDays
      ? (num(stats.activeDays) + " يوم فيه نشاط من " + num(stats.days) + " يوم (من أول استخدام)")
      : "الخريطة بتبدأ من أول يوم تستخدم فيه رفيق — لسه مفيش نشاط مسجّل.";
    var cap = $("ovHeatCount");
    if (cap) cap.textContent = stats.activeDays ? num(stats.totalMarks) + " نشاط" : "٠";
    var out = $("ovHeatDay");
    if (out) { out.hidden = true; out.textContent = ""; }
  }

  function showDay(cell) {
    var out = $("ovHeatDay");
    if (!out) return;
    out.hidden = false;
    out.textContent = ARD.format(cell.date) + " · " + (cell.v ? num(cell.v) + " نشاط" : "مفيش نشاط مسجّل");
  }

  function refresh() {
    try { render(); } catch (e) { /* مش مشكلة */ }
  }

  window.RafiqHeatUI = { refresh: refresh };

  function boot() {
    try {
      if (localStorage.getItem("rafiq.tab.v1") === "overview") refresh();
    } catch (e) { /* مش مشكلة */ }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
