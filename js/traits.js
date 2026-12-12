/* رفيق — واجهة «السمات والموضوعات» */
(function () {
  "use strict";

  var T = window.RafiqTraits;
  var K = window.RafiqKids;
  var S = window.RafiqStore;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };

  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  function toast(t, a, fn, ms) { if (UI.toast) UI.toast(t, a, fn, ms); }
  function showSheet(id) { if (UI.showSheet) UI.showSheet(id); }
  function hideSheets() { if (UI.hideSheets) UI.hideSheets(); }

  var STATE_LABEL = { learned: "اتعلمت", training: "تحت التدريب", fresh: "لسه" };
  var state = { kidId: null, editStage: "s1", importPayload: null };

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
  function bar(pct) {
    var wrap = el("div", "home-bar");
    var fill = el("i", "home-bar-fill");
    fill.style.width = Math.max(2, Math.min(100, pct || 0)) + "%";
    wrap.appendChild(fill);
    return wrap;
  }

  /* ---------- كارت جوه شاشة الولد ---------- */
  function kidBlock(doc) {
    var st = T.stageFor(doc.id, new Date());
    var stage = T.stageById(st.id);
    var s = T.stats(doc.id, new Date());
    var wrap = el("div", "pt-block");
    var head = el("div", "pt-head");
    var top = el("div", "pt-top");
    top.appendChild(el("span", "pt-label", "السمات والموضوعات"));
    top.appendChild(el("b", "pt-bal", num(s.learned) + " من " + num(s.total)));
    head.appendChild(top);
    var sub = el("div", "pt-sub");
    sub.textContent = "مرحلة " + (stage ? stage.short : "") + " · " + num(s.training) + " تحت التدريب · " + num(s.fresh) + " لسه";
    head.appendChild(sub);
    wrap.appendChild(head);
    var actions = el("div", "pt-actions");
    var open = el("button", "pt-btn wide", "افتح السمات");
    open.type = "button";
    open.onclick = function () { openKid(doc.id); };
    actions.appendChild(open);
    wrap.appendChild(actions);
    return wrap;
  }

  function openKid(kidId) {
    state.kidId = kidId;
    render();
    showSheet("sheetTraits");
  }

  /* ---------- شاشة السمات ---------- */
  function render() {
    var body = $("traitsBody");
    var doc = K.getKid(state.kidId);
    if (!body || !doc) return;
    var sheetEl = $("sheetTraits");
    var keepTop = sheetEl ? sheetEl.scrollTop : 0;
    var openIds = {};
    [].slice.call(document.querySelectorAll("#traitsBody .tr-signs[open]")).forEach(function (d) {
      if (d.dataset.trait) openIds[d.dataset.trait] = true;
    });
    body.textContent = "";
    $("traitsTitle").textContent = "سمات " + doc.name;

    var now = new Date();
    var st = T.stageFor(doc.id, now);
    var stage = T.stageById(st.id);
    var s = T.stats(doc.id, now);
    var kidDoc = T.kidRead(doc.id);

    var box = el("div", "tr-stage");
    var birthLabel = el("label", "field");
    birthLabel.appendChild(el("span", null, "تاريخ الميلاد (اختياري)"));
    var birth = document.createElement("input");
    birth.type = "date";
    birth.id = "trBirth";
    birth.value = kidDoc.birth || "";
    birth.dataset.act = "tr-birth";
    birthLabel.appendChild(birth);
    box.appendChild(birthLabel);

    var stageLabel = el("label", "field");
    stageLabel.appendChild(el("span", null, "المرحلة العمرية"));
    var sel = document.createElement("select");
    sel.id = "trStage";
    sel.dataset.act = "tr-stage";
    var auto = document.createElement("option");
    auto.value = "";
    auto.textContent = "حسب تاريخ الميلاد";
    sel.appendChild(auto);
    T.stages().forEach(function (x) {
      var o = document.createElement("option");
      o.value = x.id;
      o.textContent = x.label;
      sel.appendChild(o);
    });
    sel.value = st.auto ? "" : st.id;
    stageLabel.appendChild(sel);
    box.appendChild(stageLabel);
    box.appendChild(el("p", "hint", kidDoc.birth
      ? "المرحلة محسوبة من تاريخ الميلاد (" + num(st.months || 0) + " شهر). تقدر تختار مرحلة تانية بإيدك في أي وقت."
      : "اكتب تاريخ الميلاد والمرحلة هتتحسب لوحدها، أو اختار المرحلة بإيدك."));
    body.appendChild(box);

    var overall = el("div", "tr-overall");
    var oTop = el("div", "tr-axis-head");
    oTop.appendChild(el("b", null, "إجمالي المرحلة · " + (stage ? stage.label : "")));
    oTop.appendChild(el("span", null, num(s.learned) + " من " + num(s.total) + " · " + num(s.pct) + "٪"));
    overall.appendChild(oTop);
    overall.appendChild(bar(s.pct));
    body.appendChild(overall);

    (stage ? stage.axes : []).forEach(function (ax) {
      var row = s.axes.filter(function (a) { return a.id === ax.id; })[0] || { learned: 0, total: 0, pct: 0, training: 0, fresh: 0 };
      var card = el("div", "tr-axis");
      var head = el("div", "tr-axis-head");
      head.appendChild(el("b", null, T.axisName(ax.id)));
      head.appendChild(el("span", null, num(row.learned) + " من " + num(row.total) + " · " + num(row.pct) + "٪"));
      card.appendChild(head);
      card.appendChild(bar(row.pct));
      var ul = el("ul", "home-list");
      ax.traits.forEach(function (tr) {
        var m = kidDoc.marks[tr.id] || "fresh";
        var li = el("li", "home-row tr-row");
        var main = el("span", "home-row-main");
        var top = el("span", "home-row-top");
        top.appendChild(el("b", null, tr.name));
        top.appendChild(el("span", "home-chip " + (m === "learned" ? "paid" : (m === "training" ? "soon" : "due")), STATE_LABEL[m]));
        main.appendChild(top);
        var marks = el("span", "tr-mark-row");
        ["learned", "training", "fresh"].forEach(function (key) {
          var b = btn(STATE_LABEL[key], "tr-mark", { trait: tr.id, state: key }, "mini" + (m === key ? " on" : ""));
          marks.appendChild(b);
        });
        main.appendChild(marks);
        if (tr.signs.length || tr.ideas.length || tr.moment) {
          var det = document.createElement("details");
          det.className = "tr-signs";
          det.dataset.trait = tr.id;
          if (openIds[tr.id]) det.open = true;
          var sum = document.createElement("summary");
          sum.textContent = "إزاي تزرعها والمواقف (" + num(tr.signs.length + tr.ideas.length) + ")";
          det.appendChild(sum);
          if (tr.signs.length) {
            det.appendChild(el("div", "tr-sec-label", "مظاهر التحقق"));
            var sul = el("ul", "tr-sign-list");
            tr.signs.forEach(function (sg) { sul.appendChild(el("li", null, sg)); });
            det.appendChild(sul);
          }
          if (tr.ideas.length) {
            det.appendChild(el("div", "tr-sec-label", "إزاي تزرعها"));
            var iul = el("ul", "tr-sign-list tr-ideas");
            tr.ideas.forEach(function (id) { iul.appendChild(el("li", null, id)); });
            det.appendChild(iul);
          }
          if (tr.moment) {
            det.appendChild(el("div", "tr-sec-label", "موقف تقدر تستغله"));
            det.appendChild(el("p", "tr-moment", tr.moment));
          }
          main.appendChild(det);
        }
        li.appendChild(main);
        ul.appendChild(li);
      });
      card.appendChild(ul);
      body.appendChild(card);
    });

    var foot = el("div", "tr-foot");
    var genBtn = el("button", "btn wide", "أفكار عامة لزرع القيم");
    genBtn.type = "button";
    genBtn.onclick = function () { openGeneral(); };
    foot.appendChild(genBtn);
    var editBtn = el("button", "btn wide", "تعديل السمات والمحتوى");
    editBtn.type = "button";
    editBtn.onclick = function () { openEdit(st.id); };
    foot.appendChild(editBtn);
    var dataBtn = el("button", "btn wide", "بيانات السمات");
    dataBtn.type = "button";
    dataBtn.onclick = openData;
    foot.appendChild(dataBtn);
    body.appendChild(foot);
    if (sheetEl) sheetEl.scrollTop = keepTop;
  }

  /* ---------- محرّر المحتوى ---------- */
  function openEdit(stageId) {
    state.editStage = stageId || T.stages()[0].id;
    renderEdit();
    showSheet("sheetTraitsEdit");
  }

  function renderEdit() {
    var body = $("traitsEditBody");
    if (!body) return;
    body.textContent = "";
    var stage = T.stageById(state.editStage);

    var pick = el("label", "field");
    pick.appendChild(el("span", null, "المرحلة"));
    var sel = document.createElement("select");
    sel.id = "trEditStage";
    sel.dataset.act = "tr-edit-stage";
    T.stages().forEach(function (x) {
      var o = document.createElement("option");
      o.value = x.id;
      o.textContent = x.label + " (" + num(x.axes.reduce(function (n, a) { return n + a.traits.length; }, 0)) + " سمة)";
      sel.appendChild(o);
    });
    sel.value = state.editStage;
    pick.appendChild(sel);
    body.appendChild(pick);
    body.appendChild(el("p", "hint", "أي تعديل هنا بيغيّر المحتوى لكل الأولاد في المرحلة دي. علامات كل ولد (اتعلمت/تحت التدريب/لسه) بتفضل زي ما هي."));

    var addForm = el("form", "tr-add");
    addForm.id = "trAddForm";
    addForm.autocomplete = "off";
    var axisSel = document.createElement("select");
    axisSel.id = "trAddAxis";
    axisSel.setAttribute("aria-label", "المحور");
    T.AXES.forEach(function (a) {
      var o = document.createElement("option");
      o.value = a.id;
      o.textContent = a.name;
      axisSel.appendChild(o);
    });
    addForm.appendChild(axisSel);
    var nameIn = document.createElement("input");
    nameIn.type = "text";
    nameIn.id = "trAddName";
    nameIn.maxLength = 80;
    nameIn.placeholder = "سمة جديدة";
    nameIn.setAttribute("aria-label", "اسم السمة");
    addForm.appendChild(nameIn);
    var addBtn = document.createElement("button");
    addBtn.type = "submit";
    addBtn.className = "btn primary";
    addBtn.textContent = "أضف";
    addForm.appendChild(addBtn);
    body.appendChild(addForm);
    var signsIn = document.createElement("textarea");
    signsIn.id = "trAddSigns";
    signsIn.rows = 2;
    signsIn.maxLength = 600;
    signsIn.placeholder = "مظاهر التحقق، كل واحد في سطر (اختياري)";
    signsIn.className = "tr-textarea";
    body.appendChild(signsIn);
    var ideasIn = document.createElement("textarea");
    ideasIn.id = "trAddIdeas";
    ideasIn.rows = 2;
    ideasIn.maxLength = 700;
    ideasIn.placeholder = "إزاي تزرعها: أفكار عملية، كل فكرة في سطر (اختياري)";
    ideasIn.className = "tr-textarea";
    body.appendChild(ideasIn);
    var kwIn = document.createElement("input");
    kwIn.type = "text";
    kwIn.id = "trAddKeywords";
    kwIn.maxLength = 160;
    kwIn.className = "home-inline-in";
    kwIn.placeholder = "كلمات مفتاحية للتسجيل السريع (مثال: صبر، استحملت، هدي)";
    body.appendChild(kwIn);
    var momentIn = document.createElement("input");
    momentIn.type = "text";
    momentIn.id = "trAddMoment";
    momentIn.maxLength = 200;
    momentIn.className = "home-inline-in";
    momentIn.placeholder = "موقف تقدر تستغله (اختياري)";
    body.appendChild(momentIn);

    (stage ? stage.axes : []).forEach(function (ax) {
      body.appendChild(el("div", "home-sec", T.axisName(ax.id)));
      var ul = el("ul", "home-list");
      ax.traits.forEach(function (tr) {
        var li = el("li", "home-row tr-edit-row");
        var main = el("span", "home-row-main");
        var nameField = document.createElement("input");
        nameField.type = "text";
        nameField.className = "home-inline-in";
        nameField.value = tr.name;
        nameField.maxLength = 80;
        nameField.dataset.act = "tr-edit-name";
        nameField.dataset.trait = tr.id;
        nameField.dataset.axis = ax.id;
        nameField.setAttribute("aria-label", "اسم السمة");
        main.appendChild(nameField);
        main.appendChild(el("span", "tr-sec-label", "مظاهر التحقق"));
        var signsField = document.createElement("textarea");
        signsField.className = "tr-textarea";
        signsField.rows = Math.max(2, Math.min(6, tr.signs.length + 1));
        signsField.value = tr.signs.join("\n");
        signsField.dataset.act = "tr-edit-signs";
        signsField.dataset.trait = tr.id;
        signsField.dataset.axis = ax.id;
        signsField.setAttribute("aria-label", "مظاهر التحقق");
        signsField.placeholder = "مظاهر التحقق، كل واحد في سطر";
        main.appendChild(signsField);

        main.appendChild(el("span", "tr-sec-label", "كلمات مفتاحية"));
        var kwField = document.createElement("input");
        kwField.type = "text";
        kwField.className = "home-inline-in";
        kwField.value = (tr.keywords || []).join("، ");
        kwField.dataset.act = "tr-edit-keywords";
        kwField.dataset.trait = tr.id;
        kwField.dataset.axis = ax.id;
        kwField.maxLength = 160;
        kwField.setAttribute("aria-label", "كلمات مفتاحية");
        kwField.placeholder = "كلمات مفتاحية (مثال: صبر، استحملت)";
        main.appendChild(kwField);

        main.appendChild(el("span", "tr-sec-label", "إزاي تزرعها"));
        var ideasField = document.createElement("textarea");
        ideasField.className = "tr-textarea";
        ideasField.rows = Math.max(2, Math.min(6, tr.ideas.length + 1));
        ideasField.value = tr.ideas.join("\n");
        ideasField.dataset.act = "tr-edit-ideas";
        ideasField.dataset.trait = tr.id;
        ideasField.dataset.axis = ax.id;
        ideasField.setAttribute("aria-label", "إزاي تزرعها");
        ideasField.placeholder = "أفكار عملية، كل فكرة في سطر";
        main.appendChild(ideasField);

        main.appendChild(el("span", "tr-sec-label", "موقف تقدر تستغله"));
        var momentField = document.createElement("input");
        momentField.type = "text";
        momentField.className = "home-inline-in";
        momentField.value = tr.moment || "";
        momentField.maxLength = 200;
        momentField.dataset.act = "tr-edit-moment";
        momentField.dataset.trait = tr.id;
        momentField.dataset.axis = ax.id;
        momentField.setAttribute("aria-label", "موقف تقدر تستغله");
        momentField.placeholder = "موقف يومي طبيعي: وقت العربية، السفرة، قبل النوم";
        main.appendChild(momentField);
        li.appendChild(main);
        var ops = el("span", "home-row-ops");
        ops.appendChild(btn("✕", "tr-del", { trait: tr.id, axis: ax.id }, "task-del"));
        li.appendChild(ops);
        ul.appendChild(li);
      });
      if (!ax.traits.length) ul.appendChild(el("li", "hint", "مفيش سمات في المحور ده."));
      body.appendChild(ul);
    });

    var foot = el("div", "home-foot");
    var restore = el("button", "btn wide", "رجّع المحتوى الأصلي الناقص");
    restore.type = "button";
    restore.onclick = function () {
      var added = T.restoreDefaults();
      renderEdit();
      if (state.kidId) render();
      toast(added ? "اتضاف " + num(added) + " سمة من الأصل" : "مفيش حاجة ناقصة");
    };
    foot.appendChild(restore);
    foot.appendChild(el("p", "hint", "بيرجّع السمات الأصلية الناقصة بس. أي سمة عدّلتها أو ضفتها أو مسحتها بتفضل زي ما هي."));
    body.appendChild(foot);
  }

  /* ---------- بيانات السمات ---------- */
  function openData() {
    var doc = K.getKid(state.kidId);
    if (!doc) return;
    var body = $("traitsDataBody");
    body.textContent = "";
    var pl = T.payload(doc.id, doc.name);
    var marks = Object.keys(pl.data.marks).length;
    body.appendChild(el("p", "hint", "سمات " + doc.name + " لوحدها: " + num(marks) + " علامة محفوظة. مفيش أي حاجة عن إخوته هنا."));
    var row = el("div", "two");
    var dl = btn("تنزيل", null, null, "btn primary");
    dl.onclick = function () { S.download(T.payload(doc.id, doc.name), T.fileName(doc.name)); toast("نزل ملف السمات."); };
    var sh = btn("ابعت", null, null, "btn");
    sh.onclick = function () {
      S.shareOrDownload(T.payload(doc.id, doc.name), T.fileName(doc.name), "رفيق — سمات " + doc.name).then(function (how) {
        if (how === "downloaded") toast("المشاركة مش متاحة هنا، نزّلناه لك ملف.");
      });
    };
    row.appendChild(dl);
    row.appendChild(sh);
    body.appendChild(row);
    body.appendChild(el("p", "hint", "الاستيراد بيعرض اللي هيتضاف الأول، ومش بيمسح أي علامة عندك."));
    showSheet("sheetTraitsData");
  }

  function onImportFile(file) {
    if (!file || !state.kidId) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = T.parseImport(String(reader.result || ""));
      if (!parsed.ok) { toast(parsed.error); return; }
      var pv = T.previewImport(parsed.payload, state.kidId);
      if (!pv.total) { toast("كله موجود عندك بالفعل، مفيش جديد."); return; }
      state.importPayload = parsed.payload;
      var body = $("traitsDataBody");
      body.textContent = "";
      body.appendChild(el("p", "hint", "هيتضاف من الملف: " + num(pv.addMarks) + " علامة." + (pv.changeMarks ? " وفي " + num(pv.changeMarks) + " علامة مختلفة هتفضل زي ما هي عندك." : "")));
      var row = el("div", "two");
      var yes = btn("أضف البيانات", null, null, "btn primary");
      yes.onclick = function () {
        var res = T.applyImport(state.importPayload, state.kidId);
        state.importPayload = null;
        hideSheets();
        render();
        if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
        toast(res.addMarks ? "اتضاف " + num(res.addMarks) + " علامة." : "مفيش جديد.");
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
    if ($("traitsBody")) {
      $("traitsBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        if (b.dataset.act === "tr-mark") {
          var was = T.marksOf(state.kidId)[b.dataset.trait] || "";
          var next = was === b.dataset.state ? "" : b.dataset.state;
          T.mark(state.kidId, b.dataset.trait, next);
          render();
          if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
          return;
        }
      });
      $("traitsBody").addEventListener("change", function (e) {
        var t = e.target;
        if (t.dataset.act === "tr-birth") {
          T.setBirth(state.kidId, t.value);
          render();
          if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
          toast("اتحفظ تاريخ الميلاد");
          return;
        }
        if (t.dataset.act === "tr-stage") {
          T.setStageChoice(state.kidId, t.value || null);
          render();
          if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
          toast("المرحلة اتظبطت");
          return;
        }
      });
    }

    if ($("traitsEditBody")) {
      $("traitsEditBody").addEventListener("change", function (e) {
        var t = e.target;
        if (t.dataset.act === "tr-edit-stage") { state.editStage = t.value; renderEdit(); return; }
        if (t.dataset.act === "tr-edit-name") {
          T.updateTrait(state.editStage, t.dataset.axis, t.dataset.trait, { name: t.value });
          if (state.kidId) render();
          return;
        }
        if (t.dataset.act === "tr-edit-signs") {
          var lines = String(t.value || "").split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
          T.updateTrait(state.editStage, t.dataset.axis, t.dataset.trait, { signs: lines });
          if (state.kidId) render();
          return;
        }
        if (t.dataset.act === "tr-edit-keywords") {
          T.updateTrait(state.editStage, t.dataset.axis, t.dataset.trait, { keywords: String(t.value || "").split(/[،,\n]/) });
          if (state.kidId) render();
          return;
        }
        if (t.dataset.act === "tr-edit-ideas") {
          var il = String(t.value || "").split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
          T.updateTrait(state.editStage, t.dataset.axis, t.dataset.trait, { ideas: il });
          if (state.kidId) render();
          return;
        }
        if (t.dataset.act === "tr-edit-moment") {
          T.updateTrait(state.editStage, t.dataset.axis, t.dataset.trait, { moment: t.value });
          if (state.kidId) render();
          return;
        }
      });
      $("traitsEditBody").addEventListener("submit", function (e) {
        if (e.target.id !== "trAddForm") return;
        e.preventDefault();
        var name = $("trAddName").value;
        if (!String(name).trim()) { toast("اكتب اسم السمة."); return; }
        var lines = String($("trAddSigns").value || "").split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
        var ideas = String($("trAddIdeas").value || "").split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
        var kws = String(($("trAddKeywords") && $("trAddKeywords").value) || "").split(/[،,\n]/);
        var made = T.addTrait(state.editStage, $("trAddAxis").value, name, lines, kws);
        if (!made) { toast("السمة ما اتسجلتش."); return; }
        if (ideas.length || $("trAddMoment").value.trim()) {
          T.updateTrait(state.editStage, $("trAddAxis").value, made.id, { ideas: ideas, moment: $("trAddMoment").value });
        }
        renderEdit();
        if (state.kidId) render();
        toast("اتضافت: " + made.name);
        return;
      });
      $("traitsEditBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        if (b.dataset.act === "tr-del") {
          var removed = T.removeTrait(state.editStage, b.dataset.axis, b.dataset.trait);
          if (!removed) return;
          renderEdit();
          if (state.kidId) render();
          toast("اتشالت السمة", "رجّعها", function () {
            T.restoreTrait(removed.stageId, removed.axisId, removed.trait, removed.index);
            renderEdit();
            if (state.kidId) render();
          });
          return;
        }
      });
    }

    if ($("tabTraits")) {
      $("tabTraits").addEventListener("click", function () {
        if (window.RafiqKidsUI && window.RafiqKidsUI.setTab) window.RafiqKidsUI.setTab("traits");
        else refresh();
      });
    }
    if ($("btnTraitsGeneral")) {
      $("btnTraitsGeneral").addEventListener("click", function () { openGeneral(false); });
    }
    if ($("btnTraitsEdit")) {
      $("btnTraitsEdit").addEventListener("click", function () {
        var kids = K.listKids() || [];
        var first = kids[0] ? T.stageFor(kids[0].id, new Date()).id : T.stages()[0].id;
        openEdit(first);
      });
    }
    if ($("traitsGeneralBody")) {
      $("traitsGeneralBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        var act = b.dataset.act;
        if (act === "tr-gen-toggle") { state.generalEdit = !state.generalEdit; renderGeneral(); return; }
        if (act === "tr-gen-del") {
          var removed = T.removeGeneral(b.dataset.id);
          if (!removed) return;
          renderGeneral();
          toast("اتشالت الفكرة", "رجّعها", function () { T.restoreGeneral(removed.item, removed.index); renderGeneral(); });
          return;
        }
        if (act === "tr-gen-restore") {
          var added = T.restoreDefaults();
          renderGeneral();
          toast(added ? "اتضاف " + num(added) + " من الأصل" : "مفيش حاجة ناقصة");
          return;
        }
      });
      $("traitsGeneralBody").addEventListener("change", function (e) {
        var t = e.target;
        if (t.dataset.act === "tr-gen-title") { T.updateGeneral(t.dataset.id, { title: t.value }); return; }
        if (t.dataset.act === "tr-gen-text") { T.updateGeneral(t.dataset.id, { text: t.value }); return; }
      });
      $("traitsGeneralBody").addEventListener("submit", function (e) {
        if (e.target.id !== "trGenForm") return;
        e.preventDefault();
        var made = T.addGeneral($("trGenTitle").value, $("trGenText").value);
        if (!made) { toast("اكتب عنوان وشرح للفكرة."); return; }
        renderGeneral();
        toast("اتضافت: " + made.title);
      });
    }
    if ($("btnTraitsImport")) $("btnTraitsImport").addEventListener("click", function () { $("traitsFileInput").click(); });
    if ($("traitsFileInput")) {
      $("traitsFileInput").addEventListener("change", function (e) {
        var f = e.target.files && e.target.files[0];
        e.target.value = "";
        onImportFile(f);
      });
    }
  }


  /* ---------- تبويب السمات ---------- */
  function refresh() {
    var list = $("trList");
    if (!list) return;
    list.textContent = "";
    var kids = K.listKids() || [];
    var empty = $("trEmpty");
    if (empty) empty.hidden = kids.length > 0;
    var now = new Date();
    var sum = $("trSummary");
    if (sum) {
      sum.textContent = "";
      var learned = 0, total = 0;
      kids.forEach(function (doc) { var s = T.stats(doc.id, now); learned += s.learned; total += s.total; });
      [["الأولاد", num(kids.length)], ["اتعلمت", num(learned)], ["من إجمالي", num(total)]].forEach(function (pair) {
        var box = el("div", "home-stat");
        box.appendChild(el("span", "home-stat-label", pair[0]));
        box.appendChild(el("b", "home-stat-val", pair[1]));
        sum.appendChild(box);
      });
      var line = $("trSumLine");
      if (line) line.textContent = kids.length ? "كل ولد في مرحلته لوحده، والتقدم بيتحسب من الحالات اللي بتحدّدها." : "لسه مفيش أولاد مسجلين.";
    }
    kids.forEach(function (doc) {
      var st = T.stageFor(doc.id, now);
      var stage = T.stageById(st.id);
      var s = T.stats(doc.id, now);
      var card = el("article", "card tr-kid");
      var head = el("div", "tr-axis-head");
      head.appendChild(el("b", null, doc.name));
      head.appendChild(el("span", null, stage ? stage.label : ""));
      card.appendChild(head);
      card.appendChild(bar(s.pct));
      card.appendChild(el("p", "hint", num(s.learned) + " اتعلمت · " + num(s.training) + " تحت التدريب · " + num(s.fresh) + " لسه"));
      var open = el("button", "btn wide", "افتح السمات");
      open.type = "button";
      open.onclick = function () { openKid(doc.id); };
      card.appendChild(open);
      list.appendChild(card);
    });
  }

  /* ---------- أفكار عامة لزرع القيم ---------- */
  function openGeneral(edit) {
    state.generalEdit = !!edit;
    renderGeneral();
    showSheet("sheetTraitsGeneral");
  }

  function renderGeneral() {
    var body = $("traitsGeneralBody");
    if (!body) return;
    body.textContent = "";
    body.appendChild(el("p", "hint", "ستة مبادئ بسيطة، وأفكار الزرع في كل سمة مبنية عليها."));
    T.general().forEach(function (g) {
      var card = el("div", "tr-gen");
      if (state.generalEdit) {
        var t = document.createElement("input");
        t.type = "text";
        t.className = "home-inline-in";
        t.value = g.title;
        t.maxLength = 40;
        t.dataset.act = "tr-gen-title";
        t.dataset.id = g.id;
        t.setAttribute("aria-label", "عنوان الفكرة");
        card.appendChild(t);
        var tx = document.createElement("textarea");
        tx.className = "tr-textarea";
        tx.rows = 3;
        tx.value = g.text;
        tx.maxLength = 300;
        tx.dataset.act = "tr-gen-text";
        tx.dataset.id = g.id;
        tx.setAttribute("aria-label", "شرح الفكرة");
        card.appendChild(tx);
        var ops = el("div", "tr-gen-ops");
        ops.appendChild(btn("✕ امسح", "tr-gen-del", { id: g.id }, "task-del"));
        card.appendChild(ops);
      } else {
        card.appendChild(el("b", null, g.title));
        card.appendChild(el("p", "tr-moment", g.text));
      }
      body.appendChild(card);
    });

    if (state.generalEdit) {
      var form = el("form", "tr-add-gen");
      form.id = "trGenForm";
      form.autocomplete = "off";
      var titleIn = document.createElement("input");
      titleIn.type = "text";
      titleIn.id = "trGenTitle";
      titleIn.maxLength = 40;
      titleIn.placeholder = "عنوان فكرة جديدة";
      form.appendChild(titleIn);
      var textIn = document.createElement("textarea");
      textIn.id = "trGenText";
      textIn.className = "tr-textarea";
      textIn.rows = 2;
      textIn.maxLength = 300;
      textIn.placeholder = "شرح قصير";
      form.appendChild(textIn);
      var add = document.createElement("button");
      add.type = "submit";
      add.className = "btn primary";
      add.textContent = "أضف فكرة";
      form.appendChild(add);
      body.appendChild(form);
      var restore = el("button", "btn wide", "رجّع الأفكار الأصلية الناقصة");
      restore.type = "button";
      restore.dataset.act = "tr-gen-restore";
      body.appendChild(restore);
    }

    var toggle = el("button", "btn wide", state.generalEdit ? "خلصت التعديل" : "عدّل الأفكار");
    toggle.type = "button";
    toggle.dataset.act = "tr-gen-toggle";
    body.appendChild(toggle);
  }

  T.seedIfEmpty();
  wire();
  refresh();

  window.RafiqTraitsUI = { kidBlock: kidBlock, openKid: openKid, refresh: refresh, openGeneral: openGeneral };
})();
