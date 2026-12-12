/* رفيق — البيت ومصروفاته (البيانات).
   مساحة مستقلة تمامًا عن الأولاد (rafiq.home.v1): فواتير، مصروفات ومشتريات بتصنيفات،
   ميزانية شهرية لكل تصنيف، وملخّص الشهر. كله على التليفون، وينزل ويتبعت لوحده. */
(function (root) {
  "use strict";

  var KEY = "rafiq.home.v1";
  var VERSION = 1;

  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function signed2(v) { var x = Number(v); if (!Number.isFinite(x)) return 0; return Math.round(x * 100) / 100; }
  function round2(v) { var x = Number(v); if (!Number.isFinite(x)) return 0; return Math.round(Math.max(0, x) * 100) / 100; }

  var BILL_KINDS = {
    electric: "كهربا",
    water: "مايه",
    gas: "غاز",
    internet: "نت",
    phone: "تليفون",
    other: "تاني"
  };
  var REPEATS = { monthly: "كل شهر", yearly: "كل سنة", once: "مرة واحدة" };

  var DEFAULT_CATEGORIES = [
    { id: "c-food", name: "أكل وشرب", budget: 0 },
    { id: "c-trans", name: "مواصلات", budget: 0 },
    { id: "c-health", name: "صحة", budget: 0 },
    { id: "c-school", name: "تعليم", budget: 0 },
    { id: "c-home", name: "بيت وحاجات", budget: 0 },
    { id: "c-fun", name: "ترفيه", budget: 0 },
    { id: "c-bills", name: "فواتير", budget: 0 },
    { id: "c-other", name: "تاني", budget: 0 }
  ];

  var DEFAULT_INCOME = [
    { id: "i-salary", name: "راتب", plan: 0 },
    { id: "i-work", name: "شغل حر", plan: 0 },
    { id: "i-biz", name: "مشروع أو تجارة", plan: 0 },
    { id: "i-help", name: "مساعدة أو هدية", plan: 0 },
    { id: "i-other", name: "تاني", plan: 0 }
  ];

  /* فواتير البيت اللي الأب غالبًا عنده — بتنزل فاضية وهو بيكمّل المبلغ والميعاد */
  function defaultBills() {
    var today = dateKey(new Date());
    return [
      { id: "b-elec", name: "فاتورة الكهربا", kind: "electric", amount: 0, due: today, repeat: "monthly", category: "c-bills" },
      { id: "b-water", name: "فاتورة المايه", kind: "water", amount: 0, due: today, repeat: "monthly", category: "c-bills" },
      { id: "b-gas", name: "فاتورة الغاز", kind: "gas", amount: 0, due: today, repeat: "monthly", category: "c-bills" },
      { id: "b-net", name: "النت", kind: "internet", amount: 0, due: today, repeat: "monthly", category: "c-bills" },
      { id: "b-phone", name: "التليفون", kind: "phone", amount: 0, due: today, repeat: "monthly", category: "c-bills" }
    ];
  }

  function read() {
    var doc = null;
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) doc = JSON.parse(raw);
    } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object") doc = {};
    if (Number(doc.version) !== VERSION) doc.version = VERSION;
    if (!Array.isArray(doc.categories)) doc.categories = [];
    if (!Array.isArray(doc.bills)) doc.bills = [];
    if (!Array.isArray(doc.entries)) doc.entries = [];
    if (!Array.isArray(doc.incomeCategories)) doc.incomeCategories = [];
    doc.categories = doc.categories.map(normCategory).filter(Boolean);
    doc.bills = doc.bills.map(normBill).filter(Boolean);
    doc.entries = doc.entries.map(normEntry).filter(Boolean);
    doc.incomeCategories = doc.incomeCategories.map(normIncomeCategory).filter(Boolean);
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
  function isMonthKey(k) { return /^\d{4}-\d{2}$/.test(String(k || "")); }
  function monthOf(key) { return String(key || "").slice(0, 7); }
  function daysInMonth(y, m0) { return new Date(y, m0 + 1, 0).getDate(); }

  /* ---------- التصنيفات ---------- */
  function normCategory(c) {
    if (!c || typeof c !== "object") return null;
    var name = clean(c.name, 40);
    if (!name) return null;
    return {
      id: typeof c.id === "string" && c.id ? c.id.slice(0, 40) : newId("c"),
      name: name,
      budget: round2(c.budget)
    };
  }
  function categories() { return read().categories; }
  function categoryById(id) {
    var list = categories();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function addCategory(name, budget) {
    var c = normCategory({ name: name, budget: budget });
    if (!c) return null;
    var doc = read();
    doc.categories.push(c);
    if (!save(doc)) return null;
    return c;
  }
  function updateCategory(id, patch) {
    var doc = read();
    for (var i = 0; i < doc.categories.length; i++) {
      if (doc.categories[i].id !== id) continue;
      var merged = normCategory(Object.assign({}, doc.categories[i], patch || {}, { id: id }));
      if (!merged) return null;
      doc.categories[i] = merged;
      save(doc);
      return merged;
    }
    return null;
  }
  function removeCategory(id) {
    var doc = read();
    for (var i = 0; i < doc.categories.length; i++) {
      if (doc.categories[i].id !== id) continue;
      var c = doc.categories.splice(i, 1)[0];
      save(doc);
      return { category: c, index: i };
    }
    return null;
  }
  function restoreCategory(c, at) {
    if (!c || !c.id) return false;
    var doc = read();
    doc.categories.splice(Math.max(0, Math.min(at || 0, doc.categories.length)), 0, c);
    return save(doc);
  }
  function restoreDefaultCategories() {
    var doc = read();
    var have = {};
    doc.categories.forEach(function (c) { have[c.id] = true; });
    var added = 0;
    DEFAULT_CATEGORIES.forEach(function (c) {
      if (have[c.id]) return;
      doc.categories.push({ id: c.id, name: c.name, budget: c.budget });
      added++;
    });
    save(doc);
    return added;
  }

  /* ---------- تصنيفات الدخل ومخططها ---------- */
  function normIncomeCategory(c) {
    if (!c || typeof c !== "object") return null;
    var name = clean(c.name, 40);
    if (!name) return null;
    return {
      id: typeof c.id === "string" && c.id ? c.id.slice(0, 40) : newId("i"),
      name: name,
      plan: round2(c.plan)
    };
  }
  function incomeCategories() {
    var list = read().incomeCategories;
    if (!list.length) return DEFAULT_INCOME.map(function (c) { return { id: c.id, name: c.name, plan: c.plan }; });
    return list;
  }
  function incomeCategoryById(id) {
    var list = incomeCategories();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function addIncomeCategory(name, plan) {
    var c = normIncomeCategory({ name: name, plan: plan });
    if (!c) return null;
    var doc = read();
    if (!doc.incomeCategories.length) doc.incomeCategories = DEFAULT_INCOME.map(function (x) { return { id: x.id, name: x.name, plan: x.plan }; });
    doc.incomeCategories.push(c);
    if (!save(doc)) return null;
    return c;
  }
  function updateIncomeCategory(id, patch) {
    var doc = read();
    if (!doc.incomeCategories.length) doc.incomeCategories = DEFAULT_INCOME.map(function (x) { return { id: x.id, name: x.name, plan: x.plan }; });
    for (var i = 0; i < doc.incomeCategories.length; i++) {
      if (doc.incomeCategories[i].id !== id) continue;
      var merged = normIncomeCategory(Object.assign({}, doc.incomeCategories[i], patch || {}, { id: id }));
      if (!merged) return null;
      doc.incomeCategories[i] = merged;
      save(doc);
      return merged;
    }
    return null;
  }
  function removeIncomeCategory(id) {
    var doc = read();
    if (!doc.incomeCategories.length) doc.incomeCategories = DEFAULT_INCOME.map(function (x) { return { id: x.id, name: x.name, plan: x.plan }; });
    for (var i = 0; i < doc.incomeCategories.length; i++) {
      if (doc.incomeCategories[i].id !== id) continue;
      var c = doc.incomeCategories.splice(i, 1)[0];
      save(doc);
      return { category: c, index: i };
    }
    return null;
  }
  function restoreIncomeCategory(c, at) {
    if (!c || !c.id) return false;
    var doc = read();
    if (!doc.incomeCategories.length) doc.incomeCategories = DEFAULT_INCOME.map(function (x) { return { id: x.id, name: x.name, plan: x.plan }; });
    doc.incomeCategories.splice(Math.max(0, Math.min(at || 0, doc.incomeCategories.length)), 0, c);
    return save(doc);
  }
  function restoreDefaultIncomeCategories() {
    var doc = read();
    if (!doc.incomeCategories.length) doc.incomeCategories = [];
    var have = {};
    doc.incomeCategories.forEach(function (c) { have[c.id] = true; });
    var added = 0;
    DEFAULT_INCOME.forEach(function (c) {
      if (have[c.id]) return;
      doc.incomeCategories.push({ id: c.id, name: c.name, plan: c.plan });
      added++;
    });
    save(doc);
    return added;
  }
  /* المخطط لأي بند: تصنيف دخل (i-) أو تصنيف صرف (c-) */
  function setPlan(id, amount) {
    if (String(id || "").indexOf("i-") === 0) return updateIncomeCategory(id, { plan: amount });
    return updateCategory(id, { budget: amount });
  }

  /* ---------- الفواتير ---------- */
  function normBill(b) {
    if (!b || typeof b !== "object") return null;
    var name = clean(b.name, 60);
    if (!name) return null;
    var paid = {};
    if (b.paid && typeof b.paid === "object") {
      Object.keys(b.paid).forEach(function (k) { if (isKey(k) && b.paid[k]) paid[k] = true; });
    }
    return {
      id: typeof b.id === "string" && b.id ? b.id.slice(0, 40) : newId("b"),
      name: name,
      kind: BILL_KINDS[b.kind] ? b.kind : "other",
      amount: round2(b.amount),
      due: isKey(b.due) ? String(b.due) : dateKey(new Date()),
      repeat: REPEATS[b.repeat] ? b.repeat : "monthly",
      category: typeof b.category === "string" && b.category ? b.category.slice(0, 40) : "c-bills",
      paid: paid,
      createdAt: typeof b.createdAt === "string" ? b.createdAt : new Date().toISOString()
    };
  }
  function bills() { return read().bills; }
  function billById(id) {
    var list = bills();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function addBill(o) {
    var b = normBill(o);
    if (!b) return null;
    var doc = read();
    doc.bills.push(b);
    if (!save(doc)) return null;
    return b;
  }
  function updateBill(id, patch) {
    var doc = read();
    for (var i = 0; i < doc.bills.length; i++) {
      if (doc.bills[i].id !== id) continue;
      var merged = normBill(Object.assign({}, doc.bills[i], patch || {}, { id: id }));
      if (!merged) return null;
      merged.paid = doc.bills[i].paid || {};
      doc.bills[i] = merged;
      save(doc);
      return merged;
    }
    return null;
  }
  function removeBill(id) {
    var doc = read();
    for (var i = 0; i < doc.bills.length; i++) {
      if (doc.bills[i].id !== id) continue;
      var b = doc.bills.splice(i, 1)[0];
      save(doc);
      return { bill: b, index: i };
    }
    return null;
  }
  function restoreBill(b, at) {
    if (!b || !b.id) return false;
    var doc = read();
    doc.bills.splice(Math.max(0, Math.min(at || 0, doc.bills.length)), 0, b);
    return save(doc);
  }
  function restoreDefaultBills() {
    var doc = read();
    var have = {};
    doc.bills.forEach(function (b) { have[b.id] = true; });
    var added = 0;
    defaultBills().forEach(function (b) {
      if (have[b.id]) return;
      doc.bills.push(normBill(b));
      added++;
    });
    save(doc);
    return added;
  }

  /* ميعاد الفاتورة في الشهر الحالي (أو السنة الحالية)، واللي بعده لو الشهر عدّى */
  function cycleOf(bill, today) {
    var d = today instanceof Date ? today : new Date();
    var base = parseKey(bill.due);
    if (bill.repeat === "once") return { start: bill.due, end: bill.due };
    if (bill.repeat === "yearly") {
      var y = d.getFullYear();
      var dimY = daysInMonth(y, base.getMonth());
      var dayY = Math.min(base.getDate(), dimY);
      var startY = new Date(y, base.getMonth(), dayY);
      return { start: dateKey(startY), end: dateKey(new Date(y, base.getMonth(), dayY)) };
    }
    var dim = daysInMonth(d.getFullYear(), d.getMonth());
    var day = Math.min(base.getDate(), dim);
    var start = new Date(d.getFullYear(), d.getMonth(), day);
    return { start: dateKey(start), end: dateKey(start) };
  }

  function billStatus(bill, today) {
    var d = today instanceof Date ? today : new Date();
    var cyc = cycleOf(bill, d);
    var todayKey = dateKey(d);
    if (bill.paid && bill.paid[cyc.start]) {
      return { state: "paid", occ: cyc.start, days: 0, amount: bill.amount };
    }
    if (!bill.amount) return { state: "empty", occ: cyc.start, days: 0, amount: 0 };
    var diff = Math.round((parseKey(cyc.start) - parseKey(todayKey)) / 86400000);
    if (diff < 0) return { state: "late", occ: cyc.start, days: Math.abs(diff), amount: bill.amount };
    return { state: "due", occ: cyc.start, days: diff, amount: bill.amount };
  }

  function billsStatus(today) {
    return bills().map(function (b) {
      return { bill: b, status: billStatus(b, today) };
    }).sort(function (a, b) {
      var order = { late: 0, due: 1, empty: 2, paid: 3 };
      var ra = order[a.status.state] === undefined ? 9 : order[a.status.state];
      var rb = order[b.status.state] === undefined ? 9 : order[b.status.state];
      var d = ra - rb;
      if (d !== 0) return d;
      return String(a.status.occ).localeCompare(String(b.status.occ));
    });
  }

  /* دفع فاتورة: بيتعلّم مدفوعة، وبيتسجل مصروف في نفس الوقت */
  function payBill(id, today) {
    var doc = read();
    for (var i = 0; i < doc.bills.length; i++) {
      if (doc.bills[i].id !== id) continue;
      var bill = doc.bills[i];
      var st = billStatus(bill, today || new Date());
      if (st.state === "paid") return { error: "الفاتورة دي متسجلة مدفوعة خلاص." };
      if (!bill.amount) return { error: "حدّد مبلغ الفاتورة الأول." };
      bill.paid[st.occ] = true;
      var entry = normEntry({
        kind: "out",
        amount: bill.amount,
        category: bill.category,
        date: dateKey(today || new Date()),
        note: bill.name,
        billId: bill.id,
        billCycle: st.occ
      });
      doc.entries.push(entry);
      save(doc);
      return { bill: bill, entry: entry, status: st };
    }
    return null;
  }
  function unpayBill(id, entryId) {
    var doc = read();
    for (var i = 0; i < doc.bills.length; i++) {
      if (doc.bills[i].id !== id) continue;
      var bill = doc.bills[i];
      var occ = null;
      Object.keys(bill.paid).forEach(function (k) { if (!occ || k > occ) occ = k; });
      if (occ) delete bill.paid[occ];
      if (entryId) {
        for (var j = 0; j < doc.entries.length; j++) {
          if (doc.entries[j].id === entryId) { doc.entries.splice(j, 1); break; }
        }
      }
      save(doc);
      return bill;
    }
    return null;
  }

  /* ---------- المصروفات والدخل ---------- */
  function normEntry(e) {
    if (!e || typeof e !== "object") return null;
    var amount = round2(e.amount);
    if (!amount) return null;
    var kind = e.kind === "in" ? "in" : "out";
    var date = isKey(e.date) ? String(e.date) : dateKey(new Date());
    return {
      id: typeof e.id === "string" && e.id ? e.id.slice(0, 40) : newId("h"),
      kind: kind,
      amount: amount,
      category: kind === "in" ? (typeof e.category === "string" && e.category ? e.category.slice(0, 40) : "c-other") : (typeof e.category === "string" && e.category ? e.category.slice(0, 40) : "c-other"),
      date: date,
      note: clean(e.note, 120),
      billId: typeof e.billId === "string" ? e.billId.slice(0, 40) : null,
      billCycle: isKey(e.billCycle) ? String(e.billCycle) : null,
      createdAt: typeof e.createdAt === "string" ? e.createdAt : new Date().toISOString()
    };
  }
  function entries(monthKeyValue) {
    var list = read().entries;
    if (!monthKeyValue) return list.slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt)); });
    return list.filter(function (e) { return monthOf(e.date) === monthKeyValue; })
      .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)) || String(b.createdAt).localeCompare(String(a.createdAt)); });
  }
  function addEntry(o) {
    var e = normEntry(o);
    if (!e) return null;
    var doc = read();
    doc.entries.push(e);
    if (!save(doc)) return null;
    return e;
  }
  function removeEntry(id) {
    var doc = read();
    for (var i = 0; i < doc.entries.length; i++) {
      if (doc.entries[i].id !== id) continue;
      var e = doc.entries.splice(i, 1)[0];
      save(doc);
      return { entry: e, index: i };
    }
    return null;
  }
  function restoreEntry(e, at) {
    if (!e || !e.id) return false;
    var doc = read();
    doc.entries.splice(Math.max(0, Math.min(at || 0, doc.entries.length)), 0, e);
    return save(doc);
  }

  /* ---------- ملخّص الشهر ---------- */
  function monthStats(monthKeyValue, today) {
    var key = isMonthKey(monthKeyValue) ? monthKeyValue : monthKey(today || new Date());
    var list = entries(key);
    var income = 0, expense = 0;
    var byCat = {};
    list.forEach(function (e) {
      if (e.kind === "in") income += e.amount;
      else {
        expense += e.amount;
        var cid = e.category || "c-other";
        byCat[cid] = (byCat[cid] || 0) + e.amount;
      }
    });
    var cats = categories().map(function (c) {
      var spent = byCat[c.id] || 0;
      var budget = c.budget || 0;
      return {
        id: c.id,
        name: c.name,
        budget: budget,
        spent: spent,
        left: budget ? Math.max(0, budget - spent) : 0,
        over: budget ? Math.max(0, spent - budget) : 0,
        pct: budget ? Math.min(100, Math.round((spent / budget) * 100)) : 0
      };
    });
    var billed = 0, unpaid = 0, late = 0;
    billsStatus(today).forEach(function (row) {
      if (row.status.state === "paid") billed++;
      else if (row.status.state === "late") { late++; unpaid++; }
      else if (row.status.state === "due") unpaid++;
    });
    return {
      month: key,
      income: round2(income),
      expense: round2(expense),
      left: signed2(income - expense),
      count: list.length,
      categories: cats,
      billsPaid: billed,
      billsUnpaid: unpaid,
      billsLate: late
    };
  }

  /* ---------- المخطط والمحقق والفرق ---------- */
  function planBlock(lines, kind) {
    var plan = 0, actual = 0;
    var out = lines.map(function (l) {
      plan += l.plan;
      actual += l.actual;
      return { id: l.id, name: l.name, plan: round2(l.plan), actual: round2(l.actual) };
    });
    out.forEach(function (l) { l.diff = signed2(l.actual - l.plan); });
    return {
      kind: kind,
      plan: round2(plan),
      actual: round2(actual),
      diff: signed2(actual - plan),
      pct: plan ? Math.min(100, Math.round((actual / plan) * 100)) : 0,
      lines: out
    };
  }
  function incomeLines(monthKeyValue) {
    var cats = incomeCategories();
    var have = {}, sum = {};
    cats.forEach(function (c) { have[c.id] = true; sum[c.id] = 0; });
    sum["i-other"] = sum["i-other"] || 0;
    entries(monthKeyValue).forEach(function (e) {
      if (e.kind !== "in") return;
      var cid = have[e.category] ? e.category : "i-other";
      sum[cid] = (sum[cid] || 0) + e.amount;
    });
    return cats.map(function (c) { return { id: c.id, name: c.name, plan: c.plan, actual: sum[c.id] || 0 }; });
  }
  function seriesBack(monthKeyValue, count) {
    var k = isMonthKey(monthKeyValue) ? monthKeyValue : monthKey(new Date());
    var y = Number(k.slice(0, 4)), m0 = Number(k.slice(5, 7)) - 1;
    var out = [];
    for (var i = count - 1; i >= 0; i--) {
      var d = new Date(y, m0 - i, 1);
      var mk = monthKey(d);
      var ms = monthStats(mk);
      out.push({ month: mk, income: ms.income, expense: ms.expense, balance: ms.left });
    }
    return out;
  }
  function budgetSummary(monthKeyValue, today) {
    var key = isMonthKey(monthKeyValue) ? monthKeyValue : monthKey(today || new Date());
    var inc = planBlock(incomeLines(key), "in");
    var ms = monthStats(key, today);
    var exp = planBlock(ms.categories.map(function (c) {
      return { id: c.id, name: c.name, plan: c.budget, actual: c.spent };
    }), "out");
    return {
      month: key,
      income: inc,
      expense: exp,
      balance: {
        plan: signed2(inc.plan - exp.plan),
        actual: signed2(inc.actual - exp.actual),
        diff: signed2((inc.actual - exp.actual) - (inc.plan - exp.plan))
      },
      months: seriesBack(key, 6)
    };
  }

  /* ---------- التصدير والاستيراد (لوحده، من غير أي حاجة عن الأولاد) ---------- */
  function payload() {
    var doc = read();
    return {
      app: "rafiq",
      kind: "home",
      part: "home",
      version: VERSION,
      exportedAt: new Date().toISOString(),
      data: { categories: doc.categories, bills: doc.bills, entries: doc.entries }
    };
  }
  function fileName() {
    var d = new Date();
    return "rafiq-البيت-" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".json";
  }
  function parseImport(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: "الملف مش ملف JSON صالح." }; }
    if (!obj || typeof obj !== "object") return { ok: false, error: "الملف فاضي أو مش مقروء." };
    if (obj.app !== "rafiq") return { ok: false, error: "الملف ده مش من رفيق." };
    if (obj.part !== "home") return { ok: false, error: "الملف ده مش ملف البيت." };
    if (Number(obj.version) > VERSION) return { ok: false, error: "الملف من نسخة أحدث من التطبيق." };
    var data = obj.data && typeof obj.data === "object" ? obj.data : {};
    var cats = (Array.isArray(data.categories) ? data.categories : []).map(normCategory).filter(Boolean).slice(0, 100);
    var bls = (Array.isArray(data.bills) ? data.bills : []).map(normBill).filter(Boolean).slice(0, 200);
    var ens = (Array.isArray(data.entries) ? data.entries : []).map(normEntry).filter(Boolean).slice(0, 3000);
    if (!cats.length && !bls.length && !ens.length) return { ok: false, error: "الملف مفيهوش أي بيانات." };
    return { ok: true, payload: { categories: cats, bills: bls, entries: ens } };
  }
  function previewImport(p) {
    var doc = read();
    var haveC = {}, haveB = {}, haveE = {};
    doc.categories.forEach(function (c) { haveC[c.id] = true; });
    doc.bills.forEach(function (b) { haveB[b.id] = true; });
    doc.entries.forEach(function (e) { haveE[e.id] = true; });
    var addC = 0, addB = 0, addE = 0;
    (p.categories || []).forEach(function (c) { if (!haveC[c.id]) addC++; });
    (p.bills || []).forEach(function (b) { if (!haveB[b.id]) addB++; });
    (p.entries || []).forEach(function (e) { if (!haveE[e.id]) addE++; });
    return { addCategories: addC, addBills: addB, addEntries: addE, total: addC + addB + addE };
  }
  function applyImport(p) {
    try { if (root.RafiqStore && root.RafiqStore.saveSectionSafety) root.RafiqStore.saveSectionSafety("home", ["rafiq.home.v1"]); } catch (e) {}
    var doc = read();
    var haveC = {}, haveB = {}, haveE = {};
    doc.categories.forEach(function (c) { haveC[c.id] = true; });
    doc.bills.forEach(function (b) { haveB[b.id] = true; });
    doc.entries.forEach(function (e) { haveE[e.id] = true; });
    var addC = 0, addB = 0, addE = 0;
    (p.categories || []).forEach(function (c) { if (!haveC[c.id]) { doc.categories.push(c); haveC[c.id] = true; addC++; } });
    (p.bills || []).forEach(function (b) { if (!haveB[b.id]) { doc.bills.push(b); haveB[b.id] = true; addB++; } });
    (p.entries || []).forEach(function (e) { if (!haveE[e.id]) { doc.entries.push(e); haveE[e.id] = true; addE++; } });
    save(doc);
    return { ok: true, addCategories: addC, addBills: addB, addEntries: addE, total: addC + addB + addE };
  }

  /* أول تشغيل: تصنيفات وفواتير افتراضية عشان يبدأ من مكان جاهز */
  function seedIfEmpty() {
    var doc = read();
    var changed = false;
    if (!doc.categories.length) { doc.categories = DEFAULT_CATEGORIES.map(function (c) { return { id: c.id, name: c.name, budget: c.budget }; }); changed = true; }
    if (!doc.bills.length) { doc.bills = defaultBills().map(normBill).filter(Boolean); changed = true; }
    if (!doc.incomeCategories.length) { doc.incomeCategories = DEFAULT_INCOME.map(function (c) { return { id: c.id, name: c.name, plan: c.plan }; }); changed = true; }
    if (changed) save(doc);
    return changed;
  }

  var api = {
    VERSION: VERSION, BILL_KINDS: BILL_KINDS, REPEATS: REPEATS, DEFAULT_CATEGORIES: DEFAULT_CATEGORIES, DEFAULT_INCOME: DEFAULT_INCOME,
    incomeCategories: incomeCategories, incomeCategoryById: incomeCategoryById, addIncomeCategory: addIncomeCategory, updateIncomeCategory: updateIncomeCategory,
    removeIncomeCategory: removeIncomeCategory, restoreIncomeCategory: restoreIncomeCategory, restoreDefaultIncomeCategories: restoreDefaultIncomeCategories,
    setPlan: setPlan, budgetSummary: budgetSummary, seriesBack: seriesBack,
    dateKey: dateKey, parseKey: parseKey, isKey: isKey, monthKey: monthKey, isMonthKey: isMonthKey, monthOf: monthOf,
    categories: categories, categoryById: categoryById, addCategory: addCategory, updateCategory: updateCategory, removeCategory: removeCategory, restoreCategory: restoreCategory, restoreDefaultCategories: restoreDefaultCategories,
    bills: bills, billById: billById, addBill: addBill, updateBill: updateBill, removeBill: removeBill, restoreBill: restoreBill, restoreDefaultBills: restoreDefaultBills,
    cycleOf: cycleOf, billStatus: billStatus, billsStatus: billsStatus, payBill: payBill, unpayBill: unpayBill,
    entries: entries, addEntry: addEntry, removeEntry: removeEntry, restoreEntry: restoreEntry,
    monthStats: monthStats,
    payload: payload, fileName: fileName, parseImport: parseImport, previewImport: previewImport, applyImport: applyImport,
    seedIfEmpty: seedIfEmpty
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqHome = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
