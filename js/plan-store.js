/* رفيق — «أهدافي»: الجوانب الأربعة + الرؤية + الأدوار + الأسبوع (بيانات).
   مفيش نسب إنجاز ولا خصم نقاط ولا سلاسل بتتكسر. كل حاجة على الجهاز.
   مرحلة ١: الأوعية والرؤية. مرحلة ٢: ٣ أهداف أسبوع + جرعة لكل جانب + ٣ حالات. */
(function (root) {
  "use strict";

  var VERSION = 5;
  var KEY = "rafiq.plan.v1";
  var MAX_GOALS = 3;
  var MAX_YEARLY = 5;
  var MAX_MONTHLY = 2;
  var STATES = [
    { id: "done", name: "تم" },
    { id: "part", name: "جزئي" },
    { id: "later", name: "اتأجل" }
  ];
  var SIDES = [
    { id: "body", name: "جسمي" },
    { id: "mind", name: "عقلي" },
    { id: "soul", name: "روحي" },
    { id: "social", name: "علاقاتي" }
  ];
  var ARF = new Intl.NumberFormat("ar-EG");
  function ar(v) { return ARF.format(v); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").trim().slice(0, max); }
  function newId() { return "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function pad(v) { return String(v).padStart(2, "0"); }
  function sideById(id) { for (var i = 0; i < SIDES.length; i++) { if (SIDES[i].id === id) return SIDES[i]; } return null; }
  function stateName(id) { for (var i = 0; i < STATES.length; i++) { if (STATES[i].id === id) return STATES[i].name; } return ""; }
  function isState(id) { return id === "" || !!stateName(id); }

  /* الأسبوع بيبدأ السبت زي باقي رفيق */
  function weekStart(d) {
    var x = d instanceof Date ? new Date(d.getFullYear(), d.getMonth(), d.getDate()) : new Date();
    var back = (x.getDay() + 1) % 7;
    x.setDate(x.getDate() - back);
    return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate());
  }
  function monthKey(d) {
    var x = d instanceof Date ? d : new Date();
    return x.getFullYear() + "-" + pad(x.getMonth() + 1);
  }
  function monthLabel(key) {
    var p = String(key || "").split("-");
    if (p.length !== 2) return "";
    return ar(Number(p[1])) + "/" + ar(Number(p[0]));
  }
  function weekLabel(key) {
    var p = String(key || "").split("-");
    if (p.length !== 3) return "";
    return ar(Number(p[2])) + "/" + ar(Number(p[1]));
  }

  function normGoal(g) {
    if (!g || typeof g !== "object") return null;
    var title = clean(g.title, 120);
    if (!title) return null;
    return {
      id: typeof g.id === "string" && g.id ? g.id.slice(0, 30) : newId(),
      title: title,
      side: sideById(g.side) ? g.side : "body",
      measure: clean(g.measure, 120),
      next: clean(g.next, 120),
      plan: clean(g.plan, 160),
      state: isState(g.state) ? g.state : "",
      reason: clean(g.reason, 120),
      moved: !!g.moved,
      outcome: clean(g.outcome, 160),
      obstacle: clean(g.obstacle, 160),
      monthlyId: typeof g.monthlyId === "string" && g.monthlyId ? g.monthlyId.slice(0, 30) : ""
    };
  }
  function normDose(d) {
    return {
      text: clean(d && d.text, 120),
      state: d && isState(d.state) ? d.state : ""
    };
  }

  function normYearly(y) {
    if (!y || typeof y !== "object") return null;
    var title = clean(y.title, 120);
    if (!title) return null;
    return {
      id: typeof y.id === "string" && y.id ? y.id.slice(0, 30) : newId(),
      title: title,
      side: sideById(y.side) ? y.side : "body",
      measure: clean(y.measure, 120),
      done: !!y.done
    };
  }
  function normMonthly(m) {
    if (!m || typeof m !== "object") return null;
    var title = clean(m.title, 120);
    if (!title) return null;
    return {
      id: typeof m.id === "string" && m.id ? m.id.slice(0, 30) : newId(),
      title: title,
      side: sideById(m.side) ? m.side : "body",
      yearlyId: typeof m.yearlyId === "string" ? m.yearlyId.slice(0, 30) : "",
      month: /^\d{4}-\d{2}$/.test(m.month || "") ? m.month : monthKey(new Date()),
      done: !!m.done
    };
  }

  function normDoc(doc) {
    var out = { version: VERSION, sides: {}, roles: [], weeks: {}, yearly: [], monthly: [] };
    var st = (doc && doc.settings) || {};
    out.settings = {
      planDay: /^[0-6]$/.test(String(st.planDay)) ? String(st.planDay) : "6",
      planTime: /^\d{2}:\d{2}$/.test(st.planTime || "") ? st.planTime : "09:00",
      reviewDay: /^[0-6]$/.test(String(st.reviewDay)) ? String(st.reviewDay) : "5",
      reviewTime: /^\d{2}:\d{2}$/.test(st.reviewTime || "") ? st.reviewTime : "20:00",
      calPlan: typeof st.calPlan === "string" ? st.calPlan : "",
      calReview: typeof st.calReview === "string" ? st.calReview : ""
    };
    out.yearly = (doc && Array.isArray(doc.yearly) ? doc.yearly : []).map(normYearly).filter(Boolean).slice(0, MAX_YEARLY);
    out.monthly = (doc && Array.isArray(doc.monthly) ? doc.monthly : []).map(normMonthly).filter(Boolean).slice(0, 12);
    SIDES.forEach(function (s) {
      var v = doc && doc.sides && doc.sides[s.id] && doc.sides[s.id].vision;
      out.sides[s.id] = { vision: clean(v, 200) };
    });
    var roles = doc && Array.isArray(doc.roles) ? doc.roles : [];
    var seen = {};
    roles.forEach(function (r) {
      if (!r) return;
      var name = clean(r.name, 24);
      if (!name || seen[name]) return;
      seen[name] = 1;
      out.roles.push({ id: typeof r.id === "string" && r.id ? r.id.slice(0, 30) : newId(), name: name });
    });
    out.roles = out.roles.slice(0, 6);

    var weeks = doc && doc.weeks && typeof doc.weeks === "object" ? doc.weeks : {};
    Object.keys(weeks).slice(-30).forEach(function (k) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return;
      var w = weeks[k] || {};
      var goals = (Array.isArray(w.goals) ? w.goals : []).map(normGoal).filter(Boolean).slice(0, MAX_GOALS);
      var doses = {};
      SIDES.forEach(function (s) { doses[s.id] = normDose(w.doses && w.doses[s.id]); });
      var rv = w.review || {};
      out.weeks[k] = {
        goals: goals, doses: doses,
        review: { q1: clean(rv.q1, 600), q2: clean(rv.q2, 600), q3: clean(rv.q3, 600), q4: clean(rv.q4, 600), at: rv.at || null }
      };
    });
    return out;
  }

  function read() {
    var doc = null;
    try { var raw = localStorage.getItem(KEY); if (raw) doc = JSON.parse(raw); } catch (e) { doc = null; }
    return normDoc(doc);
  }
  function write(doc) {
    var d = normDoc(doc);
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* مش مشكلة */ }
    return d;
  }
  function weekOf(doc, key) {
    var k = key || weekStart(new Date());
    if (!doc.weeks[k]) {
      var doses = {};
      SIDES.forEach(function (s) { doses[s.id] = { text: "", state: "" }; });
      doc.weeks[k] = { goals: [], doses: doses, review: { q1: "", q2: "", q3: "", q4: "", at: null } };
    }
    return doc.weeks[k];
  }

  /* ---------- الرؤية ---------- */
  function saveVision(sideId, text) {
    var d = read();
    if (!sideById(sideId)) return d;
    d.sides[sideId].vision = clean(text, 200);
    return write(d);
  }

  /* ---------- الأدوار ---------- */
  function addRole(name) {
    var d = read();
    var n = clean(name, 24);
    if (!n || d.roles.length >= 6) return d;
    if (d.roles.some(function (r) { return r.name === n; })) return d;
    d.roles.push({ id: newId(), name: n });
    return write(d);
  }
  function removeRole(id) {
    var d = read();
    d.roles = d.roles.filter(function (r) { return r.id !== id; });
    return write(d);
  }

  /* ---------- الأسبوع ---------- */
  function week(key) {
    var d = read();
    return weekOf(d, key);
  }
  function addGoal(data, key) {
    var d = read();
    var w = weekOf(d, key);
    if (w.goals.length >= MAX_GOALS) return d;
    var g = normGoal(data);
    if (!g) return d;
    w.goals.push(g);
    return write(d);
  }
  function updateGoal(id, patch, key) {
    var d = read();
    var w = weekOf(d, key);
    w.goals = w.goals.map(function (g) {
      if (g.id !== id) return g;
      return normGoal(Object.assign({}, g, patch || {}, { id: id })) || g;
    });
    return write(d);
  }
  function removeGoal(id, key) {
    var d = read();
    var w = weekOf(d, key);
    w.goals = w.goals.filter(function (g) { return g.id !== id; });
    return write(d);
  }
  function setGoalState(id, state, reason, key) {
    return updateGoal(id, { state: isState(state) ? state : "", reason: reason || "" }, key);
  }
  function setDose(sideId, patch, key) {
    var d = read();
    var w = weekOf(d, key);
    if (!sideById(sideId)) return d;
    var cur = w.doses[sideId] || { text: "", state: "" };
    w.doses[sideId] = normDose(Object.assign({}, cur, patch || {}));
    return write(d);
  }

  /* ---------- السلم: سنوي ← شهري ---------- */
  function addYearly(data) {
    var d = read();
    if (d.yearly.length >= MAX_YEARLY) return d;
    var y = normYearly(data);
    if (!y) return d;
    d.yearly.push(y);
    return write(d);
  }
  function updateYearly(id, patch) {
    var d = read();
    d.yearly = d.yearly.map(function (y) {
      if (y.id !== id) return y;
      return normYearly(Object.assign({}, y, patch || {}, { id: id })) || y;
    });
    return write(d);
  }
  function removeYearly(id) {
    var d = read();
    d.yearly = d.yearly.filter(function (y) { return y.id !== id; });
    d.monthly = d.monthly.map(function (m) { return m.yearlyId === id ? Object.assign({}, m, { yearlyId: "" }) : m; });
    return write(d);
  }
  function addMonthly(data) {
    var d = read();
    if (d.monthly.filter(function (m) { return m.month === (data && data.month || monthKey(new Date())); }).length >= MAX_MONTHLY) return d;
    var m = normMonthly(data);
    if (!m) return d;
    d.monthly.push(m);
    return write(d);
  }
  function removeMonthly(id) {
    var d = read();
    d.monthly = d.monthly.filter(function (m) { return m.id !== id; });
    return write(d);
  }
  function monthlyOf(yearlyId) {
    return read().monthly.filter(function (m) { return m.yearlyId === yearlyId; });
  }

  /* ---------- المراجعة الأسبوعية وقرار النقل ---------- */
  function nextWeekKey(key) {
    var p = String(key || weekStart(new Date())).split("-");
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    d.setDate(d.getDate() + 7);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function saveReview(key, patch) {
    var d = read();
    var w = weekOf(d, key || weekStart(new Date()));
    w.review = Object.assign({}, w.review || {}, patch || {});
    w.review.q1 = clean(w.review.q1, 600);
    w.review.q2 = clean(w.review.q2, 600);
    w.review.q3 = clean(w.review.q3, 600);
    w.review.q4 = clean(w.review.q4, 600);
    w.review.at = new Date().toISOString();
    return write(d);
  }
  /* اللي ما اتعملش ينتقل للأسبوع الجاي ومكتوب جنبه «منقول» — مش «متأخر» */
  function carryOver(key) {
    var d = read();
    var from = weekOf(d, key || weekStart(new Date()));
    var toKey = nextWeekKey(key);
    var to = weekOf(d, toKey);
    var moved = 0;
    from.goals.forEach(function (g) {
      if (g.state === "done") return;
      var dup = to.goals.some(function (x) { return x.title === g.title && x.side === g.side; });
      if (dup || to.goals.length >= MAX_GOALS) return;
      to.goals.push({
        id: newId(), title: g.title, side: g.side, measure: g.measure, next: g.next, plan: g.plan,
        state: "", reason: "", moved: true
      });
      moved++;
    });
    write(d);
    return { week: toKey, moved: moved };
  }
  function weekHistory() {
    var d = read();
    return Object.keys(d.weeks).sort().reverse().map(function (k) { return { key: k, week: d.weeks[k] }; });
  }

  function settings() { return read().settings; }
  function saveSettings(patch) {
    var d = read();
    d.settings = Object.assign({}, d.settings, patch || {});
    return write(d);
  }
  function fileName() {
    var d = new Date();
    return "rafiq-أهدافي-" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".json";
  }

  function countText(n, one, two, many) {
    if (!n) return "";
    if (n === 1) return one;
    if (n === 2) return two;
    return ar(n) + " " + many;
  }
  function line() {
    var d = read();
    var vc = 0;
    SIDES.forEach(function (s) { if (d.sides[s.id].vision) vc++; });
    var w = weekOf(d);
    var bits = [];
    if (w.goals.length) bits.push("أسبوع " + countText(w.goals.length, "هدف واحد", "هدفين", "أهداف"));
    bits.push(vc ? "رؤية " + countText(vc, "جانب واحد", "جانبين", "جوانب") : "لسه مفيش رؤية");
    bits.push(d.roles.length ? countText(d.roles.length, "دور واحد", "دورين", "أدوار") : "لسه مفيش أدوار");
    return bits.join(" · ");
  }
  function payload() { return read(); }

  /* التصدير: نضيف الخطة جوه قسم «الأهداف» الشخصي عشان تتصدّر معاه */
  try {
    var G = root.RafiqGoals;
    if (G && typeof G.payload === "function" && !G.__planWrapped) {
      var orig = G.payload;
      G.payload = function (kidId, name) {
        var p = orig(kidId, name);
        if (kidId === "me" && p) p.plan = payload();
        return p;
      };
      G.__planWrapped = true;
    }
  } catch (e) { /* مش مشكلة */ }

  root.RafiqPlan = {
    VERSION: VERSION, KEY: KEY, SIDES: SIDES, STATES: STATES, MAX_GOALS: MAX_GOALS,
    read: read, weekStart: weekStart, weekLabel: weekLabel, week: week,
    saveVision: saveVision, addRole: addRole, removeRole: removeRole,
    addGoal: addGoal, updateGoal: updateGoal, removeGoal: removeGoal, setGoalState: setGoalState, setDose: setDose,
    saveReview: saveReview, carryOver: carryOver, nextWeekKey: nextWeekKey, weekHistory: weekHistory,
    MAX_YEARLY: MAX_YEARLY, MAX_MONTHLY: MAX_MONTHLY, monthKey: monthKey, monthLabel: monthLabel,
    addYearly: addYearly, updateYearly: updateYearly, removeYearly: removeYearly,
    addMonthly: addMonthly, removeMonthly: removeMonthly, monthlyOf: monthlyOf,
    settings: settings, saveSettings: saveSettings, fileName: fileName,
    stateName: stateName, sideName: function (id) { var s = sideById(id); return s ? s.name : ""; },
    line: line, payload: payload
  };
})(window);
