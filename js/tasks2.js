/* رفيق — واجهة تاسكاتي: مهام بقوايم وتواريخ وأولوية وتكرار وتذكير وتأجيل */
(function () {
  "use strict";

  var T = window.RafiqTasks;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }
  /* أرقام عربية من غير ما نضيّع الصفر اللي في الأول */
  function arDigits(v) { return String(v).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[Number(d)]; }); }
  function toast(t, a, fn) { if (UI.toast) UI.toast(t, a, fn); }
  function showSheet(id) { if (UI.showSheet) UI.showSheet(id); }

  var state = {
    view: "today",
    list: "all",
    openId: null,
    editId: null,
    more: false,
    newList: false,
    whoFilter: "",
    form: { text: "", due: "", time: "", priority: 0, repeat: "none", remind: null, listId: "inbox", who: null }
  };

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function tk() { return T.todayKey(); }

  /* الناس اللي ينفع تسند لها: أنا + الأولاد + قرايب العيلة */
  function peopleList() {
    var out = [{ key: "me", type: "me", id: "me", name: "أنا" }];
    try {
      (window.RafiqKids.listKids() || []).forEach(function (k) {
        out.push({ key: "kid:" + k.id, type: "kid", id: k.id, name: k.name });
      });
    } catch (e) { /* مش مشكلة */ }
    try {
      var F = window.RafiqFamily;
      var ppl = F && F.people ? F.people() : [];
      ppl.forEach(function (p) {
        out.push({ key: "family:" + p.id, type: "family", id: p.id, name: p.name });
      });
    } catch (e) { /* مش مشكلة */ }
    return out;
  }
  function whoKey(w) { return w && w.id ? (w.type === "kid" ? "kid:" + w.id : (w.type === "family" ? "family:" + w.id : "me")) : ""; }

  var DAYS = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
  function dayLabel(key) {
    var d = new Date(key + "T00:00:00");
    var t = tk();
    if (key === t) return "النهاردة";
    if (key === T.shiftKey(t, 1)) return "بكرة";
    if (key === T.shiftKey(t, -1)) return "امبارح";
    return DAYS[d.getDay()] + " " + num(d.getDate()) + "/" + num(d.getMonth() + 1);
  }
  function timeLabel(hm) {
    if (!hm) return "";
    var p = String(hm).split(":");
    var h = Number(p[0]) || 0, m = Number(p[1]) || 0;
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return num(h12) + ":" + arDigits(pad(m)) + (h < 12 ? " ص" : " م");
  }
  function priName(v) {
    var hit = T.PRIORITIES.filter(function (p) { return p.v === Number(v); })[0];
    return hit ? hit.name : "";
  }
  function repName(v) {
    var hit = T.REPEATS.filter(function (r) { return r.v === v; })[0];
    return hit ? hit.name : "";
  }
  function remName(v) {
    var hit = T.REMINDS.filter(function (r) { return r.v === Number(v); })[0];
    return hit ? hit.name : "";
  }

  function resetForm() {
    state.editId = null;
    state.form = { text: "", due: "", time: "", priority: 0, repeat: "none", remind: null, listId: "inbox" };
  }

  /* ---------- الهيدر والتبويبات ---------- */
  function renderTabs(body) {
    var c = T.counts();
    var tabs = el("div", "lg-toggle tk-tabs");
    [["today", "النهاردة" + (c.today ? " " + num(c.today) : "")],
      ["upcoming", "قادم" + (c.upcoming ? " " + num(c.upcoming) : "")],
      ["all", "الكل"],
      ["done", "خلصت" + (c.done ? " " + num(c.done) : "")]].forEach(function (t) {
      var b = el("button", "hb-chip" + (state.view === t[0] ? " on" : ""), t[1]);
      b.type = "button";
      b.dataset.act = "tk-view";
      b.dataset.view = t[0];
      tabs.appendChild(b);
    });
    body.appendChild(tabs);
  }

  /* ---------- الإضافة ---------- */
  function renderForm(body) {
    var card = el("section", "card tk-form");
    var head = el("div", "tr-axis-head");
    head.appendChild(el("b", null, state.editId ? "تعديل المهمة" : "مهمة جديدة"));
    card.appendChild(head);

    var form = el("form", "tk-add");
    form.id = "tkForm";
    form.autocomplete = "off";

    var ta = el("textarea", "tk-text");
    ta.id = "tkNewText";
    ta.rows = 2;
    ta.maxLength = 140;
    ta.placeholder = "اكتب المهمة… «اتصل بالمحاسب»، «اشتري لبن»";
    ta.setAttribute("aria-label", "نص المهمة");
    ta.value = state.form.text;
    form.appendChild(ta);

    /* تاريخ ووقت */
    var when = el("div", "tk-when");
    var dateIn = el("input", "tk-date");
    dateIn.type = "date";
    dateIn.id = "tkDate";
    dateIn.value = state.form.due || "";
    dateIn.setAttribute("aria-label", "تاريخ المهمة");
    when.appendChild(dateIn);

    var timeIn = el("input", "tk-date");
    timeIn.type = "time";
    timeIn.id = "tkTime";
    timeIn.value = state.form.time || "";
    timeIn.setAttribute("aria-label", "وقت المهمة");
    when.appendChild(timeIn);
    form.appendChild(when);

    if (state.form.due) {
      var sum = el("p", "tk-sum", "الموعد: " + dayLabel(state.form.due) + (state.form.time ? " · " + timeLabel(state.form.time) : ""));
      form.appendChild(sum);
    }

    var whoWrap = el("label", "tk-who");
    whoWrap.appendChild(el("span", "tk-who-label", "مسندة لمين؟"));
    var whoSel = el("select", "tk-date tk-who-select");
    whoSel.id = "tkWho";
    whoSel.setAttribute("aria-label", "مسندة لمين");
    var noneOpt = document.createElement("option");
    noneOpt.value = "";
    noneOpt.textContent = "بدون إسناد";
    whoSel.appendChild(noneOpt);
    peopleList().forEach(function (p) {
      var op = document.createElement("option");
      op.value = p.key;
      op.textContent = p.name;
      whoSel.appendChild(op);
    });
    whoSel.value = whoKey(state.form.who);
    whoWrap.appendChild(whoSel);
    form.appendChild(whoWrap);

    var quick = el("div", "lg-toggle tk-quick");
    [["today", "النهاردة"], ["tomorrow", "بكرة"], ["none", "بدون تاريخ"]].forEach(function (q) {
      var b = el("button", "hb-chip" + (
        (q[0] === "none" && !state.form.due) ||
        (q[0] === "today" && state.form.due === tk()) ||
        (q[0] === "tomorrow" && state.form.due === T.shiftKey(tk(), 1)) ? " on" : ""), q[1]);
      b.type = "button";
      b.dataset.act = "tk-quick";
      b.dataset.kind = q[0];
      quick.appendChild(b);
    });
    form.appendChild(quick);

    var more = el("button", "link-btn tk-more", state.more ? "أقل تفاصيل" : "أولوية وتكرار وتذكير");
    more.type = "button";
    more.dataset.act = "tk-more";
    more.setAttribute("aria-expanded", state.more ? "true" : "false");
    form.appendChild(more);

    if (state.more) {
      var box = el("div", "tk-more-box");

      box.appendChild(el("span", "tk-lbl", "الأولوية"));
      var pri = el("div", "lg-toggle");
      T.PRIORITIES.forEach(function (p) {
        var b = el("button", "hb-chip tk-pri-" + p.v + (state.form.priority === p.v ? " on" : ""), p.name);
        b.type = "button";
        b.dataset.act = "tk-pri";
        b.dataset.v = String(p.v);
        pri.appendChild(b);
      });
      box.appendChild(pri);

      box.appendChild(el("span", "tk-lbl", "التكرار"));
      var rep = el("div", "lg-toggle");
      T.REPEATS.forEach(function (r) {
        var b = el("button", "hb-chip" + (state.form.repeat === r.v ? " on" : ""), r.name);
        b.type = "button";
        b.dataset.act = "tk-rep";
        b.dataset.v = r.v;
        rep.appendChild(b);
      });
      box.appendChild(rep);

      box.appendChild(el("span", "tk-lbl", "التذكير"));
      var rem = el("div", "lg-toggle");
      var noRem = el("button", "hb-chip" + (state.form.remind === null ? " on" : ""), "بدون");
      noRem.type = "button";
      noRem.dataset.act = "tk-rem";
      noRem.dataset.v = "";
      rem.appendChild(noRem);
      T.REMINDS.forEach(function (r) {
        var b = el("button", "hb-chip" + (state.form.remind === r.v ? " on" : ""), r.name);
        b.type = "button";
        b.dataset.act = "tk-rem";
        b.dataset.v = String(r.v);
        rem.appendChild(b);
      });
      box.appendChild(rem);
      if (!state.form.time) box.appendChild(el("p", "hint", "التذكير بيشتغل لما تحدد وقت للمهمة."));

      box.appendChild(el("span", "tk-lbl", "القايمة"));
      var lst = el("div", "lg-toggle");
      T.lists().forEach(function (l) {
        var b = el("button", "hb-chip" + (state.form.listId === l.id ? " on" : ""), l.name);
        b.type = "button";
        b.dataset.act = "tk-list";
        b.dataset.v = l.id;
        lst.appendChild(b);
      });
      var addL = el("button", "hb-chip tk-addlist", "+ قايمة");
      addL.type = "button";
      addL.dataset.act = "tk-newlist";
      lst.appendChild(addL);
      box.appendChild(lst);
      if (state.newList) {
        var lf = el("div", "tk-listadd");
        var li = el("input", "tk-listinput");
        li.type = "text";
        li.maxLength = 24;
        li.placeholder = "اسم القايمة";
        li.setAttribute("aria-label", "اسم القايمة الجديدة");
        var lb = el("button", "btn tk-listbtn", "أضف");
        lb.type = "button";
        lb.dataset.act = "tk-addlist";
        lf.appendChild(li);
        lf.appendChild(lb);
        box.appendChild(lf);
      }
      form.appendChild(box);
    }

    var row = el("div", "two tk-actions");
    var save = el("button", "btn primary", state.editId ? "حفظ التعديل" : "أضف المهمة");
    save.type = "submit";
    row.appendChild(save);
    if (state.editId) {
      var cancel = el("button", "btn", "إلغاء");
      cancel.type = "button";
      cancel.dataset.act = "tk-cancel";
      row.appendChild(cancel);
    }
    form.appendChild(row);
    card.appendChild(form);
    body.appendChild(card);
  }

  /* ---------- الفلتر والبحث ---------- */
  function renderFilters(host) {
    var who = el("div", "lg-toggle tk-who-filter");
    var allW = el("button", "hb-chip" + (state.whoFilter === "" ? " on" : ""), "كل الناس");
    allW.type = "button";
    allW.dataset.act = "tk-whofilter";
    allW.dataset.v = "";
    who.appendChild(allW);
    var meW = el("button", "hb-chip" + (state.whoFilter === "me" ? " on" : ""), "مهامي");
    meW.type = "button";
    meW.dataset.act = "tk-whofilter";
    meW.dataset.v = "me";
    who.appendChild(meW);
    var used = {};
    T.all().forEach(function (t) { if (t.who && t.who.id) used[whoKey(t.who)] = t.who.name; });
    peopleList().forEach(function (p) {
      if (!used[p.key] || p.key === "me") return;
      var b = el("button", "hb-chip" + (state.whoFilter === p.key ? " on" : ""), p.name);
      b.type = "button";
      b.dataset.act = "tk-whofilter";
      b.dataset.v = p.key;
      who.appendChild(b);
    });
    host.appendChild(who);

    var wrap = el("div", "lg-toggle tk-lists");
    var all = el("button", "hb-chip" + (state.list === "all" ? " on" : ""), "كل القوايم");
    all.type = "button";
    all.dataset.act = "tk-listfilter";
    all.dataset.v = "all";
    wrap.appendChild(all);
    T.lists().forEach(function (l) {
      var b = el("button", "hb-chip" + (state.list === l.id ? " on" : ""), l.name);
      b.type = "button";
      b.dataset.act = "tk-listfilter";
      b.dataset.v = l.id;
      wrap.appendChild(b);
    });
    host.appendChild(wrap);
  }

  /* ---------- صف المهمة ---------- */
  function taskRow(t) {
    var li = el("li", "tk-row" + (t.done ? " done" : "") + (state.openId === t.id ? " open" : ""));
    li.dataset.id = t.id;

    var cb = el("button", "check tk-check");
    cb.type = "button";
    cb.setAttribute("aria-pressed", t.done ? "true" : "false");
    cb.setAttribute("aria-label", (t.done ? "شيل علامة " : "علّم على ") + t.text);
    cb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    cb.dataset.act = "tk-toggle";
    cb.dataset.id = t.id;
    li.appendChild(cb);

    var main = el("button", "tk-main");
    main.type = "button";
    main.dataset.act = "tk-menu";
    main.dataset.id = t.id;
    var line = el("span", "tk-textline", t.text);
    main.appendChild(line);

    var meta = el("span", "tk-meta");
    if (t.priority) {
      var pr = el("span", "tk-tag tk-pri-tag-" + t.priority, priName(t.priority));
      meta.appendChild(pr);
    }
    var ln = el("span", "tk-tag", T.listName(t.listId));
    meta.appendChild(ln);
    if (t.who && t.who.name) meta.appendChild(el("span", "tk-tag tk-who-tag", "مسندة لـ " + t.who.name));
    if (t.due) {
      var late = !t.done && t.due < tk();
      var dl = el("span", "tk-tag" + (late ? " tk-late" : ""), dayLabel(t.due) + (t.time ? " · " + timeLabel(t.time) : ""));
      meta.appendChild(dl);
    } else {
      meta.appendChild(el("span", "tk-tag", "بدون تاريخ"));
    }
    if (t.repeat !== "none") meta.appendChild(el("span", "tk-tag", repName(t.repeat)));
    if (t.remind !== null && t.remind !== undefined && t.time) meta.appendChild(el("span", "tk-tag", "تذكير " + remName(t.remind)));
    main.appendChild(meta);
    li.appendChild(main);

    if (state.openId === t.id) {
      var acts = el("div", "tk-rowacts");
      [["hour", "بعد ساعة"], ["evening", "الليلة ٩"], ["tomorrow", "بكرة"], ["week", "الأسبوع الجاي"]].forEach(function (s) {
        var b = el("button", "hb-chip", "أجّل · " + s[1]);
        b.type = "button";
        b.dataset.act = "tk-snooze";
        b.dataset.kind = s[0];
        b.dataset.id = t.id;
        acts.appendChild(b);
      });
      var ed = el("button", "hb-chip", "تعديل");
      ed.type = "button";
      ed.dataset.act = "tk-edit";
      ed.dataset.id = t.id;
      acts.appendChild(ed);
      var del = el("button", "hb-chip tk-del", "حذف");
      del.type = "button";
      del.dataset.act = "tk-del";
      del.dataset.id = t.id;
      acts.appendChild(del);
      li.appendChild(acts);
    }
    return li;
  }

  function renderList(body) {
    var list = T.view(state.view, { list: state.list });
    if (state.whoFilter) {
      list = list.filter(function (t) { return whoKey(t.who) === state.whoFilter; });
    }
    var card = el("section", "card");
    var head = el("div", "tr-axis-head");
    var titles = { today: "مهام النهاردة", upcoming: "المهام الجاية", all: "كل المهام", done: "اللي خلص" };
    head.appendChild(el("b", null, titles[state.view] || "المهام"));
    head.appendChild(el("span", null, num(list.length) + " مهمة"));
    card.appendChild(head);
    renderFilters(card);

    if (!list.length) {
      var msg = state.view === "today" ? "مفيش حاجة النهاردة. ضيف مهمة وحدد لها تاريخ."
        : state.view === "upcoming" ? "مفيش مهام جاية. أي مهمة من غير تاريخ بتظهر هنا."
          : state.view === "done" ? "لسه مخلصتش حاجة." : "مفيش مهام مفتوحة.";
      card.appendChild(el("p", "hint", msg));
    } else {
      var ul = el("ul", "tk-list");
      list.forEach(function (t) { ul.appendChild(taskRow(t)); });
      card.appendChild(ul);
    }
    body.appendChild(card);
  }

  function renderNotify(body) {
    var hasRem = T.all().filter(function (t) { return !t.done && t.remind !== null && t.remind !== undefined; }).length > 0;
    if (!hasRem) return;
    if (typeof Notification === "undefined") return;
    if (Notification.permission !== "default") return;
    var card = el("section", "card tk-notify");
    card.appendChild(el("p", "hint", "التذكير بيظهر جوه التطبيق. لو عايزه يوصلك كإشعار على الموبايل كمان، فعّل الإشعارات."));
    var b = el("button", "btn", "فعّل إشعارات الموبايل");
    b.type = "button";
    b.dataset.act = "tk-perm";
    card.appendChild(b);
    body.appendChild(card);
  }

  function render() {
    var body = $("myTasksBody");
    if (!body) return;
    var scroll = body.scrollTop;
    body.textContent = "";
    renderTabs(body);
    renderForm(body);
    renderList(body);
    renderNotify(body);
    body.scrollTop = scroll;
  }

  /* ---------- الإضافة والحفظ ---------- */
  function readForm() {
    var ta = $("tkNewText"), d = $("tkDate"), tm = $("tkTime");
    if (ta) state.form.text = ta.value;
    if (d) state.form.due = d.value;
    var whoSelNow = $("tkWho");
    if (whoSelNow) {
      var wv = whoSelNow.value;
      if (!wv) state.form.who = null;
      else {
        var whoHit = peopleList().filter(function (p) { return p.key === wv; })[0];
        state.form.who = whoHit ? { type: whoHit.type, id: whoHit.id, name: whoHit.name } : null;
      }
    }
    if (tm) state.form.time = tm.value;
  }
  function save() {
    readForm();
    var text = String(state.form.text || "").trim();
    if (!text) { toast("اكتب المهمة الأول."); return; }
    var patch = {
      due: state.form.due || null,
      time: state.form.due ? (state.form.time || null) : null,
      priority: state.form.priority || 0,
      repeat: state.form.repeat || "none",
      remind: state.form.due && state.form.time && state.form.remind !== null ? state.form.remind : null,
      listId: state.form.listId || "inbox",
      who: state.form.who || null
    };
    if (state.editId) {
      var upd = T.update(state.editId, patch);
      if (!upd) { toast("مش قادر أحفظ التعديل."); return; }
      toast("اتحفظ التعديل.");
    } else {
      var made = T.add(text, patch);
      if (!made) { toast("مش قادر أحفظ المهمة."); return; }
      toast("اتضافت المهمة.");
    }
    resetForm();
    state.more = false;
    state.openId = null;
    render();
    refreshMe();
  }
  function refreshMe() {
    if (window.RafiqMeUI && window.RafiqMeUI.refresh) window.RafiqMeUI.refresh();
  }

  /* ---------- الأحداث ---------- */
  function wire() {
    var body = $("myTasksBody");
    if (!body) return;

    body.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-act]") : null;
      if (!b) return;
      var act = b.dataset.act;

      if (act === "tk-view") { readForm(); state.view = b.dataset.view; state.openId = null; render(); return; }
      if (act === "tk-more") { readForm(); state.more = !state.more; render(); return; }
      if (act === "tk-pri") { readForm(); state.form.priority = Number(b.dataset.v); render(); return; }
      if (act === "tk-rep") { readForm(); state.form.repeat = b.dataset.v; render(); return; }
      if (act === "tk-rem") { readForm(); state.form.remind = b.dataset.v === "" ? null : Number(b.dataset.v); render(); return; }
      if (act === "tk-list") { readForm(); state.form.listId = b.dataset.v; render(); return; }
      if (act === "tk-addlist") {
        var inp = document.querySelector(".tk-listinput");
        var nm = inp ? String(inp.value || "").trim() : "";
        if (!nm) { toast("اكتب اسم القايمة."); return; }
        var madeL = T.addList(nm);
        if (!madeL) { toast("مش قادر أضيف القايمة."); return; }
        state.form.listId = madeL.id;
        state.newList = false;
        render();
        toast("اتضافت قايمة «" + madeL.name + "».");
        return;
      }
      if (act === "tk-newlist") { readForm(); state.newList = !state.newList; render(); var ni = document.querySelector(".tk-listinput"); if (ni) ni.focus(); return; }
      if (act === "tk-quick") {
        readForm();
        if (b.dataset.kind === "today") state.form.due = tk();
        else if (b.dataset.kind === "tomorrow") state.form.due = T.shiftKey(tk(), 1);
        else state.form.due = "";
        render();
        return;
      }
      if (act === "tk-whofilter") { state.whoFilter = b.dataset.v || ""; render(); return; }
      if (act === "tk-listfilter") { state.list = b.dataset.v; state.openId = null; render(); return; }
      if (act === "tk-menu") {
        var idm = b.dataset.id;
        state.openId = state.openId === idm ? null : idm;
        render();
        return;
      }
      if (act === "tk-toggle") {
        var res = T.toggle(b.dataset.id);
        if (res && res.next) toast("خلصت المهمة، والجاية " + dayLabel(res.next.due) + ".", "شوفها", function () {
          state.view = "upcoming";
          state.openId = null;
          render();
        });
        render();
        refreshMe();
        return;
      }
      if (act === "tk-snooze") {
        var sn = T.snooze(b.dataset.id, b.dataset.kind);
        if (!sn) { toast("مش لاقي المهمة."); return; }
        state.openId = null;
        render();
        refreshMe();
        toast("اتأجلت لـ" + dayLabel(sn.due) + (sn.time ? " " + timeLabel(sn.time) : "") + ".");
        return;
      }
      if (act === "tk-edit") {
        var t = T.byId(b.dataset.id);
        if (!t) { toast("مش لاقي المهمة."); return; }
        state.editId = t.id;
        state.more = true;
        state.openId = null;
        state.form = {
          text: t.text, due: t.due || "", time: t.time || "", priority: t.priority,
          repeat: t.repeat, remind: t.remind, listId: t.listId, who: t.who || null
        };
        render();
        var ta = $("tkNewText");
        if (ta) { ta.focus(); try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch (err) { /* مش مشكلة */ } }
        return;
      }
      if (act === "tk-del") {
        var gone = T.remove(b.dataset.id);
        if (!gone) { toast("مش لاقي المهمة."); return; }
        state.openId = null;
        render();
        refreshMe();
        toast("اتشالت المهمة.", "رجّعها", function () {
          T.restore(gone.task, gone.index);
          render();
          refreshMe();
          toast("رجعت المهمة.");
        });
        return;
      }
      if (act === "tk-cancel") { resetForm(); state.more = false; render(); return; }
      if (act === "tk-perm") {
        try {
          Notification.requestPermission().then(function () { render(); });
        } catch (err) { /* مش مشكلة */ }
        return;
      }
    });

    body.addEventListener("input", function (e) {
      if (e.target && e.target.id === "tkNewText") { state.form.text = e.target.value; return; }
      if (e.target && e.target.id === "tkDate") { state.form.due = e.target.value; return; }
      if (e.target && e.target.id === "tkTime") { state.form.time = e.target.value; return; }
    });

    body.addEventListener("submit", function (e) {
      var f = e.target;
      if (!f) return;
      if (f.id === "tkForm") { e.preventDefault(); save(); return; }
    });

    /* تذكير جوه التطبيق (من غير أي إرسال خارجي) */
    var tick = function () {
      var due = T.dueSoon(new Date());
      due.forEach(function (t) {
        T.markReminded(t.id);
        toast("تذكير: " + t.text + (t.time ? " · " + timeLabel(t.time) : ""));
        try {
          if (typeof Notification !== "undefined" && Notification.permission === "granted") {
            new Notification("رفيق — تذكير", { body: t.text + (t.time ? " · " + timeLabel(t.time) : ""), tag: t.id });
          }
        } catch (err) { /* مش مشكلة */ }
      });
    };
    setInterval(tick, 45000);
    setTimeout(tick, 4000);
  }

  function open(view) {
    state.view = view || "today";
    state.list = "all";
    state.openId = null;
    state.more = false;
    state.newList = false;
    resetForm();
    render();
    showSheet("sheetMyTasks");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();

  window.RafiqTasksUI = { open: open, render: render };
})();
