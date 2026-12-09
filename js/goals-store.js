/* رفيق — أهداف الولد (بيانات).
   كل هدف عنده خطوات، والتقدّم بيتحسب من الخطوات اللي خلصت. مفيش نقاط بتتخصم، ومفيش مقارنة بين الأولاد. */
(function (root) {
  "use strict";

  var VERSION = 1;
  var PREFIX = "rafiq.goals.";
  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function dateKey(d) { var x = d instanceof Date ? d : new Date(); return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()); }
  function isKey(k) { return /^\d{4}-\d{2}-\d{2}$/.test(String(k || "")); }
  /* "me" = المساحة الشخصية: نفس المستند المعزول بتاع صاحب التطبيق */
  function kidKey(kidId) { var id = kidId === "me" ? "" : kidId; return PREFIX + String(id || "").slice(0, 40) + ".v1"; }

  var AREAS = ["سلوك", "دراسة", "صحة", "عبادة", "مهارة", "بيت", "عام"];

  function normStep(s) {
    if (!s || typeof s !== "object") return null;
    var text = clean(s.text, 160);
    if (!text) return null;
    return {
      id: typeof s.id === "string" && s.id ? s.id.slice(0, 30) : newId("s"),
      text: text,
      done: !!s.done,
      doneAt: s.doneAt && !isNaN(new Date(s.doneAt).getTime()) ? new Date(s.doneAt).toISOString() : null
    };
  }
  function normGoal(g) {
    if (!g || typeof g !== "object") return null;
    var title = clean(g.title, 120);
    if (!title) return null;
    var steps = (Array.isArray(g.steps) ? g.steps : []).map(normStep).filter(Boolean).slice(0, 30);
    return {
      id: typeof g.id === "string" && g.id ? g.id.slice(0, 30) : newId("g"),
      title: title,
      why: clean(g.why, 240),
      area: AREAS.indexOf(g.area) >= 0 ? g.area : "عام",
      start: isKey(g.start) ? String(g.start) : dateKey(new Date()),
      due: isKey(g.due) ? String(g.due) : null,
      steps: steps,
      done: !!g.done,
      doneAt: g.doneAt && !isNaN(new Date(g.doneAt).getTime()) ? new Date(g.doneAt).toISOString() : null,
      createdAt: g.createdAt && !isNaN(new Date(g.createdAt).getTime()) ? new Date(g.createdAt).toISOString() : new Date().toISOString()
    };
  }

  function read(kidId) {
    var doc = null;
    try {
      var raw = localStorage.getItem(kidKey(kidId));
      if (raw) doc = JSON.parse(raw);
    } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object") doc = {};
    return { version: VERSION, goals: (Array.isArray(doc.goals) ? doc.goals : []).map(normGoal).filter(Boolean).slice(0, 200) };
  }
  function write(kidId, doc) {
    doc.version = VERSION;
    try { localStorage.setItem(kidKey(kidId), JSON.stringify(doc)); return true; }
    catch (e) { return false; }
  }

  /* ---------- التقدّم ---------- */
  function progress(goal) {
    if (!goal) return { total: 0, done: 0, pct: 0, stepsLeft: 0 };
    var total = goal.steps.length;
    var done = goal.steps.filter(function (s) { return s.done; }).length;
    if (goal.done) done = total;
    var pct = total ? Math.round((done / total) * 100) : (goal.done ? 100 : 0);
    return { total: total, done: done, pct: pct, stepsLeft: Math.max(0, total - done) };
  }
  function nextStep(goal) {
    if (!goal) return null;
    for (var i = 0; i < goal.steps.length; i++) if (!goal.steps[i].done) return goal.steps[i];
    return null;
  }
  function daysLeft(goal, today) {
    if (!goal || !goal.due) return null;
    var d = new Date(goal.due + "T00:00:00");
    var t = today instanceof Date ? new Date(today.getFullYear(), today.getMonth(), today.getDate()) : new Date();
    return Math.round((d - t) / 86400000);
  }

  /* ---------- القراءة ---------- */
  function goals(kidId) {
    return read(kidId).goals.slice().sort(function (a, b) {
      if (!!a.done !== !!b.done) return a.done ? 1 : -1;
      return String(a.createdAt) < String(b.createdAt) ? -1 : 1;
    });
  }
  function activeGoals(kidId) { return goals(kidId).filter(function (g) { return !g.done; }); }
  function doneGoals(kidId) { return goals(kidId).filter(function (g) { return g.done; }); }
  function goalById(kidId, id) {
    var list = read(kidId).goals;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function summary(kidId) {
    var list = goals(kidId);
    var act = list.filter(function (g) { return !g.done; });
    var stepsDone = 0, stepsTotal = 0;
    list.forEach(function (g) { var p = progress(g); stepsDone += p.done; stepsTotal += p.total; });
    return { total: list.length, active: act.length, done: list.length - act.length, stepsDone: stepsDone, stepsTotal: stepsTotal };
  }

  /* ---------- التعديل ---------- */
  function addGoal(kidId, data) {
    var g = normGoal(data);
    if (!g) return null;
    var doc = read(kidId);
    doc.goals.push(g);
    if (!write(kidId, doc)) return null;
    return g;
  }
  function updateGoal(kidId, id, patch) {
    var doc = read(kidId), out = null;
    doc.goals = doc.goals.map(function (g) {
      if (g.id !== id) return g;
      var merged = normGoal(Object.assign({}, g, patch || {}, { id: id }));
      if (merged) out = merged;
      return merged || g;
    });
    if (!out) return null;
    write(kidId, doc);
    return out;
  }
  function removeGoal(kidId, id) {
    var doc = read(kidId), at = -1, gone = null;
    doc.goals = doc.goals.filter(function (g, i) { if (g.id === id) { at = i; gone = g; return false; } return true; });
    if (!gone) return null;
    write(kidId, doc);
    return { goal: gone, index: at };
  }
  function restoreGoal(kidId, goal, index) {
    var g = normGoal(goal);
    if (!g) return null;
    var doc = read(kidId);
    doc.goals.splice(Math.max(0, Math.min(Number(index) || 0, doc.goals.length)), 0, g);
    write(kidId, doc);
    return g;
  }
  function addStep(kidId, goalId, text) {
    var g = goalById(kidId, goalId);
    if (!g) return null;
    var step = normStep({ text: text });
    if (!step) return null;
    var steps = g.steps.concat([step]);
    updateGoal(kidId, goalId, { steps: steps });
    return step;
  }
  function removeStep(kidId, goalId, stepId) {
    var g = goalById(kidId, goalId);
    if (!g) return null;
    var gone = null;
    var steps = g.steps.filter(function (s) { if (s.id === stepId) { gone = s; return false; } return true; });
    if (!gone) return null;
    updateGoal(kidId, goalId, { steps: steps });
    return gone;
  }
  function toggleStep(kidId, goalId, stepId) {
    var g = goalById(kidId, goalId);
    if (!g) return null;
    var hit = false;
    var steps = g.steps.map(function (s) {
      if (s.id !== stepId) return s;
      hit = true;
      var done = !s.done;
      return { id: s.id, text: s.text, done: done, doneAt: done ? new Date().toISOString() : null };
    });
    if (!hit) return null;
    var updated = updateGoal(kidId, goalId, { steps: steps });
    if (!updated) return null;
    /* لو كل الخطوات خلصت، الهدف يتحسب وصل لوحده */
    var p = progress(updated);
    if (p.total && p.done === p.total && !updated.done) {
      updated = updateGoal(kidId, goalId, { done: true, doneAt: new Date().toISOString() });
    }
    return updated;
  }
  function setDone(kidId, goalId, done) {
    var g = goalById(kidId, goalId);
    if (!g) return null;
    if (done) {
      var steps = g.steps.map(function (s) { return s.done ? s : { id: s.id, text: s.text, done: true, doneAt: new Date().toISOString() }; });
      return updateGoal(kidId, goalId, { steps: steps, done: true, doneAt: new Date().toISOString() });
    }
    var back = g.steps.map(function (s) { return { id: s.id, text: s.text, done: false, doneAt: null }; });
    return updateGoal(kidId, goalId, { steps: back, done: false, doneAt: null });
  }

  /* ---------- التصدير والاستيراد ---------- */
  function payload(kidId, kidName) {
    var doc = read(kidId);
    return {
      app: "rafiq",
      kind: "goals",
      part: "goals",
      version: VERSION,
      exportedAt: new Date().toISOString(),
      data: { kid: clean(kidName, 40), goals: doc.goals }
    };
  }
  function fileName(kidName) {
    var d = new Date();
    return "rafiq-أهداف-" + clean(kidName, 20) + "-" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".json";
  }
  function parseImport(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: "الملف مش ملف JSON صالح." }; }
    if (!obj || typeof obj !== "object") return { ok: false, error: "الملف فاضي أو مش مقروء." };
    if (obj.app !== "rafiq") return { ok: false, error: "الملف ده مش من رفيق." };
    if (obj.part !== "goals") return { ok: false, error: "الملف ده مش ملف أهداف." };
    if (Number(obj.version) > VERSION) return { ok: false, error: "الملف من نسخة أحدث من التطبيق." };
    var data = obj.data || {};
    var list = (Array.isArray(data.goals) ? data.goals : []).map(normGoal).filter(Boolean);
    if (!list.length) return { ok: false, error: "الملف مفيهوش أي أهداف." };
    return { ok: true, payload: { goals: list } };
  }
  function previewImport(p, kidId) {
    var doc = read(kidId);
    var have = {};
    doc.goals.forEach(function (g) { have[g.id] = true; });
    var add = p.goals.filter(function (g) { return !have[g.id]; }).length;
    return { addGoals: add, total: add };
  }
  function applyImport(p, kidId) {
    var doc = read(kidId);
    var have = {};
    doc.goals.forEach(function (g) { have[g.id] = true; });
    var added = 0;
    p.goals.forEach(function (g) { if (!have[g.id]) { doc.goals.push(g); have[g.id] = true; added++; } });
    write(kidId, doc);
    return { ok: true, added: added };
  }

  var api = {
    VERSION: VERSION, AREAS: AREAS, dateKey: dateKey,
    goals: goals, activeGoals: activeGoals, doneGoals: doneGoals, goalById: goalById, summary: summary,
    progress: progress, nextStep: nextStep, daysLeft: daysLeft,
    addGoal: addGoal, updateGoal: updateGoal, removeGoal: removeGoal, restoreGoal: restoreGoal,
    addStep: addStep, removeStep: removeStep, toggleStep: toggleStep, setDone: setDone,
    payload: payload, fileName: fileName, parseImport: parseImport, previewImport: previewImport, applyImport: applyImport
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqGoals = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
