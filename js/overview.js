/* رفيق — لوحة النظرة العامة: ملخص محايد لكل مساحة، من غير ترتيب ولا مقارنة */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  var AR2 = new Intl.NumberFormat("ar-EG", { minimumIntegerDigits: 2, useGrouping: false });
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

  /* كل الأقسام بقت تتفتح من هنا — التابات تحت ٣ بس (اليومي، نظرة، أنا) */
  function go(view) {
    if (window.RafiqKidsUI && window.RafiqKidsUI.setTab) { window.RafiqKidsUI.setTab(view); return; }
    var b = $("tab" + view.charAt(0).toUpperCase() + view.slice(1));
    if (b) b.click();
  }

  /* ---------- كروت صغيرة فوق ---------- */
  function tile(label, val, tab) {
    var el = document.createElement(tab ? "button" : "div");
    el.className = "home-stat ov-tile";
    if (tab) { el.type = "button"; el.addEventListener("click", function () { go(tab); }); }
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

  function pct(part, whole) {
    if (!whole) return "—";
    return num0(Math.round((part / whole) * 100)) + "٪";
  }

  function renderTiles(now) {
    var wrap = $("ovTiles");
    wrap.textContent = "";
    var st = S(), g = goals();

    var day = null, week = { shown: 0, days: 0 };
    try {
      if (st && st.score && st.dayKey) {
        day = st.score(st.dayKey(now));
        for (var i = 0; i < 7; i++) {
          var d = new Date(now.getTime());
          d.setDate(d.getDate() - i);
          var sc = st.score(st.dayKey(d));
          week.shown += sc.shown;
          if (sc.shown > 0) week.days++;
        }
      }
    } catch (e) { /* مش مشكلة */ }

    var todayPct = day ? num0(day.shown) + "٪" : "—";
    var weekPct = day ? num0(Math.round(week.shown / 7)) + "٪" : "—";
    wrap.appendChild(tile("سكور النهاردة", todayPct, "today"));
    wrap.appendChild(tile("سكور الأسبوع", weekPct, "today"));
    wrap.appendChild(tile("أيام فيها نشاط", num0(week.days) + " من ٧", "today"));

    var goalPct = "—";
    try {
      var gs = g && g.summary ? g.summary() : null;
      if (gs && gs.stepsTotal) goalPct = pct(gs.stepsDone, gs.stepsTotal);
      else if (gs && gs.active) goalPct = num0(gs.active) + " هدف";
    } catch (e) { /* مش مشكلة */ }
    wrap.appendChild(tile("تقدّم الأهداف", goalPct, "me"));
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
      b.addEventListener("click", function () { go(TAB_OF[p.kind] || "today"); });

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

  /* ---------- كارت قسم في شبكة ---------- */
  function areaTile(title, tab, line, icon) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ov-tile-card";
    b.addEventListener("click", function () { go(tab); });
    var ico = document.createElement("span");
    ico.className = "ov-tile-ico";
    ico.innerHTML = icon;
    b.appendChild(ico);
    var t = document.createElement("b");
    t.className = "ov-tile-title";
    t.textContent = title;
    b.appendChild(t);
    var l = document.createElement("small");
    l.className = "ov-tile-line";
    l.textContent = line || "لسه مفيش حاجة مسجّلة";
    b.appendChild(l);
    return b;
  }

  var ICONS = {
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.2 12 4l8 7.2V19a1.4 1.4 0 0 1-1.4 1.4H5.4A1.4 1.4 0 0 1 4 19v-7.8Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    car: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16.5v-3.2c0-.5.1-.9.4-1.3l1.7-2.4c.4-.6 1-.9 1.7-.9h8.4c.7 0 1.3.3 1.7.9l1.7 2.4c.3.4.4.8.4 1.3v3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 16.5h16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="7.6" cy="18.4" r="1.7" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="16.4" cy="18.4" r="1.7" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
    kids: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.1" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.4 19.6c.6-3.3 2.8-5.2 5.6-5.2s5 1.9 5.6 5.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="17.3" cy="9.6" r="2.4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    family: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.2s-7-4.4-8.7-8.3A4.7 4.7 0 0 1 12 7.2a4.7 4.7 0 0 1 8.7 4.7c-1.7 3.9-8.7 8.3-8.7 8.3Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    me: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5 20c.7-3.7 3.4-5.8 7-5.8s6.3 2.1 7 5.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    goals: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
    habits: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 3.6v3M16 3.6v3M8 12.2l2.2 2.2 4-4.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    traits: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 7h9M4.5 12h13M4.5 17h7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="18.2" cy="6.8" r="1.7" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="17.6" cy="17.2" r="1.7" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3.5v4M16 3.5v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    work: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.4" y="7.6" width="17.2" height="11.6" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 7.6V6.2c0-.9.7-1.6 1.6-1.6h2.8c.9 0 1.6.7 1.6 1.6v1.4M3.4 12.4h17.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };

  function renderAreas(now) {
    var wrap = $("ovAreas");
    wrap.textContent = "";
    var H = home(), C = car(), F = fam(), K = kids(), HB = habits(), N = notes(), G = goals();
    var made = 0;

    /* البيت */
    var homeLine = "لسه مفيش بنود";
    try {
      if (H && H.monthStats) {
        var ms = H.monthStats(H.monthKey(now), now);
        homeLine = "مصروف الشهر " + egp(ms.expense) + (ms.billsUnpaid ? " · " + num0(ms.billsUnpaid) + " فاتورة مستنية" : "");
        if (window.RafiqDebts && window.RafiqDebts.summary) {
          var ds = window.RafiqDebts.summary(now);
          if (ds && ds.open) homeLine += " · " + num0(ds.open) + " قسط مفتوح";
        }
      }
    } catch (e) { /* مش مشكلة */ }
    wrap.appendChild(areaTile("البيت", "home", homeLine, ICONS.home));
    made++;

    /* العربية */
    var carLine = "لسه مفيش حاجة متسجّلة";
    try {
      if (C && C.totals) {
        var ct = C.totals(now);
        var soon = 0;
        if (C.duesStatus) {
          (C.duesStatus(now) || []).forEach(function (r) {
            if (r.status && (r.status.state === "late" || r.status.state === "soon")) soon++;
          });
        }
        carLine = "مصاريف الشهر " + egp(ct.month) + (soon ? " · " + num0(soon) + " موعد قريب" : "");
      }
    } catch (e) { /* مش مشكلة */ }
    wrap.appendChild(areaTile("العربية", "car", carLine, ICONS.car));
    made++;

    /* الأولاد — مجموع بس، من غير أسماء ولا ترتيب */
    var kidLine = "لسه مفيش أولاد";
    try {
      var list = K && K.listKids ? (K.listKids() || []) : [];
      if (list.length) {
        var sum = 0, tot = 0;
        list.forEach(function (kid) {
          try {
            var s2 = K.todaySummary(kid.id);
            sum += s2.done || 0; tot += s2.daily || 0;
          } catch (e) { /* مش مشكلة */ }
        });
        kidLine = "مهام النهاردة " + num0(sum) + " من " + num0(tot);
      }
    } catch (e) { /* مش مشكلة */ }
    wrap.appendChild(areaTile("الأولاد", "kids", kidLine, ICONS.kids));
    made++;

    /* العادات */
    var hbLine = "لسه مفيش عادات";
    try {
      var kidsList = K && K.listKids ? (K.listKids() || []) : [];
      if (kidsList.length && HB && HB.dayScore) {
        var hd = 0, ht = 0;
        kidsList.forEach(function (kid) {
          var hs = HB.dayScore(kid.id, HB.dateKey(now));
          hd += hs.done || 0; ht += hs.total || 0;
        });
        hbLine = "علامات النهاردة " + num0(hd) + " من " + num0(ht);
      }
    } catch (e) { /* مش مشكلة */ }
    wrap.appendChild(areaTile("العادات", "habits", hbLine, ICONS.habits));
    made++;

    /* السمات والمواضيع */
    var trLine = "لسه مفيش حاجة مسجّلة";
    try {
      var TR = window.RafiqTraits;
      if (TR && TR.general) {
        var gc = (TR.general() || []).length;
        var kidN = (K && K.listKids) ? (K.listKids() || []).length : 0;
        var bits3 = [];
        if (gc) bits3.push(num0(gc) + " موضوع عام");
        if (kidN) bits3.push(num0(kidN) + " ولد");
        if (bits3.length) trLine = bits3.join(" · ");
      }
    } catch (e) { /* مش مشكلة */ }
    wrap.appendChild(areaTile("السمات", "traits", trLine, ICONS.traits));
    made++;

    /* الأهل */
    var famLine = "لسه مفيش أهل مسجّلين";
    try {
      var people = (F && F.people) ? (F.people() || []).length : 0;
      if (people) {
        var dueP = 0;
        if (F.peopleStatus) {
          (F.peopleStatus(now) || []).forEach(function (r) {
            if (r.status && (r.status.state === "late" || r.status.state === "soon")) dueP++;
          });
        }
        famLine = dueP ? "صلة الرحم: " + num0(dueP) + " حد مستني" : "صلة الرحم كله تمام";
      }
    } catch (e) { /* مش مشكلة */ }
    wrap.appendChild(areaTile("الأهل", "family", famLine, ICONS.family));
    made++;

    /* مساحتي */
    var meLine = "لسه مفيش حاجة";
    try {
      var nn = notes();
      var bits = [];
      if (nn && nn.notesCount) bits.push(num0(nn.notesCount()) + " ملاحظة");
      var tk = window.RafiqTasks;
      if (tk && tk.counts) bits.push(num0(tk.counts().open) + " مهمة مفتوحة");
      if (bits.length) meLine = bits.join(" · ");
    } catch (e) { /* مش مشكلة */ }
    wrap.appendChild(areaTile("مساحتي", "me", meLine, ICONS.me));
    made++;

    /* الأهداف */
    var goalLine = "لسه مفيش أهداف";
    try {
      var gs = G && G.summary ? G.summary() : null;
      if (gs && gs.active) goalLine = num0(gs.active) + " هدف نشط" + (gs.stepsTotal ? " · خطوات " + num0(gs.stepsDone) + " من " + num0(gs.stepsTotal) : "");
    } catch (e) { /* مش مشكلة */ }
    wrap.appendChild(areaTile("الأهداف", "me", goalLine, ICONS.goals));
    made++;

    /* أهدافي — الجوانب والرؤية والأدوار */
    var planLine = "٤ جوانب ورؤية اختيارية";
    try {
      var PL = window.RafiqPlan;
      if (PL && PL.line) planLine = PL.line();
    } catch (e) { /* مش مشكلة */ }
    wrap.appendChild(areaTile("أهدافي", "plan", planLine, ICONS.goals));
    made++;

    /* التقويم */
    var calLine = "مفيش مواعيد النهاردة";
    try {
      var C2 = window.RafiqCal;
      var key = (S() && S().dayKey) ? S().dayKey(now) : null;
      if (C2 && C2.eventsOn && key) {
        var evs = C2.eventsOn(key, "all") || [];
        if (evs.length) calLine = num0(evs.length) + " ميعاد النهاردة";
      }
    } catch (e) { /* مش مشكلة */ }
    wrap.appendChild(areaTile("التقويم", "cal", calLine, ICONS.cal));
    made++;

    /* العمل — مساحة مستقلة عن البيت */
    var wkLine = "لسه مفيش بنود شغل";
    try {
      var WK = window.RafiqWork;
      if (WK && WK.summary) {
        var ws = WK.summary(now);
        if (ws.total) {
          wkLine = "مفتوح " + num0(ws.open) + (ws.waiting ? " · مستني رد " + num0(ws.waiting) : "") + (ws.soon ? " · " + num0(ws.soon) + " قريب" : "");
        }
      }
    } catch (e) { /* مش مشكلة */ }
    wrap.appendChild(areaTile("العمل", "work", wkLine, ICONS.work));
    made++;

    /* ---------- الأقسام تحت ٣ أبواب ---------- */
    var GROUPS = [
      { title: "أنا", items: ["مساحتي", "العادات", "السمات", "أهدافي", "الأهداف"] },
      { title: "العيلة والبيت", items: ["الأولاد", "الأهل", "البيت", "العربية"] },
      { title: "الشغل والوقت", items: ["العمل", "التقويم"] }
    ];
    var tiles = [].slice.call(wrap.querySelectorAll(".ov-tile-card"));
    if (tiles.length) {
      var used = [];
      GROUPS.forEach(function (g) {
        var mine = tiles.filter(function (t) {
          if (used.indexOf(t) >= 0) return false;
          var nm = t.querySelector(".ov-tile-title");
          return nm && g.items.indexOf(nm.textContent) >= 0;
        });
        if (!mine.length) return;
        used = used.concat(mine);
        var sec = document.createElement("section");
        sec.className = "ov-group";
        var head = document.createElement("div");
        head.className = "ov-group-head";
        var b = document.createElement("b");
        b.textContent = g.title;
        head.appendChild(b);
        var c = document.createElement("span");
        c.className = "ov-group-count";
        c.textContent = num0(mine.length) + (mine.length === 1 ? " قسم" : " أقسام");
        head.appendChild(c);
        sec.appendChild(head);
        var grid = document.createElement("div");
        grid.className = "ov-grid";
        mine.forEach(function (t) { grid.appendChild(t); });
        sec.appendChild(grid);
        wrap.appendChild(sec);
      });
      var rest = tiles.filter(function (t) { return used.indexOf(t) < 0; });
      if (rest.length) {
        var sec2 = document.createElement("section");
        sec2.className = "ov-group";
        var head2 = document.createElement("div");
        head2.className = "ov-group-head";
        var b2 = document.createElement("b");
        b2.textContent = "أقسام تانية";
        head2.appendChild(b2);
        sec2.appendChild(head2);
        var grid2 = document.createElement("div");
        grid2.className = "ov-grid";
        rest.forEach(function (t) { grid2.appendChild(t); });
        sec2.appendChild(grid2);
        wrap.appendChild(sec2);
      }
    }

    var cnt = $("ovAreasCount");
    if (cnt) cnt.textContent = made >= 3 && made <= 10 ? num0(made) + " أقسام" : num0(made) + " قسم";
  }

  /* ---------- رسمة اليوم: تايم لاين بالساعات ---------- */
  var DAY_START = 6, DAY_END = 24;

  function minutesOf(hm) {
    var p = String(hm || "").split(":");
    if (p.length < 2) return null;
    var h = Number(p[0]), m = Number(p[1]);
    if (!isFinite(h) || !isFinite(m)) return null;
    return h * 60 + m;
  }
  function hhmm(mins) {
    var h = Math.floor(mins / 60) % 24, m = mins % 60;
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return num0(h12) + ":" + (m < 10 ? "٠" : "") + num0(m) + (h < 12 ? " ص" : " م");
  }
  function clockAr(mins) { return num0(Math.floor(mins / 60)) + ":" + AR2.format(mins % 60); }
  function tasksWord(c) {
    var k = c % 100;
    if (c === 1) return "مهمة واحدة";
    if (c === 2) return "مهمتين";
    if (k >= 3 && k <= 10) return num0(c) + " مهام";
    return num0(c) + " مهمة";
  }

  function dayItems(now) {
    var out = [];
    var key = (S() && S().dayKey) ? S().dayKey(now) : null;

    /* صلوات */
    try {
      var P = window.RafiqPrayer, st = S();
      if (P && P.forSettings && st && st.settings) {
        var t = P.forSettings(now, st.settings());
        P.PRAYER_IDS.forEach(function (id) {
          if (id === "sunrise") return;
          var mins = P.toMinutes(t[id]);
          if (mins != null) out.push({ kind: "prayer", at: mins, label: P.NAMES[id] || id });
        });
      }
    } catch (e) { /* مش مشكلة */ }

    /* مواعيد التقويم */
    try {
      var C = window.RafiqCal;
      if (C && C.eventsOn && key) {
        (C.eventsOn(key, "all") || []).forEach(function (e) {
          var mins = minutesOf(e.time || e.start || "");
          if (mins == null) return;
          out.push({ kind: "event", at: mins, label: e.title || e.name || "ميعاد" });
        });
      }
    } catch (e) { /* مش مشكلة */ }

    /* مهام بوقت */
    try {
      var T = window.RafiqTasks;
      if (T && T.view) {
        T.view("today", { list: "all" }).forEach(function (t) {
          var mins = minutesOf(t.time);
          if (mins == null) return;
          out.push({ kind: "task", at: mins, label: t.text });
        });
      }
    } catch (e) { /* مش مشكلة */ }

    out.sort(function (a, b) { return a.at - b.at; });
    return out;
  }

  function renderDay(now) {
    var box = $("ovDay");
    if (!box) return;
    box.textContent = "";
    var items = dayItems(now);
    var empty = $("ovDayEmpty");
    if (empty) empty.hidden = items.length > 0;

    var nowMin = now.getHours() * 60 + now.getMinutes();
    var nowLbl = $("ovDayNow");
    if (nowLbl) nowLbl.textContent = "دلوقتي " + hhmm(nowMin);

    var span = (DAY_END - DAY_START) * 60;
    var track = document.createElement("div");
    track.className = "ov-tl";

    var axis = document.createElement("div");
    axis.className = "ov-tl-axis";
    [6, 9, 12, 15, 18, 21, 24].forEach(function (h) {
      var tick = document.createElement("span");
      tick.className = "ov-tl-tick";
      tick.style.insetInlineStart = Math.min(100, ((h * 60 - DAY_START * 60) / span) * 100) + "%";
      tick.textContent = num0(h);
      axis.appendChild(tick);
    });
    track.appendChild(axis);

    var rail = document.createElement("div");
    rail.className = "ov-tl-rail";
    track.appendChild(rail);

    items.forEach(function (it) {
      var pctPos = ((it.at - DAY_START * 60) / span) * 100;
      if (pctPos < 0 || pctPos > 100) return;
      var dot = document.createElement("span");
      dot.className = "ov-tl-dot ov-tl-" + it.kind;
      dot.style.insetInlineStart = pctPos + "%";
      dot.title = hhmm(it.at) + " · " + it.label;
      rail.appendChild(dot);
    });

    if (nowMin >= DAY_START * 60 && nowMin <= DAY_END * 60) {
      var mark = document.createElement("span");
      mark.className = "ov-tl-now";
      mark.style.insetInlineStart = (((nowMin - DAY_START * 60) / span) * 100) + "%";
      rail.appendChild(mark);
    }

    box.appendChild(track);

    if (items.length) {
      var ul = document.createElement("ul");
      ul.className = "ov-tl-list";
      items.slice(0, 8).forEach(function (it) {
        var li = document.createElement("li");
        li.className = "ov-tl-row";
        var t = document.createElement("b");
        t.textContent = clockAr(it.at);
        li.appendChild(t);
        var s3 = document.createElement("span");
        s3.className = "ov-tl-name ov-tl-name-" + it.kind;
        s3.textContent = it.label;
        li.appendChild(s3);
        ul.appendChild(li);
      });
      box.appendChild(ul);
      var legend = document.createElement("p");
      legend.className = "hint ov-tl-legend";
      legend.textContent = "● صلاة · ● ميعاد · ● مهمة";
      box.appendChild(legend);
    }
  }

  /* ---------- روتين النهاردة ---------- */
  function renderRoutine(now) {
    var box = $("ovRoutine");
    if (!box) return;
    box.textContent = "";
    var items = dayItems(now);
    var tk = window.RafiqTasks;
    var list = [];
    try {
      var all = tk && tk.all ? (tk.all() || []) : [];
      var tkd = tk && tk.todayKey ? tk.todayKey() : "";
      list = all.filter(function (t) { return t.due && t.due <= tkd; });
      list.sort(function (a, b) {
        if (!!a.done !== !!b.done) return a.done ? 1 : -1;
        var at = a.time || "99:99", bt = b.time || "99:99";
        if (at !== bt) return at < bt ? -1 : 1;
        return a.createdAt < b.createdAt ? -1 : 1;
      });
    } catch (e) { list = []; }

    var cnt = $("ovRoutineCount");
    if (cnt) cnt.textContent = list.length ? num0(list.filter(function (t) { return t.done; }).length) + " من " + num0(list.length) : "—";

    var rows = document.createElement("div");
    rows.className = "ov-kv-list";
    var first = items.length ? items[0] : null;
    var last = items.length ? items[items.length - 1] : null;
    [{ k: "بداية اليوم", v: first ? clockAr(first.at) + " · " + first.label : "مفيش مواعيد" },
     { k: "آخر اليوم", v: last ? clockAr(last.at) + " · " + last.label : "مفيش مواعيد" },
     { k: "مهام النهاردة", v: list.length ? tasksWord(list.length) : "مفيش مهام لسه" }].forEach(function (r) {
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
      rows.appendChild(line);
    });
    box.appendChild(rows);

    if (list.length) {
      var ul = document.createElement("ul");
      ul.className = "task-list ov-task-list";
      list.slice(0, 5).forEach(function (t) {
        var li = document.createElement("li");
        li.className = "task" + (t.done ? " done" : "");
        var b = document.createElement("button");
        b.type = "button";
        b.className = "check";
        b.setAttribute("aria-pressed", t.done ? "true" : "false");
        b.setAttribute("aria-label", (t.done ? "شيل علامة " : "علّم على ") + t.text);
        b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        b.addEventListener("click", function () {
          try { tk.toggle(t.id); } catch (e) { /* مش مشكلة */ }
          refresh();
        });
        li.appendChild(b);
        var sp = document.createElement("span");
        sp.className = "task-text";
        sp.textContent = t.text;
        li.appendChild(sp);
        ul.appendChild(li);
      });
      box.appendChild(ul);
    }
  }

  /* تنبيه هادي لو عدى أسبوع من غير نسخة احتياطية */
  function renderBackupNote() {
    var box = $("ovBackupNote");
    if (!box) return;
    var L = window.RafiqLock;
    var d = L && L.reminderLine ? L.reminderLine() : null;
    if (d === null) { box.hidden = true; return; }
    box.hidden = false;
    box.textContent = "";
    var t = document.createElement("span");
    t.textContent = "آخر نسخة احتياطية كانت من " + num0(d) + " يوم. خد نسخة عشان بياناتك تفضل في أمان.";
    box.appendChild(t);
    var b = document.createElement("button");
    b.type = "button";
    b.className = "link-btn";
    b.textContent = "البيانات";
    b.addEventListener("click", function () {
      if (window.RafiqUI && window.RafiqUI.showSheet) window.RafiqUI.showSheet("sheetData");
    });
    box.appendChild(b);
  }

  function refresh() {
    var now = new Date();
    try { renderBackupNote(); } catch (e) { /* مش مشكلة */ }
    try {
      var st = S();
      var label = $("ovDate");
      if (label) label.textContent = "النهاردة";
    } catch (e) { /* مش مشكلة */ }
    try { renderTiles(now); } catch (e) { /* مش مشكلة */ }
    try { renderAreas(now); } catch (e) { /* مش مشكلة */ }
    try { renderDay(now); } catch (e) { /* مش مشكلة */ }
    try { if (window.RafiqHeatUI) window.RafiqHeatUI.refresh(); } catch (e) { /* مش مشكلة */ }
    try { renderRoutine(now); } catch (e) { /* مش مشكلة */ }
    try { renderPending(now); } catch (e) { /* مش مشكلة */ }
  }

  /* إضافة مهمة للنهاردة من غير ما تسيب الشاشة */
  function wire() {
    var form = $("ovTaskForm");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var inp = $("ovTaskInput");
      var v = inp ? String(inp.value || "").trim() : "";
      var tk = window.RafiqTasks;
      if (!v || !tk || !tk.add) return;
      var made = tk.add(v, { due: tk.todayKey(), listId: "inbox" });
      if (!made) { if (window.RafiqUI && window.RafiqUI.toast) window.RafiqUI.toast("مش قادر أحفظ المهمة."); return; }
      if (inp) inp.value = "";
      refresh();
      if (window.RafiqMeUI) { try { window.RafiqMeUI.refresh(); } catch (err) { /* مش مشكلة */ } }
      if (window.RafiqUI && window.RafiqUI.toast) window.RafiqUI.toast("اتضافت مهمة النهاردة.");
    });
  }

  window.RafiqOverviewUI = { refresh: refresh };

  /* لو التطبيق فتح على تبويب «نظرة» قبل ما الملف ده يتحمّل */
  function boot() {
    try { wire(); } catch (e) { /* مش مشكلة */ }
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
