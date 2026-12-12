/* رفيق — واجهة «أهدافي» (المرحلة ١): الجوانب الأربعة + رؤية سطرين لكل جانب + الأدوار كوسم.
   مفيش نسبة إنجاز ولا أرقام ولا لوم. كل حاجة على الجهاز. */
(function () {
  "use strict";

  var P = window.RafiqPlan;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };
  function toast(t) { if (UI.toast) UI.toast(t); }

  var ARF = new Intl.NumberFormat("ar-EG");
  function ar(v) { return ARF.format(v); }

  /* تحويل هدف شخصي قديم لهدف أسبوع: الهدف القديم ما يتشالش غير لما التحويل يتعتمد */
  var convert = null;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function renderSides(doc) {
    var host = $("planSides");
    if (!host) return;
    host.textContent = "";
    P.SIDES.forEach(function (s) {
      var card = el("div", "plan-side");
      var head = el("div", "plan-side-head");
      head.appendChild(el("b", "plan-side-name", s.name));
      head.appendChild(el("small", "plan-side-tag", "رؤية اختيارية"));
      card.appendChild(head);
      var ta = document.createElement("textarea");
      ta.className = "plan-vision";
      ta.rows = 2;
      ta.maxLength = 200;
      var PH = {
        body: "مثال: مشي ٣ مرات في الأسبوع ونوم قبل ١٢",
        mind: "مثال: كتاب كل شهر",
        soul: "مثال: ورد يومي بعد الفجر",
        social: "مثال: مكالمة أسبوعية لأمي وأبوي"
      };
      ta.placeholder = PH[s.id] || "سطرين: شكل الجانب ده بعد ٣ سنين…";
      ta.value = doc.sides[s.id].vision || "";
      ta.setAttribute("aria-label", "رؤية جانب " + s.name);
      ta.addEventListener("change", function () {
        P.saveVision(s.id, ta.value);
        ta.value = P.read().sides[s.id].vision;
        toast("اتحفظت رؤية «" + s.name + "».");
      });
      card.appendChild(ta);
      host.appendChild(card);
    });
  }

  function renderRoles(doc) {
    var host = $("planRoles");
    if (!host) return;
    host.textContent = "";
    if (!doc.roles.length) {
      host.appendChild(el("p", "hint", "لسه مفيش أدوار. اكتب ٣ لـ٦ أدوار (أب، زوج، ابن، معلم، نفسي) — وسم بس، من غير وزن ولا ترتيب."));
    } else {
      var wrap = el("div", "plan-chips");
      doc.roles.forEach(function (r) {
        var chip = el("span", "plan-chip");
        chip.appendChild(el("span", null, r.name));
        var x = el("button", "plan-chip-x", "✕");
        x.type = "button";
        x.setAttribute("aria-label", "شيل دور " + r.name);
        x.addEventListener("click", function () {
          P.removeRole(r.id);
          render();
          toast("اتشال «" + r.name + "».");
        });
        chip.appendChild(x);
        wrap.appendChild(chip);
      });
      host.appendChild(wrap);
    }
    var form = el("form", "plan-role-form");
    form.autocomplete = "off";
    var input = document.createElement("input");
    input.type = "text";
    input.maxLength = 24;
    input.placeholder = "دور جديد…";
    input.setAttribute("aria-label", "دور جديد");
    var add = el("button", "btn small", "أضف");
    add.type = "submit";
    form.appendChild(input);
    form.appendChild(add);
    if (doc.roles.length >= 6) {
      input.disabled = true;
      add.disabled = true;
      form.appendChild(el("p", "hint", "الحد ٦ أدوار — شيل واحد الأول."));
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var before = P.read().roles.length;
      var d = P.addRole(input.value);
      if (d.roles.length === before) { toast("اكتب اسم دور جديد."); return; }
      input.value = "";
      render();
      toast("اتضاف الدور.");
    });
    host.appendChild(form);
  }

  /* ---------- الأسبوع: ٣ أهداف + جرعة لكل جانب + ٣ حالات ---------- */
  function stateChips(current, onPick) {
    var wrap = el("div", "plan-states");
    P.STATES.forEach(function (st) {
      var b = el("button", "plan-state" + (current === st.id ? " on" : ""), st.name);
      b.type = "button";
      b.setAttribute("aria-pressed", current === st.id ? "true" : "false");
      b.addEventListener("click", function () { onPick(current === st.id ? "" : st.id); });
      wrap.appendChild(b);
    });
    return wrap;
  }

  function renderYearly() {
    var host = $("planYearly");
    var lab = $("planYearLabel");
    if (!host) return;
    var doc = P.read();
    if (lab) lab.textContent = ar(new Date().getFullYear());
    host.textContent = "";
    if (!doc.yearly.length) host.appendChild(el("p", "hint", "لسه مفيش أهداف سنة."));
    doc.yearly.forEach(function (y) {
      var row = el("div", "plan-goal-week");
      var head = el("div", "plan-goal-week-head");
      head.appendChild(el("b", "plan-goal-title", y.title));
      head.appendChild(el("span", "plan-side-chip", P.sideName(y.side)));
      var rm = el("button", "plan-chip-x", "✕");
      rm.type = "button";
      rm.setAttribute("aria-label", "شيل هدف السنة " + y.title);
      rm.addEventListener("click", function () { P.removeYearly(y.id); render(); toast("اتشال هدف السنة."); });
      head.appendChild(rm);
      row.appendChild(head);
      if (y.measure) row.appendChild(el("p", "plan-goal-meta", "المقياس: " + y.measure));
      var kids = P.monthlyOf(y.id);
      if (kids.length) row.appendChild(el("p", "plan-goal-meta", "منه في الشهر: " + kids.map(function (m) { return m.title; }).join(" · ")));
      host.appendChild(row);
    });
    if (doc.yearly.length < P.MAX_YEARLY) {
      var form = el("form", "plan-week-form");
      form.autocomplete = "off";
      var t = document.createElement("input");
      t.type = "text"; t.maxLength = 120; t.placeholder = "نتيجة السنة…";
      t.setAttribute("aria-label", "هدف سنوي جديد");
      var sel = document.createElement("select");
      sel.setAttribute("aria-label", "جانب هدف السنة");
      P.SIDES.forEach(function (sd) { var o = document.createElement("option"); o.value = sd.id; o.textContent = sd.name; sel.appendChild(o); });
      var m = document.createElement("input");
      m.type = "text"; m.maxLength = 120; m.placeholder = "المقياس — مثال: ٣ مرات في الأسبوع";
      m.setAttribute("aria-label", "مقياس هدف السنة");
      var add = el("button", "btn small", "أضف هدف السنة");
      add.type = "submit";
      [t, sel, m, add].forEach(function (x) { form.appendChild(x); });
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!t.value.trim()) { toast("اكتب نتيجة السنة الأول."); return; }
        P.addYearly({ title: t.value, side: sel.value, measure: m.value });
        render();
        toast("اتضاف هدف السنة.");
      });
      host.appendChild(form);
    } else {
      host.appendChild(el("p", "hint", "٥ أهداف سنة خلاص — شيل واحد لو عايز تغيّر."));
    }
  }

  function renderMonthly() {
    var host = $("planMonthly");
    var lab = $("planMonthLabel");
    if (!host) return;
    var doc = P.read();
    var mk = P.monthKey(new Date());
    if (lab) lab.textContent = P.monthLabel(mk);
    host.textContent = "";
    var list = doc.monthly.filter(function (m) { return m.month === mk; });
    if (!list.length) host.appendChild(el("p", "hint", "لسه مفيش أهداف للشهر ده."));
    list.forEach(function (m) {
      var row = el("div", "plan-goal-week");
      var head = el("div", "plan-goal-week-head");
      head.appendChild(el("b", "plan-goal-title", m.title));
      head.appendChild(el("span", "plan-side-chip", P.sideName(m.side)));
      var parent = doc.yearly.filter(function (y) { return y.id === m.yearlyId; })[0];
      if (parent) head.appendChild(el("span", "plan-moved", "من " + parent.title));
      var rm = el("button", "plan-chip-x", "✕");
      rm.type = "button";
      rm.setAttribute("aria-label", "شيل هدف الشهر " + m.title);
      rm.addEventListener("click", function () { P.removeMonthly(m.id); render(); toast("اتشال هدف الشهر."); });
      head.appendChild(rm);
      row.appendChild(head);
      host.appendChild(row);
    });
    if (list.length < P.MAX_MONTHLY) {
      var form = el("form", "plan-week-form");
      form.autocomplete = "off";
      var t = document.createElement("input");
      t.type = "text"; t.maxLength = 120; t.placeholder = "هدف الشهر…";
      t.setAttribute("aria-label", "هدف شهري جديد");
      var sel = document.createElement("select");
      sel.setAttribute("aria-label", "هدف السنة اللي بيخدمه");
      var opt0 = document.createElement("option");
      opt0.value = ""; opt0.textContent = "من غير ربط";
      sel.appendChild(opt0);
      doc.yearly.forEach(function (y) { var o = document.createElement("option"); o.value = y.id; o.textContent = y.title; sel.appendChild(o); });
      var sideSel = document.createElement("select");
      sideSel.setAttribute("aria-label", "جانب هدف الشهر");
      P.SIDES.forEach(function (sd) { var o = document.createElement("option"); o.value = sd.id; o.textContent = sd.name; sideSel.appendChild(o); });
      var add = el("button", "btn small", "أضف هدف الشهر");
      add.type = "submit";
      [t, sel, sideSel, add].forEach(function (x) { form.appendChild(x); });
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!t.value.trim()) { toast("اكتب هدف الشهر الأول."); return; }
        var parentSide = "";
        doc.yearly.forEach(function (y) { if (y.id === sel.value) parentSide = y.side; });
        P.addMonthly({ title: t.value, side: parentSide || sideSel.value, yearlyId: sel.value, month: mk });
        render();
        toast("اتضاف هدف الشهر.");
      });
      host.appendChild(form);
    } else {
      host.appendChild(el("p", "hint", "٢ أهداف شهر خلاص — شيل واحد لو عايز تغيّر."));
    }
  }

  function renderWeek() {
    var host = $("planWeekGoals");
    var lab = $("planWeekLabel");
    if (!host) return;
    var key = P.weekStart(new Date());
    var w = P.week(key);
    if (lab) lab.textContent = "أسبوع " + P.weekLabel(key);
    host.textContent = "";

    if (!w.goals.length) {
      host.appendChild(el("p", "hint", "لسه مفيش أهداف للأسبوع ده. هدف واحد قوي أحسن من خمسة نص نص."));
    }
    w.goals.forEach(function (g) {
      var card = el("div", "plan-goal-week");
      var head = el("div", "plan-goal-week-head");
      head.appendChild(el("b", "plan-goal-title", g.title));
      head.appendChild(el("span", "plan-side-chip", P.sideName(g.side)));
      if (g.moved) head.appendChild(el("span", "plan-moved", "منقول"));
      var rm = el("button", "plan-chip-x", "✕");
      rm.type = "button";
      rm.setAttribute("aria-label", "شيل الهدف " + g.title);
      rm.addEventListener("click", function () {
        P.removeGoal(g.id, key);
        render();
        toast("اتشال الهدف.");
      });
      head.appendChild(rm);
      card.appendChild(head);
      if (g.measure) card.appendChild(el("p", "plan-goal-meta", "المقياس: " + g.measure));
      if (g.next) card.appendChild(el("p", "plan-goal-meta", "الخطوة القادمة: " + g.next));
      if (g.outcome) card.appendChild(el("p", "plan-goal-meta", "النتيجة: " + g.outcome));
      if (g.obstacle) card.appendChild(el("p", "plan-goal-meta", "العائق: " + g.obstacle));
      if (g.plan) card.appendChild(el("p", "plan-goal-plan", g.plan));
      card.appendChild(stateChips(g.state, function (next) {
        P.setGoalState(g.id, next, next === "done" ? "" : g.reason, key);
        render();
      }));
      if (g.state === "part" || g.state === "later") {
        var rf = el("form", "plan-reason-form");
        var ri = document.createElement("input");
        ri.type = "text";
        ri.maxLength = 120;
        ri.placeholder = "سبب اختياري…";
        ri.value = g.reason || "";
        ri.setAttribute("aria-label", "سبب اختياري");
        var ok = el("button", "link-btn", "احفظ السبب");
        ok.type = "submit";
        rf.appendChild(ri);
        rf.appendChild(ok);
        rf.addEventListener("submit", function (e) {
          e.preventDefault();
          P.setGoalState(g.id, g.state, ri.value, key);
          toast("اتحفظ السبب.");
        });
        card.appendChild(rf);
      }
      host.appendChild(card);
    });

    if (w.goals.length < P.MAX_GOALS) {
      var form = el("form", "plan-week-form");
      form.autocomplete = "off";
      if (convert) {
        var note = el("p", "plan-convert-note");
        note.appendChild(el("b", null, "تحويل هدف: " + convert.title));
        if (convert.steps.length) note.appendChild(el("small", null, "خطواته: " + convert.steps.join(" · ")));
        form.appendChild(note);
      }
      var t = document.createElement("input");
      t.type = "text"; t.maxLength = 120; t.placeholder = "هدف الأسبوع…";
      t.setAttribute("aria-label", "هدف أسبوع جديد");
      if (convert) t.value = convert.title;
      var sel = document.createElement("select");
      sel.setAttribute("aria-label", "جانب الهدف");
      P.SIDES.forEach(function (sd) {
        var o = document.createElement("option");
        o.value = sd.id; o.textContent = sd.name;
        sel.appendChild(o);
      });
      var m = document.createElement("input");
      m.type = "text"; m.maxLength = 120; m.placeholder = "المقياس — مثال: ٣ مرات في الأسبوع";
      m.setAttribute("aria-label", "مقياس الهدف");
      var nx = document.createElement("input");
      nx.type = "text"; nx.maxLength = 120; nx.placeholder = "الخطوة القادمة — مثال: السبت ٧ الصبح أمام البيت";
      nx.setAttribute("aria-label", "الخطوة القادمة");
      var oc = document.createElement("input");
      oc.type = "text"; oc.maxLength = 160; oc.placeholder = "النتيجة — مثال: أبقى فاهم الفصل";
      oc.setAttribute("aria-label", "نتيجة الهدف");
      var ob = document.createElement("input");
      ob.type = "text"; ob.maxLength = 160; ob.placeholder = "العائق — مثال: التليفون والواتس";
      ob.setAttribute("aria-label", "عائق الهدف");
      var pl = document.createElement("input");
      pl.type = "text"; pl.maxLength = 160; pl.placeholder = "لو … يبقى … — مثال: لو جالي نوم، يبقى ألبس وأطلع ١٠ دقايق بس";
      pl.setAttribute("aria-label", "خطة لو يبقى");
      var mSel = document.createElement("select");
      mSel.setAttribute("aria-label", "تابع لهدف الشهر");
      var m0 = document.createElement("option");
      m0.value = ""; m0.textContent = "مش تابع لهدف شهر";
      mSel.appendChild(m0);
      P.read().monthly.filter(function (x) { return x.month === P.monthKey(new Date()); }).forEach(function (x) {
        var o = document.createElement("option"); o.value = x.id; o.textContent = x.title; mSel.appendChild(o);
      });
      var add = el("button", "btn small", "أضف الهدف");
      add.type = "submit";
      if (convert) add.textContent = "اعتمد التحويل";
      [t, sel, m, nx, oc, ob, pl, mSel, add].forEach(function (x) { form.appendChild(x); });
      if (convert) {
        var cancel = el("button", "link-btn", "إلغاء التحويل");
        cancel.type = "button";
        cancel.addEventListener("click", function () { convert = null; render(); });
        form.appendChild(cancel);
      }
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!t.value.trim()) { toast("اكتب هدف الأسبوع الأول."); return; }
        P.addGoal({ title: t.value, side: sel.value, measure: m.value, next: nx.value, outcome: oc.value, obstacle: ob.value, plan: pl.value, monthlyId: mSel.value }, key);
        if (convert) {
          var old = convert;
          convert = null;
          var G = window.RafiqGoals;
          if (G && G.removeGoal) G.removeGoal("me", old.id);
          render();
          toast("الهدف بقى أسبوعي، واتشال من «أهدافك الحالية».");
          return;
        }
        render();
        toast("اتضاف هدف الأسبوع.");
      });
      host.appendChild(form);
    } else {
      host.appendChild(el("p", "hint", "٣ أهداف خلاص — شيل واحد لو عايز تغيّر."));
    }
  }

  function renderDoses() {
    var host = $("planDoses");
    if (!host) return;
    var key = P.weekStart(new Date());
    var w = P.week(key);
    host.textContent = "";
    P.SIDES.forEach(function (sd) {
      var d = w.doses[sd.id] || { text: "", state: "" };
      var row = el("div", "plan-dose");
      row.appendChild(el("span", "plan-dose-name", sd.name));
      var inp = document.createElement("input");
      inp.type = "text"; inp.maxLength = 120;
      inp.placeholder = "جرعة صغيرة (٥ لـ٢٠ دقيقة)…";
      inp.value = d.text || "";
      inp.setAttribute("aria-label", "جرعة جانب " + sd.name);
      inp.addEventListener("change", function () {
        P.setDose(sd.id, { text: inp.value }, key);
        render();
        toast("اتحفظت جرعة «" + sd.name + "».");
      });
      row.appendChild(inp);
      row.appendChild(stateChips(d.state, function (next) {
        P.setDose(sd.id, { state: next }, key);
        render();
      }));
      host.appendChild(row);
    });
  }

  /* ---------- المراجعة الأسبوعية + سجل الأسابيع ---------- */
  var QUESTIONS = [
    { id: "q1", label: "إيه اللي تم؟" },
    { id: "q2", label: "إيه اللي اتعطل، وإيه العائق الحقيقي؟" },
    { id: "q3", label: "إيه اللي هكمله الأسبوع الجاي، وإيه اللي هسيبه؟" },
    { id: "q4", label: "مين جانب أو دور مالوش ولا حاجة الأسبوع ده؟" }
  ];

  function renderReview() {
    var host = $("planReview");
    if (!host) return;
    var key = P.weekStart(new Date());
    var w = P.week(key);
    var rv = w.review || {};
    host.textContent = "";
    QUESTIONS.forEach(function (q) {
      var block = el("div", "plan-q");
      block.appendChild(el("label", "plan-q-label", q.label));
      var ta = document.createElement("textarea");
      ta.className = "plan-vision";
      ta.rows = 2;
      ta.maxLength = 600;
      ta.value = rv[q.id] || "";
      ta.setAttribute("aria-label", q.label);
      ta.addEventListener("change", function () {
        var patch = {};
        patch[q.id] = ta.value;
        P.saveReview(key, patch);
        toast("اتحفظت إجابة السؤال.");
      });
      block.appendChild(ta);
      host.appendChild(block);
    });
  }

  function stateName(id) { return P.stateName(id); }

  function weekPage(key) {
    var body = $("planWeekBody");
    if (!body) return;
    var w = P.week(key);
    body.textContent = "";
    body.appendChild(el("p", "hint", "أسبوع " + P.weekLabel(key)));
    if (!w.goals.length) body.appendChild(el("p", "hint", "مفيش أهداف مسجّلة في الأسبوع ده."));
    w.goals.forEach(function (g) {
      var row = el("div", "plan-goal");
      var head = el("div", "plan-goal-week-head");
      head.appendChild(el("b", "plan-goal-title", g.title));
      head.appendChild(el("span", "plan-side-chip", P.sideName(g.side)));
      if (g.moved) head.appendChild(el("span", "plan-moved", "منقول"));
      row.appendChild(head);
      if (g.measure) row.appendChild(el("p", "plan-goal-meta", "المقياس: " + g.measure));
      row.appendChild(el("p", "plan-goal-meta", "الحالة: " + (stateName(g.state) || "لسه")));
      if (g.reason) row.appendChild(el("p", "plan-goal-meta", "السبب: " + g.reason));
      body.appendChild(row);
    });
    var doses = [];
    P.SIDES.forEach(function (sd) {
      var d = w.doses[sd.id] || { text: "", state: "" };
      if (d.text) doses.push(sd.name + ": " + d.text + (d.state ? " (" + stateName(d.state) + ")" : ""));
    });
    if (doses.length) {
      body.appendChild(el("h3", "plan-page-h", "جرعات الأسبوع"));
      doses.forEach(function (t) { body.appendChild(el("p", "plan-goal-meta", t)); });
    }
    var rv = w.review || {};
    var answered = QUESTIONS.filter(function (q) { return rv[q.id]; });
    if (answered.length) {
      body.appendChild(el("h3", "plan-page-h", "المراجعة"));
      answered.forEach(function (q) {
        body.appendChild(el("p", "plan-goal-meta", q.label));
        body.appendChild(el("p", "plan-goal-plan", rv[q.id]));
      });
    }
  }

  function renderHistory() {
    var host = $("planHistory");
    if (!host) return;
    host.textContent = "";
    var hist = P.weekHistory();
    if (!hist.length) {
      host.appendChild(el("p", "hint", "لسه مفيش أسابيع محفوظة."));
      return;
    }
    hist.forEach(function (row) {
      var w = row.week;
      var b = el("button", "plan-week-row");
      b.type = "button";
      var main = el("span", "plan-week-row-main");
      main.appendChild(el("b", null, "أسبوع " + P.weekLabel(row.key)));
      var states = w.goals.map(function (g) { return stateName(g.state) || "لسه"; });
      var sub = w.goals.length ? ar(w.goals.length) + " هدف · " + states.join(" · ") : "مفيش أهداف";
      main.appendChild(el("small", null, sub));
      b.appendChild(main);
      b.appendChild(el("span", "plan-week-row-go", "افتح"));
      b.addEventListener("click", function () {
        weekPage(row.key);
        var t = $("planWeekTitle");
        if (t) t.textContent = "أسبوع " + P.weekLabel(row.key);
        if (UI.showSheet) UI.showSheet("sheetPlanWeek");
      });
      host.appendChild(b);
    });
  }

  /* ---------- التقويم والتصدير ---------- */
  var DAYS = [
    { id: "6", name: "السبت" }, { id: "0", name: "الأحد" }, { id: "1", name: "الاثنين" },
    { id: "2", name: "الثلاثاء" }, { id: "3", name: "الأربعاء" }, { id: "4", name: "الخميس" }, { id: "5", name: "الجمعة" }
  ];

  function nextDateFor(dayId) {
    var d = new Date();
    var want = Number(dayId);
    var diff = (want - d.getDay() + 7) % 7;
    d.setDate(d.getDate() + diff);
    var p = function (v) { return String(v).padStart(2, "0"); };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  function meetingRow(label, dayKey, timeKey, calKey, title, hint) {
    var st = P.settings();
    var row = el("div", "plan-meet");
    row.appendChild(el("b", "plan-meet-name", label));
    var sel = document.createElement("select");
    sel.setAttribute("aria-label", "يوم " + label);
    DAYS.forEach(function (d) { var o = document.createElement("option"); o.value = d.id; o.textContent = d.name; sel.appendChild(o); });
    sel.value = st[dayKey];
    sel.addEventListener("change", function () { var p = {}; p[dayKey] = sel.value; P.saveSettings(p); });
    var time = document.createElement("input");
    time.type = "time";
    time.value = st[timeKey];
    time.setAttribute("aria-label", "وقت " + label);
    time.addEventListener("change", function () { var p = {}; p[timeKey] = time.value || "09:00"; P.saveSettings(p); });
    var btn = el("button", "btn small", st[calKey] ? "حدّث الموعد في التقويم" : "حطّه في التقويم");
    btn.type = "button";
    btn.addEventListener("click", function () {
      var C = window.RafiqCal;
      if (!C || !C.addFamilyEvent) { toast("التقويم مش متاح دلوقتي."); return; }
      var s2 = P.settings();
      var data = { title: title, date: nextDateFor(s2[dayKey]), time: s2[timeKey], repeat: "weekly", note: hint };
      if (s2[calKey] && C.updateFamilyEvent) {
        var upd = C.updateFamilyEvent(s2[calKey], data);
        if (upd) { toast("اتحدّث موعد «" + label + "» في التقويم."); return; }
      }
      var made = C.addFamilyEvent(data);
      if (!made) { toast("مقدرتش أضيف الموعد."); return; }
      var p = {}; p[calKey] = made.id; P.saveSettings(p);
      render();
      toast("اتحط «" + label + "» في التقويم كل " + (DAYS.filter(function (d) { return d.id === s2[dayKey]; })[0] || { name: "" }).name + " الساعة " + s2[timeKey] + ".");
    });
    row.appendChild(sel);
    row.appendChild(time);
    row.appendChild(btn);
    return row;
  }

  function renderMeetings() {
    var host = $("planMeetings");
    if (!host) return;
    host.textContent = "";
    host.appendChild(meetingRow("تخطيط الأسبوع", "planDay", "planTime", "calPlan", "تخطيط الأسبوع", "٣ أهداف أسبوع + جرعة لكل جانب + «لو … يبقى …»."));
    host.appendChild(meetingRow("مراجعة الأسبوع", "reviewDay", "reviewTime", "calReview", "مراجعة الأسبوع", "٤ أسئلة + قرار النقل."));
  }

  function wireExport() {
    var b = $("btnPlanExport");
    if (!b || b.__wired) return;
    b.__wired = true;
    b.addEventListener("click", function () {
      var S = window.RafiqStore;
      if (!S || !S.download) { toast("التنزيل مش متاح دلوقتي."); return; }
      S.download(P.payload(), P.fileName());
      toast("نزل ملف قسم الأهداف.");
    });
  }

  /* أهدافك الشخصية: بتعيش هنا، والبيانات نفسها في تخزين رفيق القديم من غير أي مسح */
  function renderGoals() {
    var host = $("planGoals");
    var G = window.RafiqGoals;
    if (!host || !G || !G.goals) return;
    host.textContent = "";
    var list = G.goals("me") || [];
    if (!list.length) {
      host.appendChild(el("p", "hint", "لسه مفيش أهداف. اكتب هدف واحد في السطر اللي تحت، وزوّد خطوة أو خطوتين."));
    }
    list.forEach(function (g) {
      var row = el("div", "plan-goal" + (g.done ? " done" : ""));
      row.appendChild(el("b", "plan-goal-title", g.title));
      if (g.steps && g.steps.length) {
        var ul = el("ul", "plan-steps");
        g.steps.forEach(function (st) {
          var li = el("li", "plan-step");
          var cb = document.createElement("input");
          cb.type = "checkbox";
          cb.checked = !!st.done;
          cb.setAttribute("aria-label", st.text);
          cb.addEventListener("change", function () {
            G.toggleStep("me", g.id, st.id);
            render();
            toast(cb.checked ? "الخطوة اتعلّمت." : "الخطوة رجعت مفتوحة.");
          });
          li.appendChild(cb);
          li.appendChild(el("span", null, st.text));
          ul.appendChild(li);
        });
        row.appendChild(ul);
      }
      var addRow = el("form", "plan-step-form");
      var inp = document.createElement("input");
      inp.type = "text";
      inp.maxLength = 120;
      inp.placeholder = "خطوة قادمة…";
      inp.setAttribute("aria-label", "خطوة قادمة للهدف " + g.title);
      var btn = el("button", "link-btn", "أضف خطوة");
      btn.type = "submit";
      addRow.appendChild(inp);
      addRow.appendChild(btn);
      addRow.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!inp.value.trim()) return;
        G.addStep("me", g.id, inp.value);
        render();
        toast("اتضافت الخطوة.");
      });
      row.appendChild(addRow);
      var conv = el("button", "link-btn plan-convert", "حوّله لهدف أسبوع");
      conv.type = "button";
      conv.addEventListener("click", function () {
        if (P.week(P.weekStart(new Date())).goals.length >= P.MAX_GOALS) {
          toast("٣ أهداف أسبوع خلاص — شيل واحد الأول.");
          return;
        }
        convert = { id: g.id, title: g.title, steps: (g.steps || []).map(function (st) { return st.text; }) };
        render();
        var wk = $("planWeekGoals");
        if (wk && wk.scrollIntoView) wk.scrollIntoView({ block: "center" });
        toast("كمّل الجانب والمقياس و«لو … يبقى …» وبعدها اعتمد التحويل.");
      });
      row.appendChild(conv);
      host.appendChild(row);
    });

    var form = el("form", "plan-goal-form");
    form.autocomplete = "off";
    var t = document.createElement("input");
    t.type = "text";
    t.maxLength = 120;
    t.placeholder = "مثال: أظبط ميزانية البيت";
    t.setAttribute("aria-label", "هدف شخصي جديد");
    var b = el("button", "btn small", "أضف هدف");
    b.type = "submit";
    form.appendChild(t);
    form.appendChild(b);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!t.value.trim()) return;
      G.addGoal("me", { title: t.value });
      render();
      toast("اتضاف الهدف.");
    });
    host.appendChild(form);
  }

  function renderLine() {
    var line = $("planLine");
    if (!line || !P.line) return;
    line.textContent = P.line();
  }

  function render() {
    if (!$("planSides")) return;
    var doc = P.read();
    renderYearly();
    renderMonthly();
    renderWeek();
    renderDoses();
    renderReview();
    renderHistory();
    renderMeetings();
    renderSides(doc);
    renderGoals();
    renderRoles(doc);
    renderLine();
  }

  function wireCarry() {
    var b = $("btnPlanCarry");
    if (!b || b.__wired) return;
    b.__wired = true;
    b.addEventListener("click", function () {
      var key = P.weekStart(new Date());
      var res = P.carryOver(key);
      render();
      if (!res || !res.moved) { toast("مفيش حاجة محتاجة نقل."); return; }
      toast(res.moved === 1 ? "اتنقل هدف واحد لأسبوع " + P.weekLabel(res.week) + " ومكتوب جنبه «منقول»." : "اتنقلت " + ar(res.moved) + " أهداف لأسبوع " + P.weekLabel(res.week) + " ومكتوب جنبها «منقول».");
    });
  }

  window.RafiqPlanUI = { refresh: render };
  function boot() { render(); wireCarry(); wireExport(); }
  if (document.readyState !== "loading") boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();
