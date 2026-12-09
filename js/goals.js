/* رفيق — واجهة الأهداف */
(function () {
  "use strict";

  var G = window.RafiqGoals;
  var K = window.RafiqKids;
  var S = window.RafiqStore;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  function toast(t, a, fn) { if (UI.toast) UI.toast(t, a, fn); }
  function showSheet(id) { if (UI.showSheet) UI.showSheet(id); }
  function hideSheets() { if (UI.hideSheets) UI.hideSheets(); }

  var state = { kidId: null, open: null, view: "active" };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function kids() { return K.listKids() || []; }
  function currentKid() {
    var list = kids();
    if (!list.length) return null;
    if (state.kidId === "me") return { id: "me", name: "أنا", me: true };
    var found = list.filter(function (k) { return k.id === state.kidId; })[0];
    if (!found) { state.kidId = list[0].id; found = list[0]; }
    return found;
  }
  function dayLabel(key) {
    var p = String(key || "").split("-");
    if (p.length !== 3) return "";
    return num(Number(p[2])) + "/" + num(Number(p[1]));
  }
  function dueWord(days) {
    if (days === null || days === undefined) return "";
    if (days === 0) return "آخره النهاردة";
    if (days > 0) return "باقي " + num(days) + (days === 1 ? " يوم" : days === 2 ? " يومين" : " أيام");
    return "آخره كان " + dayLabel("");
  }

  function open(kidId, goalId) {
    state.kidId = kidId || state.kidId;
    state.open = goalId || null;
    state.view = "active";
    render();
    showSheet("sheetKidGoals");
  }

  /* ---------- الرسم ---------- */
  function ring(pct) {
    var NS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 44 44");
    svg.setAttribute("class", "gl-ring");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", num(pct) + "% مكتمل");
    var bg = document.createElementNS(NS, "circle");
    bg.setAttribute("cx", "22"); bg.setAttribute("cy", "22"); bg.setAttribute("r", "18");
    bg.setAttribute("class", "gl-ring-bg");
    svg.appendChild(bg);
    var fg = document.createElementNS(NS, "circle");
    fg.setAttribute("cx", "22"); fg.setAttribute("cy", "22"); fg.setAttribute("r", "18");
    fg.setAttribute("class", "gl-ring-fg");
    var c = 2 * Math.PI * 18;
    fg.setAttribute("stroke-dasharray", String(c));
    fg.setAttribute("stroke-dashoffset", String(Math.round(c * (1 - pct / 100))));
    fg.setAttribute("transform", "rotate(-90 22 22)");
    svg.appendChild(fg);
    var t = document.createElementNS(NS, "text");
    t.setAttribute("x", "22"); t.setAttribute("y", "26"); t.setAttribute("text-anchor", "middle");
    t.setAttribute("class", "gl-ring-txt");
    t.textContent = num(pct);
    svg.appendChild(t);
    return svg;
  }

  function render() {
    var body = $("kidGoalsBody");
    var kid = currentKid();
    if (!body || !kid) return;
    body.textContent = "";

    if (kids().length > 1) {
      var chips = el("div", "hb-kids");
      kids().forEach(function (k) {
        var b = el("button", "hb-chip" + (k.id === kid.id ? " on" : ""), k.name);
        b.type = "button";
        b.dataset.act = "gl-kid";
        b.dataset.kid = k.id;
        chips.appendChild(b);
      });
      body.appendChild(chips);
    }

    var sum = G.summary(kid.id);
    var head = el("section", "card gl-sum");
    var hrow = el("div", "tr-axis-head");
    hrow.appendChild(el("b", null, "أهداف " + kid.name));
    hrow.appendChild(el("span", null, num(sum.active) + " شغال · " + num(sum.done) + " وصل"));
    head.appendChild(hrow);
    head.appendChild(el("p", "hint", "الهدف بيتقسم خطوات صغيرة، وكل خطوة تخلصها بتقربك. مفيش نقاط بتتخصم لو اتأخرت."));
    body.appendChild(head);

    var views = el("div", "lg-toggle");
    [["active", "الشغالة"], ["done", "اللي وصلها"], ["new", "هدف جديد"]].forEach(function (v) {
      var b = el("button", "hb-chip" + (state.view === v[0] ? " on" : ""), v[1]);
      b.type = "button";
      b.dataset.act = "gl-view";
      b.dataset.view = v[0];
      views.appendChild(b);
    });
    body.appendChild(views);

    if (state.view === "new") renderNew(body, kid);
    else renderList(body, kid, state.view);

    var foot = el("div", "two gl-foot");
    var db = el("button", "btn", "بيانات الأهداف");
    db.type = "button";
    db.dataset.act = "gl-data";
    foot.appendChild(db);
    var ib = el("button", "btn", "استيراد");
    ib.type = "button";
    ib.dataset.act = "gl-import";
    foot.appendChild(ib);
    body.appendChild(foot);
  }

  function renderList(body, kid, view) {
    var list = view === "done" ? G.doneGoals(kid.id) : G.activeGoals(kid.id);
    if (!list.length) {
      body.appendChild(el("p", "hint", view === "done" ? "لسه مفيش هدف وصل." : "مفيش أهداف شغالة. اضغط «هدف جديد» وابدأ بخطوة واحدة صغيرة."));
      return;
    }
    list.forEach(function (g) {
      var p = G.progress(g);
      var card = el("section", "card gl-card" + (g.done ? " is-done" : ""));
      var top = el("div", "gl-top");
      top.appendChild(ring(p.pct));
      var mid = el("div", "gl-mid");
      var tline = el("div", "gl-title-line");
      tline.appendChild(el("b", null, g.title));
      tline.appendChild(el("span", "home-chip cat", g.area));
      mid.appendChild(tline);
      if (g.why) mid.appendChild(el("small", "gl-why", g.why));
      var stepsWord = p.total === 1 ? "خطوة" : (p.total === 2 ? "خطوتين" : "خطوات");
      var bits = [num(p.done) + " من " + num(p.total) + " " + stepsWord];
      var dl = G.daysLeft(g, new Date());
      if (dl !== null && !g.done) bits.push(dueWord(dl));
      if (g.done && g.doneAt) bits.push("وصل " + dayLabel(new Date(g.doneAt).toISOString().slice(0, 10)));
      mid.appendChild(el("small", "gl-bits", bits.join(" · ")));
      top.appendChild(mid);
      card.appendChild(top);

      var bar = el("div", "gl-bar");
      var fill = el("i", "gl-bar-fill");
      fill.style.width = Math.max(3, p.pct) + "%";
      bar.appendChild(fill);
      card.appendChild(bar);

      var steps = el("ul", "gl-steps");
      g.steps.forEach(function (s) {
        var li = el("li", "gl-step" + (s.done ? " on" : ""));
        var cb = el("button", "gl-check" + (s.done ? " on" : ""));
        cb.type = "button";
        cb.dataset.act = "gl-step";
        cb.dataset.goal = g.id;
        cb.dataset.step = s.id;
        cb.setAttribute("aria-pressed", s.done ? "true" : "false");
        cb.setAttribute("aria-label", (s.done ? "شيل علامة: " : "خلّصت: ") + s.text);
        cb.textContent = s.done ? "✓" : "";
        li.appendChild(cb);
        li.appendChild(el("span", "gl-step-txt", s.text));
        steps.appendChild(li);
      });
      if (!g.steps.length) steps.appendChild(el("li", "hint", "لسه مفيش خطوات. زوّد أول خطوة."));
      card.appendChild(steps);

      var ops = el("div", "gl-ops");
      var addBtn = el("button", "btn mini", "زوّد خطوة");
      addBtn.type = "button";
      addBtn.dataset.act = "gl-add-step";
      addBtn.dataset.goal = g.id;
      ops.appendChild(addBtn);
      if (!g.done) {
        var doneBtn = el("button", "btn mini primary", "الهدف وصل");
        doneBtn.type = "button";
        doneBtn.dataset.act = "gl-done";
        doneBtn.dataset.goal = g.id;
        ops.appendChild(doneBtn);
      } else {
        var backBtn = el("button", "btn mini", "رجّعه شغال");
        backBtn.type = "button";
        backBtn.dataset.act = "gl-undone";
        backBtn.dataset.goal = g.id;
        ops.appendChild(backBtn);
      }
      var del = el("button", "btn mini", "حذف");
      del.type = "button";
      del.dataset.act = "gl-del";
      del.dataset.goal = g.id;
      ops.appendChild(del);
      card.appendChild(ops);
      body.appendChild(card);
    });
  }

  function renderNew(body, kid) {
    var card = el("section", "card");
    card.appendChild(el("div", "tr-axis-head")).appendChild(el("b", null, "هدف جديد لـ" + kid.name));

    var tIn = document.createElement("input");
    tIn.type = "text";
    tIn.id = "glTitle";
    tIn.className = "gl-in";
    tIn.maxLength = 120;
    tIn.placeholder = "الهدف… مثلًا: أخلّص واجباتي قبل المغرب";
    tIn.setAttribute("aria-label", "عنوان الهدف");
    card.appendChild(tIn);

    var wIn = document.createElement("input");
    wIn.type = "text";
    wIn.id = "glWhy";
    wIn.className = "gl-in";
    wIn.maxLength = 240;
    wIn.placeholder = "ليه الهدف ده مهم؟ (اختياري)";
    wIn.setAttribute("aria-label", "ليه الهدف مهم");
    card.appendChild(wIn);

    var areas = el("div", "lg-toggle gl-areas");
    G.AREAS.forEach(function (a, i) {
      var b = el("button", "hb-chip" + (i === G.AREAS.length - 1 ? " on" : ""), a);
      b.type = "button";
      b.dataset.act = "gl-area";
      b.dataset.area = a;
      areas.appendChild(b);
    });
    state.area = state.area || "عام";
    card.appendChild(areas);

    var dWrap = el("div", "gl-dates");
    var dLab = el("label", "gl-lab", "آخره امتى؟ (اختياري)");
    var dIn = document.createElement("input");
    dIn.type = "date";
    dIn.id = "glDue";
    dIn.className = "gl-in";
    dIn.setAttribute("aria-label", "تاريخ آخر الهدف");
    dLab.appendChild(dIn);
    dWrap.appendChild(dLab);
    card.appendChild(dWrap);

    var sLab = el("label", "gl-lab", "خطوات صغيرة (كل خطوة في سطر)");
    var sIn = document.createElement("textarea");
    sIn.id = "glSteps";
    sIn.className = "gl-in gl-ta";
    sIn.rows = 4;
    sIn.placeholder = "أكتب الخطوة الأولى\nأكتب الخطوة التانية";
    sIn.setAttribute("aria-label", "خطوات الهدف");
    sLab.appendChild(sIn);
    card.appendChild(sLab);

    var save = el("button", "btn primary wide", "احفظ الهدف");
    save.type = "button";
    save.dataset.act = "gl-save";
    card.appendChild(save);
    body.appendChild(card);
  }

  function saveGoal() {
    var kid = currentKid();
    if (!kid) return;
    var title = ($("glTitle") || {}).value || "";
    var why = ($("glWhy") || {}).value || "";
    var due = ($("glDue") || {}).value || "";
    var raw = ($("glSteps") || {}).value || "";
    var steps = raw.split(/\n+/).map(function (t) { return t.trim(); }).filter(Boolean).slice(0, 30).map(function (t) { return { text: t }; });
    var made = G.addGoal(kid.id, { title: title, why: why, area: state.area || "عام", due: due || null, steps: steps });
    if (!made) { toast("اكتب عنوان الهدف الأول."); return; }
    state.view = "active";
    state.area = "عام";
    render();
    if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
    toast("اتحفظ الهدف: " + made.title);
  }

  /* ---------- البيانات ---------- */
  function openData() {
    var kid = currentKid();
    if (!kid) return;
    var body = $("kidGoalsBody");
    body.textContent = "";
    var sum = G.summary(kid.id);
    body.appendChild(el("p", "hint", "أهداف " + kid.name + " لوحدها: " + num(sum.active) + " شغال و" + num(sum.done) + " وصل. مفيش أي حاجة عن إخوته هنا."));
    var row = el("div", "two");
    var dl = el("button", "btn primary", "تنزيل");
    dl.type = "button";
    dl.onclick = function () { S.download(G.payload(kid.id, kid.name), G.fileName(kid.name)); toast("نزل ملف الأهداف."); };
    var sh = el("button", "btn", "ابعت");
    sh.type = "button";
    sh.onclick = function () {
      S.shareOrDownload(G.payload(kid.id, kid.name), G.fileName(kid.name), "رفيق — أهداف " + kid.name).then(function (how) {
        if (how === "downloaded") toast("المشاركة مش متاحة هنا، نزّلناه لك ملف.");
      });
    };
    row.appendChild(dl);
    row.appendChild(sh);
    body.appendChild(row);
    body.appendChild(el("p", "hint", "الاستيراد بيعرض اللي هيتضاف الأول، ومش بيمسح أي هدف عندك."));
    var back = el("button", "btn wide", "رجوع");
    back.type = "button";
    back.dataset.act = "gl-back";
    body.appendChild(back);
  }

  function onImportFile(file) {
    var kid = currentKid();
    if (!file || !kid) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = G.parseImport(String(reader.result || ""));
      if (!parsed.ok) { toast(parsed.error); return; }
      var pv = G.previewImport(parsed.payload, kid.id);
      if (!pv.total) { toast("كله موجود عندك بالفعل، مفيش جديد."); return; }
      state.importPayload = parsed.payload;
      var body = $("kidGoalsBody");
      body.textContent = "";
      body.appendChild(el("p", "hint", "هيتضاف من الملف: " + num(pv.addGoals) + " هدف."));
      var row = el("div", "two");
      var yes = el("button", "btn primary", "أضف الأهداف");
      yes.type = "button";
      yes.onclick = function () {
        var res = G.applyImport(state.importPayload, kid.id);
        state.importPayload = null;
        hideSheets();
        if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
        toast(res.added ? "اتضاف " + num(res.added) + " هدف." : "مفيش جديد.");
      };
      var no = el("button", "btn", "إلغاء");
      no.type = "button";
      no.onclick = function () { state.importPayload = null; hideSheets(); };
      row.appendChild(yes);
      row.appendChild(no);
      body.appendChild(row);
    };
    reader.onerror = function () { toast("مش قادر أقرأ الملف."); };
    reader.readAsText(file);
  }

  /* ---------- كارت جوه شاشة الولد ---------- */
  function kidBlock(doc) {
    var sum = G.summary(doc.id);
    var wrap = el("div", "pt-block");
    var head = el("div", "pt-head");
    var top = el("div", "pt-top");
    top.appendChild(el("span", "pt-label", "الأهداف"));
    top.appendChild(el("b", "pt-bal", num(sum.active) + " شغال"));
    head.appendChild(top);
    var next = G.activeGoals(doc.id)[0];
    var sub = "لسه مفيش هدف. ابدأ بواحد صغير.";
    if (next) {
      var p = G.progress(next);
      sub = next.title + " · " + num(p.done) + " من " + num(p.total);
    } else if (sum.done) {
      sub = num(sum.done) + " هدف وصل";
    }
    head.appendChild(el("div", "pt-sub", sub));
    wrap.appendChild(head);
    var actions = el("div", "pt-actions");
    var b = el("button", "pt-btn wide", "افتح الأهداف");
    b.type = "button";
    b.onclick = function () { open(doc.id); };
    actions.appendChild(b);
    wrap.appendChild(actions);
    return wrap;
  }

  /* ---------- الأحداث ---------- */
  function wire() {
    if ($("kidGoalsBody")) {
      $("kidGoalsBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        var act = b.dataset.act;
        var kid = currentKid();
        if (act === "gl-kid") { state.kidId = b.dataset.kid; render(); return; }
        if (act === "gl-view") { state.view = b.dataset.view; render(); return; }
        if (act === "gl-area") {
          state.area = b.dataset.area;
          Array.prototype.forEach.call(b.parentNode.querySelectorAll("[data-act=gl-area]"), function (c) {
            var on = c.dataset.area === state.area;
            c.classList.toggle("on", on);
            c.setAttribute("aria-pressed", on ? "true" : "false");
          });
          return;
        }
        if (act === "gl-save") { saveGoal(); return; }
        if (act === "gl-back") { render(); return; }
        if (!kid) return;
        if (act === "gl-step") {
          var upd = G.toggleStep(kid.id, b.dataset.goal, b.dataset.step);
          if (!upd) { toast("مش لاقي الخطوة."); return; }
          render();
          if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
          var p = G.progress(upd);
          if (upd.done) toast("وصل الهدف: " + upd.title);
          else if (p.done === p.total && p.total) toast("خلصت كل خطوات " + upd.title);
          else if (p.stepsLeft === 1) toast("فاضل خطوة واحدة.");
          return;
        }
        if (act === "gl-add-step") {
          var txt = window.prompt("الخطوة الجديدة");
          if (!txt) return;
          if (!G.addStep(kid.id, b.dataset.goal, txt)) { toast("اكتب الخطوة."); return; }
          render();
          if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
          toast("اتضافت الخطوة");
          return;
        }
        if (act === "gl-done") {
          var d = G.setDone(kid.id, b.dataset.goal, true);
          if (!d) return;
          render();
          if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
          toast("مبروك، " + d.title + " وصل.");
          return;
        }
        if (act === "gl-undone") {
          var u = G.setDone(kid.id, b.dataset.goal, false);
          if (!u) return;
          render();
          if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
          toast("رجع شغال تاني.");
          return;
        }
        if (act === "gl-del") {
          var rm = G.removeGoal(kid.id, b.dataset.goal);
          if (!rm) return;
          render();
          if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
          toast("اتشال الهدف.", "رجّعه", function () {
            G.restoreGoal(kid.id, rm.goal, rm.index);
            render();
            if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
            toast("رجع الهدف.");
          });
          return;
        }
        if (act === "gl-data") { openData(); return; }
        if (act === "gl-import") { if ($("glFileInput")) $("glFileInput").click(); return; }
      });
    }
    if ($("glFileInput")) {
      $("glFileInput").addEventListener("change", function (e) {
        var f = e.target.files && e.target.files[0];
        e.target.value = "";
        onImportFile(f);
      });
    }
  }

  wire();
  window.RafiqGoalsUI = { open: open, kidBlock: kidBlock };
})();
