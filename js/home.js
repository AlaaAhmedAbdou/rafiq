/* رفيق — واجهة «البيت ومصروفاته» */
(function () {
  "use strict";

  var S = window.RafiqStore;
  var H = window.RafiqHome;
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

  var state = { month: H.monthKey(new Date()), entryKind: "out", editBill: null, importPayload: null };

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
      (ms.billsLate ? " · " + num(ms.billsLate) + " فاتورة متأخرة" : "");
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

  function renderBudgets() {
    var card = $("homeBudgets");
    card.textContent = "";
    var head = el("div", "card-head");
    head.appendChild(el("h2", null, "ميزانية الشهر"));
    var ms = H.monthStats(state.month, new Date());
    var withBudget = ms.categories.filter(function (c) { return c.budget > 0; });
    head.appendChild(el("span", "count", withBudget.length ? num(withBudget.length) + " تصنيف" : "من غير ميزانية"));
    card.appendChild(head);

    if (!withBudget.length) {
      card.appendChild(el("p", "hint", "لسه مفيش ميزانية محددة. من «إعدادات البيت» تقدر تحط مبلغ شهري لكل تصنيف، وهنا هيظهر فاضل كام في كل واحد."));
    } else {
      var ul = el("ul", "home-budgets");
      withBudget.forEach(function (c) {
        var li = el("li", "home-budget");
        var top = el("div", "home-budget-top");
        top.appendChild(el("b", null, c.name));
        top.appendChild(el("span", "home-budget-num", num(c.spent) + " من " + num(c.budget)));
        li.appendChild(top);
        var bar = el("div", "home-bar");
        var fill = el("i", "home-bar-fill" + (c.over ? " over" : ""));
        fill.style.width = Math.max(2, c.pct) + "%";
        bar.appendChild(fill);
        li.appendChild(bar);
        li.appendChild(el("small", "home-budget-left", c.over ? "زيادة " + money(c.over) : "فاضل " + money(c.left)));
        ul.appendChild(li);
      });
      card.appendChild(ul);
    }

    var others = ms.categories.filter(function (c) { return !c.budget && c.spent > 0; });
    if (others.length) {
      card.appendChild(el("p", "hint", "من غير ميزانية: " + others.map(function (c) { return c.name + " " + num(c.spent); }).join(" · ")));
    }

    var row = el("div", "two");
    row.appendChild(btn("سجّل مصروف", "home-add-out", null, "btn primary"));
    row.appendChild(btn("سجّل دخل", "home-add-in", null, "btn"));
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
      var cat = H.categoryById(e.category);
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
  function fillCategories(sel, value) {
    sel.textContent = "";
    H.categories().forEach(function (c) {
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
    fillCategories($("heCategory"), state.entryKind === "in" ? "c-other" : "c-food");
    Array.prototype.forEach.call(document.querySelectorAll("#heKinds [data-kind]"), function (b) {
      var on = b.dataset.kind === state.entryKind;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    $("heKindNote").textContent = state.entryKind === "in" ? "الدخل مش بيدخل ميزانية تصنيف، بس بيظهر في ملخّص الشهر." : "المصروف بيتخصم من ميزانية التصنيف في الشهر اللي تاريخه فيه.";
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

    if ($("homeBody")) {
      $("homeBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        var act = b.dataset.act;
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
        if (t.dataset.act === "home-cat-budget") {
          var c2 = H.updateCategory(t.dataset.cat, { budget: Number(t.value) || 0 });
          if (c2) { refresh(); toast(c2.name + ": ميزانية " + money(c2.budget)); }
          return;
        }
      });
      $("homeSettingsBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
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
