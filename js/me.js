/* رفيق — مساحتي: ملاحظاتي وتاسكاتي ويومياتي وأهدافي، معزولة تمامًا عن الأولاد */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function n(v) { return AR.format(v); }

  function S() { return window.RafiqStore || null; }
  function N() { return window.RafiqNotes || null; }
  function G() { return window.RafiqGoals || null; }
  function UI() { return window.RafiqUI || {}; }
  function todayKey() {
    var st = S();
    return st && st.dayKey ? st.dayKey(new Date()) : new Date().toISOString().slice(0, 10);
  }

  function openNotes(view) {
    if (window.RafiqNotesUI && window.RafiqNotesUI.open) window.RafiqNotesUI.open("me", view || "notes");
  }
  function openGoals() {
    if (window.RafiqGoalsUI && window.RafiqGoalsUI.open) window.RafiqGoalsUI.open("me");
  }
  function openTasks() {
    if (window.RafiqTasksUI && window.RafiqTasksUI.open) window.RafiqTasksUI.open("today");
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* ---------- المربعات ---------- */
  function tile(label, val, fn) {
    var b = el("button", "home-stat ov-tile");
    b.type = "button";
    var l = el("span", "home-stat-label", label);
    var v = el("span", "home-stat-val", val);
    b.appendChild(l);
    b.appendChild(v);
    if (fn) b.addEventListener("click", fn);
    return b;
  }

  function renderTiles() {
    var wrap = $("meTiles");
    wrap.textContent = "";
    var st = S(), nn = N(), gg = G();

    var notesCount = 0, diaryCount = 0;
    try { if (nn) { notesCount = nn.notesCount("me"); diaryCount = nn.diaryCount("me"); } } catch (e) { /* مش مشكلة */ }

    var active = 0;
    try { if (gg && gg.summary) active = gg.summary("me").active; } catch (e) { /* مش مشكلة */ }

    var tkCount = { open: 0, today: 0 };
    try {
      var tt = window.RafiqTasks;
      if (tt && tt.counts) { var cc = tt.counts(); tkCount.open = cc.open; tkCount.today = cc.today; }
    } catch (e) { /* مش مشكلة */ }

    var sc = null;
    try { if (st && st.score) sc = st.score(todayKey()); } catch (e) { sc = null; }

    wrap.appendChild(tile("ملاحظاتي", n(notesCount), function () { openNotes("notes"); }));
    wrap.appendChild(tile("صفحات يومياتي", n(diaryCount), function () { openNotes("diary"); }));
    wrap.appendChild(tile("أهدافي النشطة", n(active), openGoals));
    wrap.appendChild(tile("مهامي المفتوحة", n(tkCount.open), openTasks));
    wrap.appendChild(tile("تاسكات النهاردة", sc ? n(sc.done) + " من " + n(sc.total) : "٠", function () {
      var card = $("meTasksCard");
      if (card) card.scrollIntoView({ block: "center" });
    }));
  }

  /* ---------- تاسكات النهاردة ---------- */
  function renderTasks() {
    var st = S();
    var list = [];
    try { list = st && st.getTasks ? (st.getTasks(todayKey()) || []) : []; } catch (e) { list = []; }
    var ul = $("meTaskList");
    ul.textContent = "";

    var done = list.filter(function (t) { return t.done; }).length;
    $("meTaskCount").textContent = n(done) + " من " + n(list.length);
    $("meTaskEmpty").hidden = list.length > 0;

    list.forEach(function (t) {
      var li = el("li", "task" + (t.done ? " done" : ""));
      var b = el("button", "check");
      b.type = "button";
      b.setAttribute("aria-pressed", t.done ? "true" : "false");
      b.setAttribute("aria-label", t.done ? "شيل علامة " + t.text : "علّم على " + t.text);
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      b.addEventListener("click", function () {
        try { st.toggleTask(todayKey(), t.id); } catch (e) { /* مش مشكلة */ }
        renderTasks();
        renderTiles();
      });
      var span = el("span", "task-text", t.text);
      li.appendChild(b);
      li.appendChild(span);
      ul.appendChild(li);
    });
  }

  /* ---------- آخر الملاحظات ---------- */
  function renderNotes() {
    var nn = N();
    var wrap = $("meNotes");
    wrap.textContent = "";
    var list = [];
    try { list = nn && nn.notes ? (nn.notes("me") || []) : []; } catch (e) { list = []; }
    $("meNotesEmpty").hidden = list.length > 0;
    list.slice(0, 3).forEach(function (x) {
      var row = el("button", "home-row ov-row");
      row.type = "button";
      var main = el("span", "home-row-main");
      main.appendChild(el("b", null, String(x.text).slice(0, 70) + (x.text.length > 70 ? "…" : "")));
      main.appendChild(el("small", null, x.tag || "ملاحظة"));
      row.appendChild(main);
      row.addEventListener("click", function () { openNotes("notes"); });
      wrap.appendChild(row);
    });
  }

  /* ---------- الأهداف ---------- */
  function renderGoals() {
    var gg = G();
    var wrap = $("meGoals");
    wrap.textContent = "";
    var list = [];
    try { list = gg && gg.activeGoals ? (gg.activeGoals("me") || []) : []; } catch (e) { list = []; }
    $("meGoalsEmpty").hidden = list.length > 0;
    list.slice(0, 3).forEach(function (g) {
      var row = el("button", "home-row ov-row");
      row.type = "button";
      var main = el("span", "home-row-main");
      main.appendChild(el("b", null, g.title));
      var p = { done: 0, total: 0 };
      try { p = gg.progress(g) || p; } catch (e) { /* مش مشكلة */ }
      if (p.total) main.appendChild(el("small", null, "خطوات " + n(p.done) + " من " + n(p.total)));
      row.appendChild(main);
      row.addEventListener("click", openGoals);
      wrap.appendChild(row);
    });
  }

  /* ---------- مهامي (قوايم وتواريخ) ---------- */
  function renderTasks2() {
    var tt = window.RafiqTasks;
    var wrap = $("meTasks2");
    if (!wrap) return;
    wrap.textContent = "";
    var list = [];
    try { list = tt && tt.view ? (tt.view("upcoming", { list: "all" }) || []) : []; } catch (e) { list = []; }
    var open = [];
    try { open = tt && tt.view ? (tt.view("today", { list: "all" }) || []) : []; } catch (e) { open = []; }
    var show = open.concat(list).slice(0, 4);
    if ($("meTasks2Empty")) $("meTasks2Empty").hidden = show.length > 0;
    show.forEach(function (t) {
      var row = el("button", "home-row ov-row");
      row.type = "button";
      var main = el("span", "home-row-main");
      main.appendChild(el("b", null, t.text));
      var bits = [];
      bits.push(tt.listName(t.listId));
      if (t.due) bits.push(t.due === todayKey() ? "النهاردة" : t.due);
      else bits.push("بدون تاريخ");
      if (t.time) bits.push(t.time);
      main.appendChild(el("small", null, bits.join(" · ")));
      row.appendChild(main);
      row.addEventListener("click", openTasks);
      wrap.appendChild(row);
    });
  }

  /* ---------- عاداتي (منفصلة عن الأولاد) ---------- */
  var ME = "me";
  function HB() { return window.RafiqHabits || null; }
  function dayKeyH() {
    var h = HB();
    return h && h.dateKey ? h.dateKey(new Date()) : todayKey();
  }
  function personalCat() {
    var h = HB();
    if (!h) return null;
    var cats = h.categories("me") || [];
    for (var i = 0; i < cats.length; i++) if (cats[i].name === "شخصي") return cats[i].id;
    var made = h.addCategory("شخصي");
    return made ? made.id : (cats[0] && cats[0].id) || null;
  }

  function renderHabits() {
    var h = HB();
    var wrap = $("meHabitList");
    if (!h || !wrap) return;
    var day = dayKeyH();
    wrap.textContent = "";

    var all = h.habits("me") || [];
    var doneToday = 0;
    all.forEach(function (x) { if (h.isDone(ME, day, x.habit.id)) doneToday++; });
    $("meHabitsCount").textContent = n(doneToday) + " من " + n(all.length);
    if ($("meHabitEmpty")) $("meHabitEmpty").hidden = all.length > 0;

    var week = { pct: 0, days: 0 };
    var best = 0;
    try {
      week = h.weekScore(ME, new Date());
      all.forEach(function (x) {
        var st = h.streak(ME, x.habit.id, new Date());
        if (st > best) best = st;
      });
    } catch (e) { /* مش مشكلة */ }

    var tiles = $("meHabitTiles");
    if (tiles) {
      tiles.textContent = "";
      tiles.appendChild(tile("سكور النهاردة", n(doneToday) + " من " + n(all.length), null));
      tiles.appendChild(tile("سكور الأسبوع", n(week.pct || 0) + "٪", null));
      tiles.appendChild(tile("أطول ستريك", n(best) + " يوم", null));
    }

    var lastCat = null;
    var ul = null;
    all.forEach(function (x) {
      if (x.cat !== lastCat) {
        lastCat = x.cat;
        var head = el("p", "hint me-habit-cat", x.catName);
        wrap.appendChild(head);
        ul = el("ul", "task-list");
        wrap.appendChild(ul);
      }
      var done = h.isDone(ME, day, x.habit.id);
      var li = el("li", "task" + (done ? " done" : ""));
      var b = el("button", "check");
      b.type = "button";
      b.setAttribute("aria-pressed", done ? "true" : "false");
      b.setAttribute("aria-label", (done ? "شيل علامة " : "علّم على ") + x.habit.name);
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      b.addEventListener("click", function () {
        try { h.toggle(ME, day, x.habit.id); } catch (e) { /* مش مشكلة */ }
        renderHabits();
      });
      li.appendChild(b);
      li.appendChild(el("span", "task-text", x.habit.name));
      var st = 0;
      try { st = h.streak(ME, x.habit.id, new Date()); } catch (e) { st = 0; }
      if (st > 1) li.appendChild(el("span", "kid-points", n(st) + " يوم"));
      ul.appendChild(li);
    });
  }

  /* ---------- تقريري: أسبوع/شهر ---------- */
  var repState = { range: "week" };

  function pad2(v) { return String(v).padStart(2, "0"); }
  function keyOf(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }

  function reportDays() {
    var today = new Date();
    var n = repState.range === "month" ? today.getDate() : 7;
    var out = [];
    for (var i = n - 1; i >= 0; i--) {
      var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      out.push({ date: d, key: keyOf(d) });
    }
    return out;
  }

  function moneyIn(days) {
    var H = window.RafiqHome;
    if (!H || !H.entries) return null;
    var months = {};
    days.forEach(function (x) { months[H.monthKey(x.date)] = true; });
    var rows = [];
    Object.keys(months).forEach(function (m) {
      try { rows = rows.concat(H.entries(m) || []); } catch (e) { /* مش مشكلة */ }
    });
    var from = days[0].key, to = days[days.length - 1].key;
    var outSum = 0, inSum = 0, count = 0;
    rows.forEach(function (e) {
      if (!e || !e.date || e.date < from || e.date > to) return;
      if (e.kind === "in") inSum += Number(e.amount) || 0;
      else outSum += Number(e.amount) || 0;
      count++;
    });
    return { out: outSum, inn: inSum, left: inSum - outSum, count: count };
  }

  function moodWord(id) {
    var st = S();
    return st && st.moodLabel ? st.moodLabel(id) : "";
  }

  function kvRow(k, v) {
    var line = el("div", "ov-kv");
    line.appendChild(el("span", "ov-k", k));
    line.appendChild(el("span", "ov-v", v));
    return line;
  }

  function renderReport() {
    var box = $("meReport");
    if (!box) return;
    var st = S(), h = HB();
    var days = reportDays();
    box.textContent = "";

    var done = 0, total = 0, activeDays = 0, moodDays = 0, moodCount = {};
    days.forEach(function (x) {
      var sc = null;
      try { sc = st && st.score ? st.score(x.key) : null; } catch (e) { sc = null; }
      if (sc) {
        done += sc.done || 0;
        total += sc.total || 0;
        if ((sc.done || 0) > 0 || sc.hasMood) activeDays++;
        if (sc.hasMood && sc.moodId) { moodDays++; moodCount[sc.moodId] = (moodCount[sc.moodId] || 0) + 1; }
      }
    });

    var pct = total ? Math.round((done / total) * 100) : 0;
    box.appendChild(kvRow("المهام", total ? n(done) + " من " + n(total) + " (" + n(pct) + "٪)" : "مفيش مهام في الفترة دي"));

    var topMood = "", topCount = 0;
    Object.keys(moodCount).forEach(function (k) { if (moodCount[k] > topCount) { topCount = moodCount[k]; topMood = k; } });
    box.appendChild(kvRow("المزاج", moodDays ? "أغلب الأيام «" + moodWord(topMood) + "» · مسجّل " + n(moodDays) + " يوم" : "لسه مفيش مزاج متسجل"));

    var marks = 0, habitDays = 0, best = 0;
    if (h) {
      days.forEach(function (x) {
        var sc = h.dayScore(ME, x.key);
        marks += sc.done || 0;
        if (sc.done > 0) habitDays++;
      });
      (h.habits("me") || []).forEach(function (x) {
        var s2 = h.streak(ME, x.habit.id, new Date());
        if (s2 > best) best = s2;
      });
    }
    box.appendChild(kvRow("العادات", marks ? n(marks) + " علامة في " + n(habitDays) + " يوم · أطول ستريك " + n(best) + " يوم" : "لسه مفيش علامات"));

    var m = moneyIn(days);
    if (m) {
      box.appendChild(kvRow("الفلوس", "مصروف " + n(Math.round(m.out)) + " ج · دخل " + n(Math.round(m.inn)) + " ج · فاضل " + n(Math.round(m.left)) + " ج"));
    }
    try {
      var MM2 = window.RafiqMyMoney;
      if (MM2 && MM2.summary) {
        var ms3 = MM2.summary(new Date());
        if (ms3.count) {
          var mmL = Math.round(ms3.left);
          box.appendChild(kvRow("فلوسي", "دخل " + n(Math.round(ms3.inn)) + " ج · مصروف " + n(Math.round(ms3.out)) + " ج · " + (mmL >= 0 ? "فاضل " + n(mmL) + " ج" : "زدت " + n(Math.abs(mmL)) + " ج")));
        }
      }
    } catch (e) { /* مش مشكلة */ }
    try {
      var WK = window.RafiqWork;
      if (WK && WK.summary) {
        var ws = WK.summary(new Date());
        if (ws.total) {
          box.appendChild(kvRow("العمل", "خلصت " + n(ws.doneWeek) + " في ٧ أيام · مفتوح " + n(ws.open) + (ws.waiting ? " · مستني رد " + n(ws.waiting) : "")));
        }
      }
    } catch (e) { /* مش مشكلة */ }
    box.appendChild(kvRow("أيام فيها نشاط", n(activeDays) + " من " + n(days.length)));

    var wb = $("meRepWeek"), mb = $("meRepMonth");
    if (wb) { wb.setAttribute("aria-pressed", repState.range === "week" ? "true" : "false"); wb.classList.toggle("on", repState.range === "week"); }
    if (mb) { mb.setAttribute("aria-pressed", repState.range === "month" ? "true" : "false"); mb.classList.toggle("on", repState.range === "month"); }
  }

  function refresh() {
    try { renderTiles(); } catch (e) { /* مش مشكلة */ }
    try { renderReport(); } catch (e) { /* مش مشكلة */ }
    try { renderHabits(); } catch (e) { /* مش مشكلة */ }
    try { renderTasks(); } catch (e) { /* مش مشكلة */ }
    try { renderTasks2(); } catch (e) { /* مش مشكلة */ }
    try { renderNotes(); } catch (e) { /* مش مشكلة */ }
    try { renderGoals(); } catch (e) { /* مش مشكلة */ }
  }

  function wire() {
    var form = $("meTaskForm");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var input = $("meTaskInput");
        var st = S();
        var v = input ? String(input.value || "").trim() : "";
        if (!v || !st || !st.addTask) return;
        st.addTask(todayKey(), v);
        if (input) input.value = "";
        renderTasks();
        renderTiles();
      });
    }
    var b1 = $("btnMeNotes");
    if (b1) b1.addEventListener("click", function () { openNotes("notes"); });
    var b2 = $("btnMeDiary");
    if (b2) b2.addEventListener("click", function () { openNotes("diary"); });
    var b3 = $("btnMeGoals");
    if (b3) b3.addEventListener("click", openGoals);
    var b4 = $("btnMeTasks2");
    if (b4) b4.addEventListener("click", openTasks);
    var rw = $("meRepWeek"), rm = $("meRepMonth");
    if (rw) rw.addEventListener("click", function () { repState.range = "week"; renderReport(); });
    if (rm) rm.addEventListener("click", function () { repState.range = "month"; renderReport(); });
    var hf = $("meHabitForm");
    if (hf) {
      hf.addEventListener("submit", function (e) {
        e.preventDefault();
        var h = HB();
        var inp = $("meHabitInput");
        var v = inp ? String(inp.value || "").trim() : "";
        if (!h || !v) return;
        var cat = personalCat();
        if (!cat) return;
        var made = h.addHabit(cat, v, 20, "me");
        if (!made) { if (UI().toast) UI().toast("مش قادر أضيف العادة."); return; }
        if (inp) inp.value = "";
        renderHabits();
        if (UI().toast) UI().toast("اتضافت عادة لنفسك.");
      });
    }
    refresh();
  }

  window.RafiqMeUI = { refresh: refresh };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", wire);
  } else {
    wire();
  }
})();
