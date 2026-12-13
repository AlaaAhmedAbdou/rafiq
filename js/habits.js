/* رفيق — واجهة العادات والسكور */
(function () {
  "use strict";

  var H = window.RafiqHabits;
  var K = window.RafiqKids;
  var S = window.RafiqStore;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  function toast(t, a, fn) { if (UI.toast) UI.toast(t, a, fn); }
  function showSheet(id) { if (UI.showSheet) UI.showSheet(id); }
  function hideSheets() { if (UI.hideSheets) UI.hideSheets(); }

  var state = { kidId: null, day: H.dateKey(new Date()), importPayload: null, editCat: null };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function bar(pct) {
    var wrap = el("div", "home-bar");
    var fill = el("i", "home-bar-fill");
    fill.style.width = Math.max(2, Math.min(100, pct || 0)) + "%";
    wrap.appendChild(fill);
    return wrap;
  }
  function kidList() { return K.listKids() || []; }
  function currentKid() {
    var kids = kidList();
    if (!kids.length) return null;
    var found = kids.filter(function (k) { return k.id === state.kidId; })[0];
    if (!found) { state.kidId = kids[0].id; found = kids[0]; }
    return found;
  }
  function dayLabel(key) {
    var today = H.dateKey(new Date());
    if (key === today) return "النهاردة";
    var y = H.dateKey(new Date(Date.now() - 86400000));
    if (key === y) return "امبارح";
    var p = key.split("-");
    return num(Number(p[2])) + "/" + num(Number(p[1]));
  }

  /* ---------- رسمة اليوم ---------- */
  function ring(kidId, dayKey) {
    var list = H.habits();
    var doc = H.kidRead(kidId).log[dayKey] || [];
    var total = list.length || 1;
    var size = 132, r = 52, cx = size / 2, cy = size / 2;
    var C = 2 * Math.PI * r;
    var gap = total > 1 ? 3 : 0;
    var seg = (C / total) - gap;
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 " + size + " " + size);
    svg.setAttribute("class", "hb-ring");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "رسمة اليوم");
    list.forEach(function (x, i) {
      var c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      c.setAttribute("cx", cx);
      c.setAttribute("cy", cy);
      c.setAttribute("r", r);
      c.setAttribute("fill", "none");
      c.setAttribute("stroke-width", "11");
      c.setAttribute("stroke-linecap", "round");
      c.setAttribute("stroke-dasharray", Math.max(0.1, seg) + " " + (C - Math.max(0.1, seg)));
      c.setAttribute("stroke-dashoffset", -(i * (C / total)));
      c.setAttribute("transform", "rotate(-90 " + cx + " " + cy + ")");
      c.setAttribute("class", doc.indexOf(x.habit.id) >= 0 ? "hb-seg on" : "hb-seg");
      svg.appendChild(c);
    });
    var t = document.createElementNS("http://www.w3.org/2000/svg", "text");
    t.setAttribute("x", cx);
    t.setAttribute("y", cy - 2);
    t.setAttribute("text-anchor", "middle");
    t.setAttribute("class", "hb-ring-big");
    t.textContent = num(doc.filter(function (id) { return !!H.habitById(id); }).length);
    svg.appendChild(t);
    var t2 = document.createElementNS("http://www.w3.org/2000/svg", "text");
    t2.setAttribute("x", cx);
    t2.setAttribute("y", cy + 18);
    t2.setAttribute("text-anchor", "middle");
    t2.setAttribute("class", "hb-ring-small");
    t2.textContent = "من " + num(list.length);
    svg.appendChild(t2);
    return svg;
  }

  /* ---------- تبويب العادات ---------- */
  function refresh() {
    var body = $("hbBody");
    if (!body) return;
    body.textContent = "";
    var kids = kidList();
    $("hbEmpty").hidden = kids.length > 0;
    var kid = currentKid();
    var sum = $("hbSummary");
    if (sum) sum.textContent = "";
    if (!kid) return;

    var day = H.dayScore(kid.id, state.day);
    var week = H.weekScore(kid.id, new Date());
    if (sum) {
      [["سكور النهاردة", num(day.done) + " من " + num(day.total)], ["سكور الأسبوع", num(week.done) + " من " + num(week.total)], ["أيام الأسبوع", num(week.days) + " من ٧"]].forEach(function (p) {
        var box = el("div", "home-stat");
        box.appendChild(el("span", "home-stat-label", p[0]));
        box.appendChild(el("b", "home-stat-val", p[1]));
        sum.appendChild(box);
      });
    }

    /* اسم الولد النشط: شارة واضحة لو ولد واحد، ومبدّل لو فيه أكتر من ولد (بدون تكرار) */
    if (kids.length === 1) {
      var kidbar = el("div", "hb-kidbar");
      kidbar.appendChild(el("span", "hb-kidtag", kid.name));
      body.appendChild(kidbar);
    } else if (kids.length > 1) {
      var chips = el("div", "hb-kids");
      kids.forEach(function (k) {
        var b = el("button", "hb-chip" + (k.id === kid.id ? " on" : ""), k.name);
        b.type = "button";
        b.dataset.act = "hb-kid";
        b.dataset.kid = k.id;
        chips.appendChild(b);
      });
      body.appendChild(chips);
    }

    /* رسمة اليوم + تنقّل الأيام */
    var top = el("section", "card hb-today");
    var head = el("div", "hb-daybar");
    var prev = el("button", "icon-btn", "›");
    prev.type = "button";
    prev.dataset.act = "hb-prev";
    prev.setAttribute("aria-label", "اليوم اللي فات");
    var label = el("b", "hb-daylabel", dayLabel(state.day));
    var next = el("button", "icon-btn", "‹");
    next.type = "button";
    next.dataset.act = "hb-next";
    next.setAttribute("aria-label", "اليوم اللي بعده");
    head.appendChild(next);
    head.appendChild(label);
    head.appendChild(prev);
    top.appendChild(head);
    top.appendChild(ring(kid.id, state.day));
    top.appendChild(el("p", "hint", num(day.done) + " من " + num(day.total) + " النهاردة · " + num(day.pct) + "٪"));
    body.appendChild(top);

    /* كروت الأقسام */
    H.categories().forEach(function (cat) {
      var card = el("section", "card hb-cat");
      var done = 0;
      cat.habits.forEach(function (h) { if ((H.kidRead(kid.id).log[state.day] || []).indexOf(h.id) >= 0) done++; });
      var head2 = el("div", "tr-axis-head");
      head2.appendChild(el("b", null, cat.name));
      head2.appendChild(el("span", null, num(done) + " من " + num(cat.habits.length)));
      card.appendChild(head2);
      if (!cat.habits.length) {
        card.appendChild(el("p", "hint", "مفيش عادات في القسم ده. ضيفها من «تعديل العادات»."));
      } else {
        var ul = el("ul", "home-list");
        cat.habits.forEach(function (h) {
          var on = (H.kidRead(kid.id).log[state.day] || []).indexOf(h.id) >= 0;
          var li = el("li", "home-row hb-row");
          var main = el("span", "home-row-main");
          main.appendChild(el("b", null, h.name));
          var st = H.streak(kid.id, h.id, new Date(state.day));
          main.appendChild(el("small", null, st > 1 ? num(st) + " يوم ورا بعض" : (h.goal ? "هدف الشهر " + num(h.goal) + " يوم" : "")));
          li.appendChild(main);
          var ops = el("span", "home-row-ops");
          var b = el("button", "hb-check" + (on ? " on" : ""), on ? "✓" : "");
          b.type = "button";
          b.dataset.act = "hb-toggle";
          b.dataset.habit = h.id;
          b.setAttribute("aria-label", h.name);
          b.setAttribute("aria-pressed", on ? "true" : "false");
          ops.appendChild(b);
          li.appendChild(ops);
          ul.appendChild(li);
        });
        card.appendChild(ul);
      }
      body.appendChild(card);
    });

    /* أهداف الشهر */
    var mon = el("section", "card");
    var ms = H.monthScore(kid.id, new Date());
    var mhead = el("div", "tr-axis-head");
    mhead.appendChild(el("b", null, "أهداف الشهر"));
    mhead.appendChild(el("span", null, num(ms.done) + " من " + num(ms.goal) + " · " + num(ms.pct) + "٪"));
    mon.appendChild(mhead);
    mon.appendChild(bar(ms.pct));
    var mul = el("ul", "home-list");
    H.monthAll(kid.id, new Date()).forEach(function (r) {
      var li = el("li", "home-row hb-goal");
      var main = el("span", "home-row-main");
      var top2 = el("span", "home-row-top");
      top2.appendChild(el("b", null, r.habit.name));
      top2.appendChild(el("span", "home-chip " + (r.goal && r.done >= r.goal ? "paid" : "due"), num(r.done) + " من " + num(r.goal)));
      main.appendChild(top2);
      main.appendChild(bar(r.pct));
      li.appendChild(main);
      mul.appendChild(li);
    });
    mon.appendChild(mul);
    body.appendChild(mon);

    /* عدادات الروتين */
    var cnt = el("section", "card");
    cnt.appendChild(el("div", "tr-axis-head")).appendChild(el("b", null, "عدادات الروتين"));
    var grid = el("div", "hb-counters");
    H.counters(kid.id, new Date(state.day)).forEach(function (c) {
      var box = el("div", "hb-counter");
      box.appendChild(el("b", null, num(c.streak)));
      box.appendChild(el("small", null, c.habit.name));
      box.appendChild(el("span", "hb-counter-total", "الإجمالي " + num(c.total)));
      grid.appendChild(box);
    });
    cnt.appendChild(grid);
    body.appendChild(cnt);
  }

  /* ---------- كارت جوه شاشة الولد ---------- */
  function kidBlock(doc) {
    var day = H.dayScore(doc.id, H.dateKey(new Date()));
    var week = H.weekScore(doc.id, new Date());
    var wrap = el("div", "pt-block");
    var head = el("div", "pt-head");
    var top = el("div", "pt-top");
    top.appendChild(el("span", "pt-label", "العادات"));
    top.appendChild(el("b", "pt-bal", num(day.done) + " من " + num(day.total)));
    head.appendChild(top);
    head.appendChild(el("div", "pt-sub", "الأسبوع: " + num(week.done) + " من " + num(week.total) + " · " + num(week.days) + " أيام فيها عادات"));
    wrap.appendChild(head);
    var actions = el("div", "pt-actions");
    var open = el("button", "pt-btn wide", "افتح العادات");
    open.type = "button";
    open.onclick = function () { openKid(doc.id); };
    actions.appendChild(open);
    wrap.appendChild(actions);
    return wrap;
  }

  function openKid(kidId) {
    state.kidId = kidId;
    state.day = H.dateKey(new Date());
    refresh();
    hideSheets();
    if (window.RafiqKidsUI && window.RafiqKidsUI.setTab) window.RafiqKidsUI.setTab("habits");
    else showSheet("sheetHabits");
  }

  /* ---------- محرّر العادات ---------- */
  function openEdit() {
    renderEdit();
    showSheet("sheetHabitsEdit");
  }

  function renderEdit() {
    var body = $("hbEditBody");
    if (!body) return;
    body.textContent = "";
    body.appendChild(el("p", "hint", "أي تعديل هنا بيغيّر القايمة لكل الأولاد. علاماتهم المحفوظة بتفضل زي ما هي."));
    H.categories().forEach(function (cat) {
      var card = el("div", "tr-axis");
      var head = el("div", "tr-axis-head");
      var nameIn = document.createElement("input");
      nameIn.type = "text";
      nameIn.className = "home-inline-in";
      nameIn.value = cat.name;
      nameIn.maxLength = 30;
      nameIn.dataset.act = "hb-cat-name";
      nameIn.dataset.cat = cat.id;
      nameIn.setAttribute("aria-label", "اسم القسم");
      head.appendChild(nameIn);
      var del = el("button", "task-del", "✕");
      del.type = "button";
      del.dataset.act = "hb-cat-del";
      del.dataset.cat = cat.id;
      head.appendChild(del);
      card.appendChild(head);
      cat.habits.forEach(function (h) {
        var row = el("div", "hb-edit-row");
        var n1 = document.createElement("input");
        n1.type = "text";
        n1.className = "home-inline-in";
        n1.value = h.name;
        n1.maxLength = 40;
        n1.dataset.act = "hb-habit-name";
        n1.dataset.cat = cat.id;
        n1.dataset.habit = h.id;
        row.appendChild(n1);
        var n2 = document.createElement("input");
        n2.type = "number";
        n2.className = "hb-goal-in";
        n2.value = h.goal;
        n2.min = "0";
        n2.max = "31";
        n2.dataset.act = "hb-habit-goal";
        n2.dataset.cat = cat.id;
        n2.dataset.habit = h.id;
        n2.setAttribute("aria-label", "هدف الشهر");
        row.appendChild(n2);
        var d2 = el("button", "task-del", "✕");
        d2.type = "button";
        d2.dataset.act = "hb-habit-del";
        d2.dataset.cat = cat.id;
        d2.dataset.habit = h.id;
        row.appendChild(d2);
        card.appendChild(row);
      });
      var add = el("button", "btn wide", "أضف عادة");
      add.type = "button";
      add.dataset.act = "hb-habit-add";
      add.dataset.cat = cat.id;
      card.appendChild(add);
      body.appendChild(card);
    });
    var addCat = el("button", "btn wide", "أضف قسم");
    addCat.type = "button";
    addCat.dataset.act = "hb-cat-add";
    body.appendChild(addCat);
    var restore = el("button", "btn wide", "رجّع العادات الأصلية الناقصة");
    restore.type = "button";
    restore.dataset.act = "hb-restore";
    body.appendChild(restore);
    body.appendChild(el("p", "hint", "بيرجّع الأقسام والعادات الأصلية الناقصة بس، من غير ما يمسح أي حاجة ضفتها."));
  }

  /* ---------- البيانات ---------- */
  function openData() {
    var kid = currentKid();
    if (!kid) return;
    var body = $("hbDataBody");
    body.textContent = "";
    var days = Object.keys(H.kidRead(kid.id).log).length;
    body.appendChild(el("p", "hint", "عادات " + kid.name + " لوحدها: " + num(days) + " يوم فيه علامات. مفيش أي حاجة عن إخوته هنا."));
    var row = el("div", "two");
    var dl = el("button", "btn primary", "تنزيل");
    dl.type = "button";
    dl.onclick = function () { S.download(H.payload(kid.id, kid.name), H.fileName(kid.name)); toast("نزل ملف العادات."); };
    var sh = el("button", "btn", "ابعت");
    sh.type = "button";
    sh.onclick = function () {
      S.shareOrDownload(H.payload(kid.id, kid.name), H.fileName(kid.name), "رفيق — عادات " + kid.name).then(function (how) {
        if (how === "downloaded") toast("المشاركة مش متاحة هنا، نزّلناه لك ملف.");
      });
    };
    row.appendChild(dl);
    row.appendChild(sh);
    body.appendChild(row);
    body.appendChild(el("p", "hint", "الاستيراد بيعرض اللي هيتضاف الأول، ومش بيمسح أي علامة عندك."));
    showSheet("sheetHabitsData");
  }

  function onImportFile(file) {
    var kid = currentKid();
    if (!file || !kid) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = H.parseImport(String(reader.result || ""));
      if (!parsed.ok) { toast(parsed.error); return; }
      var pv = H.previewImport(parsed.payload, kid.id);
      if (!pv.total) { toast("كله موجود عندك بالفعل، مفيش جديد."); return; }
      state.importPayload = parsed.payload;
      var body = $("hbDataBody");
      body.textContent = "";
      body.appendChild(el("p", "hint", "هيتضاف من الملف: " + num(pv.addMarks) + " علامة في " + num(pv.addDays) + " يوم." + (pv.overlapDays ? " وفي " + num(pv.overlapDays) + " يوم عنده علامات بالفعل وهتفضل زي ما هي." : "")));
      var row = el("div", "two");
      var yes = el("button", "btn primary", "أضف البيانات");
      yes.type = "button";
      yes.onclick = function () {
        var res = H.applyImport(state.importPayload, kid.id);
        state.importPayload = null;
        hideSheets();
        refresh();
        if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
        toast(res.addMarks ? "اتضاف " + num(res.addMarks) + " علامة." : "مفيش جديد.");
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

  /* ---------- الأحداث ---------- */
  function wire() {
    if ($("tabHabits")) {
      $("tabHabits").addEventListener("click", function () {
        if (window.RafiqKidsUI && window.RafiqKidsUI.setTab) window.RafiqKidsUI.setTab("habits");
        else refresh();
      });
    }
    if ($("hbBody")) {
      $("hbBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        var act = b.dataset.act;
        if (act === "hb-kid") { state.kidId = b.dataset.kid; refresh(); return; }
        if (act === "hb-prev") { state.day = H.dateKey(new Date(new Date(state.day).getTime() - 86400000)); refresh(); return; }
        if (act === "hb-next") {
          var nx = new Date(new Date(state.day).getTime() + 86400000);
          if (H.dateKey(nx) <= H.dateKey(new Date())) { state.day = H.dateKey(nx); refresh(); }
          return;
        }
        if (act === "hb-toggle") {
          var kid = currentKid();
          if (!kid) return;
          var res = H.toggle(kid.id, state.day, b.dataset.habit);
          refresh();
          if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
          if (res && res.done) {
            var hb = H.habitById(res.habit);
            toast("اتعلمت: " + (hb ? hb.habit.name : ""));
          }
          return;
        }
      });
    }
    if ($("btnHbEdit")) $("btnHbEdit").addEventListener("click", openEdit);
    if ($("btnHbData")) $("btnHbData").addEventListener("click", openData);
    if ($("btnHbImport")) $("btnHbImport").addEventListener("click", function () { $("hbFileInput").click(); });
    if ($("hbFileInput")) {
      $("hbFileInput").addEventListener("change", function (e) {
        var f = e.target.files && e.target.files[0];
        e.target.value = "";
        onImportFile(f);
      });
    }
    if ($("hbEditBody")) {
      $("hbEditBody").addEventListener("change", function (e) {
        var t = e.target;
        if (t.dataset.act === "hb-cat-name") { H.updateCategory(t.dataset.cat, { name: t.value }); refresh(); return; }
        if (t.dataset.act === "hb-habit-name") { H.updateHabit(t.dataset.cat, t.dataset.habit, { name: t.value }); refresh(); return; }
        if (t.dataset.act === "hb-habit-goal") { H.updateHabit(t.dataset.cat, t.dataset.habit, { goal: t.value }); refresh(); return; }
      });
      $("hbEditBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        var act = b.dataset.act;
        if (act === "hb-cat-add") {
          var name = window.prompt("اسم القسم الجديد");
          if (!name) return;
          if (!H.addCategory(name)) { toast("اكتب اسم للقسم."); return; }
          renderEdit(); refresh(); toast("اتضاف القسم");
          return;
        }
        if (act === "hb-cat-del") {
          var rc = H.removeCategory(b.dataset.cat);
          if (!rc) return;
          renderEdit(); refresh();
          toast("اتشال القسم", "رجّعه", function () { H.restoreCategory(rc.category, rc.index); renderEdit(); refresh(); });
          return;
        }
        if (act === "hb-habit-add") {
          var hn = window.prompt("اسم العادة الجديدة");
          if (!hn) return;
          if (!H.addHabit(b.dataset.cat, hn, 20)) { toast("اكتب اسم للعادة."); return; }
          renderEdit(); refresh(); toast("اتضافت العادة");
          return;
        }
        if (act === "hb-habit-del") {
          var rh = H.removeHabit(b.dataset.cat, b.dataset.habit);
          if (!rh) return;
          renderEdit(); refresh();
          toast("اتشالت العادة", "رجّعها", function () { H.restoreHabit(rh.catId, rh.habit, rh.index); renderEdit(); refresh(); });
          return;
        }
        if (act === "hb-restore") {
          var added = H.restoreDefaults();
          renderEdit(); refresh();
          toast(added ? "اتضاف " + num(added) + " عادة من الأصل" : "مفيش حاجة ناقصة");
          return;
        }
      });
    }
  }

  H.seedIfEmpty();
  wire();
  refresh();

  window.RafiqHabitsUI = { refresh: refresh, kidBlock: kidBlock, openKid: openKid, openEdit: openEdit };
})();
