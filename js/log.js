/* رفيق — واجهة السجل والتقرير والشهادة */
(function () {
  "use strict";

  var L = window.RafiqLog;
  var K = window.RafiqKids;
  var S = window.RafiqStore;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  function toast(t, a, fn) { if (UI.toast) UI.toast(t, a, fn); }
  function showSheet(id) { if (UI.showSheet) UI.showSheet(id); }

  var state = { kidId: null, kind: "week", filter: "all" };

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
    var found = list.filter(function (k) { return k.id === state.kidId; })[0];
    if (!found) { state.kidId = list[0].id; found = list[0]; }
    return found;
  }
  function timeLabel(iso) {
    var d = new Date(iso);
    var h = d.getHours(), m = d.getMinutes();
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return num(d.getDate()) + "/" + num(d.getMonth() + 1) + " · " + num(h12) + ":" + (m < 10 ? "٠" : "") + num(m) + (h < 12 ? " ص" : " م");
  }
  var KIND_LABEL = { task: "مهمة", habit: "عادة", points: "نقاط" };

  function open(kidId) {
    state.kidId = kidId || state.kidId;
    state.kind = "week";
    state.filter = "all";
    render();
    showSheet("sheetKidLog");
  }

  function render() {
    var body = $("kidLogBody");
    var kid = currentKid();
    if (!body || !kid) return;
    body.textContent = "";

    if (kids().length > 1) {
      var chips = el("div", "hb-kids");
      kids().forEach(function (k) {
        var b = el("button", "hb-chip" + (k.id === kid.id ? " on" : ""), k.name);
        b.type = "button";
        b.dataset.act = "lg-kid";
        b.dataset.kid = k.id;
        chips.appendChild(b);
      });
      body.appendChild(chips);
    }

    /* التقرير */
    var r = L.report(kid.id, state.kind, new Date());
    var rep = el("section", "card lg-report");
    var head = el("div", "tr-axis-head");
    head.appendChild(el("b", null, state.kind === "week" ? "تقرير الأسبوع" : "تقرير الشهر"));
    head.appendChild(el("span", null, r.label));
    rep.appendChild(head);
    var toggles = el("div", "lg-toggle");
    [["week", "أسبوعي"], ["month", "شهري"]].forEach(function (p) {
      var b = el("button", "hb-chip" + (state.kind === p[0] ? " on" : ""), p[1]);
      b.type = "button";
      b.dataset.act = "lg-kind";
      b.dataset.kind = p[0];
      toggles.appendChild(b);
    });
    rep.appendChild(toggles);
    var stats = el("div", "home-stats");
    [["مهام معتمدة", num(r.tasksApproved)], ["علامات عادات", num(r.habitMarks)], ["أيام نشيطة", num(r.activeDays) + " من " + num(r.daysInPeriod)]].forEach(function (p) {
      var box = el("div", "home-stat");
      box.appendChild(el("span", "home-stat-label", p[0]));
      box.appendChild(el("b", "home-stat-val", p[1]));
      stats.appendChild(box);
    });
    rep.appendChild(stats);
    var ul = el("ul", "lg-lines");
    L.lines(r).forEach(function (line) { ul.appendChild(el("li", null, line)); });
    rep.appendChild(ul);
    body.appendChild(rep);

    /* الشهادة */
    var cert = L.certificate(kid.id, state.kind, new Date());
    var card = el("section", "card lg-cert");
    var chead = el("div", "tr-axis-head");
    chead.appendChild(el("b", null, cert.title));
    chead.appendChild(el("span", null, cert.period));
    card.appendChild(chead);
    var inner = el("div", "lg-cert-in");
    inner.appendChild(el("div", "lg-cert-name", cert.kid));
    var cul = el("ul", "lg-lines");
    cert.lines.forEach(function (l) { cul.appendChild(el("li", null, l)); });
    inner.appendChild(cul);
    card.appendChild(inner);
    var cbtns = el("div", "two");
    var dl = el("button", "btn primary", "نزّل الشهادة");
    dl.type = "button";
    dl.onclick = function () {
      var html = L.certificateHtml(cert);
      var blob = new Blob([html], { type: "text/html;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = L.certificateFileName(cert);
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      toast("نزلت الشهادة — تفتح وتطبع أو تتحفظ PDF.");
    };
    var sh = el("button", "btn", "ابعت الشهادة");
    sh.type = "button";
    sh.onclick = function () {
      var html = L.certificateHtml(cert);
      var name = L.certificateFileName(cert);
      if (navigator.share && navigator.canShare) {
        try {
          var file = new File([html], name, { type: "text/html" });
          if (navigator.canShare({ files: [file] })) {
            navigator.share({ files: [file], title: cert.title }).catch(function () { /* المستخدم قفل */ });
            return;
          }
        } catch (e) { /* نكمل بالتنزيل */ }
      }
      var blob = new Blob([html], { type: "text/html;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      toast("المشاركة مش متاحة هنا، نزلناها لك ملف.");
    };
    cbtns.appendChild(dl);
    cbtns.appendChild(sh);
    card.appendChild(cbtns);
    body.appendChild(card);

    /* خط الزمن */
    var tl = el("section", "card");
    tl.appendChild(el("div", "tr-axis-head")).appendChild(el("b", null, "السجل"));
    var filters = el("div", "lg-toggle");
    [["all", "الكل"], ["task", "مهام"], ["habit", "عادات"], ["points", "نقاط"]].forEach(function (f) {
      var b = el("button", "hb-chip" + (state.filter === f[0] ? " on" : ""), f[1]);
      b.type = "button";
      b.dataset.act = "lg-filter";
      b.dataset.filter = f[0];
      filters.appendChild(b);
    });
    tl.appendChild(filters);
    var ev = L.events(kid.id, { kind: state.filter === "all" ? null : state.filter }).slice(0, 60);
    if (!ev.length) {
      tl.appendChild(el("p", "hint", "لسه مفيش حاجات مسجلة هنا."));
    } else {
      var list = el("ul", "home-list");
      ev.forEach(function (e) {
        var li = el("li", "home-row lg-row");
        var main = el("span", "home-row-main");
        var top = el("span", "home-row-top");
        top.appendChild(el("b", null, e.title));
        top.appendChild(el("span", "home-chip due", KIND_LABEL[e.kind] || ""));
        main.appendChild(top);
        main.appendChild(el("small", null, e.detail + " · " + timeLabel(e.ts) + (e.points ? " · " + num(e.points) + " نقطة" : "")));
        li.appendChild(main);
        list.appendChild(li);
      });
      tl.appendChild(list);
    }
    body.appendChild(tl);
  }

  /* كارت جوه شاشة الولد */
  function kidBlock(doc) {
    var r = L.report(doc.id, "week", new Date());
    var wrap = el("div", "pt-block");
    var head = el("div", "pt-head");
    var top = el("div", "pt-top");
    top.appendChild(el("span", "pt-label", "السجل والتقرير"));
    top.appendChild(el("b", "pt-bal", num(r.activeDays) + " من " + num(r.daysInPeriod)));
    head.appendChild(top);
    head.appendChild(el("div", "pt-sub", "الأسبوع: " + num(r.tasksApproved) + " مهمة · " + num(r.habitMarks) + " عادة"));
    wrap.appendChild(head);
    var actions = el("div", "pt-actions");
    var b = el("button", "pt-btn wide", "افتح السجل والشهادة");
    b.type = "button";
    b.onclick = function () { open(doc.id); };
    actions.appendChild(b);
    wrap.appendChild(actions);
    return wrap;
  }

  function wire() {
    if ($("kidLogBody")) {
      $("kidLogBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        if (b.dataset.act === "lg-kid") { state.kidId = b.dataset.kid; render(); return; }
        if (b.dataset.act === "lg-kind") { state.kind = b.dataset.kind; render(); return; }
        if (b.dataset.act === "lg-filter") { state.filter = b.dataset.filter; render(); return; }
      });
    }
  }

  wire();
  window.RafiqLogUI = { open: open, kidBlock: kidBlock };
})();
