/* رفيق — الأقساط والديون (البيانات).
   مساحة مستقلة (rafiq.debts.v1) جوه قسم البيت: كل قسط/دين بقيمته ومدفوعه
   والقسط الشهري وتاريخ الاستحقاق وعدد الأقساط الباقية، وسجل مدفوعات.
   الأقساط مش بتتحسب في مصروف الشهر لحد ما تسجلها كحركة بنفسك.
   كل حاجة على التليفون: مفيش إرسال ولا مشاركة تلقائية. */
(function (root) {
  "use strict";

  var KEY = "rafiq.debts.v1";
  var VERSION = 1;
  var SOON_DAYS = 7;

  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function money(v) {
    var x = Number(v);
    if (!Number.isFinite(x) || x < 0) return 0;
    return Math.round(x * 100) / 100;
  }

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
  function daysBetween(a, b) { return Math.round((parseKey(a) - parseKey(b)) / 86400000); }
  function addMonths(key, count) {
    var d = parseKey(key);
    var day = d.getDate();
    var target = new Date(d.getFullYear(), d.getMonth() + (Number(count) || 1), 1);
    var last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(day, last));
    return dateKey(target);
  }

  /* ---------- تخزين ---------- */
  function normDebt(d) {
    if (!d || typeof d !== "object") return null;
    var name = clean(d.name, 40);
    if (!name) return null;
    var total = money(d.total);
    var paid = money(d.paid);
    if (paid > total) paid = total;
    var left = Number(d.installments);
    return {
      id: typeof d.id === "string" && d.id ? d.id.slice(0, 40) : newId("d"),
      name: name,
      total: total,
      paid: paid,
      monthly: money(d.monthly),
      dueDate: isKey(d.dueDate) ? String(d.dueDate) : "",
      installments: Number.isFinite(left) && left > 0 ? Math.round(Math.min(240, left)) : 0,
      note: clean(d.note, 160),
      createdAt: typeof d.createdAt === "string" ? d.createdAt : new Date().toISOString()
    };
  }
  function normPayment(p) {
    if (!p || typeof p !== "object") return null;
    if (!p.debtId) return null;
    var amount = money(p.amount);
    if (!amount) return null;
    return {
      id: typeof p.id === "string" && p.id ? p.id.slice(0, 40) : newId("dp"),
      debtId: String(p.debtId).slice(0, 40),
      amount: amount,
      date: isKey(p.date) ? String(p.date) : dateKey(new Date()),
      note: clean(p.note, 120)
    };
  }
  function read() {
    var doc = null;
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) doc = JSON.parse(raw);
    } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object") doc = {};
    doc.version = VERSION;
    if (!Array.isArray(doc.debts)) doc.debts = [];
    if (!Array.isArray(doc.payments)) doc.payments = [];
    doc.debts = doc.debts.map(normDebt).filter(Boolean);
    doc.payments = doc.payments.map(normPayment).filter(Boolean);
    return doc;
  }
  function save(doc) {
    try { localStorage.setItem(KEY, JSON.stringify(doc)); return true; }
    catch (e) { return false; }
  }

  /* ---------- الأقساط ---------- */
  function list() { return read().debts; }
  function byId(id) {
    var all = list();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function add(o) {
    var d = normDebt(o);
    if (!d) return null;
    var doc = read();
    doc.debts.push(d);
    if (!save(doc)) return null;
    return d;
  }
  function update(id, patch) {
    var doc = read();
    for (var i = 0; i < doc.debts.length; i++) {
      if (doc.debts[i].id !== id) continue;
      var merged = normDebt(Object.assign({}, doc.debts[i], patch || {}, { id: id }));
      if (!merged) return null;
      doc.debts[i] = merged;
      save(doc);
      return merged;
    }
    return null;
  }
  function remove(id) {
    var doc = read();
    for (var i = 0; i < doc.debts.length; i++) {
      if (doc.debts[i].id !== id) continue;
      var gone = doc.debts.splice(i, 1)[0];
      var pays = [];
      doc.payments = doc.payments.filter(function (p) {
        if (p.debtId === id) { pays.push(p); return false; }
        return true;
      });
      save(doc);
      return { debt: gone, index: i, payments: pays };
    }
    return null;
  }
  function restore(removed) {
    if (!removed || !removed.debt) return null;
    var d = normDebt(removed.debt);
    if (!d) return null;
    var doc = read();
    var at = Math.max(0, Math.min(Number(removed.index) || 0, doc.debts.length));
    doc.debts.splice(at, 0, d);
    (removed.payments || []).forEach(function (p) {
      var np = normPayment(p);
      if (np && np.debtId === d.id) doc.payments.push(np);
    });
    save(doc);
    return d;
  }

  /* ---------- المدفوعات ---------- */
  function paymentsOf(debtId) {
    return read().payments.filter(function (p) { return p.debtId === debtId; })
      .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)); });
  }
  /* بيسجل دفعة: بيزوّد المدفوع، بينقص قسط من الباقي، وبيقدّم تاريخ الاستحقاق شهر */
  function pay(debtId, opts) {
    var d = byId(debtId);
    if (!d) return null;
    var o = opts || {};
    var amount = money(o.amount != null ? o.amount : d.monthly);
    if (!amount) return null;
    var left = Math.max(0, d.total - d.paid);
    if (amount > left) amount = left;
    if (!amount) return null;
    var p = normPayment({ debtId: debtId, amount: amount, date: o.date, note: o.note });
    if (!p) return null;
    var doc = read();
    doc.payments.push(p);
    for (var i = 0; i < doc.debts.length; i++) {
      if (doc.debts[i].id !== debtId) continue;
      var cur = doc.debts[i];
      cur.paid = money(cur.paid + amount);
      if (cur.installments > 0) cur.installments -= 1;
      if (cur.dueDate) cur.dueDate = addMonths(cur.dueDate, 1);
      break;
    }
    if (!save(doc)) return null;
    return { payment: p, debt: byId(debtId) };
  }
  function removePayment(paymentId) {
    var doc = read();
    for (var i = 0; i < doc.payments.length; i++) {
      if (doc.payments[i].id !== paymentId) continue;
      var gone = doc.payments.splice(i, 1)[0];
      for (var j = 0; j < doc.debts.length; j++) {
        if (doc.debts[j].id !== gone.debtId) continue;
        var cur = doc.debts[j];
        cur.paid = money(Math.max(0, cur.paid - gone.amount));
        if (cur.dueDate) cur.dueDate = addMonths(cur.dueDate, -1);
        if (cur.installments > 0) cur.installments += 1;
        break;
      }
      save(doc);
      return gone;
    }
    return null;
  }
  function restorePayment(p) {
    var np = normPayment(p);
    if (!np) return null;
    var doc = read();
    doc.payments.push(np);
    for (var j = 0; j < doc.debts.length; j++) {
      if (doc.debts[j].id !== np.debtId) continue;
      var cur = doc.debts[j];
      cur.paid = money(Math.min(cur.total, cur.paid + np.amount));
      if (cur.dueDate) cur.dueDate = addMonths(cur.dueDate, 1);
      if (cur.installments > 0) cur.installments -= 1;
      break;
    }
    save(doc);
    return np;
  }

  /* ---------- الحالة والملخص ---------- */
  function remainingOf(d) { return money(Math.max(0, d.total - d.paid)); }
  function closedOf(d) { return remainingOf(d) <= 0; }

  function statusOf(d, today) {
    var t = today instanceof Date ? today : new Date();
    var st = { days: null, state: "none", closed: closedOf(d) };
    if (st.closed) { st.state = "closed"; return st; }
    if (!d.dueDate) { st.state = "none"; return st; }
    var days = daysBetween(d.dueDate, dateKey(t));
    st.days = days;
    if (days < 0) st.state = "late";
    else if (days === 0) st.state = "today";
    else if (days <= SOON_DAYS) st.state = "soon";
    else st.state = "ok";
    return st;
  }

  function summary(today) {
    var t = today instanceof Date ? today : new Date();
    var all = list();
    var out = { count: all.length, open: 0, closed: 0, remaining: 0, monthly: 0, soon: 0, nextMonth: 0 };
    all.forEach(function (d) {
      if (closedOf(d)) { out.closed++; return; }
      out.open++;
      out.remaining += remainingOf(d);
      out.monthly += d.monthly;
      var st = statusOf(d, t);
      if (st.state === "late" || st.state === "today" || st.state === "soon") out.soon++;
      if (d.monthly) out.nextMonth += d.monthly;
    });
    out.remaining = money(out.remaining);
    out.monthly = money(out.monthly);
    out.nextMonth = money(out.nextMonth);
    return out;
  }
  /* المفتوح الأول، وبعده اللي مستحق قريب */
  function ordered(today) {
    var t = today instanceof Date ? today : new Date();
    var order = { late: 0, today: 1, soon: 2, ok: 3, none: 4, closed: 9 };
    return list().map(function (d) {
      return { debt: d, status: statusOf(d, t), remaining: remainingOf(d) };
    }).sort(function (a, b) {
      var ra = order[a.status.state], rb = order[b.status.state];
      if (ra !== rb) return ra - rb;
      if (a.status.state === "late" && b.status.state === "late") return a.status.days - b.status.days;
      return String(a.debt.name).localeCompare(String(b.debt.name));
    });
  }

  /* ---------- التصدير والاستيراد ---------- */
  function payload() {
    var doc = read();
    return {
      app: "rafiq",
      kind: "debts",
      part: "debts",
      version: VERSION,
      exportedAt: new Date().toISOString(),
      data: { debts: doc.debts, payments: doc.payments }
    };
  }
  function fileName() {
    var d = new Date();
    return "rafiq-الأقساط-" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".json";
  }
  function parseImport(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: "الملف مش ملف JSON صالح." }; }
    if (!obj || typeof obj !== "object") return { ok: false, error: "الملف فاضي أو مش مقروء." };
    if (obj.app !== "rafiq") return { ok: false, error: "الملف ده مش من رفيق." };
    if (obj.part !== "debts") return { ok: false, error: "الملف ده مش ملف الأقساط." };
    if (Number(obj.version) > VERSION) return { ok: false, error: "الملف من نسخة أحدث من التطبيق." };
    var data = obj.data && typeof obj.data === "object" ? obj.data : {};
    var ds = (Array.isArray(data.debts) ? data.debts : []).map(normDebt).filter(Boolean).slice(0, 500);
    var ps = (Array.isArray(data.payments) ? data.payments : []).map(normPayment).filter(Boolean).slice(0, 5000);
    if (!ds.length && !ps.length) return { ok: false, error: "الملف مفيهوش أي بيانات." };
    return { ok: true, payload: { debts: ds, payments: ps } };
  }
  function previewImport(p) {
    var doc = read();
    var haveD = {}, haveP = {};
    doc.debts.forEach(function (x) { haveD[x.id] = true; });
    doc.payments.forEach(function (x) { haveP[x.id] = true; });
    var addD = 0, addP = 0;
    (p.debts || []).forEach(function (x) { if (!haveD[x.id]) addD++; });
    (p.payments || []).forEach(function (x) { if (!haveP[x.id]) addP++; });
    return { addDebts: addD, addPayments: addP, total: addD + addP };
  }
  function applyImport(p) {
    var doc = read();
    var haveD = {}, haveP = {};
    doc.debts.forEach(function (x) { haveD[x.id] = true; });
    doc.payments.forEach(function (x) { haveP[x.id] = true; });
    var addD = 0, addP = 0;
    (p.debts || []).forEach(function (x) { if (!haveD[x.id]) { doc.debts.push(x); haveD[x.id] = true; addD++; } });
    (p.payments || []).forEach(function (x) { if (!haveP[x.id] && haveD[x.debtId]) { doc.payments.push(x); haveP[x.id] = true; addP++; } });
    save(doc);
    return { ok: true, addDebts: addD, addPayments: addP, total: addD + addP };
  }

  var api = {
    VERSION: VERSION, SOON_DAYS: SOON_DAYS,
    dateKey: dateKey, parseKey: parseKey, isKey: isKey, daysBetween: daysBetween, addMonths: addMonths,
    list: list, byId: byId, add: add, update: update, remove: remove, restore: restore,
    paymentsOf: paymentsOf, pay: pay, removePayment: removePayment, restorePayment: restorePayment,
    remainingOf: remainingOf, closedOf: closedOf, statusOf: statusOf, summary: summary, ordered: ordered,
    payload: payload, fileName: fileName, parseImport: parseImport, previewImport: previewImport, applyImport: applyImport
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqDebts = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
