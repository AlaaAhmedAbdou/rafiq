/* رفيق — واجهة «البيت ومصروفاته» */
(function () {
  "use strict";

  var S = window.RafiqStore;
  var H = window.RafiqHome;
  var D = window.RafiqDebts;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };

  var AR = new Intl.NumberFormat("ar-EG", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  function num(v) { return AR.format(v); }
  function money(v) { return num(v) + " جنيه"; }
  function toast(t, a, fn, ms) { if (UI.toast) UI.toast(t, a, fn, ms); }
  function showSheet(id) { if (UI.showSheet) UI.showSheet(id); }
  function hideSheets() { if (UI.hideSheets) UI.hideSheets(); }

  var ARMY = new Intl.DateTimeFormat("ar-EG", { month: "long", year: "numeric" });
  var ARD = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long" });
  function monthLabel(key) {
    try { return ARMY.format(H.parseKey(key + "-01")); } catch (e) { return key; }
  }
  function dayLabel(key) {
    try { return ARD.format(H.parseKey(key)); } catch (e) { return key; }
  }
  function dayWord(v) {
    var x = Math.abs(Number(v) || 0);
    if (x === 1) return "يوم";
    if (x === 2) return "يومين";
    if (x >= 3 && x <= 10) return "أيام";
    return "يوم";
  }

  var state = { month: H.monthKey(new Date()), entryKind: "out", editBill: null, importPayload: null, editDebt: null, payDebt: null };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function btn(text, act, data, cls) {
    var b = el("button", cls || "mini", text);
    b.type = "button";
    if (act) b.dataset.act = act;
    Object.keys(data || {}).forEach(function (k) { b.dataset[k] = data[k]; });
    return b;
  }

  var STATUS_LABEL = { paid: "مدفوعة", late: "متأخرة", due: "مستنية", empty: "حدّد المبلغ" };

  /* ---------- الشاشة ---------- */
  function refresh() {
    if (!$("homeBody")) return;
    renderHead();
    renderSummary();
    renderDebts();
    renderBills();
    renderBudgets();
    renderEntries();
  }

  function renderHead() {
    $("homeMonth").textContent = monthLabel(state.month);
    var isNow = state.month === H.monthKey(new Date());
    $("homeMonthNow").hidden = isNow;
  }

  function statBox(label, value, cls) {
    var box = el("div", "home-stat" + (cls ? " " + cls : ""));
    box.appendChild(el("span", "home-stat-label", label));
    box.appendChild(el("b", "home-stat-val", value));
    return box;
  }

  function renderSummary() {
    var box = $("homeSummary");
    box.textContent = "";
    var ms = H.monthStats(state.month, new Date());
    box.appendChild(statBox("دخل", num(ms.income)));
    box.appendChild(statBox("مصروف", num(ms.expense)));
    box.appendChild(statBox("فاضل", num(ms.left), ms.left < 0 ? "neg" : "pos"));
    var line = $("homeSumLine");
    if (line) line.textContent = "كل الأرقام بالجنيه · " + num(ms.count) + " حركة في الشهر · " + num(ms.billsPaid) + " فاتورة مدفوعة" +
      (ms.billsLate ? " · " + num(ms.billsLate) + " فاتورة متأخرة" : "") +
      (ms.left < 0 ? " · المصروف أكتر من الدخل بـ " + money(Math.abs(ms.left)) : "");
  }

  function renderBills() {
    var card = $("homeBills");
    card.textContent = "";
    var head = el("div", "card-head");
    head.appendChild(el("h2", null, "فواتير البيت"));
    var rows = H.billsStatus(new Date());
    var pending = rows.filter(function (r) { return r.status.state === "late" || r.status.state === "due"; }).length;
    head.appendChild(el("span", "count", pending ? num(pending) + " مستنية" : "كله متظبط"));
    card.appendChild(head);

    if (!rows.length) card.appendChild(el("p", "empty", "مفيش فواتير لسه. اضغط «أضف فاتورة»."));
    else {
      var ul = el("ul", "home-list");
      rows.forEach(function (r) {
        var li = el("li", "home-row");
        var main = el("span", "home-row-main");
        var top = el("span", "home-row-top");
        top.appendChild(el("b", null, r.bill.name));
        top.appendChild(el("span", "home-chip " + r.status.state, STATUS_LABEL[r.status.state]));
        main.appendChild(top);
        var bits = [];
        if (r.bill.amount) bits.push(money(r.bill.amount));
        else bits.push("من غير مبلغ");
        bits.push(H.BILL_KINDS[r.bill.kind] || "تاني");
        bits.push(H.REPEATS[r.bill.repeat]);
        if (r.status.state === "paid") bits.push("عن " + dayLabel(r.status.occ));
        else if (r.status.state !== "empty") bits.push("ميعادها " + dayLabel(r.status.occ));
        if (r.status.state === "late" && r.status.days > 0) bits.push("متأخرة " + num(r.status.days) + " " + dayWord(r.status.days));
        else if (r.status.state === "due" && r.status.days > 0) bits.push("باقي " + num(r.status.days) + " " + dayWord(r.status.days));
        else if (r.status.state === "due") bits.push("مستنية النهاردة");
        main.appendChild(el("small", null, bits.join(" · ")));
        li.appendChild(main);

        var ops = el("span", "home-row-ops");
        if (r.status.state !== "paid") {
          ops.appendChild(btn("دفعت", "home-pay", { bill: r.bill.id }, "mini approve"));
        } else {
          ops.appendChild(btn("تراجع", "home-unpay", { bill: r.bill.id }, "mini"));
        }
        ops.appendChild(btn("تعديل", "home-edit-bill", { bill: r.bill.id }, "mini"));
        li.appendChild(ops);
        ul.appendChild(li);
      });
      card.appendChild(ul);
    }
    card.appendChild(btn("أضف فاتورة", "home-add-bill", null, "btn wide"));
  }

  function fmtSigned(v) { return (v > 0 ? "+ " : (v < 0 ? "− " : "")) + num(Math.abs(v)); }
  function diffWord(kind, diff) {
    if (!diff) return "مطابق";
    if (kind === "in") return diff > 0 ? "أكتر " + num(diff) : "أقل " + num(Math.abs(diff));
    return diff > 0 ? "زيادة " + num(diff) : "فاضل " + num(Math.abs(diff));
  }

  /* رسمة الشهر: دخل وصرف لكل شهر من آخر ٦ شهور */
  function chartNode(months, currentKey) {
    var NS = "http://www.w3.org/2000/svg";
    var W = 320, H = 148, padT = 12, padB = 22;
    var wrap = el("div", "hm-chart");
    var legend = el("div", "hm-legend");
    var li1 = el("span", "hm-leg");
    li1.appendChild(el("i", "hm-dot in"));
    li1.appendChild(document.createTextNode("الدخل"));
    var li2 = el("span", "hm-leg");
    li2.appendChild(el("i", "hm-dot out"));
    li2.appendChild(document.createTextNode("الصرف"));
    legend.appendChild(li1);
    legend.appendChild(li2);
    wrap.appendChild(legend);

    var max = 0;
    months.forEach(function (m) { max = Math.max(max, m.income, m.expense); });
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("class", "hm-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "مخطط الدخل والصرف لآخر ٦ شهور");

    var groupW = W / (months.length || 1);
    var barW = Math.min(15, groupW / 3.2);
    var plotH = H - padT - padB;

    months.forEach(function (m, i) {
      var cx = groupW * i + groupW / 2;
      if (m.month === currentKey) {
        var bg = document.createElementNS(NS, "rect");
        bg.setAttribute("x", String(groupW * i + 2));
        bg.setAttribute("y", "2");
        bg.setAttribute("width", String(groupW - 4));
        bg.setAttribute("height", String(H - 4));
        bg.setAttribute("rx", "8");
        bg.setAttribute("class", "hm-col-on");
        svg.appendChild(bg);
      }
      var hIn = max ? Math.round((m.income / max) * plotH) : 0;
      var hEx = max ? Math.round((m.expense / max) * plotH) : 0;
      function bar(x, h, cls) {
        var r = document.createElementNS(NS, "rect");
        r.setAttribute("x", String(x));
        r.setAttribute("y", String(H - padB - Math.max(h, m.income || m.expense ? 1 : 0)));
        r.setAttribute("width", String(barW));
        r.setAttribute("height", String(Math.max(h, 1)));
        r.setAttribute("rx", "3");
        r.setAttribute("class", cls);
        svg.appendChild(r);
      }
      if (m.income > 0) bar(cx - barW - 1.5, hIn, "hm-bar-in");
      if (m.expense > 0) bar(cx + 1.5, hEx, "hm-bar-out");
      var t = document.createElementNS(NS, "text");
      t.setAttribute("x", String(cx));
      t.setAttribute("y", String(H - 6));
      t.setAttribute("text-anchor", "middle");
      t.setAttribute("class", "hm-xlab" + (m.month === currentKey ? " on" : ""));
      t.textContent = num(Number(m.month.slice(5, 7)));
      svg.appendChild(t);
    });

    var base = document.createElementNS(NS, "line");
    base.setAttribute("x1", "0");
    base.setAttribute("x2", String(W));
    base.setAttribute("y1", String(H - padB));
    base.setAttribute("y2", String(H - padB));
    base.setAttribute("class", "hm-base");
    svg.appendChild(base);

    wrap.appendChild(svg);
    var months0 = months.length ? monthLabel(months[0].month) + " — " + monthLabel(months[months.length - 1].month) : "";
    wrap.appendChild(el("small", "hm-cap", months0));
    return wrap;
  }

  function planSection(title, block, kind) {
    var sec = el("section", "hm-sec");
    var head = el("div", "hm-sec-head");
    head.appendChild(el("b", null, title));
    var tot = el("span", "hm-sec-tot");
    tot.appendChild(document.createTextNode("المخطط " + num(block.plan) + " · المحقق " + num(block.actual)));
    head.appendChild(tot);
    sec.appendChild(head);

    var hrow = el("div", "hm-head-row");
    ["البند", "المخطط", "المحقق", "الفرق"].forEach(function (t) { hrow.appendChild(el("span", null, t)); });
    sec.appendChild(hrow);

    var ul = el("ul", "hm-lines");
    block.lines.forEach(function (l) {
      var li = el("li", "hm-line");
      var name = el("span", "hm-name", l.name);
      li.appendChild(name);
      var planBtn = el("button", "hm-plan-btn" + (l.plan ? "" : " empty"), l.plan ? num(l.plan) : "حدّد");
      planBtn.type = "button";
      planBtn.dataset.act = "home-plan-edit";
      planBtn.dataset.cat = l.id;
      planBtn.setAttribute("aria-label", "مخطط " + l.name + (l.plan ? ": " + num(l.plan) : ": مش محدد"));
      li.appendChild(planBtn);
      li.appendChild(el("span", "hm-actual", l.actual ? num(l.actual) : "—"));
      var d = el("span", "hm-diff" + (l.diff ? (l.diff > 0 ? " up" : " down") : ""), l.plan || l.actual ? diffWord(kind, l.diff) : "—");
      li.appendChild(d);
      ul.appendChild(li);
    });
    sec.appendChild(ul);

    var foot = el("div", "hm-total");
    foot.appendChild(el("span", null, "الإجمالي"));
    foot.appendChild(el("span", "hm-total-plan", num(block.plan)));
    foot.appendChild(el("span", "hm-total-actual", num(block.actual)));
    foot.appendChild(el("span", "hm-diff" + (block.diff ? (block.diff > 0 ? " up" : " down") : ""), block.plan || block.actual ? diffWord(kind, block.diff) : "—"));
    sec.appendChild(foot);
    return sec;
  }

  function renderBudgets() {
    var card = $("homeBudgets");
    card.textContent = "";
    var b = H.budgetSummary(state.month, new Date());
    var head = el("div", "card-head");
    head.appendChild(el("h2", null, "ميزانية الشهر"));
    head.appendChild(el("span", "count", monthLabel(state.month)));
    card.appendChild(head);

    var stats = el("div", "home-stats");
    stats.appendChild(statBox("الدخل", num(b.income.actual)));
    stats.appendChild(statBox("الصرف", num(b.expense.actual)));
    stats.appendChild(statBox("رصيد الشهر", num(b.balance.actual), b.balance.actual < 0 ? "neg" : "pos"));
    card.appendChild(stats);
    card.appendChild(el("p", "hint", "المخطط: دخل " + num(b.income.plan) + " · صرف " + num(b.expense.plan) + " · رصيد " + num(b.balance.plan) + " جنيه"));

    card.appendChild(chartNode(b.months, state.month));
    card.appendChild(planSection("الدخل", b.income, "in"));
    card.appendChild(planSection("الصرف", b.expense, "out"));

    var bal = el("div", "hm-balance");
    bal.appendChild(el("b", null, "رصيد الشهر"));
    bal.appendChild(el("span", "hm-balance-nums", "المخطط " + num(b.balance.plan) + " · المحقق " + num(b.balance.actual) + " · الفرق " + fmtSigned(b.balance.diff)));
    card.appendChild(bal);

    var cmp = el("div", "hm-cmp");
    cmp.appendChild(el("div", "home-sec", "مقارنة بالشهور اللي فاتت"));
    var prev = b.months.filter(function (m) { return m.month !== state.month && (m.income || m.expense); }).slice(-3).reverse();
    if (!prev.length) {
      cmp.appendChild(el("p", "hint", "لسه مفيش شهور فاتت عندها أرقام."));
    } else {
      var ul = el("ul", "home-list");
      prev.forEach(function (m) {
        var li = el("li", "home-row");
        var main = el("span", "home-row-main");
        var top = el("span", "home-row-top");
        top.appendChild(el("b", null, monthLabel(m.month)));
        top.appendChild(el("span", "home-chip cat", "رصيد " + num(m.balance)));
        main.appendChild(top);
        var dIn = m.income - b.income.actual, dEx = m.expense - b.expense.actual;
        var bits = ["دخل " + num(m.income), "صرف " + num(m.expense)];
        if (m.income || b.income.actual) bits.push("الدخل " + (dIn === 0 ? "زي الشهر ده" : (dIn < 0 ? "أقل من الشهر ده بـ " + num(Math.abs(dIn)) : "أكتر من الشهر ده بـ " + num(dIn))));
        if (m.expense || b.expense.actual) bits.push("الصرف " + (dEx === 0 ? "زي الشهر ده" : (dEx < 0 ? "أقل بـ " + num(Math.abs(dEx)) : "أكتر بـ " + num(dEx))));
        main.appendChild(el("small", null, bits.join(" · ")));
        li.appendChild(main);
        ul.appendChild(li);
      });
      cmp.appendChild(ul);
    }
    card.appendChild(cmp);

    var row = el("div", "two");
    row.appendChild(btn("سجّل دخل", "home-add-in", null, "btn primary"));
    row.appendChild(btn("سجّل مصروف", "home-add-out", null, "btn"));
    card.appendChild(row);
  }

  function renderEntries() {
    var card = $("homeEntries");
    card.textContent = "";
    var head = el("div", "card-head");
    head.appendChild(el("h2", null, "آخر الحركة"));
    var list = H.entries(state.month);
    head.appendChild(el("span", "count", num(list.length) + " حركة"));
    card.appendChild(head);
    if (!list.length) { card.appendChild(el("p", "empty", "مفيش حركة في الشهر ده.")); return; }
    var ul = el("ul", "home-list");
    list.slice(0, 60).forEach(function (e) {
      var li = el("li", "home-row");
      var main = el("span", "home-row-main");
      var top = el("span", "home-row-top");
      top.appendChild(el("b", null, (e.kind === "in" ? "+ " : "− ") + money(e.amount)));
      var cat = H.categoryById(e.category) || (H.incomeCategoryById ? H.incomeCategoryById(e.category) : null);
      if (cat) top.appendChild(el("span", "home-chip cat", cat.name));
      main.appendChild(top);
      var bits = [dayLabel(e.date)];
      if (e.note) bits.unshift(e.note);
      if (e.billId) bits.push("دفعة فاتورة");
      main.appendChild(el("small", null, bits.join(" · ")));
      li.appendChild(main);
      var ops = el("span", "home-row-ops");
      ops.appendChild(btn("✕", "home-del-entry", { entry: e.id }, "task-del"));
      li.appendChild(ops);
      ul.appendChild(li);
    });
    card.appendChild(ul);
  }

  /* ---------- نموذج الحركة ---------- */
  function fillCategories(sel, value, kind) {
    sel.textContent = "";
    var src = kind === "in" ? H.incomeCategories() : H.categories();
    src.forEach(function (c) {
      var o = document.createElement("option");
      o.value = c.id;
      o.textContent = c.name;
      sel.appendChild(o);
    });
    if (value) sel.value = value;
  }

  function openEntry(kind) {
    state.entryKind = kind === "in" ? "in" : "out";
    $("homeEntryTitle").textContent = state.entryKind === "in" ? "دخل جديد" : "مصروف جديد";
    $("heAmount").value = "";
    $("heNote").value = "";
    $("heDate").value = H.dateKey(new Date());
    fillCategories($("heCategory"), state.entryKind === "in" ? "i-other" : "c-food", state.entryKind);
    Array.prototype.forEach.call(document.querySelectorAll("#heKinds [data-kind]"), function (b) {
      var on = b.dataset.kind === state.entryKind;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $("heKindNote").textContent = state.entryKind === "in" ? "الدخل بيتحسب في قسم «الدخل» ويتقارن بمخططه في الشهر اللي تاريخه فيه." : "المصروف بيتحسب في قسم «الصرف» ويتقارن بمخطط التصنيف في الشهر اللي تاريخه فيه.";
    showSheet("sheetHomeEntry");
    setTimeout(function () { try { $("heAmount").focus(); } catch (e) { /* مش مشكلة */ } }, 260);
  }

  function saveEntry() {
    var amount = Number($("heAmount").value);
    if (!amount || amount <= 0) { toast("اكتب المبلغ الأول."); return; }
    var made = H.addEntry({
      kind: state.entryKind,
      amount: amount,
      category: $("heCategory").value,
      date: $("heDate").value,
      note: $("heNote").value
    });
    if (!made) { toast("الحركة ما اتسجلتش."); return; }
    hideSheets();
    state.month = H.monthOf(made.date);
    refresh();
    toast((made.kind === "in" ? "اتسجل دخل " : "اتسجل مصروف ") + money(made.amount));
  }

  /* ---------- نموذج الفاتورة ---------- */
  function fillKinds(sel, value) {
    sel.textContent = "";
    Object.keys(H.BILL_KINDS).forEach(function (k) {
      var o = document.createElement("option");
      o.value = k;
      o.textContent = H.BILL_KINDS[k];
      sel.appendChild(o);
    });
    sel.value = value || "electric";
  }

  function openBill(id) {
    var bill = id ? H.billById(id) : null;
    state.editBill = bill;
    $("homeBillTitle").textContent = bill ? "تعديل الفاتورة" : "فاتورة جديدة";
    $("hbName").value = bill ? bill.name : "";
    fillKinds($("hbKind"), bill ? bill.kind : "electric");
    $("hbAmount").value = bill && bill.amount ? String(bill.amount) : "";
    $("hbDue").value = bill ? bill.due : H.dateKey(new Date());
    $("hbRepeat").value = bill ? bill.repeat : "monthly";
    fillCategories($("hbCategory"), bill ? bill.category : "c-bills");
    $("hbDelete").hidden = !bill;
    showSheet("sheetHomeBill");
    setTimeout(function () { try { $("hbName").focus(); } catch (e) { /* مش مشكلة */ } }, 260);
  }

  function saveBill() {
    var data = {
      name: $("hbName").value,
      kind: $("hbKind").value,
      amount: Number($("hbAmount").value) || 0,
      due: $("hbDue").value,
      repeat: $("hbRepeat").value,
      category: $("hbCategory").value
    };
    if (!String(data.name).trim()) { toast("اكتب اسم الفاتورة."); return; }
    if (!H.isKey(data.due)) { toast("اختار ميعاد الفاتورة."); return; }
    var made = state.editBill ? H.updateBill(state.editBill.id, data) : H.addBill(data);
    if (!made) { toast("الفاتورة ما اتسجلتش."); return; }
    state.editBill = null;
    hideSheets();
    refresh();
    toast("اتحفظت: " + made.name);
  }

  /* ---------- إعدادات البيت ---------- */
  function openSettings() {
    renderSettings();
    showSheet("sheetHomeSettings");
  }

  function renderSettings() {
    var body = $("homeSettingsBody");
    if (!body) return;
    body.textContent = "";
    body.appendChild(el("p", "hint", "التصنيفات والميزانيات والفواتير كلها من هنا. الميزانية شهرية، وبتنطبق على الشهر اللي انت فيه."));

    body.appendChild(el("div", "home-sec", "التصنيفات والميزانية"));
    var ul = el("ul", "home-list");
    H.categories().forEach(function (c) {
      var li = el("li", "home-row");
      var main = el("span", "home-row-main");
      var nameIn = document.createElement("input");
      nameIn.type = "text";
      nameIn.className = "home-inline-in";
      nameIn.value = c.name;
      nameIn.dataset.act = "home-cat-name";
      nameIn.dataset.cat = c.id;
      nameIn.setAttribute("aria-label", "اسم التصنيف");
      main.appendChild(nameIn);
      li.appendChild(main);
      var ops = el("span", "home-row-ops");
      var bIn = document.createElement("input");
      bIn.type = "number";
      bIn.className = "home-inline-num";
      bIn.min = "0";
      bIn.step = "50";
      bIn.value = c.budget ? String(c.budget) : "";
      bIn.placeholder = "ميزانية";
      bIn.dataset.act = "home-cat-budget";
      bIn.dataset.cat = c.id;
      bIn.setAttribute("aria-label", "ميزانية " + c.name);
      ops.appendChild(bIn);
      ops.appendChild(btn("✕", "home-cat-del", { cat: c.id }, "task-del"));
      li.appendChild(ops);
      ul.appendChild(li);
    });
    body.appendChild(ul);

    var addForm = el("form", "home-inline-form");
    addForm.id = "homeCatForm";
    addForm.autocomplete = "off";
    var nIn = document.createElement("input");
    nIn.type = "text"; nIn.id = "homeCatName"; nIn.maxLength = 40;
    nIn.placeholder = "تصنيف جديد";
    nIn.setAttribute("aria-label", "تصنيف جديد");
    addForm.appendChild(nIn);
    var bIn2 = document.createElement("input");
    bIn2.type = "number"; bIn2.id = "homeCatBudget"; bIn2.min = "0"; bIn2.step = "50";
    bIn2.placeholder = "ميزانية";
    bIn2.setAttribute("aria-label", "ميزانية التصنيف");
    addForm.appendChild(bIn2);
    var addBtn = document.createElement("button");
    addBtn.type = "submit";
    addBtn.className = "btn primary";
    addBtn.textContent = "أضف";
    addForm.appendChild(addBtn);
    body.appendChild(addForm);

    body.appendChild(el("div", "home-sec", "الدخل ومخططه"));
    var il = el("ul", "home-list");
    H.incomeCategories().forEach(function (c) {
      var li = el("li", "home-row");
      var main = el("span", "home-row-main");
      var nameIn = document.createElement("input");
      nameIn.type = "text";
      nameIn.className = "home-inline-in";
      nameIn.value = c.name;
      nameIn.dataset.act = "home-inc-name";
      nameIn.dataset.cat = c.id;
      nameIn.setAttribute("aria-label", "اسم بند الدخل");
      main.appendChild(nameIn);
      li.appendChild(main);
      var ops = el("span", "home-row-ops");
      var pIn = document.createElement("input");
      pIn.type = "number";
      pIn.className = "home-inline-num";
      pIn.min = "0";
      pIn.step = "50";
      pIn.value = c.plan ? String(c.plan) : "";
      pIn.placeholder = "مخطط";
      pIn.dataset.act = "home-inc-plan";
      pIn.dataset.cat = c.id;
      pIn.setAttribute("aria-label", "مخطط " + c.name);
      ops.appendChild(pIn);
      ops.appendChild(btn("✕", "home-inc-del", { cat: c.id }, "task-del"));
      li.appendChild(ops);
      il.appendChild(li);
    });
    body.appendChild(il);

    var incForm = el("form", "home-inline-form");
    incForm.id = "homeIncForm";
    incForm.autocomplete = "off";
    var inName = document.createElement("input");
    inName.type = "text"; inName.id = "homeIncName"; inName.maxLength = 40;
    inName.placeholder = "بند دخل جديد";
    inName.setAttribute("aria-label", "بند دخل جديد");
    incForm.appendChild(inName);
    var inPlan = document.createElement("input");
    inPlan.type = "number"; inPlan.id = "homeIncPlan"; inPlan.min = "0"; inPlan.step = "50";
    inPlan.placeholder = "مخطط";
    inPlan.setAttribute("aria-label", "مخطط بند الدخل");
    incForm.appendChild(inPlan);
    var incBtn = document.createElement("button");
    incBtn.type = "submit";
    incBtn.className = "btn primary";
    incBtn.textContent = "أضف";
    incForm.appendChild(incBtn);
    body.appendChild(incForm);

    body.appendChild(el("div", "home-sec", "الفواتير"));
    var bl = el("ul", "home-list");
    H.bills().forEach(function (b) {
      var li = el("li", "home-row");
      var main = el("span", "home-row-main");
      main.appendChild(el("b", null, b.name));
      var bits = [H.BILL_KINDS[b.kind], H.REPEATS[b.repeat], b.amount ? money(b.amount) : "من غير مبلغ"];
      main.appendChild(el("small", null, bits.join(" · ")));
      li.appendChild(main);
      var ops = el("span", "home-row-ops");
      ops.appendChild(btn("تعديل", "home-edit-bill", { bill: b.id }, "mini"));
      ops.appendChild(btn("✕", "home-bill-del", { bill: b.id }, "task-del"));
      li.appendChild(ops);
      bl.appendChild(li);
    });
    body.appendChild(bl);

    var foot = el("div", "home-foot");
    foot.appendChild(btn("رجّع القايمة الافتراضية", "home-restore-defaults", null, "btn wide"));
    foot.appendChild(el("p", "hint", "بيرجّع التصنيفات والفواتير الافتراضية الناقصة بس. أي حاجة انت عدّلتها أو ضفتها بتفضل زي ما هي."));
    body.appendChild(foot);
  }

  /* ---------- بيانات البيت ---------- */
  function openData() {
    var body = $("homeDataBody");
    body.textContent = "";
    var pl = H.payload();
    body.appendChild(el("p", "hint", "بيانات البيت لوحدها: " + num(pl.data.entries.length) + " حركة و " + num(pl.data.bills.length) + " فاتورة و " + num(pl.data.categories.length) + " تصنيف. مفيش أي حاجة عن الأولاد هنا."));
    var row = el("div", "two");
    var dl = btn("تنزيل", null, null, "btn primary");
    dl.onclick = function () { S.download(H.payload(), H.fileName()); toast("نزل ملف البيت."); };
    var sh = btn("ابعت", null, null, "btn");
    sh.onclick = function () {
      S.shareOrDownload(H.payload(), H.fileName(), "رفيق — البيت").then(function (how) {
        if (how === "downloaded") toast("المشاركة مش متاحة هنا، نزّلناه لك ملف.");
      });
    };
    row.appendChild(dl);
    row.appendChild(sh);
    body.appendChild(row);
    body.appendChild(el("p", "hint", "الاستيراد بيعرض اللي هيتضاف الأول، ومش بيمسح أي حاجة عندك."));
    showSheet("sheetHomeData");
  }

  function onImportFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = H.parseImport(String(reader.result || ""));
      if (!parsed.ok) { toast(parsed.error); return; }
      var pv = H.previewImport(parsed.payload);
      if (!pv.total) { toast("كله موجود عندك بالفعل، مفيش جديد."); return; }
      state.importPayload = parsed.payload;
      var body = $("homeDataBody");
      body.textContent = "";
      body.appendChild(el("p", "hint", "هيتضاف من الملف: " + num(pv.addCategories) + " تصنيف · " + num(pv.addBills) + " فاتورة · " + num(pv.addEntries) + " حركة."));
      var row = el("div", "two");
      var yes = btn("أضف البيانات", null, null, "btn primary");
      yes.onclick = function () {
        var res = H.applyImport(state.importPayload);
        state.importPayload = null;
        hideSheets();
        refresh();
        toast(res.total ? "اتضاف " + num(res.total) + " حاجة." : "مفيش جديد.");
      };
      var no = btn("إلغاء", null, null, "btn");
      no.onclick = function () { state.importPayload = null; hideSheets(); };
      row.appendChild(yes);
      row.appendChild(no);
      body.appendChild(row);
    };
    reader.onerror = function () { toast("مش قادر أقرأ الملف."); };
    reader.readAsText(file);
  }

  /* ---------- الأقساط والديون ---------- */
  var DEBT_STATE = { late: "مستحق", today: "النهاردة", soon: "قريب", ok: "ميعاده بعدين", none: "من غير ميعاد", closed: "خلص" };

  function debtChip(st) {
    if (st.closed) return el("span", "home-chip", "خلص");
    if (st.state === "none") return el("span", "home-chip", "من غير ميعاد");
    if (st.state === "late") return el("span", "home-chip", "مستحق");
    if (st.state === "today") return el("span", "home-chip", "النهاردة");
    if (st.state === "soon") return el("span", "home-chip", "بعد " + num(st.days) + " " + dayWord(st.days));
    return el("span", "home-chip", "بعد " + num(st.days) + " " + dayWord(st.days));
  }

  function renderDebts() {
    var card = $("homeDebts");
    if (!card) return;
    card.textContent = "";
    var sum = D.summary(new Date());
    var head = el("div", "card-head");
    head.appendChild(el("h2", null, "أقساط وديون"));
    head.appendChild(el("span", "count", sum.open ? num(sum.open) + " مفتوح" : "مفيش"));
    card.appendChild(head);

    var stats = el("div", "home-stats");
    stats.appendChild(statBox("إجمالي اللي عليه", num(sum.remaining)));
    stats.appendChild(statBox("الشهر الجاي", num(sum.nextMonth)));
    stats.appendChild(statBox("مستحق قريب", num(sum.soon)));
    card.appendChild(stats);
    card.appendChild(el("p", "hint", sum.open
      ? "الأقساط منفصلة عن مصروف الشهر: مش بتتحسب في المصروف غير لما تسجل الدفع كحركة."
      : "سجّل أي قسط أو دين: القيمة والمدفوع والقسط الشهري والميعاد، ورفيق يفكّرك قبل الميعاد بهدوء."));

    var rows = D.ordered(new Date());
    if (rows.length) {
      var ul = el("ul", "home-list");
      rows.forEach(function (r) {
        var d = r.debt, st = r.status;
        var li = el("li", "home-row");
        var main = el("span", "home-row-main");
        var top = el("span", "home-row-top");
        top.appendChild(el("b", null, d.name));
        top.appendChild(debtChip(st));
        main.appendChild(top);
        var bits = [];
        bits.push("متبقي " + money(r.remaining));
        if (d.monthly) bits.push("القسط " + money(d.monthly));
        if (d.installments) bits.push("باقي " + num(d.installments) + " قسط");
        if (d.dueDate) bits.push("ميعاده " + dayLabel(d.dueDate));
        main.appendChild(el("small", null, bits.join(" · ")));
        if (d.note) main.appendChild(el("small", "fam-note", d.note));
        li.appendChild(main);
        var ops = el("span", "home-row-ops");
        if (!st.closed) ops.appendChild(btn("دفعت قسط", "debt-pay", { debt: d.id }, "mini"));
        ops.appendChild(btn("تعديل", "debt-edit", { debt: d.id }, "mini"));
        li.appendChild(ops);
        ul.appendChild(li);
      });
      card.appendChild(ul);
    }
    card.appendChild(btn("أضف قسط أو دين", "debt-add", null, "btn wide"));
  }

  function openDebt(id) {
    var d = id ? D.byId(id) : null;
    state.editDebt = d;
    $("debtTitle").textContent = d ? "تعديل " + d.name : "قسط جديد";
    $("debtName").value = d ? d.name : "";
    $("debtTotal").value = d && d.total ? num(d.total) : "";
    $("debtPaid").value = d && d.paid ? num(d.paid) : "";
    $("debtMonthly").value = d && d.monthly ? num(d.monthly) : "";
    $("debtCount").value = d && d.installments ? num(d.installments) : "";
    $("debtDue").value = d && d.dueDate ? d.dueDate : "";
    $("debtNote").value = d ? d.note : "";
    $("debtDelete").hidden = !d;
    updateDebtLeft();
    showSheet("sheetDebt");
    setTimeout(function () { try { $("debtName").focus(); } catch (e) { /* مش مشكلة */ } }, 260);
  }

  function parseAmount(v) {
    var txt = String(v == null ? "" : v).replace(/[٠-٩]/g, function (c) { return "٠١٢٣٤٥٦٧٨٩".indexOf(c); })
      .replace(/[,\s٬]/g, "").replace(/[^0-9.]/g, "");
    var x = Number(txt);
    return Number.isFinite(x) && x > 0 ? Math.round(x * 100) / 100 : 0;
  }

  function updateDebtLeft() {
    var line = $("debtLeftLine");
    if (!line) return;
    var total = parseAmount($("debtTotal").value);
    var paid = parseAmount($("debtPaid").value);
    var left = Math.max(0, total - paid);
    line.textContent = total
      ? "المتبقي " + money(left) + " من " + money(total)
      : "المتبقي بيتحسب لوحده من القيمة الكلية ناقص المدفوع.";
  }

  function saveDebt() {
    var data = {
      name: $("debtName").value,
      total: parseAmount($("debtTotal").value),
      paid: parseAmount($("debtPaid").value),
      monthly: parseAmount($("debtMonthly").value),
      installments: parseAmount($("debtCount").value),
      dueDate: $("debtDue").value,
      note: $("debtNote").value
    };
    if (!String(data.name).trim()) { toast("اكتب اسم القسط."); return; }
    if (!data.total) { toast("اكتب القيمة الكلية."); return; }
    var made = state.editDebt ? D.update(state.editDebt.id, data) : D.add(data);
    if (!made) { toast("ما اتسجلش. راجع البيانات."); return; }
    state.editDebt = null;
    hideSheets();
    refresh();
    toast("اتحفظ: " + made.name);
  }

  function openDebtPay(id) {
    var d = D.byId(id);
    if (!d) return;
    state.payDebt = d;
    $("debtPayTitle").textContent = "دفعت قسط " + d.name;
    $("dpAmount").value = d.monthly ? num(d.monthly) : num(D.remainingOf(d));
    $("dpDate").value = D.dateKey(new Date());
    $("dpNote").value = "";
    $("dpAsEntry").checked = false;
    showSheet("sheetDebtPay");
  }

  function saveDebtPay() {
    var d = state.payDebt;
    if (!d) return;
    var amount = parseAmount($("dpAmount").value);
    if (!amount) { toast("اكتب المبلغ."); return; }
    var date = $("dpDate").value;
    if (!D.isKey(date)) { toast("اختار التاريخ."); return; }
    var asEntry = !!$("dpAsEntry").checked;
    var res = D.pay(d.id, { amount: amount, date: date, note: $("dpNote").value });
    if (!res) { toast("ما اتسجلش."); return; }
    var name = d.name;
    state.payDebt = null;
    hideSheets();
    if (asEntry) {
      var cat = debtCategory();
      H.addEntry({ kind: "out", amount: res.payment.amount, category: cat, date: date, note: "قسط " + name });
      state.month = H.monthOf(date);
    }
    refresh();
    toast("اتسجل دفع " + money(res.payment.amount) + (asEntry ? " واتحسب حركة في البيت" : " في الأقساط"), "تراجع", function () {
      D.removePayment(res.payment.id);
      refresh();
    });
  }

  /* بيدوّر على تصنيف اسمه أقساط، ولو مفيش بيستخدم «أخرى» */
  function debtCategory() {
    var cats = H.categories() || [];
    for (var i = 0; i < cats.length; i++) {
      if (/قسط|ديون|دين/.test(cats[i].name)) return cats[i].id;
    }
    for (var j = 0; j < cats.length; j++) if (cats[j].id === "c-other") return "c-other";
    return cats.length ? cats[0].id : "c-other";
  }

  /* ---------- الأحداث ---------- */
  function wire() {
    if ($("tabHome")) $("tabHome").addEventListener("click", function () {
      if (window.RafiqKidsUI && window.RafiqKidsUI.setTab) window.RafiqKidsUI.setTab("home");
    });
    if ($("btnHomeSettings")) $("btnHomeSettings").addEventListener("click", openSettings);
    if ($("btnHomeData")) $("btnHomeData").addEventListener("click", openData);
    if ($("homePrev")) $("homePrev").addEventListener("click", function () { shiftMonth(-1); });
    if ($("homeNext")) $("homeNext").addEventListener("click", function () { shiftMonth(1); });
    if ($("homeMonthNow")) $("homeMonthNow").addEventListener("click", function () { state.month = H.monthKey(new Date()); refresh(); });
    if ($("debtForm")) $("debtForm").addEventListener("submit", function (e) { e.preventDefault(); saveDebt(); });
    if ($("debtForm")) $("debtForm").addEventListener("input", function (e) {
      if (e.target && (e.target.id === "debtTotal" || e.target.id === "debtPaid")) updateDebtLeft();
    });
    if ($("debtPayForm")) $("debtPayForm").addEventListener("submit", function (e) { e.preventDefault(); saveDebtPay(); });
    if ($("debtDelete")) {
      $("debtDelete").addEventListener("click", function () {
        if (!state.editDebt) return;
        var removed = D.remove(state.editDebt.id);
        state.editDebt = null;
        hideSheets();
        refresh();
        if (removed) toast("اتشال " + removed.debt.name, "رجّعه", function () {
          D.restore(removed);
          refresh();
        });
      });
    }

    if ($("homeBody")) {
      $("homeBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        var act = b.dataset.act;
        if (act === "debt-add") { openDebt(null); return; }
        if (act === "debt-edit") { openDebt(b.dataset.debt); return; }
        if (act === "debt-pay") { openDebtPay(b.dataset.debt); return; }
        if (act === "home-add-bill") { openBill(null); return; }
        if (act === "home-edit-bill") { openBill(b.dataset.bill); return; }
        if (act === "home-add-out") { openEntry("out"); return; }
        if (act === "home-add-in") { openEntry("in"); return; }
        if (act === "home-pay") {
          var res = H.payBill(b.dataset.bill, new Date());
          if (!res) { toast("الفاتورة مش موجودة."); return; }
          if (res.error) { toast(res.error); return; }
          refresh();
          toast("اتسجلت مدفوعة: " + money(res.entry.amount), "تراجع", function () {
            H.unpayBill(res.bill.id, res.entry.id);
            refresh();
          });
          return;
        }
        if (act === "home-unpay") {
          var bill = H.billById(b.dataset.bill);
          if (!bill) return;
          var entry = null;
          H.entries().forEach(function (x) { if (x.billId === bill.id) entry = x; });
          H.unpayBill(bill.id, entry ? entry.id : null);
          refresh();
          toast("رجعت «مستنية».");
          return;
        }
        if (act === "home-del-entry") {
          var removed = H.removeEntry(b.dataset.entry);
          if (!removed) return;
          refresh();
          toast("اتشالت الحركة", "رجّعها", function () {
            H.restoreEntry(removed.entry, removed.index);
            refresh();
          });
          return;
        }
      });
    }

    if ($("homeBody")) {
      $("homeBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act=home-plan-edit]");
        if (!b) return;
        var id = b.dataset.cat;
        var cur = (H.incomeCategoryById && H.incomeCategoryById(id)) || H.categoryById(id);
        var now = cur ? (cur.plan !== undefined ? cur.plan : cur.budget) : 0;
        var inp = document.createElement("input");
        inp.type = "number";
        inp.min = "0";
        inp.step = "50";
        inp.inputMode = "numeric";
        inp.className = "hm-plan-in";
        inp.value = now ? String(now) : "";
        inp.placeholder = "المخطط";
        inp.dataset.act = "home-plan";
        inp.dataset.cat = id;
        inp.setAttribute("aria-label", "مخطط " + (cur ? cur.name : ""));
        b.replaceWith(inp);
        try { inp.focus(); inp.select(); } catch (err) { /* مش مشكلة */ }
      });
      $("homeBody").addEventListener("change", function (e) {
        var t = e.target;
        if (!t || t.dataset.act !== "home-plan") return;
        var v = Number(t.value);
        if (!v || v < 0) v = 0;
        var made = H.setPlan(t.dataset.cat, v);
        if (!made) { toast("المخطط ماحصلش."); return; }
        refresh();
        toast("مخطط " + made.name + ": " + money(made.plan !== undefined ? made.plan : made.budget));
      });
    }
    if ($("heKinds")) {
      $("heKinds").addEventListener("click", function (e) {
        var b = e.target.closest("[data-kind]");
        if (!b) return;
        openEntry(b.dataset.kind);
      });
    }
    if ($("heForm")) $("heForm").addEventListener("submit", function (e) { e.preventDefault(); saveEntry(); });
    if ($("hbForm")) $("hbForm").addEventListener("submit", function (e) { e.preventDefault(); saveBill(); });
    if ($("hbDelete")) {
      $("hbDelete").addEventListener("click", function () {
        if (!state.editBill) return;
        var removed = H.removeBill(state.editBill.id);
        state.editBill = null;
        hideSheets();
        refresh();
        if (removed) toast("اتشالت الفاتورة", "رجّعها", function () {
          H.restoreBill(removed.bill, removed.index);
          refresh();
        });
      });
    }

    if ($("homeSettingsBody")) {
      $("homeSettingsBody").addEventListener("submit", function (e) {
        if (e.target.id === "homeIncForm") {
          e.preventDefault();
          var madeInc = H.addIncomeCategory($("homeIncName").value, Number($("homeIncPlan").value) || 0);
          if (!madeInc) { toast("اكتب اسم بند الدخل."); return; }
          renderSettings();
          refresh();
          toast("اتضاف بند دخل " + madeInc.name);
          return;
        }
        if (e.target.id !== "homeCatForm") return;
        e.preventDefault();
        var made = H.addCategory($("homeCatName").value, Number($("homeCatBudget").value) || 0);
        if (!made) { toast("اكتب اسم التصنيف."); return; }
        renderSettings();
        refresh();
        toast("اتضاف تصنيف " + made.name);
      });
      $("homeSettingsBody").addEventListener("change", function (e) {
        var t = e.target;
        if (t.dataset.act === "home-cat-name") {
          var c1 = H.updateCategory(t.dataset.cat, { name: t.value });
          if (c1) { refresh(); }
          return;
        }
        if (t.dataset.act === "home-inc-name") {
          var i1 = H.updateIncomeCategory(t.dataset.cat, { name: t.value });
          if (i1) { refresh(); }
          return;
        }
        if (t.dataset.act === "home-inc-plan") {
          var i2 = H.updateIncomeCategory(t.dataset.cat, { plan: Number(t.value) || 0 });
          if (i2) { refresh(); toast(i2.name + ": مخطط " + money(i2.plan)); }
          return;
        }
        if (t.dataset.act === "home-cat-budget") {
          var c2 = H.updateCategory(t.dataset.cat, { budget: Number(t.value) || 0 });
          if (c2) { refresh(); toast(c2.name + ": ميزانية " + money(c2.budget)); }
          return;
        }
      });
      $("homeSettingsBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        if (b.dataset.act === "home-inc-del") {
          var rinc = H.removeIncomeCategory(b.dataset.cat);
          if (!rinc) return;
          renderSettings();
          refresh();
          toast("اتشال بند دخل " + rinc.category.name, "رجّعه", function () {
            H.restoreIncomeCategory(rinc.category, rinc.index);
            renderSettings();
            refresh();
          });
          return;
        }
        if (b.dataset.act === "home-cat-del") {
          var removed = H.removeCategory(b.dataset.cat);
          if (!removed) return;
          renderSettings();
          refresh();
          toast("اتشال تصنيف " + removed.category.name, "رجّعه", function () {
            H.restoreCategory(removed.category, removed.index);
            renderSettings();
            refresh();
          });
          return;
        }
        if (b.dataset.act === "home-bill-del") {
          var rb = H.removeBill(b.dataset.bill);
          if (!rb) return;
          renderSettings();
          refresh();
          toast("اتشالت " + rb.bill.name, "رجّعها", function () {
            H.restoreBill(rb.bill, rb.index);
            renderSettings();
            refresh();
          });
          return;
        }
        if (b.dataset.act === "home-edit-bill") { openBill(b.dataset.bill); return; }
        if (b.dataset.act === "home-restore-defaults") {
          var c = H.restoreDefaultCategories();
          var bb = H.restoreDefaultBills();
          renderSettings();
          refresh();
          toast("اتضاف " + num(c) + " تصنيف و " + num(bb) + " فاتورة من الافتراضي");
          return;
        }
      });
    }

    if ($("btnHomeImport")) $("btnHomeImport").addEventListener("click", function () { $("homeFileInput").click(); });
    if ($("homeFileInput")) {
      $("homeFileInput").addEventListener("change", function (e) {
        var f = e.target.files && e.target.files[0];
        e.target.value = "";
        onImportFile(f);
      });
    }
  }

  function shiftMonth(dir) {
    var d = H.parseKey(state.month + "-01");
    var next = new Date(d.getFullYear(), d.getMonth() + dir, 1);
    state.month = H.monthKey(next);
    refresh();
  }

  H.seedIfEmpty();
  wire();
  refresh();

  window.RafiqHomeUI = { refresh: refresh };
})();
