/* رفيق — واجهة التقويم والدروس */
(function () {
  "use strict";

  var S = window.RafiqStore;
  var K = window.RafiqKids;
  var C = window.RafiqCal;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };

  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  function ad(x) { return String(x).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[Number(d)]; }); }
  function toast(t, a, fn, ms) { if (UI.toast) UI.toast(t, a, fn, ms); }
  function showSheet(id) { if (UI.showSheet) UI.showSheet(id); }
  function hideSheets() { if (UI.hideSheets) UI.hideSheets(); }

  function fmtTime(t) {
    if (!C.isTime(t)) return "";
    var p = String(t).split(":");
    var h = Number(p[0]);
    var ap = h < 12 ? "ص" : "م";
    var h12 = h % 12;
    if (h12 === 0) h12 = 12;
    return ad(h12) + ":" + ad(String(p[1]).padStart(2, "0")) + " " + ap;
  }
  /* اختيار الوقت بقايمة عربية بدل حقل الوقت اللي بيفضل لاتيني */
  function timeOptions() {
    var out = [];
    for (var h = 6; h <= 23; h++) {
      for (var m = 0; m < 60; m += 15) {
        out.push(String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0"));
      }
    }
    return out;
  }
  function fillTimes(sel, value, allowEmpty) {
    if (!sel) return;
    sel.textContent = "";
    if (allowEmpty) {
      var o0 = document.createElement("option");
      o0.value = "";
      o0.textContent = "من غير وقت";
      sel.appendChild(o0);
    }
    timeOptions().forEach(function (t) {
      var o = document.createElement("option");
      o.value = t;
      o.textContent = fmtTime(t);
      sel.appendChild(o);
    });
    var v = value && C.isTime(value) ? value : (allowEmpty ? "" : "16:00");
    if (v && sel.querySelector('option[value="' + v + '"]') === null) {
      var o2 = document.createElement("option");
      o2.value = v;
      o2.textContent = fmtTime(v);
      sel.appendChild(o2);
    }
    sel.value = v;
  }

  var ARD = new Intl.DateTimeFormat("ar-EG", { weekday: "long", day: "numeric", month: "long" });
  var ARS = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long" });
  var ARMY = new Intl.DateTimeFormat("ar-EG", { month: "long", year: "numeric" });
  function dayLabel(key) { try { return ARD.format(C.parseKey(key)); } catch (e) { return key; } }
  function shortLabel(key) { try { return ARS.format(C.parseKey(key)); } catch (e) { return key; } }
  function monthLabel(d) { try { return ARMY.format(d); } catch (e) { return ""; } }

  var state = {
    view: "day",
    cursor: C.dateKey(new Date()),
    owner: "all",
    editEvent: null,
    editOwner: null,
    kidId: null,
    importPayload: null
  };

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
  function chip(text, cls) { return el("span", cls || "cal-chip", text); }

  /* مناسبات الأقارب: بتتقرا من مساحة الأهل للعرض بس، ومش بتتخزن في التقويم ولا بتنزل مع ملفه */
  function famOcc(key) {
    var F = window.RafiqFamily;
    if (!F || !F.occasionsOn) return [];
    try { return F.occasionsOn(key) || []; } catch (e) { return []; }
  }
  function occasionRow(o) {
    var li = el("li", "cal-row occasion");
    li.appendChild(el("span", "cal-time allday", "مناسبة"));
    var main = el("span", "cal-main");
    main.appendChild(el("b", null, o.kind === "birthday" ? "عيد ميلاد " + o.personName : "ذكرى " + o.personName));
    var bits = ["من الأقارب"];
    if (o.age) bits.push(o.kind === "birthday" ? "يكمل " + num(o.age) + " سنة" : num(o.age) + " سنة");
    if (o.relation) bits.push(o.relation);
    main.appendChild(el("small", null, bits.join(" · ")));
    li.appendChild(main);
    return li;
  }

  /* ---------- العنوان والفلاتر ---------- */
  function renderBar() {
    var title = "";
    var d = C.parseKey(state.cursor);
    if (state.view === "day") title = dayLabel(state.cursor);
    else if (state.view === "week") {
      var s0 = C.startOfWeek(d), s1 = C.addDays(s0, 6);
      title = shortLabel(C.dateKey(s0)) + " — " + shortLabel(C.dateKey(s1));
    } else title = monthLabel(d);
    $("calTitle").textContent = title;

    Array.prototype.forEach.call(document.querySelectorAll("#calViews [data-view]"), function (b) {
      var on = b.dataset.view === state.view;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });

    var wrap = $("calOwners");
    wrap.textContent = "";
    var owners = [{ id: "all", name: "الكل" }, { id: "family", name: "العيلة" }];
    K.listKids().forEach(function (k) { owners.push({ id: k.id, name: k.name }); });
    owners.forEach(function (o) {
      var b = btn(o.name, "cal-owner", { owner: o.id }, "cal-pill" + (state.owner === o.id ? " on" : ""));
      wrap.appendChild(b);
    });
  }

  /* ---------- يوم ---------- */
  function eventRow(ev, showOwner) {
    var li = el("li", "cal-row");
    var time = el("span", "cal-time" + (ev.time ? "" : " allday"), ev.time ? fmtTime(ev.time) : "طول اليوم");
    var main = el("span", "cal-main");
    main.appendChild(el("b", null, ev.title));
    var bits = [];
    if (ev.place) bits.push(ev.place);
    if (ev.repeat && ev.repeat !== "none") bits.push(C.REPEATS[ev.repeat]);
    if (showOwner) bits.push(ev.ownerName);
    if (ev.note) bits.push(ev.note);
    if (bits.length) main.appendChild(el("small", null, bits.join(" · ")));
    var ops = el("span", "cal-ops");
    if (ev.owner === "family") {
      ops.appendChild(btn("✕", "cal-del-event", { event: ev.id, owner: "family" }, "task-del"));
    } else {
      ops.appendChild(btn("✕", "cal-del-event", { event: ev.id, owner: ev.owner }, "task-del"));
    }
    li.appendChild(time);
    li.appendChild(main);
    li.appendChild(ops);
    return li;
  }

  function lessonRow(l, withKid) {
    var li = el("li", "cal-row lesson");
    var time = el("span", "cal-time", fmtTime(l.time));
    var main = el("span", "cal-main");
    main.appendChild(el("b", null, l.subject + (withKid ? " · " + l.kidName : "")));
    var bits = [];
    if (l.teacher) bits.push(l.teacher);
    if (l.place) bits.push(l.place);
    if (bits.length) main.appendChild(el("small", null, bits.join(" · ")));
    var ops = el("span", "cal-ops");
    var present = btn("حضر", "cal-att", { lesson: l.id, kid: l.kidId || l.kid, date: l.dateKey || state.cursor, status: "present" }, "mini" + (l.status === "present" ? " on" : ""));
    var absent = btn("فات", "cal-att", { lesson: l.id, kid: l.kidId || l.kid, date: l.dateKey || state.cursor, status: "absent" }, "mini" + (l.status === "absent" ? " on" : ""));
    ops.appendChild(present);
    ops.appendChild(absent);
    li.appendChild(time);
    li.appendChild(main);
    li.appendChild(ops);
    return li;
  }

  function renderDay() {
    var wrap = $("calBody");
    wrap.textContent = "";

    var card = el("section", "card");
    var head = el("div", "card-head");
    head.appendChild(el("h2", null, "مواعيد " + (state.cursor === C.dateKey(new Date()) ? "النهاردة" : dayLabel(state.cursor))));
    var evs = C.eventsOn(state.cursor, state.owner);
    var occ = famOcc(state.cursor);
    head.appendChild(el("span", "count", num(evs.length + occ.length) + " موعد"));
    card.appendChild(head);
    var ul = el("ul", "cal-list");
    if (!evs.length && !occ.length) card.appendChild(el("p", "empty", "مفيش مواعيد في اليوم ده."));
    else {
      evs.forEach(function (ev) { ul.appendChild(eventRow(ev, state.owner === "all")); });
      occ.forEach(function (o) { ul.appendChild(occasionRow(o)); });
      card.appendChild(ul);
      if (occ.length) card.appendChild(el("p", "hint", "مناسبات الأقارب جاية من مساحة الأهل للعرض بس، ومش بتنزل مع ملف التقويم."));
    }
    var addBtn = btn("أضف موعد", "cal-add-event", { date: state.cursor }, "btn primary wide");
    card.appendChild(addBtn);
    wrap.appendChild(card);

    /* الحصص */
    var lcard = el("section", "card");
    var lhead = el("div", "card-head");
    var lessons = C.lessonsOn(state.cursor, state.owner === "family" ? "none" : state.owner);
    lhead.appendChild(el("h2", null, "حصص " + C.DAYS[C.parseKey(state.cursor).getDay()]));
    lhead.appendChild(el("span", "count", num(lessons.length) + " حصة"));
    lcard.appendChild(lhead);
    if (!lessons.length) lcard.appendChild(el("p", "empty", "مفيش حصص في اليوم ده."));
    else {
      var lu = el("ul", "cal-list");
      lessons.forEach(function (l) { lu.appendChild(lessonRow(l, state.owner === "all")); });
      lcard.appendChild(lu);
    }
    lcard.appendChild(el("p", "hint", "علّم «حضر» أو «فات» على كل حصة. الحضور بيتحفظ في مساحة الولد لوحده."));
    wrap.appendChild(lcard);
  }

  /* ---------- أسبوع ---------- */
  function renderWeek() {
    var wrap = $("calBody");
    wrap.textContent = "";
    var start = C.startOfWeek(C.parseKey(state.cursor));
    for (var i = 0; i < 7; i++) {
      var key = C.dateKey(C.addDays(start, i));
      var evs = C.eventsOn(key, state.owner);
      var occ = famOcc(key);
      var lessons = C.lessonsOn(key, state.owner === "family" ? "none" : state.owner);
      var card = el("section", "card cal-day-card" + (key === C.dateKey(new Date()) ? " today" : ""));
      var head = el("button", "cal-day-head");
      head.type = "button";
      head.dataset.act = "cal-open-day";
      head.dataset.date = key;
      var hd = el("span", "cal-day-name", dayLabel(key));
      var cnt = el("span", "count", num(evs.length + occ.length) + " موعد · " + num(lessons.length) + " حصة");
      head.appendChild(hd);
      head.appendChild(cnt);
      card.appendChild(head);
      if (evs.length || lessons.length || occ.length) {
        var ul = el("ul", "cal-list");
        evs.forEach(function (ev) { ul.appendChild(eventRow(ev, state.owner === "all")); });
        occ.forEach(function (o) { ul.appendChild(occasionRow(o)); });
        lessons.forEach(function (l) { ul.appendChild(lessonRow(l, true)); });
        card.appendChild(ul);
      } else {
        card.appendChild(el("p", "empty small", "فاضي"));
      }
      wrap.appendChild(card);
    }
  }

  /* ---------- شهر ---------- */
  function renderMonth() {
    var wrap = $("calBody");
    wrap.textContent = "";
    var d = C.parseKey(state.cursor);
    var first = C.startOfMonth(d);
    var start = C.startOfWeek(first);
    var card = el("section", "card");
    var head = el("div", "card-head");
    head.appendChild(el("h2", null, monthLabel(first)));
    head.appendChild(el("span", "count", num(C.daysInMonth(d)) + " يوم"));
    card.appendChild(head);

    var grid = el("div", "cal-grid");
    ["سبت", "حد", "اتنين", "تلات", "أربع", "خميس", "جمعة"].forEach(function (w) {
      grid.appendChild(el("span", "cal-grid-head", w));
    });
    for (var i = 0; i < 42; i++) {
      var key = C.dateKey(C.addDays(start, i));
      var inMonth = C.parseKey(key).getMonth() === d.getMonth();
      var evs = C.eventsOn(key, state.owner);
      var occ = famOcc(key);
      var lessons = C.lessonsOn(key, state.owner === "family" ? "none" : state.owner);
      var cell = el("button", "cal-cell" + (inMonth ? "" : " out") + (key === C.dateKey(new Date()) ? " today" : "") + (key === state.cursor ? " sel" : ""));
      cell.type = "button";
      cell.dataset.act = "cal-open-day";
      cell.dataset.date = key;
      cell.appendChild(el("span", "cal-cell-num", ad(C.parseKey(key).getDate())));
      var dots = el("span", "cal-dots");
      var total = Math.min(3, evs.length);
      for (var j = 0; j < total; j++) dots.appendChild(el("i", "cal-dot"));
      if (occ.length) dots.appendChild(el("i", "cal-dot occ"));
      if (lessons.length) dots.appendChild(el("i", "cal-dot lesson"));
      cell.appendChild(dots);
      grid.appendChild(cell);
      if (i >= 34 && C.addDays(start, i + 1).getMonth() !== d.getMonth() && i % 7 === 6) break;
    }
    card.appendChild(grid);
    card.appendChild(el("p", "hint", "اضغط على أي يوم تشوف مواعيده وحصصه."));
    wrap.appendChild(card);
  }

  function refresh() {
    if (!$("calBody")) return;
    renderBar();
    if (state.view === "week") renderWeek();
    else if (state.view === "month") renderMonth();
    else renderDay();
    renderReminder();
  }

  function shift(dir) {
    var d = C.parseKey(state.cursor);
    if (state.view === "day") state.cursor = C.dateKey(C.addDays(d, dir));
    else if (state.view === "week") state.cursor = C.dateKey(C.addDays(d, dir * 7));
    else state.cursor = C.dateKey(new Date(d.getFullYear(), d.getMonth() + dir, Math.min(d.getDate(), C.daysInMonth(new Date(d.getFullYear(), d.getMonth() + dir, 1)))));
    refresh();
  }

  /* ---------- التنبيه قبل الحصة ---------- */
  function renderReminder() {
    var box = $("calReminder");
    if (!box) return;
    var list = C.upcoming(new Date());
    box.textContent = "";
    if (!list.length) { box.hidden = true; return; }
    var first = list[0];
    var line = el("b", null, (first.kind === "lesson" ? "حصة " : "موعد ") + first.title);
    var when = el("span", "cal-remind-when", first.mins === 0 ? "دلوقتي" : "بعد " + num(first.mins) + " دقيقة · " + fmtTime(first.at));
    var who = el("small", null, first.kidName + (first.place ? " · " + first.place : "") + (list.length > 1 ? " · وكمان " + num(list.length - 1) + " بعده" : ""));
    var wrap = el("div", "cal-remind-body");
    wrap.appendChild(line);
    wrap.appendChild(when);
    wrap.appendChild(who);
    box.appendChild(wrap);
    box.hidden = false;
  }

  /* ---------- شيت الموعد ---------- */
  function fillOwners(sel, value) {
    sel.textContent = "";
    var o0 = document.createElement("option");
    o0.value = "family";
    o0.textContent = "العيلة";
    sel.appendChild(o0);
    K.listKids().forEach(function (k) {
      var o = document.createElement("option");
      o.value = k.id;
      o.textContent = k.name;
      sel.appendChild(o);
    });
    sel.value = value || "family";
    if (!sel.value) sel.value = "family";
  }

  function openEventSheet(opts) {
    var o = opts || {};
    state.editEvent = o.event || null;
    $("eventTitle").textContent = state.editEvent ? "تعديل الموعد" : "موعد جديد";
    $("evTitle").value = state.editEvent ? state.editEvent.title : "";
    $("evDate").value = state.editEvent ? state.editEvent.date : (o.date || state.cursor);
    fillTimes($("evTime"), state.editEvent ? state.editEvent.time : "", true);
    updateDateLabel();
    $("evPlace").value = state.editEvent ? state.editEvent.place : "";
    $("evNote").value = state.editEvent ? state.editEvent.note : "";
    $("evRepeat").value = state.editEvent ? state.editEvent.repeat : "none";
    fillOwners($("evOwner"), state.editEvent ? state.editEvent.owner : (o.owner || (state.owner !== "all" ? state.owner : "family")));
    $("evOwner").disabled = !!state.editEvent;
    showSheet("sheetEvent");
    setTimeout(function () { try { $("evTitle").focus(); } catch (e) { /* مش مشكلة */ } }, 260);
  }

  function updateDateLabel() {
    var box = $("evDateLabel");
    if (!box) return;
    var v = $("evDate").value;
    box.textContent = C.isKey(v) ? "اليوم: " + dayLabel(v) : "اختار التاريخ";
  }

  function saveEventForm() {
    var data = {
      title: $("evTitle").value,
      date: $("evDate").value,
      time: $("evTime").value,
      place: $("evPlace").value,
      note: $("evNote").value,
      repeat: $("evRepeat").value
    };
    if (!String(data.title).trim()) { toast("اكتب اسم الموعد الأول."); return; }
    if (!C.isKey(data.date)) { toast("اختار التاريخ."); return; }
    if (state.editEvent) {
      var owner = state.editEvent.owner;
      var made = owner === "family" ? C.updateFamilyEvent(state.editEvent.id, data) : C.updateKidEvent(owner, state.editEvent.id, data);
      if (!made) { toast("التعديل ما تمّش."); return; }
      state.editEvent = null;
      hideSheets();
      refresh();
      toast("اتحفظ التعديل.");
      return;
    }
    var to = $("evOwner").value;
    var ev = to === "family" ? C.addFamilyEvent(data) : C.addKidEvent(to, data);
    if (!ev) { toast("الموعد ما اتسجلش."); return; }
    hideSheets();
    state.cursor = ev.date;
    state.view = "day";
    refresh();
    toast("اتضاف: " + ev.title + (data.repeat !== "none" ? " · " + C.REPEATS[data.repeat] : ""));
  }

  /* ---------- شيت الحصص ---------- */
  function openLessons(kidId) {
    var doc = K.getKid(kidId);
    if (!doc) return;
    state.kidId = kidId;
    $("lessonsTitle").textContent = "حصص " + doc.name;
    renderLessonsSheet();
    showSheet("sheetLessons");
  }

  function renderLessonsSheet() {
    var body = $("lessonsBody");
    if (!body) return;
    body.textContent = "";
    var lessons = C.lessonsOf(state.kidId);
    var today = C.dateKey(new Date());
    if (!lessons.length) body.appendChild(el("p", "empty", "مفيش حصص مسجلة لسه. زوّد أول حصة تحت."));
    else {
      var ul = el("ul", "cal-list");
      lessons.forEach(function (l) {
        var li = el("li", "cal-row lesson");
        var time = el("span", "cal-time", fmtTime(l.time));
        var main = el("span", "cal-main");
        main.appendChild(el("b", null, l.subject));
        var bits = [C.DAYS[l.day]];
        if (l.teacher) bits.push(l.teacher);
        if (l.place) bits.push(l.place);
        main.appendChild(el("small", null, bits.join(" · ")));
        var ops = el("span", "cal-ops");
        ops.appendChild(btn("✕", "cal-del-lesson", { lesson: l.id }, "task-del"));
        li.appendChild(time);
        li.appendChild(main);
        li.appendChild(ops);
        ul.appendChild(li);
      });
      body.appendChild(ul);
      var sum = C.attendanceSummary(state.kidId, null, null);
      body.appendChild(el("p", "hint", "الحضور: " + num(sum.present) + " حضر · " + num(sum.absent) + " فات (النهاردة " + dayLabel(today) + ")."));
    }

    var form = el("form", "cal-form");
    form.id = "lessonForm";
    form.autocomplete = "off";
    var f1 = el("div", "cal-form-row");
    var subject = document.createElement("input");
    subject.type = "text"; subject.id = "lsSubject"; subject.maxLength = 60;
    subject.placeholder = "المادة (مثال: رياضيات)";
    subject.setAttribute("aria-label", "المادة");
    f1.appendChild(subject);
    var day = document.createElement("select");
    day.id = "lsDay";
    day.setAttribute("aria-label", "اليوم");
    C.DAYS.forEach(function (name, idx) {
      var o = document.createElement("option");
      o.value = String(idx);
      o.textContent = name;
      day.appendChild(o);
    });
    day.value = String(new Date().getDay());
    f1.appendChild(day);
    form.appendChild(f1);

    var f2 = el("div", "cal-form-row");
    var time = document.createElement("select");
    time.id = "lsTime";
    time.setAttribute("aria-label", "وقت الحصة");
    fillTimes(time, "16:00", false);
    f2.appendChild(time);
    var teacher = document.createElement("input");
    teacher.type = "text"; teacher.id = "lsTeacher"; teacher.maxLength = 40;
    teacher.placeholder = "المدرّس";
    teacher.setAttribute("aria-label", "المدرّس");
    f2.appendChild(teacher);
    form.appendChild(f2);

    var f3 = el("div", "cal-form-row");
    var place = document.createElement("input");
    place.type = "text"; place.id = "lsPlace"; place.maxLength = 40;
    place.placeholder = "المكان";
    place.setAttribute("aria-label", "المكان");
    f3.appendChild(place);
    var sub = document.createElement("button");
    sub.type = "submit";
    sub.className = "btn primary";
    sub.textContent = "أضف حصة";
    f3.appendChild(sub);
    form.appendChild(f3);
    body.appendChild(form);
    body.appendChild(el("p", "hint", "الحصة بتتكرر كل أسبوع في نفس اليوم والوقت. تنبيه الحصة بتظبطه من الإعدادات."));
  }

  /* ---------- مساحة أحداث العيلة ---------- */
  function openFamily() {
    var body = $("familyBody");
    body.textContent = "";
    var events = C.familyEvents();
    body.appendChild(el("p", "hint", "أحداث العيلة في مساحة لوحدها، مش جوه بيانات أي ولد. تنفع تنزلها أو تبعتها لوحدها."));
    body.appendChild(el("p", "file-line", num(events.length) + " حدث محفوظ"));
    var row = el("div", "two");
    var dl = btn("تنزيل", null, null, "btn primary");
    dl.onclick = function () {
      S.download(C.familyPayload(), C.familyFileName());
      toast("نزل ملف أحداث العيلة.");
    };
    var sh = btn("ابعت", null, null, "btn");
    sh.onclick = function () {
      S.shareOrDownload(C.familyPayload(), C.familyFileName(), "رفيق — أحداث العيلة").then(function (how) {
        if (how === "downloaded") toast("المشاركة مش متاحة هنا، نزّلناه لك ملف.");
      });
    };
    row.appendChild(dl);
    row.appendChild(sh);
    body.appendChild(row);

    var list = el("ul", "cal-list");
    events.slice(0, 60).forEach(function (ev) {
      var li = el("li", "cal-row");
      var time = el("span", "cal-time", shortLabel(ev.date));
      var main = el("span", "cal-main");
      main.appendChild(el("b", null, ev.title));
      var bits = [];
      if (ev.time) bits.push(fmtTime(ev.time));
      if (ev.place) bits.push(ev.place);
      if (ev.repeat !== "none") bits.push(C.REPEATS[ev.repeat]);
      if (bits.length) main.appendChild(el("small", null, bits.join(" · ")));
      var ops = el("span", "cal-ops");
      ops.appendChild(btn("✕", "cal-del-event", { event: ev.id, owner: "family" }, "task-del"));
      li.appendChild(time);
      li.appendChild(main);
      li.appendChild(ops);
      list.appendChild(li);
    });
    if (events.length) body.appendChild(list);
    showSheet("sheetFamily");
  }

  function onFamilyFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = C.parseFamilyImport(String(reader.result || ""));
      if (!parsed.ok) { toast(parsed.error); return; }
      var res = C.applyFamilyImport(parsed.payload);
      hideSheets();
      refresh();
      if (res.added) toast("اتضاف " + num(res.added) + " حدث" + (res.skipped ? " · " + num(res.skipped) + " موجود بالفعل" : "") + ".");
      else toast("كله موجود عندك بالفعل، مفيش جديد.");
    };
    reader.onerror = function () { toast("مش قادر أقرأ الملف."); };
    reader.readAsText(file);
  }

  /* ---------- كارت الولد ---------- */
  function kidBlock(doc) {
    var box = el("div", "cal-kid-block");
    var head = el("div", "cal-kid-head");
    head.appendChild(el("b", null, "حصصه ومواعيده"));
    var lessons = C.lessonsOf(doc.id);
    head.appendChild(el("span", "count", num(lessons.length) + " حصة في الأسبوع"));
    box.appendChild(head);

    var today = C.dateKey(new Date());
    var todayLessons = C.lessonsOn(today, doc.id);
    if (todayLessons.length) {
      var ul = el("ul", "cal-list");
      todayLessons.forEach(function (l) {
        ul.appendChild(lessonRow(Object.assign({}, l, { kid: doc.id }), false));
      });
      box.appendChild(ul);
    } else {
      box.appendChild(el("p", "hint", "مفيش حصص النهاردة."));
    }
    var row = el("div", "two");
    row.appendChild(btn("جدول الحصص", "open-lessons", null, "btn"));
    row.appendChild(btn("موعد جديد", "open-cal", null, "btn"));
    box.appendChild(row);
    return box;
  }

  /* ---------- إشعار من التليفون (بيشتغل والتطبيق مفتوح أو في الخلفية) ---------- */
  var NOTIFIED_KEY = "rafiq.cal.notified.v1";

  function notifSupported() {
    return typeof window.Notification !== "undefined";
  }
  function notifPermission() {
    return notifSupported() ? Notification.permission : "unsupported";
  }
  function notifiedMap() {
    try {
      var raw = localStorage.getItem(NOTIFIED_KEY);
      var v = raw ? JSON.parse(raw) : null;
      return v && typeof v === "object" ? v : {};
    } catch (e) { return {}; }
  }
  function saveNotified(map) {
    try { localStorage.setItem(NOTIFIED_KEY, JSON.stringify(map)); } catch (e) { /* مش مشكلة */ }
  }

  function showDeviceNotice(item, todayKey) {
    var title = (item.kind === "lesson" ? "حصة " : "موعد ") + item.title;
    var body = fmtTime(item.at) + (item.mins ? " · بعد " + num(item.mins) + " دقيقة" : " · دلوقتي") +
      (item.kidName ? " · " + item.kidName : "") + (item.place ? " · " + item.place : "");
    var opts = { body: body, tag: "rafiq-" + todayKey + "-" + item.kind + "-" + item.id, dir: "rtl", lang: "ar", icon: "icons/icon.svg", badge: "icons/icon.svg" };
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready.then(function (reg) {
          if (reg && reg.showNotification) reg.showNotification(title, opts);
        }).catch(function () { /* مش مشكلة */ });
        return true;
      }
      if (notifSupported() && Notification.permission === "granted") {
        new Notification(title, opts);
        return true;
      }
    } catch (e) { /* مش مشكلة */ }
    return false;
  }

  function fireDueNotifications() {
    var st = C.settings();
    if (!st.notify || !st.remind) return;
    if (notifPermission() !== "granted") return;
    var now = new Date();
    var todayKey = C.dateKey(now);
    var map = notifiedMap();
    var sent = false;
    C.upcoming(now).forEach(function (item) {
      var key = todayKey + "|" + item.kind + "|" + item.id + "|" + item.at;
      if (map[key]) return;
      if (showDeviceNotice(item, todayKey)) { map[key] = now.toISOString(); sent = true; }
    });
    if (sent) {
      /* نمسح اللي من أيام فاتت عشان المفتاح ما يكبرش */
      Object.keys(map).forEach(function (k) { if (k.indexOf(todayKey + "|") !== 0) delete map[k]; });
      saveNotified(map);
    }
  }

  function askNotifyPermission() {
    if (!notifSupported()) {
      toast("التليفون ده مش بيدعم الإشعارات من المتصفح.");
      return Promise.resolve("unsupported");
    }
    if (Notification.permission === "granted") return Promise.resolve("granted");
    if (Notification.permission === "denied") return Promise.resolve("denied");
    try {
      var res = Notification.requestPermission(function (p) { return p; });
      if (res && typeof res.then === "function") return res.then(function (p) { return p; });
      return Promise.resolve(Notification.permission);
    } catch (e) {
      return Promise.resolve(Notification.permission);
    }
  }

  function applyNotifyChoice(want) {
    if (!want) {
      C.saveSettings({ notify: false });
      syncSettings();
      toast("إشعار التليفون اتقفل. الشريط جوه رفيق بيفضل شغال.");
      return;
    }
    askNotifyPermission().then(function (p) {
      if (p === "granted") {
        C.saveSettings({ notify: true });
        syncSettings();
        fireDueNotifications();
        toast("الإشعارات شغالة. بتوصل والتطبيق مفتوح أو في الخلفية.");
      } else {
        C.saveSettings({ notify: false });
        syncSettings();
        toast(p === "denied" ? "الصلاحية مرفوضة من التليفون، فالإشعار مقفول. تقدر تفتحها من إعدادات المتصفح." : "الصلاحية مش متاحة هنا، فالإشعار مقفول.");
      }
    });
  }

  /* ---------- إعدادات التقويم ---------- */
  var BEFORE_CHOICES = [10, 15, 30, 45, 60, 120];
  function syncSettings() {
    var st = C.settings();
    if ($("setCalRemind")) $("setCalRemind").checked = !!st.remind;
    if ($("setCalNotify")) {
      var perm = notifPermission();
      $("setCalNotify").checked = !!st.notify && perm === "granted";
      $("setCalNotify").disabled = perm === "unsupported";
    }
    if ($("setCalBefore")) {
      var sel = $("setCalBefore");
      if (!sel.options.length) {
        BEFORE_CHOICES.forEach(function (m) {
          var o = document.createElement("option");
          o.value = String(m);
          o.textContent = num(m) + " دقيقة";
          sel.appendChild(o);
        });
      }
      if (BEFORE_CHOICES.indexOf(Number(st.remindBefore)) < 0) {
        var o2 = document.createElement("option");
        o2.value = String(st.remindBefore);
        o2.textContent = num(st.remindBefore) + " دقيقة";
        sel.appendChild(o2);
      }
      sel.value = String(st.remindBefore);
    }
  }

  /* ---------- الأحداث ---------- */
  function wire() {
    if ($("calPrev")) $("calPrev").addEventListener("click", function () { shift(-1); });
    if ($("calNext")) $("calNext").addEventListener("click", function () { shift(1); });
    if ($("calToday")) $("calToday").addEventListener("click", function () { state.cursor = C.dateKey(new Date()); refresh(); });
    if ($("calViews")) {
      $("calViews").addEventListener("click", function (e) {
        var b = e.target.closest("[data-view]");
        if (!b) return;
        state.view = b.dataset.view;
        refresh();
      });
    }
    if ($("calOwners")) {
      $("calOwners").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act=cal-owner]");
        if (!b) return;
        state.owner = b.dataset.owner;
        refresh();
      });
    }
    if ($("btnAddEvent")) $("btnAddEvent").addEventListener("click", function () { openEventSheet({ date: state.cursor }); });
    if ($("btnFamilyData")) $("btnFamilyData").addEventListener("click", openFamily);

    var body = $("calBody");
    if (body) {
      body.addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        var act = b.dataset.act;
        if (act === "cal-open-day") { state.cursor = b.dataset.date; state.view = "day"; refresh(); return; }
        if (act === "cal-add-event") { openEventSheet({ date: b.dataset.date || state.cursor }); return; }
        if (act === "cal-del-event") { deleteEvent(b.dataset.owner, b.dataset.event); return; }
        if (act === "cal-att") { markAttendance(b.dataset.kid, b.dataset.lesson, b.dataset.date, b.dataset.status); return; }
      });
    }

    if ($("evForm")) $("evForm").addEventListener("submit", function (e) { e.preventDefault(); saveEventForm(); });
    if ($("evDate")) $("evDate").addEventListener("change", updateDateLabel);
    if ($("lessonsBody")) {
      $("lessonsBody").addEventListener("submit", function (e) {
        if (e.target.id !== "lessonForm") return;
        e.preventDefault();
        var made = C.addLesson(state.kidId, {
          subject: $("lsSubject").value,
          day: Number($("lsDay").value),
          time: $("lsTime").value,
          teacher: $("lsTeacher").value,
          place: $("lsPlace").value
        });
        if (!made) { toast("اكتب اسم المادة الأول."); return; }
        renderLessonsSheet();
        refresh();
        toast("اتضافت حصة " + made.subject + " · " + C.DAYS[made.day] + " " + fmtTime(made.time));
        var again = $("lsSubject");
        if (again) again.focus();
      });
      $("lessonsBody").addEventListener("click", function (e) {
        var b = e.target.closest("[data-act=cal-del-lesson]");
        if (!b) return;
        var removed = C.removeLesson(state.kidId, b.dataset.lesson);
        if (!removed) return;
        renderLessonsSheet();
        refresh();
        toast("اتشالت حصة " + removed.lesson.subject, "رجّعها", function () {
          C.restoreLesson(state.kidId, removed.lesson, removed.index);
          renderLessonsSheet();
          refresh();
        });
      });
    }

    if ($("btnFamilyImport")) $("btnFamilyImport").addEventListener("click", function () { $("familyFileInput").click(); });
    if ($("familyFileInput")) {
      $("familyFileInput").addEventListener("change", function (e) {
        var f = e.target.files && e.target.files[0];
        e.target.value = "";
        onFamilyFile(f);
      });
    }

    if ($("setCalRemind")) {
      $("setCalRemind").addEventListener("change", function (e) {
        C.saveSettings({ remind: e.target.checked });
        renderReminder();
        toast(e.target.checked ? "التنبيه قبل الحصة شغال." : "التنبيه قبل الحصة مقفول.");
      });
    }
    if ($("setCalBefore")) {
      $("setCalBefore").addEventListener("change", function (e) {
        C.saveSettings({ remindBefore: Number(e.target.value) || 30 });
        renderReminder();
      });
    }
    if ($("setCalNotify")) {
      $("setCalNotify").addEventListener("change", function (e) { applyNotifyChoice(!!e.target.checked); });
    }
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) { renderReminder(); fireDueNotifications(); }
    });
    document.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("#btnSettings")) setTimeout(syncSettings, 60);
    });

    /* تنبيه كل دقيقة لو الشاشة مفتوحة */
    setInterval(function () {
      if (!document.hidden) renderReminder();
      fireDueNotifications();
    }, 60000);
    setTimeout(fireDueNotifications, 3000);
  }

  function deleteEvent(owner, id) {
    var removed = owner === "family" ? C.removeFamilyEvent(id) : C.removeKidEvent(owner, id);
    if (!removed) return;
    refresh();
    toast("اتشال: " + removed.event.title, "رجّعه", function () {
      if (owner === "family") C.restoreFamilyEvent(removed.event, removed.index);
      else C.restoreKidEvent(owner, removed.event, removed.index);
      refresh();
    });
  }

  function markAttendance(kidId, lessonId, dateKey, status) {
    var cur = C.attendanceOf(kidId, lessonId, dateKey);
    var next = cur === status ? null : status;
    C.setAttendance(kidId, lessonId, dateKey, next);
    refresh();
    if (window.RafiqKidsUI && window.RafiqKidsUI.refresh) window.RafiqKidsUI.refresh();
    if (next) toast(next === "present" ? "متسجل حضر." : "متسجل فات.", "تراجع", function () {
      C.setAttendance(kidId, lessonId, dateKey, cur);
      refresh();
    });
    else toast("اتشالت العلامة.");
  }

  wire();
  syncSettings();
  refresh();
  renderReminder();

  window.RafiqCalUI = {
    refresh: refresh,
    openLessons: openLessons,
    openEventSheet: openEventSheet,
    kidBlock: kidBlock,
    syncSettings: syncSettings,
    renderReminder: renderReminder
  };
})();
