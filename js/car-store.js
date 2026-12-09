/* رفيق — العربية (البيانات).
   مساحة مستقلة تمامًا (rafiq.car.v1): بيانات العربية، مصاريفها، والمواعيد المستحقة
   (رخصة، تأمين، صيانة دورية بالكيلو أو بالشهور، تغيير زيت).
   كله على التليفون، وينزل ويتبعت لوحده، ومفيش أي حاجة مشتركة مع البيت أو الأولاد. */
(function (root) {
  "use strict";

  var KEY = "rafiq.car.v1";
  var VERSION = 1;

  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function round2(v) { var x = Number(v); if (!Number.isFinite(x)) return 0; return Math.round(Math.max(0, x) * 100) / 100; }
  function km(v) { var x = Number(v); if (!Number.isFinite(x) || x < 0) return 0; return Math.round(x); }

  var DUE_KINDS = { license: "رخصة", insurance: "تأمين", service: "صيانة", oil: "زيت", other: "تاني" };

  var DEFAULT_KINDS = [
    { id: "k-fuel", name: "بنزين" },
    { id: "k-service", name: "صيانة" },
    { id: "k-repair", name: "إصلاح" },
    { id: "k-tire", name: "كاوتش" },
    { id: "k-oil", name: "زيت" },
    { id: "k-wash", name: "غسيل" },
    { id: "k-fine", name: "مخالفات" },
    { id: "k-other", name: "تاني" }
  ];

  /* المواعيد الافتراضية بتنزل من غير ميعاد ومن غير قراية عداد،
     فمبتقولش «متأخرة» غلط — بتقول «حدّد الميعاد» لحد ما تكتبها. */
  function defaultDues() {
    return [
      { id: "d-license", name: "الرخصة", kind: "license", due: "", everyMonths: 12, everyKm: 0, lastKm: 0 },
      { id: "d-insurance", name: "التأمين", kind: "insurance", due: "", everyMonths: 12, everyKm: 0, lastKm: 0 },
      { id: "d-service", name: "الصيانة الدورية", kind: "service", due: "", everyMonths: 6, everyKm: 5000, lastKm: 0 },
      { id: "d-oil", name: "تغيير الزيت", kind: "oil", due: "", everyMonths: 0, everyKm: 3000, lastKm: 0 }
    ];
  }

  /* ---------- تخزين ---------- */
  function read() {
    var doc = null;
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) doc = JSON.parse(raw);
    } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object") doc = {};
    if (Number(doc.version) !== VERSION) doc.version = VERSION;
    doc.car = normCar(doc.car);
    if (!Array.isArray(doc.kinds)) doc.kinds = [];
    if (!Array.isArray(doc.dues)) doc.dues = [];
    if (!Array.isArray(doc.expenses)) doc.expenses = [];
    doc.kinds = doc.kinds.map(normKind).filter(Boolean);
    doc.dues = doc.dues.map(normDue).filter(Boolean);
    doc.expenses = doc.expenses.map(normExpense).filter(Boolean);
    return doc;
  }
  function write(doc) {
    try { localStorage.setItem(KEY, JSON.stringify(doc)); return true; }
    catch (e) { return false; }
  }
  function save(doc) { doc.version = VERSION; return write(doc); }

  /* ---------- تواريخ ---------- */
  function dateKey(d) {
    var x = d instanceof Date ? d : new Date();
    return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate());
  }
  function parseKey(k) {
    var p = String(k || "").split("-");
    if (p.length !== 3) return new Date();
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function isKey(k) { return /^\d{4}-\d{2}-\d{2}$/.test(String(k || "")); }
  function monthKey(d) {
    var x = d instanceof Date ? d : new Date();
    return x.getFullYear() + "-" + pad(x.getMonth() + 1);
  }
  function monthOf(key) { return String(key || "").slice(0, 7); }
  function yearOf(key) { return Number(String(key || "").slice(0, 4)) || 0; }
  function daysInMonth(y, m0) { return new Date(y, m0 + 1, 0).getDate(); }
  function addMonths(key, m) {
    var d = isKey(key) ? parseKey(key) : new Date();
    var target = d.getMonth() + Number(m || 0);
    var y = d.getFullYear() + Math.floor(target / 12);
    var m0 = ((target % 12) + 12) % 12;
    var day = Math.min(d.getDate(), daysInMonth(y, m0));
    return dateKey(new Date(y, m0, day));
  }

  /* ---------- بيانات العربية ---------- */
  function normCar(c) {
    c = c && typeof c === "object" ? c : {};
    var year = Number(c.year);
    return {
      name: clean(c.name, 40),
      model: clean(c.model, 40),
      year: Number.isFinite(year) && year > 1900 && year < 2200 ? Math.round(year) : 0,
      plate: clean(c.plate, 20),
      odo: km(c.odo)
    };
  }
  function car() { return read().car; }
  function updateCar(patch) {
    var doc = read();
    var fix = Object.assign({}, patch || {});
    /* سنة مش منطقية (زي 12) مبتسحش السنة اللي متسجلة */
    if ("year" in fix) {
      var y = Number(fix.year);
      if (y !== 0 && !(Number.isFinite(y) && y > 1900 && y < 2200)) delete fix.year;
    }
    doc.car = normCar(Object.assign({}, doc.car, fix));
    if (!save(doc)) return null;
    return doc.car;
  }

  /* ---------- أنواع المصاريف ---------- */
  function normKind(k) {
    if (!k || typeof k !== "object") return null;
    var name = clean(k.name, 30);
    if (!name) return null;
    return {
      id: typeof k.id === "string" && k.id ? k.id.slice(0, 40) : newId("k"),
      name: name
    };
  }
  function kinds() { return read().kinds; }
  function kindById(id) {
    var list = kinds();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function kindName(id) {
    var k = kindById(id);
    return k ? k.name : "تاني";
  }
  function addKind(name) {
    var k = normKind({ name: name });
    if (!k) return null;
    var doc = read();
    doc.kinds.push(k);
    if (!save(doc)) return null;
    return k;
  }
  function updateKind(id, patch) {
    var doc = read();
    for (var i = 0; i < doc.kinds.length; i++) {
      if (doc.kinds[i].id !== id) continue;
      var merged = normKind(Object.assign({}, doc.kinds[i], patch || {}, { id: id }));
      if (!merged) return null;
      doc.kinds[i] = merged;
      save(doc);
      return merged;
    }
    return null;
  }
  function removeKind(id) {
    var doc = read();
    for (var i = 0; i < doc.kinds.length; i++) {
      if (doc.kinds[i].id !== id) continue;
      var gone = doc.kinds.splice(i, 1)[0];
      save(doc);
      return { kind: gone, index: i };
    }
    return null;
  }
  function restoreKind(kind, index) {
    var k = normKind(kind);
    if (!k) return null;
    var doc = read();
    var at = Math.max(0, Math.min(Number(index) || 0, doc.kinds.length));
    doc.kinds.splice(at, 0, k);
    save(doc);
    return k;
  }
  function restoreDefaultKinds() {
    var doc = read();
    var have = {};
    doc.kinds.forEach(function (k) { have[k.id] = true; });
    var added = 0;
    DEFAULT_KINDS.forEach(function (k) {
      if (have[k.id]) return;
      doc.kinds.push({ id: k.id, name: k.name });
      added++;
    });
    if (added) save(doc);
    return added;
  }

  /* ---------- المواعيد المستحقة ---------- */
  function normDue(d) {
    if (!d || typeof d !== "object") return null;
    var name = clean(d.name, 40);
    if (!name) return null;
    return {
      id: typeof d.id === "string" && d.id ? d.id.slice(0, 40) : newId("d"),
      name: name,
      kind: DUE_KINDS[d.kind] ? d.kind : "other",
      due: isKey(d.due) ? String(d.due) : "",
      everyMonths: Math.min(120, km(d.everyMonths)),
      everyKm: Math.min(200000, km(d.everyKm)),
      lastKm: Math.min(2000000, km(d.lastKm))
    };
  }
  function dues() { return read().dues; }
  function dueById(id) {
    var list = dues();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function addDue(o) {
    var d = normDue(o);
    if (!d) return null;
    var doc = read();
    doc.dues.push(d);
    if (!save(doc)) return null;
    return d;
  }
  function updateDue(id, patch) {
    var doc = read();
    for (var i = 0; i < doc.dues.length; i++) {
      if (doc.dues[i].id !== id) continue;
      var merged = normDue(Object.assign({}, doc.dues[i], patch || {}, { id: id }));
      if (!merged) return null;
      doc.dues[i] = merged;
      save(doc);
      return merged;
    }
    return null;
  }
  function removeDue(id) {
    var doc = read();
    for (var i = 0; i < doc.dues.length; i++) {
      if (doc.dues[i].id !== id) continue;
      var gone = doc.dues.splice(i, 1)[0];
      save(doc);
      return { due: gone, index: i };
    }
    return null;
  }
  function restoreDue(due, index) {
    var d = normDue(due);
    if (!d) return null;
    var doc = read();
    var at = Math.max(0, Math.min(Number(index) || 0, doc.dues.length));
    doc.dues.splice(at, 0, d);
    save(doc);
    return d;
  }
  function restoreDefaultDues() {
    var doc = read();
    var have = {};
    doc.dues.forEach(function (d) { have[d.id] = true; });
    var added = 0;
    defaultDues().forEach(function (d) {
      if (have[d.id]) return;
      var norm = normDue(d);
      if (norm) { doc.dues.push(norm); added++; }
    });
    if (added) save(doc);
    return added;
  }

  /* حالة الميعاد: مستني كام يوم وكام كيلو، ولا فات */
  function dueStatus(due, today) {
    var d = today instanceof Date ? today : new Date();
    var todayKey = dateKey(d);
    var st = { state: "empty", days: 0, km: 0, nextKm: 0, nextDate: "", timeOk: false, kmOk: false, timeLate: false, kmLate: false };
    if (due.everyMonths > 0 && isKey(due.due)) {
      st.timeOk = true;
      st.nextDate = due.due;
      st.days = Math.round((parseKey(due.due) - parseKey(todayKey)) / 86400000);
    }
    var cur = car().odo;
    if (due.everyKm > 0 && due.lastKm > 0) {
      st.kmOk = true;
      st.nextKm = due.lastKm + due.everyKm;
      st.km = st.nextKm - (cur || 0);
    }
    if (!st.timeOk && !st.kmOk) { st.state = "empty"; return st; }
    st.timeLate = st.timeOk && st.days < 0;
    st.kmLate = st.kmOk && st.km <= 0;
    if (st.timeLate || st.kmLate) {
      st.state = "late";
      st.days = Math.abs(st.days);
      st.km = Math.abs(st.km);
      return st;
    }
    var soon = (st.timeOk && st.days <= 30) || (st.kmOk && st.km <= 500);
    st.state = soon ? "soon" : "ok";
    return st;
  }
  function duesStatus(today) {
    var cur = car();
    return dues().map(function (d) {
      return { due: d, status: dueStatus(d, today) };
    }).sort(function (a, b) {
      var order = { late: 0, soon: 1, ok: 2, empty: 3 };
      var ra = order[a.status.state] === undefined ? 9 : order[a.status.state];
      var rb = order[b.status.state] === undefined ? 9 : order[b.status.state];
      if (ra !== rb) return ra - rb;
      if (a.status.timeOk && b.status.timeOk) return a.status.days - b.status.days;
      return 0;
    }).map(function (x) { x.car = cur; return x; });
  }

  /* «تم»: بيقدّم الميعاد دورة كاملة — بالكيلو (آخر قراية بقت العداد الحالي أو الدورة اللي بعدها)
     وبالشهور (ميعاد جاي في المستقبل على طول). */
  function doneDue(id, today) {
    var doc = read();
    var d = today instanceof Date ? today : new Date();
    for (var i = 0; i < doc.dues.length; i++) {
      if (doc.dues[i].id !== id) continue;
      var due = doc.dues[i];
      var before = {
        due: due.due, everyMonths: due.everyMonths, everyKm: due.everyKm, lastKm: due.lastKm
      };
      if (due.everyKm > 0) {
        var target = due.lastKm + due.everyKm;
        var cur = doc.car.odo || 0;
        due.lastKm = Math.min(2000000, cur > target ? cur : target);
      }
      if (due.everyMonths > 0) {
        var base = isKey(due.due) ? due.due : dateKey(d);
        var next = addMonths(base, due.everyMonths);
        var tk = dateKey(d);
        var guard = 0;
        while (next <= tk && guard++ < 240) next = addMonths(next, due.everyMonths);
        due.due = next;
      }
      save(doc);
      return { due: due, before: before };
    }
    return null;
  }

  /* ---------- المصاريف ---------- */
  function normExpense(e) {
    if (!e || typeof e !== "object") return null;
    var amount = round2(e.amount);
    if (!amount) return null;
    return {
      id: typeof e.id === "string" && e.id ? e.id.slice(0, 40) : newId("e"),
      kind: typeof e.kind === "string" && e.kind ? e.kind.slice(0, 40) : "k-other",
      amount: amount,
      date: isKey(e.date) ? String(e.date) : dateKey(new Date()),
      odo: Math.min(2000000, km(e.odo)),
      liters: Math.min(500, round2(e.liters)),
      note: clean(e.note, 120)
    };
  }
  function expenses() {
    return read().expenses.slice().sort(function (a, b) {
      var c = String(b.date).localeCompare(String(a.date));
      if (c !== 0) return c;
      return String(b.id).localeCompare(String(a.id));
    });
  }
  function expenseById(id) {
    var list = read().expenses;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function addExpense(o) {
    var e = normExpense(o);
    if (!e) return null;
    var doc = read();
    doc.expenses.push(e);
    if (!save(doc)) return null;
    return e;
  }
  function updateExpense(id, patch) {
    var doc = read();
    for (var i = 0; i < doc.expenses.length; i++) {
      if (doc.expenses[i].id !== id) continue;
      var merged = normExpense(Object.assign({}, doc.expenses[i], patch || {}, { id: id }));
      if (!merged) return null;
      doc.expenses[i] = merged;
      save(doc);
      return merged;
    }
    return null;
  }
  function removeExpense(id) {
    var doc = read();
    for (var i = 0; i < doc.expenses.length; i++) {
      if (doc.expenses[i].id !== id) continue;
      var gone = doc.expenses.splice(i, 1)[0];
      save(doc);
      return { expense: gone, index: i };
    }
    return null;
  }
  function restoreExpense(expense, index) {
    var e = normExpense(expense);
    if (!e) return null;
    var doc = read();
    var at = Math.max(0, Math.min(Number(index) || 0, doc.expenses.length));
    doc.expenses.splice(at, 0, e);
    save(doc);
    return e;
  }

  /* ---------- الإجماليات ---------- */
  function totals(today) {
    var d = today instanceof Date ? today : new Date();
    var mKey = monthKey(d);
    var yNum = d.getFullYear();
    var res = { month: 0, year: 0, monthCount: 0, yearCount: 0, byKind: {}, monthKey: mKey, yearNum: yNum };
    read().expenses.forEach(function (e) {
      if (yearOf(e.date) === yNum) {
        res.year = round2(res.year + e.amount);
        res.yearCount++;
        res.byKind[e.kind] = round2((res.byKind[e.kind] || 0) + e.amount);
      }
      if (monthOf(e.date) === mKey) {
        res.month = round2(res.month + e.amount);
        res.monthCount++;
      }
    });
    return res;
  }

  /* الاستهلاك: من قرايات العداد المسجلة مع المصاريف.
     لتر/١٠٠ كم لو اللترات متسجلة، وتكلفة الكيلومتر من المصاريف بين أول قراية وآخر قراية. */
  function usage() {
    var withOdo = read().expenses.filter(function (e) { return e.odo > 0; })
      .sort(function (a, b) { return a.odo - b.odo || String(a.date).localeCompare(String(b.date)); });
    var res = { ok: false, km: 0, liters: 0, l100: 0, costPerKm: 0, hasLiters: false, readings: withOdo.length };
    if (withOdo.length < 2) return res;
    var first = withOdo[0].odo;
    var last = withOdo[withOdo.length - 1].odo;
    var dist = last - first;
    if (dist <= 0) return res;
    var liters = 0, cost = 0;
    withOdo.forEach(function (e) {
      if (e.odo <= first) return;
      cost = round2(cost + e.amount);
      if (e.liters > 0) liters = round2(liters + e.liters);
    });
    res.km = dist;
    res.liters = liters;
    res.hasLiters = liters > 0;
    res.costPerKm = dist > 0 ? Math.round((cost / dist) * 100) / 100 : 0;
    res.l100 = liters > 0 ? Math.round((liters * 100 / dist) * 10) / 10 : 0;
    res.ok = res.hasLiters || res.costPerKm > 0;
    return res;
  }

  /* ---------- التصدير والاستيراد (لوحده) ---------- */
  function payload() {
    var doc = read();
    return {
      app: "rafiq",
      kind: "car",
      part: "car",
      version: VERSION,
      exportedAt: new Date().toISOString(),
      data: { car: doc.car, kinds: doc.kinds, dues: doc.dues, expenses: doc.expenses }
    };
  }
  function fileName() {
    var d = new Date();
    return "rafiq-العربية-" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".json";
  }
  function parseImport(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: "الملف مش ملف JSON صالح." }; }
    if (!obj || typeof obj !== "object") return { ok: false, error: "الملف فاضي أو مش مقروء." };
    if (obj.app !== "rafiq") return { ok: false, error: "الملف ده مش من رفيق." };
    if (obj.part !== "car") return { ok: false, error: "الملف ده مش ملف العربية." };
    if (Number(obj.version) > VERSION) return { ok: false, error: "الملف من نسخة أحدث من التطبيق." };
    var data = obj.data && typeof obj.data === "object" ? obj.data : {};
    var carData = data.car && typeof data.car === "object" ? normCar(data.car) : null;
    var ks = (Array.isArray(data.kinds) ? data.kinds : []).map(normKind).filter(Boolean).slice(0, 60);
    var ds = (Array.isArray(data.dues) ? data.dues : []).map(normDue).filter(Boolean).slice(0, 100);
    var es = (Array.isArray(data.expenses) ? data.expenses : []).map(normExpense).filter(Boolean).slice(0, 3000);
    if (!ks.length && !ds.length && !es.length) return { ok: false, error: "الملف مفيهوش أي بيانات." };
    return { ok: true, payload: { car: carData, kinds: ks, dues: ds, expenses: es } };
  }
  function previewImport(p) {
    var doc = read();
    var haveK = {}, haveD = {}, haveE = {};
    doc.kinds.forEach(function (k) { haveK[k.id] = true; });
    doc.dues.forEach(function (d) { haveD[d.id] = true; });
    doc.expenses.forEach(function (e) { haveE[e.id] = true; });
    var addK = 0, addD = 0, addE = 0;
    (p.kinds || []).forEach(function (k) { if (!haveK[k.id]) addK++; });
    (p.dues || []).forEach(function (d) { if (!haveD[d.id]) addD++; });
    (p.expenses || []).forEach(function (e) { if (!haveE[e.id]) addE++; });
    var carFill = 0;
    if (p.car) {
      ["name", "model", "year", "plate", "odo"].forEach(function (f) {
        if (p.car[f] && !doc.car[f]) carFill++;
      });
    }
    return { addKinds: addK, addDues: addD, addExpenses: addE, carFill: carFill, total: addK + addD + addE };
  }
  function applyImport(p) {
    var doc = read();
    var haveK = {}, haveD = {}, haveE = {};
    doc.kinds.forEach(function (k) { haveK[k.id] = true; });
    doc.dues.forEach(function (d) { haveD[d.id] = true; });
    doc.expenses.forEach(function (e) { haveE[e.id] = true; });
    var addK = 0, addD = 0, addE = 0;
    (p.kinds || []).forEach(function (k) { if (!haveK[k.id]) { doc.kinds.push(k); haveK[k.id] = true; addK++; } });
    (p.dues || []).forEach(function (d) { if (!haveD[d.id]) { doc.dues.push(d); haveD[d.id] = true; addD++; } });
    (p.expenses || []).forEach(function (e) { if (!haveE[e.id]) { doc.expenses.push(e); haveE[e.id] = true; addE++; } });
    var carFill = 0;
    if (p.car) {
      ["name", "model", "year", "plate", "odo"].forEach(function (f) {
        if (p.car[f] && !doc.car[f]) { doc.car[f] = p.car[f]; carFill++; }
      });
    }
    save(doc);
    return { ok: true, addKinds: addK, addDues: addD, addExpenses: addE, carFill: carFill, total: addK + addD + addE };
  }

  /* أول تشغيل: أنواع مصاريف ومواعيد افتراضية عشان يبدأ من مكان جاهز */
  function seedIfEmpty() {
    var doc = read();
    var changed = false;
    if (!doc.kinds.length) { doc.kinds = DEFAULT_KINDS.map(function (k) { return { id: k.id, name: k.name }; }); changed = true; }
    if (!doc.dues.length) { doc.dues = defaultDues().map(normDue).filter(Boolean); changed = true; }
    if (changed) save(doc);
    return changed;
  }

  var api = {
    VERSION: VERSION, DUE_KINDS: DUE_KINDS, DEFAULT_KINDS: DEFAULT_KINDS,
    dateKey: dateKey, parseKey: parseKey, isKey: isKey, monthKey: monthKey, monthOf: monthOf, yearOf: yearOf, addMonths: addMonths,
    car: car, updateCar: updateCar,
    kinds: kinds, kindById: kindById, kindName: kindName, addKind: addKind, updateKind: updateKind, removeKind: removeKind, restoreKind: restoreKind, restoreDefaultKinds: restoreDefaultKinds,
    dues: dues, dueById: dueById, addDue: addDue, updateDue: updateDue, removeDue: removeDue, restoreDue: restoreDue, restoreDefaultDues: restoreDefaultDues,
    dueStatus: dueStatus, duesStatus: duesStatus, doneDue: doneDue,
    expenses: expenses, expenseById: expenseById, addExpense: addExpense, updateExpense: updateExpense, removeExpense: removeExpense, restoreExpense: restoreExpense,
    totals: totals, usage: usage,
    payload: payload, fileName: fileName, parseImport: parseImport, previewImport: previewImport, applyImport: applyImport,
    seedIfEmpty: seedIfEmpty
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqCar = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
