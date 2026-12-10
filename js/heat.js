/* رفيق — خريطة أيام السنة في «نظرة».
   شبكة أيام آخر ١٢ شهر، مقسومة ٤ أرباع، كل مربع يوم، ولونه بيغمق
   على قد اللي اتعمل فيه (مهام اليومي + عاداتك + تاسكاتك + المزاج).
   من غير أي مقارنة ولا ترتيب، وكل حاجة بتتحسب على الجهاز من بياناتك. */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  var ARD = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", year: "numeric" });
  var ARM = new Intl.DateTimeFormat("ar-EG", { month: "long" });

  function pad(v) { return String(v).padStart(2, "0"); }
  function keyOf(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }

  /* ---------- عدّ النشاط لكل يوم ---------- */
  function buildCounts(now) {
    var counts = {};
    function bump(k, v) { if (!k) return; counts[k] = (counts[k] || 0) + (v || 1); }

    /* تاسكات اليومي (اللي في «اليومي») */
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

    /* عاداتك الشخصية */
    try {
      var HB = window.RafiqHabits;
      if (HB && HB.kidRead) {
        var doc = HB.kidRead("me") || {};
        var log = doc.log || {};
        Object.keys(log).forEach(function (k) { bump(k, (log[k] || []).length); });
      }
    } catch (e) { /* مش مشكلة */ }

    /* تاسكاتي (قوايم وتواريخ) اللي خلصت */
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

  function levelOf(v) {
    if (!v) return 0;
    if (v <= 2) return 1;
    if (v <= 4) return 2;
    if (v <= 7) return 3;
    return 4;
  }

  /* ---------- رسم الشبكة ---------- */
  function render() {
    var wrap = $("ovHeat");
    if (!wrap) return;
    var now = new Date();
    var todayKey = keyOf(now);
    var counts = buildCounts(now);

    /* نبدأ من أول الشهر قبل ١١ شهر، وبنكمّل لأقرب سبت */
    var start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    var day = new Date(start.getTime());
    while (day.getDay() !== 6) day.setDate(day.getDate() - 1); /* السبت أول الأسبوع */

    var weeks = [];
    var cur = null;
    var activeDays = 0, totalMarks = 0;
    while (true) {
      if (!cur || cur.days.length === 7) { cur = { days: [] }; weeks.push(cur); }
      var k = keyOf(day);
      var future = day > now;
      var v = future ? 0 : (counts[k] || 0);
      if (!future && v > 0) { activeDays++; totalMarks += v; }
      cur.days.push({ key: k, date: new Date(day.getTime()), v: v, future: future, today: k === todayKey });
      if (k === todayKey) { day.setDate(day.getDate() + 1); break; }
      day.setDate(day.getDate() + 1);
    }

    /* تقسيم لأربع أرباع متساوية */
    var per = Math.ceil(weeks.length / 4);
    wrap.textContent = "";

    for (var b = 0; b < 4; b++) {
      var chunk = weeks.slice(b * per, (b + 1) * per);
      if (!chunk.length) continue;
      var first = chunk[0].days[0].date, last = chunk[chunk.length - 1].days[chunk[chunk.length - 1].days.length - 1].date;
      var head = document.createElement("p");
      head.className = "heat-range";
      head.textContent = ARM.format(first) + " – " + ARM.format(last);
      wrap.appendChild(head);

      var grid = document.createElement("div");
      grid.className = "heat-grid";
      grid.style.gridTemplateColumns = "repeat(" + chunk.length + ", 1fr)";
      grid.setAttribute("role", "img");
      grid.setAttribute("aria-label", "أيام من " + ARD.format(first) + " لـ " + ARD.format(last));
      chunk.forEach(function (wk) {
        wk.days.forEach(function (cell) {
          var el = document.createElement("button");
          el.type = "button";
          el.className = "heat-cell lv" + levelOf(cell.v) + (cell.future ? " future" : "") + (cell.today ? " today" : "");
          el.setAttribute("aria-label", ARD.format(cell.date) + (cell.future ? "" : " · " + num(cell.v) + " نشاط"));
          el.dataset.key = cell.key;
          el.dataset.v = String(cell.v);
          if (!cell.future) {
            el.addEventListener("click", function () { showDay(cell); });
          } else {
            el.disabled = true;
          }
          grid.appendChild(el);
        });
      });
      wrap.appendChild(grid);
    }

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
    if (line) line.textContent = activeDays ? (num(activeDays) + " يوم فيه نشاط من " + num(weeks.reduce(function (a, w) { return a + w.days.filter(function (d) { return !d.future; }).length; }, 0)) + " يوم") : "لسه مفيش أيام فيها نشاط مسجّل.";
    var cap = $("ovHeatCount");
    if (cap) cap.textContent = activeDays ? num(totalMarks) + " نشاط" : "٠";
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
