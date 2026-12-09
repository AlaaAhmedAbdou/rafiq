/* رفيق — واجهة «العربية» */
(function () {
  "use strict";

  var S = window.RafiqStore;
  var C = window.RafiqCar;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };

  var AR = new Intl.NumberFormat("ar-EG", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  var ARP = new Intl.NumberFormat("ar-EG", { useGrouping: false });
  function num(v) { return AR.format(v); }
  function plain(v) { return ARP.format(v); }
  /* بيقرا الأرقام عربي أو إنجليزي، وبيشيل أي فواصل */
  function digits(v) {
    var t = String(v == null ? "" : v).replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 1632); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 1776); })
      .replace(/[^0-9.]/g, "");
    var x = Number(t);
    return Number.isFinite(x) ? x : 0;
  }
  function money(v) { return num(v) + " جنيه"; }
  function kmText(v) { return num(v) + " كم"; }
  function toast(t, a, fn, ms) { if (UI.toast) UI.toast(t, a, fn, ms); }
  function showSheet(id) { if (UI.showSheet) UI.showSheet(id); }
  function hideSheets() { if (UI.hideSheets) UI.hideSheets(); }

  var ARMY = new Intl.DateTimeFormat("ar-EG", { month: "long", year: "numeric" });
  var ARD = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long" });
  function monthLabel(key) {
    try { return ARMY.format(C.parseKey(key + "-01")); } catch (e) { return key; }
  }
  function dayLabel(key) {
    try { return ARD.format(C.parseKey(key)); } catch (e) { return key; }
  }
  function dayWord(v) {
    var x = Math.abs(Number(v) || 0);
    if (x === 1) return "يوم";
    if (x === 2) return "يومين";
    if (x >= 3 && x <= 10) return "أيام";
    return "يوم";
  }

  var DUE_LABEL = { late: "متأخرة", soon: "قريبة", ok: "مستنية", empty: "حدّد الميعاد" };

  var state = { editExpense: null, editDue: null, importPayload: null };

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
  function statBox(label, value, cls) {
    var box = el("div", "home-stat" + (cls ? " " + cls : ""));
    box.appendChild(el("span", "home-stat-label", label));
    box.appendChild(el("b", "home-stat-val", value));
    return box;
  }

  /* ---------- الشاشة ---------- */
  function refresh() {
    if (!$("carBody")) return;
    renderInfo();
    renderSummary();
    renderDues();
    renderExpenses();
    renderUse();
  }

  function renderInfo() {
    var list = $("carInfo");
    if (!list) return;
    var car = C.car();
    list.textContent = "";
    var rows = [];
    if (car.name) rows.push(["الاسم", car.name]);
    if (car.model) rows.push(["الموديل", car.model]);
    if (car.year) rows.push(["السنة", plain(car.year)]);
    if (car.plate) rows.push(["اللوحة", car.plate]);
    if (!rows.length) {
      list.appendChild(el("li", "hint", "لسه مفيش بيانات للعربية. من «إعدادات العربية» اكتب الاسم والموديل والسنة واللوحة."));
    } else {
      rows.forEach(function (r) {
        var li = el("li", "home-row");
        var main = el("span", "home-row-main");
        var top = el("span", "home-row-top");
        top.appendChild(el("small", "car-fact-label", r[0]));
        top.appendChild(el("b", null, r[1]));
        main.appendChild(top);
        li.appendChild(main);
        list.appendChild(li);
      });
    }
    var odo = $("carOdo");
    if (odo && document.activeElement !== odo) odo.value = car.odo ? plain(car.odo) : "";
  }

  function renderSummary() {
    var box = $("carSummary");
    if (!box) return;
    box.textContent = "";
    var t = C.totals(new Date());
    var months = {};
    C.expenses().forEach(function (e) { if (C.yearOf(e.date) === t.yearNum) months[C.monthOf(e.date)] = true; });
    var monthCount = Object.keys(months).length || 1;
    box.appendChild(statBox("مصروف الشهر", num(t.month)));
    box.appendChild(statBox("مصروف السنة", num(t.year)));
    box.appendChild(statBox("متوسط الشهر", num(Math.round(t.year / monthCount))));
    var line = $("carSumLine");
    if (line) {
      line.textContent = "كل الأرقام بالجنيه · " + num(t.monthCount) + " حركة في الشهر · " + num(t.yearCount) + " حركة في السنة";
    }
  }

  function renderDues() {
    var card = $("carDues");
    if (!card) return;
    card.textContent = "";
    var head = el("div", "card-head");
    head.appendChild(el("h2", null, "مواعيد مستحقة"));
    var rows = C.duesStatus(new Date());
    var open = rows.filter(function (r) { return r.status.state === "late" || r.status.state === "soon"; }).length;
    head.appendChild(el("span", "count", open ? num(open) + " محتاجة نظرة" : "كله ماشي"));
    card.appendChild(head);

    if (!rows.length) {
      card.appendChild(el("p", "empty", "مفيش مواعيد. اضغط «أضف موعد» (رخصة، تأمين، صيانة، زيت)."));
    } else {
      var ul = el("ul", "home-list");
      rows.forEach(function (r) {
        var li = el("li", "home-row");
        var main = el("span", "home-row-main");
        var top = el("span", "home-row-top");
        top.appendChild(el("b", null, r.due.name));
        top.appendChild(el("span", "home-chip " + r.status.state, DUE_LABEL[r.status.state]));
        main.appendChild(top);

        var bits = [C.DUE_KINDS[r.due.kind] || "تاني"];
        var st = r.status;
        if (st.state === "empty") {
          bits.push("اكتب الميعاد أو قراية العداد من «تعديل»");
        } else {
          if (st.timeOk) {
            if (st.timeLate) bits.push("فات " + num(st.days) + " " + dayWord(st.days));
            else if (st.days === 0) bits.push("ميعادها النهاردة");
            else bits.push("فاضل " + num(st.days) + " " + dayWord(st.days));
            bits.push("ميعادها " + dayLabel(st.nextDate));
          }
          if (st.kmOk) {
            if (st.kmLate) bits.push(st.km === 0 ? "وصلت للقراية المطلوبة" : "فات " + kmText(st.km));
            else bits.push("فاضل " + kmText(st.km));
            bits.push("عند " + kmText(st.nextKm));
          }
          if (!st.timeOk && st.kmOk && !C.car().odo) bits.push("حدّث العداد فوق عشان الحساب يظبط");
        }
        main.appendChild(el("small", null, bits.join(" · ")));
        li.appendChild(main);

        var ops = el("span", "home-row-ops");
        if (st.state !== "empty") ops.appendChild(btn("تم", "car-due-done", { due: r.due.id }, "mini approve"));
        ops.appendChild(btn("تعديل", "car-edit-due", { due: r.due.id }, "mini"));
        li.appendChild(ops);
        ul.appendChild(li);
      });
      card.appendChild(ul);
    }
    card.appendChild(btn("أضف موعد", "car-add-due", null, "btn wide"));
  }

  function renderExpenses() {
    var card = $("carExpenses");
    if (!card) return;
    card.textContent = "";
    var head = el("div", "card-head");
    head.appendChild(el("h2", null, "مصاريف العربية"));
    var list = C.expenses();
    head.appendChild(el("span", "count", num(list.length) + " حركة"));
    card.appendChild(head);

    if (!list.length) {
      card.appendChild(el("p", "empty", "لسه مفيش مصاريف. أول مصروف (بنزين مثلًا) بيتسجل في ثانية."));
    } else {
      var ul = el("ul", "home-list");
      list.slice(0, 50).forEach(function (e) {
        var li = el("li", "home-row");
        var main = el("span", "home-row-main");
        var top = el("span", "home-row-top");
        top.appendChild(el("b", null, money(e.amount)));
        top.appendChild(el("span", "home-chip cat", C.kindName(e.kind)));
        main.appendChild(top);
        var bits = [dayLabel(e.date)];
        if (e.odo) bits.push(kmText(e.odo));
        if (e.liters) bits.push(num(e.liters) + " لتر");
        if (e.note) bits.push(e.note);
        main.appendChild(el("small", null, bits.join(" · ")));
        li.appendChild(main);
        var ops = el("span", "home-row-ops");
        ops.appendChild(btn("تعديل", "car-edit-expense", { expense: e.id }, "mini"));
        ops.appendChild(btn("✕", "car-del-expense", { expense: e.id }, "task-del"));
        li.appendChild(ops);
        ul.appendChild(li);
      });
      card.appendChild(ul);
    }
    card.appendChild(btn("سجّل مصروف", "car-add-expense", null, "btn primary wide"));
  }

  function renderUse() {
    var card = $("carUse");
    if (!card) return;
    card.textContent = "";
    var head = el("div", "card-head");
    head.appendChild(el("h2", null, "الاستهلاك"));
    var use = C.usage();
    head.appendChild(el("span", "count", use.ok ? kmText(use.km) + " مسجّلة" : "ناقص قرايات"));
    card.appendChild(head);

    if (!use.ok) {
      card.appendChild(el("p", "hint", "عشان أحسب لك الاستهلاك، سجّل قراية العداد مع المصروف (وعدد اللترات مع البنزين لو تحب). أول ما يبقى عندك قرايتين على الأقل، المتوسط بيظهر هنا."));
    } else {
      var ul = el("ul", "home-list");
      var add = function (label, value) {
        var li = el("li", "home-row");
        var main = el("span", "home-row-main");
        main.appendChild(el("small", null, label));
        main.appendChild(el("b", null, value));
        li.appendChild(main);
        ul.appendChild(li);
      };
      if (use.hasLiters) add("لتر لكل ١٠٠ كم", num(use.l100));
      add("تكلفة الكيلومتر", num(use.costPerKm) + " جنيه");
      add("المسافة بين أول وآخر قراية", kmText(use.km));
      card.appendChild(ul);
      card.appendChild(el("p", "hint", "المتوسط محسوب من المصاريف اللي سجلت معاها قراية عداد، من أول قراية لآخر قراية. " + num(use.readings) + " قراية مسجلة."));
    }

    var t = C.totals(new Date());
    var ids = Object.keys(t.byKind);
    if (ids.length) {
      card.appendChild(el("div", "home-sec", "مصروف سنة " + plain(t.yearNum) + " بالنوع"));
      var ul2 = el("ul", "home-list");
      ids.sort(function (a, b) { return t.byKind[b] - t.byKind[a]; }).forEach(function (id) {
        var li = el("li", "home-row");
        var main = el("span", "home-row-main");
        var top = el("span", "home-row-top");
        top.appendChild(el("b", null, C.kindName(id)));
        top.appendChild(el("span", "home-chip cat", money(t.byKind[id])));
        main.appendChild(top);
        li.appendChild(main);
        ul2.appendChild(li);
      });
      card.appendChild(ul2);
    }
  }

  /* ---------- نموذج المصروف ---------- */
  function fillKinds(sel, value) {
    sel.textContent = "";
    C.kinds().forEach(function (k) {
      var o = document.createElement("option");
      o.value = k.id;
      o.textContent = k.name;
      sel.appendChild(o);
    });
    sel.value = value && C.kindById(value) ? value : (C.kinds()[0] ? C.kinds()[0].id : "k-other");
  }

  function openExpense(id) {
    var e = id ? C.expenseById(id) : null;
    state.editExpense = e;
    $("carExpenseTitle").textContent = e ? "تعديل مصروف" : "مصروف جديد";
    fillKinds($("ceKind"), e ? e.kind : "k-fuel");
    $("ceAmount").value = e ? String(e.amount) : "";
    $("ceDate").value = e ? e.date : C.dateKey(new Date());
    $("ceOdo").value = e && e.odo ? String(e.odo) : "";
    $("ceLiters").value = e && e.liters ? String(e.liters) : "";
    $("ceNote").value = e ? e.note : "";
    $("ceDelete").hidden = !e;
    showSheet("sheetCarExpense");
    setTimeout(function () { try { $("ceAmount").focus(); } catch (err) { /* مش مشكلة */ } }, 260);
  }

  function saveExpense() {
    var amount = Number($("ceAmount").value);
    if (!amount || amount <= 0) { toast("اكتب المبلغ الأول."); return; }
    var data = {
      kind: $("ceKind").value,
      amount: amount,
      date: $("ceDate").value,
      odo: $("ceOdo").value,
      liters: $("ceLiters").value,
      note: $("ceNote").value
    };
    if (!C.isKey(data.date)) { toast("اختار تاريخ المصروف."); return; }
    var made = state.editExpense ? C.updateExpense(state.editExpense.id, data) : C.addExpense(data);
    if (!made) { toast("المصروف ما اتسجلش."); return; }
    state.editExpense = null;
    if (made.odo && made.odo > C.car().odo) C.updateCar({ odo: made.odo });
    hideSheets();
    refresh();
    toast("اتسجل: " + C.kindName(made.kind) + " " + money(made.amount));
  }

  /* ---------- نموذج الميعاد ---------- */
  function openDue(id) {
    var d = id ? C.dueById(id) : null;
    state.editDue = d;
    $("carDueTitle").textContent = d ? "تعديل الميعاد" : "موعد جديد";
    $("cdName").value = d ? d.name : "";
    $("cdKind").value = d ? d.kind : "license";
    $("cdMonths").value = d && d.everyMonths ? String(d.everyMonths) : "";
    $("cdDate").value = d && d.due ? d.due : "";
    $("cdKm").value = d && d.everyKm ? String(d.everyKm) : "";
    $("cdLast").value = d && d.lastKm ? String(d.lastKm) : "";
    $("cdDelete").hidden = !d;
    showSheet("sheetCarDue");
    setTimeout(function () { try { $("cdName").focus(); } catch (err) { /* مش مشكلة */ } }, 260);
  }

  function saveDue() {
    var data = {
      name: $("cdName").value,
      kind: $("cdKind").value,
      everyMonths: Number($("cdMonths").value) || 0,
      due: $("cdDate").value,
      everyKm: Number($("cdKm").value) || 0,
      lastKm: Number($("cdLast").value) || 0
    };
    if (!String(data.name).trim()) { toast("اكتب اسم الميعاد."); return; }
    if (!data.everyMonths && !data.everyKm) { toast("حدّد كل كام شهر أو كل كام كيلو."); return; }
    var made = state.editDue ? C.updateDue(state.editDue.id, data) : C.addDue(data);
    if (!made) { toast("الموعد ما اتسجلش."); return; }
    state.editDue = null;
    hideSheets();
    refresh();
    toast("اتحفظ: " + made.name);
  }

  /* ---------- الإعدادات ---------- */
  function openSettings() {
    renderSettings();
    showSheet("sheetCarSettings");
  }

  function renderSettings() {
    var body = $("carSettingsBody");
    if (!body) return;
    var car = C.car();
    body.textContent = "";
    body.appendChild(el("p", "hint", "من هنا تتحكم في كل حاجة: بيانات العربية، أنواع المصاريف، والمواعيد المستحقة."));

    body.appendChild(el("div", "home-sec", "بيانات العربية"));
    var fields = [
      ["carSetName", "الاسم", car.name, "text", "مثال: عربية البيت"],
      ["carSetModel", "الموديل", car.model, "text", "مثال: تويوتا كورولا"],
      ["carSetYear", "السنة", car.year ? String(car.year) : "", "number", "2015"],
      ["carSetPlate", "اللوحة", car.plate, "text", "مثال: أ ب ج ١٢٣"],
      ["carSetOdo", "عداد الكيلومترات", car.odo ? String(car.odo) : "", "number", "0"]
    ];
    fields.forEach(function (f) {
      var label = el("label", "field");
      label.appendChild(el("span", null, f[1]));
      var input = document.createElement("input");
      input.type = f[3];
      if (f[3] === "number") { input.inputMode = "numeric"; input.min = "0"; input.step = "1"; }
      input.id = f[0];
      input.value = f[2] || "";
      input.placeholder = f[4];
      input.dataset.act = "car-set";
      input.dataset.field = f[0].replace("carSet", "").toLowerCase();
      label.appendChild(input);
      body.appendChild(label);
    });

    body.appendChild(el("div", "home-sec", "أنواع المصاريف"));
    var ul = el("ul", "home-list");
    C.kinds().forEach(function (k) {
      var li = el("li", "home-row");
      var main = el("span", "home-row-main");
      var nameIn = document.createElement("input");
      nameIn.type = "text";
      nameIn.className = "home-inline-in";
      nameIn.value = k.name;
      nameIn.dataset.act = "car-kind-name";
      nameIn.dataset.kind = k.id;
      nameIn.setAttribute("aria-label", "اسم النوع");
      main.appendChild(nameIn);
      li.appendChild(main);
      var ops = el("span", "home-row-ops");
      ops.appendChild(btn("✕", "car-kind-del", { kind: k.id }, "task-del"));
      li.appendChild(ops);
      ul.appendChild(li);
    });
    body.appendChild(ul);

    var addForm = el("form", "home-inline-form");
    addForm.id = "carKindForm";
    addForm.autocomplete = "off";
    var kIn = document.createElement("input");
    kIn.type = "text";
    kIn.id = "carKindName";
    kIn.maxLength = 30;
    kIn.placeholder = "نوع جديد (مثلًا: كماليات)";
    kIn.setAttribute("aria-label", "نوع مصروف جديد");
    addForm.appendChild(kIn);
    var kBtn = document.createElement("button");
    kBtn.type = "submit";
    kBtn.className = "btn primary";
    kBtn.textContent = "أضف";
    addForm.appendChild(kBtn);
    body.appendChild(addForm);

    body.appendChild(el("div", "home-sec", "المواعيد المستحقة"));
    var dl = el("ul", "home-list");
    C.dues().forEach(function (d) {
      var li = el("li", "home-row");
      var main = el("span", "home-row-main");
      main.appendChild(el("b", null, d.name));
      var bits = [C.DUE_KINDS[d.kind] || "تاني"];
      if (d.everyMonths) bits.push("كل " + num(d.everyMonths) + " شهر");
      if (d.everyKm) bits.push("كل " + kmText(d.everyKm));
      if (d.due) bits.push("ميعادها " + dayLabel(d.due));
      if (d.lastKm) bits.push("آخر قراية " + kmText(d.lastKm));
      main.appendChild(el("small", null, bits.join(" · ")));
      li.appendChild(main);
      var ops = el("span", "home-row-ops");
      ops.appendChild(btn("تعديل", "car-edit-due", { due: d.id }, "mini"));
      ops.appendChild(btn("✕", "car-due-del", { due: d.id }, "task-del"));
      li.appendChild(ops);
      dl.appendChild(li);
    });
    body.appendChild(dl);

    var foot = el("div", "home-foot");
    foot.appendChild(btn("رجّع القايمة الافتراضية", "car-restore-defaults", null, "btn wide"));
    foot.appendChild(el("p", "hint", "بيرجّع أنواع المصاريف والمواعيد الافتراضية الناقصة بس. أي حاجة عدّلتها أو ضفتها بتفضل زي ما هي."));
    body.appendChild(foot);
  }

  /* ---------- بيانات العربية ---------- */
  function openData() {
    var body = $("carDataBody");
    if (!body) return;
    body.textContent = "";
    var pl = C.payload();
    body.appendChild(el("p", "hint", "بيانات العربية لوحدها: " + num(pl.data.expenses.length) + " مصروف و " + num(pl.data.dues.length) + " موعد. مفيش أي حاجة عن البيت أو الأولاد هنا."));
    var row = el("div", "two");
    var dl = btn("تنزيل", null, null, "btn primary");
    dl.onclick = function () { S.download(C.payload(), C.fileName()); toast("نزل ملف العربية."); };
    var sh = btn("ابعت", null, null, "btn");
    sh.onclick = function () {
      S.shareOrDownload(C.payload(), C.fileName(), "رفيق — العربية").then(function (how) {
        if (how === "downloaded") toast("المشاركة مش متاحة هنا، نزّلناه لك ملف.");
      });
    };
    row.appendChild(dl);
    row.appendChild(sh);
    body.appendChild(row);
    body.appendChild(el("p", "hint", "الاستيراد بيعرض اللي هيتضاف الأول، ومش بيمسح أي حاجة عندك."));
    showSheet("sheetCarData");
  }

  function onImportFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = C.parseImport(String(reader.result || ""));
      if (!parsed.ok) { toast(parsed.error); return; }
      var pv = C.previewImport(parsed.payload);
      if (!pv.total && !pv.carFill) { toast("كله موجود عندك بالفعل، مفيش جديد."); return; }
      state.importPayload = parsed.payload;
      var body = $("carDataBody");
      body.textContent = "";
      var txt = "هيتضاف من الملف: " + num(pv.addExpenses) + " مصروف · " + num(pv.addDues) + " موعد · " + num(pv.addKinds) + " نوع";
      if (pv.carFill) txt += " · و " + num(pv.carFill) + " خانة فاضية في بيانات العربية";
      body.appendChild(el("p", "hint", txt + "."));
      var row = el("div", "two");
      var yes = btn("أضف البيانات", null, null, "btn primary");
      yes.onclick = function () {
        var res = C.applyImport(state.importPayload);
        state.importPayload = null;
        hideSheets();
        refresh();
        toast(res.total ? "اتضاف " + num(res.total) + " حاجة." : "اتكملت بيانات العربية.");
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
    if ($("tabCar")) $("tabCar").addEventListener("click", function () {
      if (window.RafiqKidsUI && window.RafiqKidsUI.setTab) window.RafiqKidsUI.setTab("car");
    });
    if ($("btnCarSettings")) $("btnCarSettings").addEventListener("click", openSettings);
    if ($("btnCarData")) $("btnCarData").addEventListener("click", openData);

    if ($("carOdo")) {
      $("carOdo").addEventListener("change", function () {
        var v = digits(this.value);
        if (!v || v < 0) { toast("اكتب قراية العداد بالكيلومتر."); return; }
        var made = C.updateCar({ odo: v });
        if (!made) { toast("العداد ما اتسجلش."); return; }
        refresh();
        toast("العداد بقى " + kmText(made.odo));
      });
    }

    if ($("carBody")) {
      $("carBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        var act = b.dataset.act;
        if (act === "car-add-expense") { openExpense(null); return; }
        if (act === "car-edit-expense") { openExpense(b.dataset.expense); return; }
        if (act === "car-add-due") { openDue(null); return; }
        if (act === "car-edit-due") { openDue(b.dataset.due); return; }
        if (act === "car-due-done") {
          var res = C.doneDue(b.dataset.due, new Date());
          if (!res) { toast("الموعد مش موجود."); return; }
          refresh();
          toast("اتظبط: " + res.due.name, "تراجع", function () {
            C.updateDue(res.due.id, res.before);
            refresh();
          });
          return;
        }
        if (act === "car-del-expense") {
          var removed = C.removeExpense(b.dataset.expense);
          if (!removed) return;
          refresh();
          toast("اتشال المصروف", "رجّعه", function () {
            C.restoreExpense(removed.expense, removed.index);
            refresh();
          });
          return;
        }
      });
    }

    if ($("ceForm")) $("ceForm").addEventListener("submit", function (e) { e.preventDefault(); saveExpense(); });
    if ($("cdForm")) $("cdForm").addEventListener("submit", function (e) { e.preventDefault(); saveDue(); });

    if ($("ceDelete")) {
      $("ceDelete").addEventListener("click", function () {
        if (!state.editExpense) return;
        var removed = C.removeExpense(state.editExpense.id);
        state.editExpense = null;
        hideSheets();
        refresh();
        if (removed) toast("اتشال المصروف", "رجّعه", function () {
          C.restoreExpense(removed.expense, removed.index);
          refresh();
        });
      });
    }
    if ($("cdDelete")) {
      $("cdDelete").addEventListener("click", function () {
        if (!state.editDue) return;
        var removed = C.removeDue(state.editDue.id);
        state.editDue = null;
        hideSheets();
        refresh();
        if (removed) toast("اتشال " + removed.due.name, "رجّعه", function () {
          C.restoreDue(removed.due, removed.index);
          refresh();
        });
      });
    }

    if ($("carSettingsBody")) {
      $("carSettingsBody").addEventListener("submit", function (e) {
        if (e.target.id !== "carKindForm") return;
        e.preventDefault();
        var made = C.addKind($("carKindName").value);
        if (!made) { toast("اكتب اسم النوع."); return; }
        renderSettings();
        refresh();
        toast("اتضاف نوع " + made.name);
      });
      $("carSettingsBody").addEventListener("change", function (e) {
        var t = e.target;
        if (t.dataset.act === "car-set") {
          var field = t.dataset.field;
          var patch = {};
          if (field === "year" || field === "odo") patch[field] = Number(t.value) || 0;
          else patch[field] = t.value;
          var made = C.updateCar(patch);
          if (made) { refresh(); toast("اتحفظت بيانات العربية."); }
          return;
        }
        if (t.dataset.act === "car-kind-name") {
          var k = C.updateKind(t.dataset.kind, { name: t.value });
          if (k) { refresh(); toast("النوع بقى " + k.name); }
          return;
        }
      });
      $("carSettingsBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        if (b.dataset.act === "car-kind-del") {
          var removed = C.removeKind(b.dataset.kind);
          if (!removed) return;
          renderSettings();
          refresh();
          toast("اتشال نوع " + removed.kind.name, "رجّعه", function () {
            C.restoreKind(removed.kind, removed.index);
            renderSettings();
            refresh();
          });
          return;
        }
        if (b.dataset.act === "car-due-del") {
          var rd = C.removeDue(b.dataset.due);
          if (!rd) return;
          renderSettings();
          refresh();
          toast("اتشال " + rd.due.name, "رجّعه", function () {
            C.restoreDue(rd.due, rd.index);
            renderSettings();
            refresh();
          });
          return;
        }
        if (b.dataset.act === "car-edit-due") { openDue(b.dataset.due); return; }
        if (b.dataset.act === "car-restore-defaults") {
          var kk = C.restoreDefaultKinds();
          var dd = C.restoreDefaultDues();
          renderSettings();
          refresh();
          toast("اتضاف " + num(kk) + " نوع و " + num(dd) + " موعد من الافتراضي");
          return;
        }
      });
    }

    if ($("btnCarImport")) $("btnCarImport").addEventListener("click", function () { $("carFileInput").click(); });
    if ($("carFileInput")) {
      $("carFileInput").addEventListener("change", function (e) {
        var f = e.target.files && e.target.files[0];
        e.target.value = "";
        onImportFile(f);
      });
    }
  }

  C.seedIfEmpty();
  wire();
  refresh();

  window.RafiqCarUI = { refresh: refresh };
})();
