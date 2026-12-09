/* رفيق — واجهة «الأهل وصلة الرحم» */
(function () {
  "use strict";

  var S = window.RafiqStore;
  var F = window.RafiqFamily;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };

  var AR = new Intl.NumberFormat("ar-EG", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  function num(v) { return AR.format(v); }
  function toast(t, a, fn, ms) { if (UI.toast) UI.toast(t, a, fn, ms); }
  function showSheet(id) { if (UI.showSheet) UI.showSheet(id); }
  function hideSheets() { if (UI.hideSheets) UI.hideSheets(); }

  var ARD = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long" });
  var ARW = new Intl.DateTimeFormat("ar-EG", { weekday: "long", day: "numeric", month: "long" });
  function dayLabel(key) { try { return ARD.format(F.parseKey(key)); } catch (e) { return key; } }
  function fullLabel(key) { try { return ARW.format(F.parseKey(key)); } catch (e) { return key; } }
  function dayWord(v) {
    var x = Math.abs(Number(v) || 0);
    if (x === 1) return "يوم";
    if (x === 2) return "يومين";
    if (x >= 3 && x <= 10) return "أيام";
    return "يوم";
  }
  var MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

  var STATE_LABEL = { late: "بقاله فترة", soon: "قريب", ok: "مطمن", none: "لسه مفيش تواصل", off: "من غير تذكير" };

  var state = { editPerson: null, logPerson: null, logKind: "visit", importPayload: null, histPerson: null };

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
  function relLabel(p) { return F.RELATIONS[p.relation] || "غير كده"; }

  /* ---------- الشاشة ---------- */
  function refresh() {
    if (!$("famBody")) return;
    renderSummary();
    renderDue();
    renderOcc();
    renderHist();
    renderList();
  }

  function renderSummary() {
    var box = $("famSummary");
    if (!box) return;
    box.textContent = "";
    var s = F.summary(new Date());
    box.appendChild(statBox("محتاج تواصل", num(s.late)));
    box.appendChild(statBox("قريب", num(s.soon)));
    box.appendChild(statBox("الأقارب", num(s.total)));
    var line = $("famSumLine");
    if (line) {
      line.textContent = s.total
        ? "التذكير بيمشي على المدة اللي تحددها لكل قريب · " + num(s.ok) + " مطمن · " + num(s.none) + " لسه مفيش تواصل مسجل"
        : "لسه مفيش أقارب مسجلين. من «أضف قريب» تبدأ.";
    }
  }

  function contactBits(p, st) {
    var bits = [relLabel(p)];
    if (st.last) bits.push("آخر تواصل " + dayLabel(st.last));
    else bits.push("مفيش تواصل مسجل");
    if (p.cadence) {
      var cad = F.CADENCES.filter(function (c) { return c.days === p.cadence; })[0];
      if (cad) bits.push(cad.label);
    }
    if (st.state === "late") bits.push("بقاله " + num(st.over) + " " + dayWord(st.over) + " من غير تواصل");
    else if (st.state === "soon") bits.push("فاضل " + num(st.left) + " " + dayWord(st.left));
    else if (st.state === "ok") bits.push("فاضل " + num(st.left) + " " + dayWord(st.left));
    else if (st.state === "none" && p.cadence) bits.push("سجّل أول زيارة أو مكالمة");
    return bits;
  }

  function personRow(r, withState) {
    var p = r.person, st = r.status;
    var li = el("li", "home-row");
    var main = el("span", "home-row-main");
    var top = el("span", "home-row-top");
    top.appendChild(el("b", null, p.name));
    if (withState) top.appendChild(el("span", "home-chip " + (st.state === "late" ? "ok" : st.state), STATE_LABEL[st.state]));
    main.appendChild(top);
    main.appendChild(el("small", null, contactBits(p, st).join(" · ")));
    if (p.phone) {
      var line = el("span", "fam-phone");
      line.appendChild(el("small", "fam-phone-label", "اتصال"));
      var a = document.createElement("a");
      a.className = "fam-call";
      a.href = "tel:" + p.phone.replace(/[^\d+]/g, "");
      a.textContent = p.phone;
      line.appendChild(a);
      main.appendChild(line);
    }
    if (p.note) main.appendChild(el("small", "fam-note", p.note));
    li.appendChild(main);
    var ops = el("span", "home-row-ops");
    ops.appendChild(btn("زيارة", "fam-visit", { person: p.id }, "mini"));
    ops.appendChild(btn("مكالمة", "fam-call-log", { person: p.id }, "mini"));
    ops.appendChild(btn("سجل", "fam-hist", { person: p.id }, "mini"));
    ops.appendChild(btn("تعديل", "fam-edit", { person: p.id }, "mini"));
    li.appendChild(ops);
    return li;
  }

  function renderDue() {
    var card = $("famDue");
    if (!card) return;
    card.textContent = "";
    var head = el("div", "card-head");
    head.appendChild(el("h2", null, "محتاج تواصل"));
    var rows = F.peopleStatus(new Date()).filter(function (r) {
      return r.status.state === "late" || r.status.state === "soon" || r.status.state === "none";
    });
    head.appendChild(el("span", "count", rows.length ? num(rows.length) + " قريب" : "كله متظبط"));
    card.appendChild(head);

    if (!rows.length) {
      card.appendChild(el("p", "hint", F.people().length
        ? "مفيش حد فات عليه دلوقتي. أول ما يقرب ميعاد حد هيظهر هنا."
        : "أضف أقاربك الأول، وبعدين رفيق يفكّرك مين محتاج تواصل."));
      return;
    }
    var ul = el("ul", "home-list");
    rows.forEach(function (r) { ul.appendChild(personRow(r, true)); });
    card.appendChild(ul);
  }

  function renderOcc() {
    var card = $("famOcc");
    if (!card) return;
    card.textContent = "";
    var head = el("div", "card-head");
    head.appendChild(el("h2", null, "مناسبات جاية"));
    var list = F.upcoming(60, new Date());
    head.appendChild(el("span", "count", list.length ? num(list.length) + " في ٦٠ يوم" : "مفيش"));
    card.appendChild(head);

    if (!list.length) {
      card.appendChild(el("p", "hint", "من «تعديل» على أي قريب تكتب عيد ميلاده أو ذكرى، وهتظهر هنا وفي التقويم."));
      return;
    }
    var ul = el("ul", "home-list");
    list.slice(0, 20).forEach(function (o) {
      var li = el("li", "home-row");
      var main = el("span", "home-row-main");
      var top = el("span", "home-row-top");
      top.appendChild(el("b", null, o.kind === "birthday" ? "عيد ميلاد " + o.personName : "ذكرى " + o.personName));
      top.appendChild(el("span", "home-chip " + (o.inDays === 0 ? "soon" : "ok"), o.inDays === 0 ? "النهاردة" : "بعد " + num(o.inDays) + " " + dayWord(o.inDays)));
      main.appendChild(top);
      var bits = [fullLabel(o.date)];
      if (o.age) bits.push(o.kind === "birthday" ? "يكمل " + num(o.age) + " سنة" : num(o.age) + " سنة جواز");
      if (o.relation) bits.push(o.relation);
      main.appendChild(el("small", null, bits.join(" · ")));
      li.appendChild(main);
      ul.appendChild(li);
    });
    card.appendChild(ul);
    card.appendChild(el("p", "hint", "المناسبات بتظهر في التقويم كمان للعرض بس، ومش بتنزل مع ملف التقويم."));
  }

  /* ---------- سجل التواصل ---------- */
  function kindLabel(k) { return k === "call" ? "مكالمة" : "زيارة"; }

  function logRow(e, withName) {
    var p = F.personById(e.personId);
    var li = el("li", "home-row");
    var main = el("span", "home-row-main");
    var top = el("span", "home-row-top");
    top.appendChild(el("b", null, withName && p ? kindLabel(e.kind) + " · " + p.name : kindLabel(e.kind)));
    top.appendChild(el("span", "home-chip ok", dayLabel(e.date)));
    main.appendChild(top);
    var bits = [];
    if (withName && p) bits.push(relLabel(p));
    if (e.note) bits.push(e.note);
    if (bits.length) main.appendChild(el("small", null, bits.join(" · ")));
    li.appendChild(main);
    var ops = el("span", "home-row-ops");
    ops.appendChild(btn("✕", "fam-log-del", { entry: e.id }, "task-del"));
    li.appendChild(ops);
    return li;
  }

  function renderHist() {
    var card = $("famHist");
    if (!card) return;
    card.textContent = "";
    var head = el("div", "card-head");
    head.appendChild(el("h2", null, "آخر تواصل"));
    var all = F.log();
    head.appendChild(el("span", "count", all.length ? num(all.length) + " سجل" : "فاضي"));
    card.appendChild(head);

    if (!all.length) {
      card.appendChild(el("p", "hint", "كل زيارة أو مكالمة بتتسجل هنا، وتقدر تمسح أي واحدة غلط."));
      return;
    }
    var ul = el("ul", "home-list");
    all.slice(0, 6).forEach(function (e) { ul.appendChild(logRow(e, true)); });
    card.appendChild(ul);
    if (all.length > 6) {
      card.appendChild(btn("كل السجل", "fam-hist-all", null, "mini"));
    }
  }

  function openHistory(personId) {
    state.histPerson = personId || null;
    var p = personId ? F.personById(personId) : null;
    $("famHistTitle").textContent = p ? "سجل " + p.name : "سجل التواصل";
    var body = $("famHistBody");
    body.textContent = "";
    var rows = F.log(personId || null);
    if (!rows.length) {
      body.appendChild(el("p", "empty", p ? "لسه مفيش تواصل مسجل مع " + p.name + "." : "لسه مفيش سجل."));
    } else {
      var ul = el("ul", "home-list");
      rows.forEach(function (e) { ul.appendChild(logRow(e, !personId)); });
      body.appendChild(ul);
      body.appendChild(el("p", "hint", "مسح أي سجل بيرجّع حالة القريب زي ما كانت، وتقدر ترجّعه بالتراجع."));
    }
    if (p) body.appendChild(btn("سجّل تواصل جديد", "fam-hist-new", { person: p.id }, "btn primary wide"));
    showSheet("sheetFamHist");
  }

  function renderList() {
    var card = $("famList");
    if (!card) return;
    card.textContent = "";
    var head = el("div", "card-head");
    head.appendChild(el("h2", null, "الأقارب"));
    head.appendChild(el("span", "count", num(F.people().length) + " قريب"));
    card.appendChild(head);

    var all = F.peopleStatus(new Date()).slice().sort(function (a, b) {
      return String(a.person.name).localeCompare(String(b.person.name));
    });
    if (!all.length) {
      card.appendChild(el("p", "empty", "لسه مفيش أقارب. اضغط «أضف قريب» واكتب الاسم وصلتك بيه."));
    } else {
      var ul = el("ul", "home-list");
      all.forEach(function (r) { ul.appendChild(personRow(r, true)); });
      card.appendChild(ul);
    }
    card.appendChild(btn("أضف قريب", "fam-add", null, "btn primary wide"));
  }

  /* ---------- نموذج القريب ---------- */
  function fillRelations(sel, value) {
    sel.textContent = "";
    Object.keys(F.RELATIONS).forEach(function (k) {
      var o = document.createElement("option");
      o.value = k;
      o.textContent = F.RELATIONS[k];
      sel.appendChild(o);
    });
    sel.value = value || "other";
  }
  function fillCadences(sel, value) {
    sel.textContent = "";
    F.CADENCES.forEach(function (c) {
      var o = document.createElement("option");
      o.value = String(c.days);
      o.textContent = c.label;
      sel.appendChild(o);
    });
    sel.value = String(value || 0);
  }
  function fillMonths(sel, value) {
    sel.textContent = "";
    var none = document.createElement("option");
    none.value = "0";
    none.textContent = "من غير";
    sel.appendChild(none);
    MONTHS.forEach(function (m, i) {
      var o = document.createElement("option");
      o.value = String(i + 1);
      o.textContent = m;
      sel.appendChild(o);
    });
    sel.value = String(value || 0);
  }
  function fillDays(sel, value) {
    sel.textContent = "";
    for (var i = 1; i <= 31; i++) {
      var o = document.createElement("option");
      o.value = String(i);
      o.textContent = String(i).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[Number(d)]; });
      sel.appendChild(o);
    }
    sel.value = String(value || 1);
  }

  function openPerson(id) {
    var p = id ? F.personById(id) : null;
    state.editPerson = p;
    $("famPersonTitle").textContent = p ? "تعديل بيانات " + p.name : "قريب جديد";
    $("fpName").value = p ? p.name : "";
    fillRelations($("fpRelation"), p ? p.relation : "other");
    $("fpPhone").value = p ? p.phone : "";
    $("fpNote").value = p ? p.note : "";
    fillCadences($("fpCadence"), p ? p.cadence : F.defaultCadence());
    fillMonths($("fpBirthM"), p ? p.birth.m : 0);
    fillDays($("fpBirthD"), p && p.birth.d ? p.birth.d : 1);
    $("fpBirthY").value = p && p.birth.y ? String(p.birth.y) : "";
    fillMonths($("fpAnnivM"), p ? p.anniv.m : 0);
    fillDays($("fpAnnivD"), p && p.anniv.d ? p.anniv.d : 1);
    $("fpAnnivY").value = p && p.anniv.y ? String(p.anniv.y) : "";
    $("fpDelete").hidden = !p;
    showSheet("sheetFamPerson");
    setTimeout(function () { try { $("fpName").focus(); } catch (e) { /* مش مشكلة */ } }, 260);
  }

  function md(prefix) {
    var m = Number($(prefix + "M").value) || 0;
    if (!m) return { m: 0, d: 0, y: 0 };
    return { m: m, d: Number($(prefix + "D").value) || 1, y: Number($(prefix + "Y").value) || 0 };
  }

  function savePerson() {
    var data = {
      name: $("fpName").value,
      relation: $("fpRelation").value,
      phone: $("fpPhone").value,
      note: $("fpNote").value,
      cadence: Number($("fpCadence").value) || 0,
      birth: md("fpBirth"),
      anniv: md("fpAnniv")
    };
    if (!String(data.name).trim()) { toast("اكتب اسم القريب."); return; }
    var made = state.editPerson ? F.updatePerson(state.editPerson.id, data) : F.addPerson(data);
    if (!made) { toast("ما اتسجلش. راجع البيانات."); return; }
    state.editPerson = null;
    hideSheets();
    refresh();
    if (window.RafiqCalUI && window.RafiqCalUI.refresh) window.RafiqCalUI.refresh();
    toast("اتحفظ: " + made.name);
  }

  /* ---------- تسجيل زيارة أو مكالمة ---------- */
  function openLog(personId, kind) {
    var p = F.personById(personId);
    if (!p) return;
    state.logPerson = p;
    state.logKind = kind === "call" ? "call" : "visit";
    $("famLogTitle").textContent = (state.logKind === "call" ? "سجل مكالمة مع " : "سجل زيارة لـ ") + p.name;
    $("flDate").value = F.dateKey(new Date());
    $("flNote").value = "";
    Array.prototype.forEach.call(document.querySelectorAll("#flKinds [data-kind]"), function (b) {
      var on = b.dataset.kind === state.logKind;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    showSheet("sheetFamLog");
  }

  function saveLog() {
    if (!state.logPerson) return;
    var date = $("flDate").value;
    if (!F.isKey(date)) { toast("اختار التاريخ."); return; }
    var made = F.addLog(state.logPerson.id, state.logKind, date, $("flNote").value);
    if (!made) { toast("ما اتسجلش."); return; }
    var name = state.logPerson.name;
    state.logPerson = null;
    hideSheets();
    refresh();
    toast((made.kind === "call" ? "اتسجلت مكالمة مع " : "اتسجلت زيارة لـ ") + name, "تراجع", function () {
      F.removeLog(made.id);
      refresh();
    });
  }

  /* ---------- إعدادات الأهل ---------- */
  function openSettings() {
    renderSettings();
    showSheet("sheetFamSettings");
  }

  function renderSettings() {
    var body = $("famSettingsBody");
    if (!body) return;
    body.textContent = "";
    body.appendChild(el("p", "hint", "من هنا تتحكم في كل حاجة: الأقارب وصلاتهم، ومدة التذكير الافتراضية لأي قريب جديد."));

    body.appendChild(el("div", "home-sec", "التذكير الافتراضي"));
    var label = el("label", "field");
    label.appendChild(el("span", null, "أي قريب جديد يتذكّر كل قد إيه"));
    var sel = document.createElement("select");
    sel.id = "famDefaultCadence";
    fillCadences(sel, F.defaultCadence());
    sel.dataset.act = "fam-default-cadence";
    label.appendChild(sel);
    body.appendChild(label);

    body.appendChild(el("div", "home-sec", "الأقارب"));
    var ul = el("ul", "home-list");
    F.people().forEach(function (p) {
      var li = el("li", "home-row");
      var main = el("span", "home-row-main");
      main.appendChild(el("b", null, p.name));
      var bits = [relLabel(p)];
      if (p.phone) bits.push(p.phone);
      if (p.cadence) {
        var cad = F.CADENCES.filter(function (c) { return c.days === p.cadence; })[0];
        if (cad) bits.push(cad.label);
      }
      if (p.birth.m) bits.push("ميلاد " + p.birth.d + "/" + p.birth.m);
      main.appendChild(el("small", null, bits.join(" · ")));
      li.appendChild(main);
      var ops = el("span", "home-row-ops");
      ops.appendChild(btn("تعديل", "fam-edit", { person: p.id }, "mini"));
      ops.appendChild(btn("✕", "fam-del", { person: p.id }, "task-del"));
      li.appendChild(ops);
      ul.appendChild(li);
    });
    if (!F.people().length) ul.appendChild(el("li", "hint", "مفيش أقارب لسه."));
    body.appendChild(ul);
    body.appendChild(btn("أضف قريب", "fam-add", null, "btn wide"));
  }

  /* ---------- بيانات الأهل ---------- */
  function openData() {
    var body = $("famDataBody");
    if (!body) return;
    body.textContent = "";
    var pl = F.payload();
    body.appendChild(el("p", "hint", "بيانات الأهل لوحدها: " + num(pl.data.people.length) + " قريب و " + num(pl.data.log.length) + " سجل تواصل. مفيش أي حاجة عن الأولاد أو البيت."));
    var row = el("div", "two");
    var dl = btn("تنزيل", null, null, "btn primary");
    dl.onclick = function () { S.download(F.payload(), F.fileName()); toast("نزل ملف الأهل."); };
    var sh = btn("ابعت", null, null, "btn");
    sh.onclick = function () {
      S.shareOrDownload(F.payload(), F.fileName(), "رفيق — الأهل").then(function (how) {
        if (how === "downloaded") toast("المشاركة مش متاحة هنا، نزّلناه لك ملف.");
      });
    };
    row.appendChild(dl);
    row.appendChild(sh);
    body.appendChild(row);
    body.appendChild(el("p", "hint", "مفيش إرسال ولا مشاركة تلقائية: الملف بينزل أو بيتبعت لما تدوس إنت بس."));
    body.appendChild(el("p", "hint", "الاستيراد بيعرض اللي هيتضاف الأول، ومش بيمسح أي حاجة عندك."));
    showSheet("sheetFamData");
  }

  function onImportFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = F.parseImport(String(reader.result || ""));
      if (!parsed.ok) { toast(parsed.error); return; }
      var pv = F.previewImport(parsed.payload);
      if (!pv.total) { toast("كله موجود عندك بالفعل، مفيش جديد."); return; }
      state.importPayload = parsed.payload;
      var body = $("famDataBody");
      body.textContent = "";
      body.appendChild(el("p", "hint", "هيتضاف من الملف: " + num(pv.addPeople) + " قريب · " + num(pv.addLog) + " سجل تواصل."));
      var row = el("div", "two");
      var yes = btn("أضف البيانات", null, null, "btn primary");
      yes.onclick = function () {
        var res = F.applyImport(state.importPayload);
        state.importPayload = null;
        hideSheets();
        refresh();
        if (window.RafiqCalUI && window.RafiqCalUI.refresh) window.RafiqCalUI.refresh();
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

  function deleteLog(id) {
    var removed = F.removeLog(id);
    if (!removed) return;
    refresh();
    if (!$("sheetFamHist").hidden) openHistory(state.histPerson);
    toast("اتمسح من السجل", "تراجع", function () {
      F.restoreLog(removed.entry, removed.index);
      refresh();
      if (!$("sheetFamHist").hidden) openHistory(state.histPerson);
    });
  }

  /* ---------- الأحداث ---------- */
  function wire() {
    if ($("tabFamily")) $("tabFamily").addEventListener("click", function () {
      if (window.RafiqKidsUI && window.RafiqKidsUI.setTab) window.RafiqKidsUI.setTab("family");
    });
    if ($("btnFamSettings")) $("btnFamSettings").addEventListener("click", openSettings);
    if ($("btnFamData")) $("btnFamData").addEventListener("click", openData);

    if ($("famBody")) {
      $("famBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        var act = b.dataset.act;
        if (act === "fam-add") { openPerson(null); return; }
        if (act === "fam-edit") { openPerson(b.dataset.person); return; }
        if (act === "fam-visit") { openLog(b.dataset.person, "visit"); return; }
        if (act === "fam-call-log") { openLog(b.dataset.person, "call"); return; }
        if (act === "fam-hist") { openHistory(b.dataset.person); return; }
        if (act === "fam-hist-all") { openHistory(null); return; }
        if (act === "fam-log-del") { deleteLog(b.dataset.entry); return; }
      });
    }

    if ($("famHistBody")) {
      $("famHistBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        if (b.dataset.act === "fam-log-del") { deleteLog(b.dataset.entry); return; }
        if (b.dataset.act === "fam-hist-new") {
          var pid = b.dataset.person;
          hideSheets();
          setTimeout(function () { openLog(pid, "visit"); }, 260);
          return;
        }
      });
    }

    if ($("flKinds")) {
      $("flKinds").addEventListener("click", function (e) {
        var b = e.target.closest("[data-kind]");
        if (!b) return;
        openLog(state.logPerson ? state.logPerson.id : "", b.dataset.kind);
      });
    }
    if ($("flForm")) $("flForm").addEventListener("submit", function (e) { e.preventDefault(); saveLog(); });
    if ($("fpForm")) $("fpForm").addEventListener("submit", function (e) { e.preventDefault(); savePerson(); });
    if ($("fpDelete")) {
      $("fpDelete").addEventListener("click", function () {
        if (!state.editPerson) return;
        var removed = F.removePerson(state.editPerson.id);
        state.editPerson = null;
        hideSheets();
        refresh();
        if (window.RafiqCalUI && window.RafiqCalUI.refresh) window.RafiqCalUI.refresh();
        if (removed) toast("اتشال " + removed.person.name, "رجّعه", function () {
          F.restorePerson(removed.person, removed.index, removed.log);
          refresh();
          if (window.RafiqCalUI && window.RafiqCalUI.refresh) window.RafiqCalUI.refresh();
        });
      });
    }

    if ($("famSettingsBody")) {
      $("famSettingsBody").addEventListener("change", function (e) {
        if (e.target.dataset.act === "fam-default-cadence") {
          var v = F.setDefaultCadence(Number(e.target.value));
          if (v !== null) toast("التذكير الافتراضي اتظبط");
        }
      });
      $("famSettingsBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        if (b.dataset.act === "fam-add") { openPerson(null); return; }
        if (b.dataset.act === "fam-edit") { openPerson(b.dataset.person); return; }
        if (b.dataset.act === "fam-del") {
          var removed = F.removePerson(b.dataset.person);
          if (!removed) return;
          renderSettings();
          refresh();
          if (window.RafiqCalUI && window.RafiqCalUI.refresh) window.RafiqCalUI.refresh();
          toast("اتشال " + removed.person.name, "رجّعه", function () {
            F.restorePerson(removed.person, removed.index, removed.log);
            renderSettings();
            refresh();
          });
          return;
        }
      });
    }

    if ($("btnFamImport")) $("btnFamImport").addEventListener("click", function () { $("famFileInput").click(); });
    if ($("famFileInput")) {
      $("famFileInput").addEventListener("change", function (e) {
        var f = e.target.files && e.target.files[0];
        e.target.value = "";
        onImportFile(f);
      });
    }
  }

  wire();
  refresh();

  window.RafiqFamilyUI = { refresh: refresh };
})();
