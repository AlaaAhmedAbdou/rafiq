/* رفيق — واجهة الملاحظات ودفتر اليوميات */
(function () {
  "use strict";

  var N = window.RafiqNotes;
  var K = window.RafiqKids;
  var S = window.RafiqStore;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }
  function arDigits(v) { return String(v).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[Number(d)]; }); }
  function toast(t, a, fn) { if (UI.toast) UI.toast(t, a, fn); }
  function showSheet(id) { if (UI.showSheet) UI.showSheet(id); }
  function hideSheets() { if (UI.hideSheets) UI.hideSheets(); }

  var state = { kidId: null, view: "notes", tag: "all", day: null, draftTag: "ملاحظة", editId: null,
    q: "", mode: "grid", draftColor: "none", draftTags: ["ملاحظة"], draftText: "", editText: "" };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function kids() { return K.listKids() || []; }
  function currentKid() {
    if (state.kidId === "me") return { id: "me", name: "أنا", me: true };
    var list = kids();
    if (!list.length) return null;
    var found = list.filter(function (k) { return k.id === state.kidId; })[0];
    if (!found) { state.kidId = list[0].id; found = list[0]; }
    return found;
  }
  function todayKey() { return N.dateKey(new Date()); }
  function dayLabel(key) {
    var d = new Date(key + "T00:00:00");
    var days = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
    return days[d.getDay()] + " " + num(d.getDate()) + "/" + num(d.getMonth() + 1);
  }
  function stampLabel(iso) {
    var d = new Date(iso);
    var h = d.getHours(), m = d.getMinutes();
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return num(d.getDate()) + "/" + num(d.getMonth() + 1) + " · " + num(h12) + ":" + arDigits(pad(m)) + (h < 12 ? " ص" : " م");
  }
  function shiftDay(key, delta) {
    var d = new Date(key + "T00:00:00");
    d.setDate(d.getDate() + delta);
    return N.dateKey(d);
  }

  function open(kidId, view) {
    state.kidId = kidId || state.kidId;
    state.view = view || "notes";
    state.tag = "all";
    state.day = todayKey();
    state.editId = null;
    state.draftTag = "ملاحظة";
    state.q = "";
    state.draftColor = "none";
    state.draftTags = ["ملاحظة"];
    state.draftText = "";
    state.editText = "";
    render();
    showSheet("sheetKidNotes");
  }

  /* ---------- الرسم ---------- */
  function render() {
    var body = $("kidNotesBody");
    var kid = currentKid();
    if (!body || !kid) return;
    body.textContent = "";

    if (!kid.me && kids().length > 1) {
      var chips = el("div", "hb-kids");
      kids().forEach(function (k) {
        var b = el("button", "hb-chip" + (k.id === kid.id ? " on" : ""), k.name);
        b.type = "button";
        b.dataset.act = "nt-kid";
        b.dataset.kid = k.id;
        chips.appendChild(b);
      });
      body.appendChild(chips);
    }

    var views = el("div", "lg-toggle");
    [["notes", "الملاحظات"], ["diary", "دفتر اليوم"]].forEach(function (p) {
      var b = el("button", "hb-chip" + (state.view === p[0] ? " on" : ""), p[1]);
      b.type = "button";
      b.dataset.act = "nt-view";
      b.dataset.view = p[0];
      views.appendChild(b);
    });
    body.appendChild(views);

    if (state.view === "notes") {
      if (kid.me) renderKeep(body, kid);
      else renderNotes(body, kid);
    } else renderDiary(body, kid);

    var foot = el("div", "two nt-foot");
    var dataBtn = el("button", "btn", "بيانات الملاحظات");
    dataBtn.type = "button";
    dataBtn.dataset.act = "nt-data";
    foot.appendChild(dataBtn);
    var importBtn = el("button", "btn", "استيراد");
    importBtn.type = "button";
    importBtn.dataset.act = "nt-import";
    foot.appendChild(importBtn);
    body.appendChild(foot);
  }

  function renderNotes(body, kid) {
    var card = el("section", "card");
    card.appendChild(el("div", "tr-axis-head")).appendChild(el("b", null, state.editId ? "تعديل الملاحظة" : "ملاحظة جديدة"));

    var ta = el("textarea", "nt-text");
    ta.id = "ntNewText";
    ta.rows = 3;
    ta.maxLength = 600;
    ta.placeholder = "اكتب اللي لاحظته…";
    if (state.editId) {
      var cur = N.notes(kid.id).filter(function (x) { return x.id === state.editId; })[0];
      if (cur) ta.value = cur.text;
    }
    card.appendChild(ta);

    var tags = el("div", "lg-toggle nt-tags");
    N.TAGS.forEach(function (t) {
      var b = el("button", "hb-chip" + ((state.editId ? state.editTagNow : state.draftTag) === t ? " on" : ""), t);
      b.type = "button";
      b.dataset.act = "nt-tag";
      b.dataset.tag = t;
      tags.appendChild(b);
    });
    card.appendChild(tags);

    var row = el("div", "two");
    var save = el("button", "btn primary", state.editId ? "حفظ التعديل" : "أضف الملاحظة");
    save.type = "button";
    save.dataset.act = "nt-save";
    row.appendChild(save);
    if (state.editId) {
      var cancel = el("button", "btn", "إلغاء");
      cancel.type = "button";
      cancel.dataset.act = "nt-cancel";
      row.appendChild(cancel);
    }
    card.appendChild(row);
    body.appendChild(card);

    var list = el("section", "card");
    var head = el("div", "tr-axis-head");
    head.appendChild(el("b", null, "ملاحظات " + kid.name));
    head.appendChild(el("span", null, num(N.notesCount(kid.id)) + " ملاحظة"));
    list.appendChild(head);

    var filters = el("div", "lg-toggle");
    [["all", "الكل"]].concat(N.TAGS.map(function (t) { return [t, t]; })).forEach(function (f) {
      var b = el("button", "hb-chip" + (state.tag === f[0] ? " on" : ""), f[1]);
      b.type = "button";
      b.dataset.act = "nt-filter";
      b.dataset.tag = f[0];
      filters.appendChild(b);
    });
    list.appendChild(filters);

    var items = N.notes(kid.id, state.tag);
    if (!items.length) {
      list.appendChild(el("p", "hint", state.tag === "all" ? "لسه مفيش ملاحظات. أي حاجة تلاحظها اكتبها هنا." : "مفيش ملاحظات بالوسم ده."));
    } else {
      var ul = el("ul", "home-list");
      items.forEach(function (n) {
        var li = el("li", "home-row nt-row");
        var main = el("span", "home-row-main");
        var top = el("span", "home-row-top");
        top.appendChild(el("b", null, n.tag));
        top.appendChild(el("span", "home-chip due", stampLabel(n.ts)));
        main.appendChild(top);
        main.appendChild(el("small", "nt-note-text", n.text));
        li.appendChild(main);
        var acts = el("span", "nt-acts");
        var ed = el("button", "icon-btn", "✎");
        ed.type = "button";
        ed.setAttribute("aria-label", "تعديل");
        ed.dataset.act = "nt-edit";
        ed.dataset.id = n.id;
        acts.appendChild(ed);
        var del = el("button", "icon-btn", "✕");
        del.type = "button";
        del.setAttribute("aria-label", "حذف");
        del.dataset.act = "nt-del";
        del.dataset.id = n.id;
        acts.appendChild(del);
        li.appendChild(acts);
        ul.appendChild(li);
      });
      list.appendChild(ul);
    }
    body.appendChild(list);
  }

  /* ---------- لوحة الملاحظات بشكل Keep (مساحة «أنا») ---------- */
  var COLOR_NAMES = { none: "بدون لون", yellow: "أصفر", green: "أخضر", blue: "أزرق", pink: "وردي", purple: "بنفسجي" };
  function colorDot(color, act, id) {
    var b = el("button", "nt-dot" + (color === "none" ? " is-none" : ""));
    b.type = "button";
    b.dataset.act = act;
    if (id) b.dataset.id = id;
    b.dataset.color = color;
    b.setAttribute("aria-label", "لون " + (COLOR_NAMES[color] || color));
    b.style.background = color === "none" ? "transparent" : "var(--note-" + color + ")";
    return b;
  }

  function renderKeep(body, kid) {
    /* المحرر */
    var card = el("section", "card");
    card.appendChild(el("div", "tr-axis-head")).appendChild(el("b", null, state.editId ? "تعديل الملاحظة" : "ملاحظة جديدة"));

    var ta = el("textarea", "nt-text");
    ta.id = "ntNewText";
    ta.rows = 3;
    ta.maxLength = 600;
    ta.placeholder = "اكتب ملاحظة… أو سطر في القايمة تحت";
    if (state.editId) {
      var cur = N.notes("me").filter(function (x) { return x.id === state.editId; })[0];
      ta.value = state.editText || (cur ? cur.text : "");
    } else {
      ta.value = state.draftText;
    }
    card.appendChild(ta);

    var colors = el("div", "nt-colors");
    N.COLORS.forEach(function (c) {
      var b = colorDot(c, "nt-color-draft", null);
      if ((state.editId ? state.editColorNow : state.draftColor) === c) b.classList.add("on");
      colors.appendChild(b);
    });
    card.appendChild(colors);

    var tagsWrap = el("div", "lg-toggle nt-tags");
    var chosen = state.editId ? (state.editTagsNow || []) : state.draftTags;
    N.TAGS.forEach(function (t) {
      var b = el("button", "hb-chip" + (chosen.indexOf(t) >= 0 ? " on" : ""), t);
      b.type = "button";
      b.dataset.act = "nt-dtag";
      b.dataset.tag = t;
      tagsWrap.appendChild(b);
    });
    card.appendChild(tagsWrap);

    var row = el("div", "two");
    var save = el("button", "btn primary", state.editId ? "حفظ التعديل" : "أضف الملاحظة");
    save.type = "button";
    save.dataset.act = "nt-save";
    row.appendChild(save);
    if (state.editId) {
      var cancel = el("button", "btn", "إلغاء");
      cancel.type = "button";
      cancel.dataset.act = "nt-cancel";
      row.appendChild(cancel);
    }
    card.appendChild(row);
    body.appendChild(card);

    /* اللوحة */
    var board = N.board("me", { q: state.q, tag: state.tag });
    var list = el("section", "card");
    var head = el("div", "tr-axis-head");
    head.appendChild(el("b", null, "ملاحظاتي"));
    var filtering = !!state.q || state.tag !== "all";
    head.appendChild(el("span", null, num(filtering ? board.total : N.notesCount("me")) + " ملاحظة"));
    list.appendChild(head);

    var tools = el("div", "nt-tools");
    var search = el("input", "nt-search");
    search.id = "ntSearch";
    search.type = "search";
    search.placeholder = "دوّر في الملاحظات…";
    search.setAttribute("aria-label", "بحث في الملاحظات");
    search.value = state.q;
    tools.appendChild(search);
    var modeBtn = el("button", "icon-btn nt-modebtn");
    modeBtn.type = "button";
    modeBtn.dataset.act = "nt-mode";
    modeBtn.setAttribute("aria-label", state.mode === "grid" ? "اعرض كقايمة" : "اعرض كشبكة");
    modeBtn.innerHTML = state.mode === "grid"
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="7" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><rect x="13" y="4" width="7" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><rect x="4" y="13" width="7" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/><rect x="13" y="13" width="7" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>';
    tools.appendChild(modeBtn);
    list.appendChild(tools);

    var filters = el("div", "lg-toggle");
    [["all", "الكل"]].concat(N.TAGS.map(function (t) { return [t, t]; })).forEach(function (f) {
      var b = el("button", "hb-chip" + (state.tag === f[0] ? " on" : ""), f[1]);
      b.type = "button";
      b.dataset.act = "nt-filter";
      b.dataset.tag = f[0];
      filters.appendChild(b);
    });
    list.appendChild(filters);

    if (!board.total) {
      list.appendChild(el("p", "hint", state.q ? "مفيش ملاحظة فيها «" + state.q + "»." : (state.tag === "all" ? "لسه مفيش ملاحظات. اكتب أول واحدة فوق." : "مفيش ملاحظات بالوسم ده.")));
    } else {
      var wrap = el("div", "nt-board" + (state.mode === "grid" ? " grid" : ""));
      board.pinned.concat(board.others).forEach(function (n) {
        wrap.appendChild(noteCard(n));
      });
      list.appendChild(wrap);
    }
    body.appendChild(list);
  }

  function noteCard(n) {
    var card = el("article", "nt-card");
    card.dataset.color = n.color || "none";
    if (n.pinned) card.classList.add("is-pinned");

    var top = el("div", "nt-card-top");
    var dot = colorDot(n.color || "none", "nt-cyc", n.id);
    dot.title = "غيّر اللون";
    top.appendChild(dot);
    var pin = el("button", "icon-btn nt-pin" + (n.pinned ? " on" : ""));
    pin.type = "button";
    pin.dataset.act = "nt-pin";
    pin.dataset.id = n.id;
    pin.setAttribute("aria-pressed", n.pinned ? "true" : "false");
    pin.setAttribute("aria-label", n.pinned ? "شيل التثبيت" : "ثبّت فوق");
    pin.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4h6l-1 5 3.5 3.2H6.5L10 9 9 4Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 12.5V20" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
    top.appendChild(pin);
    var acts = el("span", "nt-acts");
    var ed = el("button", "icon-btn", "✎");
    ed.type = "button";
    ed.dataset.act = "nt-edit";
    ed.dataset.id = n.id;
    ed.setAttribute("aria-label", "تعديل");
    acts.appendChild(ed);
    var del = el("button", "icon-btn", "✕");
    del.type = "button";
    del.dataset.act = "nt-del";
    del.dataset.id = n.id;
    del.setAttribute("aria-label", "حذف");
    acts.appendChild(del);
    top.appendChild(acts);
    card.appendChild(top);

    if (n.text) card.appendChild(el("p", "nt-note-text", n.text));

    if ((n.items || []).length) {
      var ul = el("ul", "nt-items");
      n.items.forEach(function (it) {
        var li = el("li", "nt-item" + (it.done ? " done" : ""));
        var cb = el("button", "nt-check");
        cb.type = "button";
        cb.dataset.act = "nt-item-toggle";
        cb.dataset.id = n.id;
        cb.dataset.item = it.id;
        cb.setAttribute("aria-pressed", it.done ? "true" : "false");
        cb.setAttribute("aria-label", it.done ? "شيل علامة " + it.text : "علّم على " + it.text);
        cb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        var txt = el("span", "nt-item-text", it.text);
        var rm = el("button", "nt-item-del", "✕");
        rm.type = "button";
        rm.dataset.act = "nt-item-del";
        rm.dataset.id = n.id;
        rm.dataset.item = it.id;
        rm.setAttribute("aria-label", "احذف البند");
        li.appendChild(cb);
        li.appendChild(txt);
        li.appendChild(rm);
        ul.appendChild(li);
      });
      card.appendChild(ul);
    }

    var add = el("form", "nt-item-add");
    add.dataset.id = n.id;
    var inp = el("input", "nt-item-input");
    inp.type = "text";
    inp.maxLength = 160;
    inp.placeholder = "أضف بند للقايمة";
    inp.setAttribute("aria-label", "بند جديد في " + (n.text || "الملاحظة"));
    var addBtn = el("button", "nt-item-btn", "+");
    addBtn.type = "submit";
    addBtn.setAttribute("aria-label", "إضافة بند");
    add.appendChild(inp);
    add.appendChild(addBtn);
    card.appendChild(add);

    if ((n.tags || []).length) {
      var tw = el("div", "nt-card-tags");
      n.tags.forEach(function (t) {
        tw.appendChild(el("span", "nt-tag", t));
      });
      card.appendChild(tw);
    }
    return card;
  }

  function renderDiary(body, kid) {
    var day = state.day || todayKey();
    var entry = N.entryOf(kid.id, day);
    var card = el("section", "card");
    var head = el("div", "tr-axis-head");
    head.appendChild(el("b", null, "دفتر اليوم"));
    head.appendChild(el("span", null, num(N.diaryCount(kid.id)) + " يوم مكتوب"));
    card.appendChild(head);

    var nav = el("div", "nt-daynav");
    var prev = el("button", "icon-btn", "‹");
    prev.type = "button";
    prev.dataset.act = "nt-day";
    prev.dataset.day = shiftDay(day, -1);
    prev.setAttribute("aria-label", "اليوم السابق");
    nav.appendChild(prev);
    var mid = el("div", "nt-daymid");
    mid.appendChild(el("b", null, day === todayKey() ? "النهاردة" : dayLabel(day)));
    if (day !== todayKey()) mid.appendChild(el("small", null, dayLabel(day)));
    nav.appendChild(mid);
    var next = el("button", "icon-btn", "›");
    next.type = "button";
    next.dataset.act = "nt-day";
    next.dataset.day = shiftDay(day, 1);
    next.disabled = day >= todayKey();
    next.setAttribute("aria-label", "اليوم التالي");
    nav.appendChild(next);
    card.appendChild(nav);

    var ta = el("textarea", "nt-text");
    ta.id = "ntDiaryText";
    ta.rows = 4;
    ta.maxLength = 1200;
    ta.placeholder = "إيه اللي حصل النهاردة؟";
    if (entry) ta.value = entry.text;
    card.appendChild(ta);

    var row = el("div", "two");
    var save = el("button", "btn primary", "حفظ اليوم");
    save.type = "button";
    save.dataset.act = "nt-diary-save";
    row.appendChild(save);
    if (entry) {
      var clear = el("button", "btn", "امسح اليوم");
      clear.type = "button";
      clear.dataset.act = "nt-diary-clear";
      row.appendChild(clear);
    }
    card.appendChild(row);
    var streak = N.diaryStreak(kid.id, new Date());
    if (streak > 1) card.appendChild(el("p", "hint", num(streak) + " يوم ورا بعض بيكتب. كمّل."));
    body.appendChild(card);

    var list = el("section", "card");
    list.appendChild(el("div", "tr-axis-head")).appendChild(el("b", null, "آخر الأيام"));
    var items = N.diary(kid.id, 30);
    if (!items.length) {
      list.appendChild(el("p", "hint", "لسه مفيش أيام مكتوبة."));
    } else {
      var ul = el("ul", "home-list");
      items.forEach(function (d) {
        var li = el("li", "home-row nt-row");
        var main = el("span", "home-row-main");
        var top = el("span", "home-row-top");
        top.appendChild(el("b", null, dayLabel(d.date)));
        if (d.date === todayKey()) top.appendChild(el("span", "home-chip due", "النهاردة"));
        main.appendChild(top);
        main.appendChild(el("small", "nt-note-text", d.text));
        li.appendChild(main);
        var acts = el("span", "nt-acts");
        var go = el("button", "icon-btn", "↗");
        go.type = "button";
        go.setAttribute("aria-label", "افتح اليوم");
        go.dataset.act = "nt-open-day";
        go.dataset.day = d.date;
        acts.appendChild(go);
        li.appendChild(acts);
        ul.appendChild(li);
      });
      list.appendChild(ul);
    }
    body.appendChild(list);
  }

  /* ---------- البيانات ---------- */
  function openData() {
    var kid = currentKid();
    if (!kid) return;
    var body = $("kidNotesBody");
    body.textContent = "";
    body.appendChild(el("p", "hint", "ملاحظات ويوميات " + kid.name + " لوحده: " + num(N.notesCount(kid.id)) + " ملاحظة و" + num(N.diaryCount(kid.id)) + " يوم. مفيش أي حاجة عن إخوته هنا."));
    var row = el("div", "two");
    var dl = el("button", "btn primary", "تنزيل");
    dl.type = "button";
    dl.onclick = function () { S.download(N.payload(kid.id, kid.name), N.fileName(kid.name)); toast("نزل ملف الملاحظات."); };
    var sh = el("button", "btn", "ابعت");
    sh.type = "button";
    sh.onclick = function () {
      S.shareOrDownload(N.payload(kid.id, kid.name), N.fileName(kid.name), "رفيق — ملاحظات " + kid.name).then(function (how) {
        if (how === "downloaded") toast("المشاركة مش متاحة هنا، نزّلناه لك ملف.");
      });
    };
    row.appendChild(dl);
    row.appendChild(sh);
    body.appendChild(row);
    body.appendChild(el("p", "hint", "الاستيراد بيعرض اللي هيتضاف الأول، ومش بيمسح أي ملاحظة عندك."));
    var back = el("button", "btn wide", "رجوع");
    back.type = "button";
    back.dataset.act = "nt-back";
    body.appendChild(back);
  }

  function onImportFile(file) {
    var kid = currentKid();
    if (!file || !kid) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = N.parseImport(String(reader.result || ""));
      if (!parsed.ok) { toast(parsed.error); return; }
      var pv = N.previewImport(parsed.payload, kid.id);
      if (!pv.total) { toast("كله موجود عندك بالفعل، مفيش جديد."); return; }
      state.importPayload = parsed.payload;
      var body = $("kidNotesBody");
      body.textContent = "";
      var msg = "هيتضاف من الملف: " + num(pv.addNotes) + " ملاحظة و" + num(pv.addDiary) + " يوم.";
      if (pv.overlapDiary) msg += " وفي " + num(pv.overlapDiary) + " يوم مكتوب عندك بالفعل وهيفضل زي ما هو.";
      body.appendChild(el("p", "hint", msg));
      var row = el("div", "two");
      var yes = el("button", "btn primary", "أضف البيانات");
      yes.type = "button";
      yes.onclick = function () {
        var res = N.applyImport(state.importPayload, kid.id);
        state.importPayload = null;
        hideSheets();
        if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
        toast(res.added ? "اتضاف " + num(res.added) + " حاجة." : "مفيش جديد.");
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
    var wrap = el("div", "pt-block");
    var head = el("div", "pt-head");
    var top = el("div", "pt-top");
    top.appendChild(el("span", "pt-label", "الملاحظات واليوميات"));
    top.appendChild(el("b", "pt-bal", num(N.notesCount(doc.id)) + " ملاحظة"));
    head.appendChild(top);
    head.appendChild(el("div", "pt-sub", "دفتر اليوم: " + num(N.diaryCount(doc.id)) + " يوم · آخر ٧ أيام " + num(recentDays(doc.id, 7))));
    wrap.appendChild(head);
    var actions = el("div", "pt-actions");
    var b = el("button", "pt-btn wide", "افتح الملاحظات واليوميات");
    b.type = "button";
    b.onclick = function () { open(doc.id); };
    actions.appendChild(b);
    wrap.appendChild(actions);
    return wrap;
  }
  function recentDays(kidId, days) {
    var have = {};
    N.diary(kidId).forEach(function (d) { have[d.date] = true; });
    var count = 0;
    for (var i = 0; i < days; i++) {
      var d = new Date();
      d.setDate(d.getDate() - i);
      if (have[N.dateKey(d)]) count++;
    }
    return count;
  }

  /* ---------- الأحداث ---------- */
  function saveNote() {
    var kid = currentKid();
    var ta = $("ntNewText");
    if (!kid || !ta) return;
    var text = ta.value.trim();
    if (!text) { toast("اكتب الملاحظة الأول."); return; }
    if (state.editId) {
      var patch = { text: text };
      if (kid.me) {
        patch.tags = state.editTagsNow || ["ملاحظة"];
        patch.color = state.editColorNow || "none";
      } else if (state.editTagNow) {
        patch.tag = state.editTagNow;
      }
      N.updateNote(kid.id, state.editId, patch);
      state.editId = null;
      state.editTagNow = null;
      state.editTagsNow = null;
      state.editColorNow = null;
      state.editText = "";
      toast("اتحفظ التعديل.");
    } else {
      var made = N.addNote(kid.id, text, kid.me ? (state.draftTags[0] || "ملاحظة") : state.draftTag);
      if (!made) { toast("مش قادر أحفظ الملاحظة."); return; }
      if (kid.me) {
        N.setTags(kid.id, made.id, state.draftTags);
        N.setColor(kid.id, made.id, state.draftColor);
      }
      state.draftTag = "ملاحظة";
      state.draftTags = ["ملاحظة"];
      state.draftColor = "none";
      state.draftText = "";
      toast("اتضافت الملاحظة.");
    }
    render();
    if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
  }

  function saveDiary() {
    var kid = currentKid();
    var ta = $("ntDiaryText");
    if (!kid || !ta) return;
    var day = state.day || todayKey();
    var res = N.saveEntry(kid.id, day, ta.value);
    if (res && res.removed) toast("اليوم فضل فاضي.");
    else toast("اتحفظ يوم " + (day === todayKey() ? "النهاردة" : dayLabel(day)) + ".");
    render();
    if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
  }

  function wire() {
    if ($("kidNotesBody")) {
      $("kidNotesBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        var act = b.dataset.act;
        if (act === "nt-kid") { state.kidId = b.dataset.kid; state.editId = null; render(); return; }
        if (act === "nt-view") { state.view = b.dataset.view; state.editId = null; state.day = state.day || todayKey(); render(); return; }
        if (act === "nt-tag") {
          if (state.editId) { state.editTagNow = b.dataset.tag; render(); }
          else { state.draftTag = b.dataset.tag; render(); }
          return;
        }
        if (act === "nt-filter") { state.tag = b.dataset.tag; render(); return; }
        if (act === "nt-color-draft") {
          if (state.editId) state.editColorNow = b.dataset.color;
          else state.draftColor = b.dataset.color;
          render();
          return;
        }
        if (act === "nt-dtag") {
          var t = b.dataset.tag;
          var cur = state.editId ? (state.editTagsNow || []).slice() : state.draftTags.slice();
          var at = cur.indexOf(t);
          if (at >= 0) { if (cur.length > 1) cur.splice(at, 1); }
          else if (cur.length < 4) cur.push(t);
          if (state.editId) state.editTagsNow = cur;
          else state.draftTags = cur;
          render();
          return;
        }
        if (act === "nt-pin") {
          var pinKid = currentKid();
          if (pinKid) N.togglePin(pinKid.id, b.dataset.id);
          render();
          return;
        }
        if (act === "nt-cyc") {
          var cycKid = currentKid();
          if (!cycKid) return;
          var n0 = N.notes(cycKid.id).filter(function (x) { return x.id === b.dataset.id; })[0];
          var order = N.COLORS;
          var nextC = order[(order.indexOf(n0 && n0.color ? n0.color : "none") + 1) % order.length];
          N.setColor(cycKid.id, b.dataset.id, nextC);
          render();
          return;
        }
        if (act === "nt-item-toggle") {
          var itKid = currentKid();
          if (itKid) N.toggleItem(itKid.id, b.dataset.id, b.dataset.item);
          render();
          return;
        }
        if (act === "nt-item-del") {
          var rmKid = currentKid();
          if (rmKid) N.removeItem(rmKid.id, b.dataset.id, b.dataset.item);
          render();
          return;
        }
        if (act === "nt-mode") { state.mode = state.mode === "grid" ? "list" : "grid"; render(); return; }
        if (act === "nt-save") { saveNote(); return; }
        if (act === "nt-cancel") { state.editId = null; state.editTagNow = null; state.editTagsNow = null; state.editColorNow = null; state.editText = ""; render(); return; }
        if (act === "nt-edit") {
          state.editId = b.dataset.id;
          var cur = N.notes(state.kidId).filter(function (x) { return x.id === state.editId; })[0];
          state.editTagNow = cur ? cur.tag : null;
          if (cur) {
            state.editTagsNow = (cur.tags || [cur.tag]).slice();
            state.editColorNow = cur.color || "none";
            state.editText = cur.text;
          }
          render();
          return;
        }
        if (act === "nt-del") {
          var removed = N.removeNote(state.kidId, b.dataset.id);
          if (!removed) { toast("مش لاقي الملاحظة."); return; }
          render();
          if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
          toast("اتشالت الملاحظة.", "رجّعها", function () {
            N.restoreNote(state.kidId, removed.note, removed.index);
            render();
            if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
            toast("رجعت الملاحظة.");
          });
          return;
        }
        if (act === "nt-day" || act === "nt-open-day") {
          var d = b.dataset.day;
          if (d > todayKey()) return;
          state.day = d;
          render();
          return;
        }
        if (act === "nt-diary-save") { saveDiary(); return; }
        if (act === "nt-diary-clear") {
          var kid = currentKid();
          if (!kid) return;
          N.saveEntry(kid.id, state.day || todayKey(), "");
          render();
          toast("اتمسح يوم " + dayLabel(state.day || todayKey()) + ".");
          return;
        }
        if (act === "nt-data") { openData(); return; }
        if (act === "nt-import") { if ($("ntFileInput")) $("ntFileInput").click(); return; }
        if (act === "nt-back") { render(); return; }
      });
    }
    var nb = $("kidNotesBody");
    if (nb) {
      nb.addEventListener("input", function (e) {
        if (e.target && e.target.id === "ntNewText") {
          if (state.editId) state.editText = e.target.value;
          else state.draftText = e.target.value;
          return;
        }
        if (e.target && e.target.id === "ntSearch") {
          state.q = e.target.value;
          var pos = e.target.selectionStart;
          render();
          var again = $("ntSearch");
          if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (err) { /* مش مشكلة */ } }
        }
      });
      nb.addEventListener("submit", function (e) {
        var form = e.target;
        if (!form || !form.classList || !form.classList.contains("nt-item-add")) return;
        e.preventDefault();
        var kid2 = currentKid();
        var input = form.querySelector(".nt-item-input");
        var v = input ? String(input.value || "").trim() : "";
        if (!kid2 || !v) return;
        N.addItem(kid2.id, form.dataset.id, v);
        render();
        var again2 = document.querySelector('.nt-item-add[data-id="' + form.dataset.id + '"] .nt-item-input');
        if (again2) again2.focus();
      });
    }
    if ($("ntFileInput")) {
      $("ntFileInput").addEventListener("change", function (e) {
        var f = e.target.files && e.target.files[0];
        e.target.value = "";
        onImportFile(f);
      });
    }
  }

  wire();
  window.RafiqNotesUI = { open: open, kidBlock: kidBlock };
})();
