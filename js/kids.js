/* رفيق — واجهة قسم «الأولاد» */
(function () {
  "use strict";

  var S = window.RafiqStore;
  var K = window.RafiqKids;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };

  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  function toast(t, a, fn, ms) { if (UI.toast) UI.toast(t, a, fn, ms); }
  function showSheet(id) { if (UI.showSheet) UI.showSheet(id); }
  function hideSheets() { if (UI.hideSheets) UI.hideSheets(); }

  var state = { kidId: null, unlocked: false, confirmDelete: false, importPayload: null, importTarget: null };

  function dayStart() { return S.getSettings().dayStart; }
  function periodOf(task) { return K.periodKeyFor(task, new Date(), dayStart()); }

  /* ---------- تبويبات ---------- */
  var TAB_KEY = "rafiq.tab.v1";
  var VIEWS = { today: "viewToday", overview: "viewOverview", me: "viewMe", kids: "viewKids", cal: "viewCal", home: "viewHome", car: "viewCar", family: "viewFamily", traits: "viewTraits", habits: "viewHabits", work: "viewWork", plan: "viewPlan" };
  function setTab(which, skipLock) {
    if (!VIEWS[which]) which = "today";
    /* القفل الاختياري: قسم مقفول بيطلب الرقم الأول */
    if (!skipLock && window.RafiqLock && window.RafiqLock.needsPin(which)) {
      window.RafiqLock.askPin(function () { setTab(which, true); });
      return;
    }
    Object.keys(VIEWS).forEach(function (k) {
      var el = $(VIEWS[k]);
      if (el) el.hidden = k !== which;
    });
    /* القسم اللي جوه «نظرة» بينوّر تاب «نظرة» عشان يبان إنت فين */
    var lit = which;
    if (which !== "today" && which !== "overview" && which !== "me") lit = "overview";
    Object.keys(VIEWS).forEach(function (k) {
      var b = $("tab" + k.charAt(0).toUpperCase() + k.slice(1));
      if (!b) return;
      b.setAttribute("aria-selected", k === lit ? "true" : "false");
      b.classList.toggle("on", k === lit);
    });
    try { localStorage.setItem(TAB_KEY, which); } catch (e) { /* مش مشكلة */ }
    centerTab(which);
    if (which === "overview" && window.RafiqOverviewUI) window.RafiqOverviewUI.refresh();
    if (which === "me" && window.RafiqMeUI) window.RafiqMeUI.refresh();
    if (which === "kids") refreshKids();
    if (which === "cal" && window.RafiqCalUI) window.RafiqCalUI.refresh();
    if (which === "home" && window.RafiqHomeUI) window.RafiqHomeUI.refresh();
    if (which === "car" && window.RafiqCarUI) window.RafiqCarUI.refresh();
    if (which === "family" && window.RafiqFamilyUI) window.RafiqFamilyUI.refresh();
    if (which === "traits" && window.RafiqTraitsUI) window.RafiqTraitsUI.refresh();
    if (which === "habits" && window.RafiqHabitsUI) window.RafiqHabitsUI.refresh();
    if (which === "work" && window.RafiqWorkUI) window.RafiqWorkUI.refresh();
    if (which === "plan" && window.RafiqPlanUI) window.RafiqPlanUI.refresh();
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  }

  /* لو شريط التبويبات بيتسحب (شاشة ضيقة أو خط مكبّر): خلّي التبويب النشط في النص */
  function centerTab(which) {
    var bar = document.querySelector(".tabs");
    var btn = $("tab" + which.charAt(0).toUpperCase() + which.slice(1));
    if (!bar || !btn) return;
    if (bar.scrollWidth <= bar.clientWidth + 1) return;
    try {
      var br = bar.getBoundingClientRect(), tr = btn.getBoundingClientRect();
      var delta = (tr.left - br.left) - (bar.clientWidth - tr.width) / 2;
      var target = bar.scrollLeft + delta;
      if (bar.scrollTo) bar.scrollTo({ left: target, behavior: "smooth" });
      else bar.scrollLeft = target;
    } catch (e) { /* مش مشكلة */ }
  }

  /* ---------- قائمة الأولاد ---------- */
  function refreshKids() {
    try { renderKidLayer(); } catch (e) {}
    var kids = K.listKids();
    var wrap = $("kidsList");
    wrap.textContent = "";
    kids.forEach(function (kid) {
      var sum = K.todaySummary(kid.id);
      var pts = K.points(kid.id);

      var card = document.createElement("button");
      card.type = "button";
      card.className = "kid-card";
      card.dataset.kid = kid.id;

      var avatar = document.createElement("span");
      avatar.className = "kid-avatar";
      avatar.textContent = String(kid.name).trim().charAt(0);

      var body = document.createElement("span");
      body.className = "kid-body";
      var nm = document.createElement("b");
      nm.className = "kid-name";
      nm.textContent = kid.name;
      var meta = document.createElement("small");
      var bits = [];
      bits.push(sum.daily ? num(sum.done) + " من " + num(sum.daily) + " مهام النهاردة" : "مفيش مهام يومية");
      if (sum.weekly) bits.push(num(sum.weeklyDone) + " من " + num(sum.weekly) + " الأسبوع");
      meta.textContent = bits.join(" · ");
      body.appendChild(nm);
      body.appendChild(meta);

      if (sum.pending) {
        var pend = document.createElement("small");
        pend.className = "kid-pending";
        pend.textContent = num(sum.pending) + (sum.pending === 1 ? " مهمة مستنية موافقتك" : " مهام مستنية موافقتك");
        body.appendChild(pend);
      }

      var badge = document.createElement("span");
      badge.className = "kid-points";
      var cardPts = (window.RafiqPointsUI && window.RafiqPointsUI.totalFor) ? window.RafiqPointsUI.totalFor(kid.id) : pts.total;
      badge.textContent = num(cardPts) + " نقطة";

      card.appendChild(avatar);
      card.appendChild(body);
      card.appendChild(badge);
      wrap.appendChild(card);
    });
    $("kidsEmpty").hidden = kids.length > 0;
  }

  /* ---------- شاشة الولد ---------- */
  function openKid(id) {
    state.kidId = id;
    state.unlocked = false;
    state.confirmDelete = false;
    renderKid();
    showSheet("sheetKid");
  }

  function row(parts) {
    var li = document.createElement("li");
    li.className = "kid-task";
    parts.forEach(function (p) { li.appendChild(p); });
    return li;
  }

  function renderKid() {
    var doc = K.getKid(state.kidId);
    if (!doc) return;
    var body = $("kidBody");
    body.textContent = "";
    $("kidTitle").textContent = doc.name;

    var pts = K.points(doc.id);
    var sum = K.todaySummary(doc.id);

    var head = document.createElement("div");
    head.className = "kid-head";
    var chip = document.createElement("span");
    chip.className = "kid-points big";
    var totalPts = (window.RafiqPointsUI && window.RafiqPointsUI.totalFor) ? window.RafiqPointsUI.totalFor(doc.id) : pts.total;
    chip.textContent = num(totalPts) + " نقطة";
    var line = document.createElement("span");
    line.className = "kid-head-line";
    line.textContent = pts.today ? "منهم " + num(pts.today) + " النهاردة" : "لسه مفيش نقاط النهاردة";
    head.appendChild(chip);
    head.appendChild(line);
    body.appendChild(head);

    /* النقاط والمكافآت */
    if (window.RafiqPointsUI) {
      var pb = window.RafiqPointsUI.kidBlock(doc);
      if (pb) body.appendChild(pb);
    }

    /* نجوم التحفيز والمستويات */
    if (window.RafiqKidStarsUI && window.RafiqKidStarsUI.kidBlock) {
      var ksb = window.RafiqKidStarsUI.kidBlock(doc);
      if (ksb) body.appendChild(ksb);
    }

    /* التقويم والدروس */
    if (window.RafiqCalUI && window.RafiqCalUI.kidBlock) {
      var cb = window.RafiqCalUI.kidBlock(doc);
      if (cb) body.appendChild(cb);
    }

    /* السمات والموضوعات */
    if (window.RafiqTraitsUI && window.RafiqTraitsUI.kidBlock) {
      var tb = window.RafiqTraitsUI.kidBlock(doc);
      if (tb) body.appendChild(tb);
    }

    /* العادات والسكور */
    if (window.RafiqHabitsUI && window.RafiqHabitsUI.kidBlock) {
      var hb = window.RafiqHabitsUI.kidBlock(doc);
      if (hb) body.appendChild(hb);
    }

    /* السجل والتقرير */
    if (window.RafiqLogUI && window.RafiqLogUI.kidBlock) {
      var lb = window.RafiqLogUI.kidBlock(doc);
      if (lb) body.appendChild(lb);
    }

    /* الملاحظات واليوميات */
    if (window.RafiqNotesUI && window.RafiqNotesUI.kidBlock) {
      var nb = window.RafiqNotesUI.kidBlock(doc);
      if (nb) body.appendChild(nb);
    }

    /* الأهداف */
    if (window.RafiqGoalsUI && window.RafiqGoalsUI.kidBlock) {
      var gb = window.RafiqGoalsUI.kidBlock(doc);
      if (gb) body.appendChild(gb);
    }

    /* مهام النهاردة */
    body.appendChild(sectionTitle("مهام النهاردة", sum.daily ? num(sum.done) + " من " + num(sum.daily) : ""));
    var daily = doc.tasks.filter(function (t) { return t.type !== "weekly"; });
    body.appendChild(taskList(daily, "مفيش مهام يومية لسه. زوّد مهمة تحت."));

    /* مهام الأسبوع */
    body.appendChild(sectionTitle("مهام الأسبوع", sum.weekly ? num(sum.weeklyDone) + " من " + num(sum.weekly) : ""));
    var weekly = doc.tasks.filter(function (t) { return t.type === "weekly"; });
    body.appendChild(taskList(weekly, "مفيش مهام أسبوعية."));

    /* إضافة مهمة */
    var form = document.createElement("form");
    form.className = "kid-add";
    form.id = "kidTaskForm";
    form.autocomplete = "off";
    var input = document.createElement("input");
    input.type = "text";
    input.id = "kidTaskInput";
    input.maxLength = 80;
    input.placeholder = "مهمة جديدة";
    input.setAttribute("aria-label", "مهمة جديدة");
    var typeSel = document.createElement("select");
    typeSel.id = "kidTaskType";
    typeSel.setAttribute("aria-label", "نوع المهمة");
    Object.keys(K.TYPES).forEach(function (t) {
      var o = document.createElement("option");
      o.value = t;
      o.textContent = K.TYPES[t];
      typeSel.appendChild(o);
    });
    var ptSel = document.createElement("select");
    ptSel.id = "kidTaskPoints";
    ptSel.setAttribute("aria-label", "نقاط المهمة");
    K.POINT_CHOICES.forEach(function (p) {
      var o = document.createElement("option");
      o.value = String(p);
      o.textContent = num(p) + " نقطة";
      if (p === 10) o.selected = true;
      ptSel.appendChild(o);
    });
    var addBtn = document.createElement("button");
    addBtn.type = "submit";
    addBtn.className = "add-btn";
    addBtn.setAttribute("aria-label", "إضافة المهمة");
    addBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
    var controls = document.createElement("div");
    controls.className = "kid-add-controls";
    controls.appendChild(typeSel);
    controls.appendChild(ptSel);
    controls.appendChild(addBtn);
    form.appendChild(input);
    form.appendChild(controls);
    body.appendChild(form);

    /* التقييم — لك إنت بس */
    var evalCard = document.createElement("div");
    evalCard.className = "kid-eval";
    var eh = document.createElement("div");
    eh.className = "kid-eval-head";
    var et = document.createElement("h3");
    et.textContent = "التقييم";
    var lock = document.createElement("span");
    lock.className = "lock-chip";
    lock.textContent = "لك إنت بس";
    eh.appendChild(et);
    eh.appendChild(lock);
    evalCard.appendChild(eh);

    var evalTitle = et;
    if (!state.unlocked) {
      var gate = document.createElement("p");
      gate.className = "hint";
      gate.textContent = "لك إنت بس ومخفي عن الولد. اضغط مطوّل على عنوان «التقييم» عشان تفتحه.";
      evalCard.appendChild(gate);
      longPress(evalTitle, function () {
        state.unlocked = true;
        renderKid();
        toast("التقييم مفتوح.");
      });
    } else {
      evalCard.appendChild(renderEval(doc));
    }
    body.appendChild(evalCard);

    /* بياناته لوحده */
    var dataCard = document.createElement("div");
    dataCard.className = "kid-data";
    var dh = document.createElement("h3");
    dh.textContent = "بياناته لوحده";
    dataCard.appendChild(dh);
    var dhp = document.createElement("p");
    dhp.className = "hint";
    dhp.textContent = "كل جزء ينفع يتنزل أو يتبعت لوحده: مهامه، تقييمه، أو كل حاجة.";
    dataCard.appendChild(dhp);
    var dbtn = document.createElement("button");
    dbtn.type = "button";
    dbtn.className = "btn";
    dbtn.textContent = "تنزيل أو إرسال جزء";
    dbtn.dataset.act = "open-data";
    dataCard.appendChild(dbtn);
    body.appendChild(dataCard);

    /* حذف الولد — بمراجعة قبل الحذف */
    var danger = document.createElement("div");
    danger.className = "kid-danger";
    if (!state.confirmDelete) {
      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn ghost";
      delBtn.dataset.act = "del-kid";
      delBtn.textContent = "حذف " + doc.name;
      danger.appendChild(delBtn);
    } else {
      var warn = document.createElement("p");
      warn.className = "hint";
      warn.textContent = "هيتشال كل حاجة عن " + doc.name + " من على التليفون: مهامه ونقاطه وتقييمه. مش هيرجع غير لو استوردت نسخة.";
      var row = document.createElement("div");
      row.className = "two";
      var yes = document.createElement("button");
      yes.type = "button";
      yes.className = "btn";
      yes.dataset.act = "del-kid-yes";
      yes.textContent = "احذف " + doc.name;
      var no = document.createElement("button");
      no.type = "button";
      no.className = "btn primary";
      no.dataset.act = "del-kid-no";
      no.textContent = "إلغاء";
      row.appendChild(yes);
      row.appendChild(no);
      danger.appendChild(warn);
      danger.appendChild(row);
    }
    body.appendChild(danger);
  }

  function deleteKid() {
    var id = state.kidId;
    var doc = K.getKid(id);
    if (!doc) return;
    var name = doc.name;
    K.removeKid(id);
    state.kidId = null;
    state.confirmDelete = false;
    hideSheets();
    refreshKids();
    toast("اتشال " + name + ".", "تراجع", function () {
      K.restoreKid(doc);
      refreshKids();
      toast("رجع " + name + " زي ما كان.");
    });
  }

  function sectionTitle(text, extra) {
    var h = document.createElement("div");
    h.className = "kid-section-head";
    var t = document.createElement("h3");
    t.textContent = text;
    h.appendChild(t);
    if (extra) {
      var c = document.createElement("span");
      c.className = "count";
      c.textContent = extra;
      h.appendChild(c);
    }
    return h;
  }

  function taskList(tasks, emptyText) {
    var ul = document.createElement("ul");
    ul.className = "kid-tasks";
    if (!tasks.length) {
      var p = document.createElement("p");
      p.className = "empty";
      p.textContent = emptyText;
      return p;
    }
    tasks.forEach(function (t) {
      var key = periodOf(t);
      var st = K.stateOf(t, key);

      var title = document.createElement("span");
      title.className = "kid-task-text";
      title.textContent = t.title;

      var meta = document.createElement("small");
      meta.className = "kid-task-meta";
      meta.textContent = num(t.points) + " نقطة · " + (K.TYPES[t.type] || "");

      var left = document.createElement("span");
      left.className = "kid-task-main";
      left.appendChild(title);
      left.appendChild(meta);

      var acts = document.createElement("span");
      acts.className = "kid-task-acts";

      var doneBtn = document.createElement("button");
      doneBtn.type = "button";
      doneBtn.className = "mini" + (st.done ? " on" : "");
      doneBtn.dataset.act = "done";
      doneBtn.dataset.task = t.id;
      doneBtn.textContent = st.done ? "تم ✓" : "تم";
      doneBtn.setAttribute("aria-pressed", st.done ? "true" : "false");
      if (st.approved) doneBtn.disabled = true;
      acts.appendChild(doneBtn);

      if (st.done && !st.approved) {
        var okBtn = document.createElement("button");
        okBtn.type = "button";
        okBtn.className = "mini approve";
        okBtn.dataset.act = "approve";
        okBtn.dataset.task = t.id;
        okBtn.textContent = "أوافق";
        acts.appendChild(okBtn);
      } else if (st.approved) {
        var badge = document.createElement("span");
        badge.className = "mini ok-chip";
        badge.textContent = "معتمد";
        acts.appendChild(badge);
      }

      var del = document.createElement("button");
      del.type = "button";
      del.className = "task-del";
      del.dataset.act = "del-task";
      del.dataset.task = t.id;
      del.setAttribute("aria-label", "حذف " + t.title);
      del.textContent = "✕";
      acts.appendChild(del);

      var li = row([left, acts]);
      if (st.approved) li.className += " is-approved";
      else if (st.done) li.className += " is-done";
      ul.appendChild(li);
    });
    return ul;
  }

  function renderEval(doc) {
    var e = K.evalOf(doc.id);
    var wrap = document.createElement("div");
    wrap.className = "eval-body";

    var legend = document.createElement("p");
    legend.className = "eval-legend";
    legend.textContent = K.SCALE.map(function (s) { return num(s.v) + " " + s.label; }).join(" · ");
    wrap.appendChild(legend);

    e.axes.forEach(function (ax) {
      var block = document.createElement("div");
      block.className = "axis";
      var top = document.createElement("div");
      top.className = "axis-head";
      var nm = document.createElement("b");
      nm.textContent = ax.name;
      var sum = document.createElement("span");
      sum.className = "axis-sum";
      sum.textContent = num(ax.sum) + " من " + num(ax.max);
      top.appendChild(nm);
      top.appendChild(sum);
      block.appendChild(top);

      ax.traits.forEach(function (trait, i) {
        var line = document.createElement("div");
        line.className = "trait";
        var tl = document.createElement("span");
        tl.className = "trait-name";
        tl.textContent = trait;
        var scale = document.createElement("span");
        scale.className = "scale";
        scale.setAttribute("role", "group");
        scale.setAttribute("aria-label", trait);
        K.SCALE.forEach(function (s) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "dot";
          b.dataset.act = "score";
          b.dataset.axis = ax.id;
          b.dataset.idx = String(i);
          b.dataset.val = String(s.v);
          b.textContent = num(s.v);
          b.setAttribute("aria-label", trait + " — " + s.label);
          b.setAttribute("aria-pressed", ax.values[i] === s.v ? "true" : "false");
          scale.appendChild(b);
        });
        line.appendChild(tl);
        line.appendChild(scale);
        block.appendChild(line);
      });
      wrap.appendChild(block);
    });

    var foot = document.createElement("p");
    foot.className = "eval-total";
    var total = document.createElement("b");
    total.textContent = num(e.total) + " من " + num(e.max);
    foot.appendChild(total);
    if (e.updatedAt) {
      var when = document.createElement("span");
      when.className = "count";
      when.textContent = " · آخر تحديث " + shortDate(e.updatedAt);
      foot.appendChild(when);
    }
    wrap.appendChild(foot);
    var note = document.createElement("p");
    note.className = "hint";
    note.textContent = "التقييم لك إنت بس ومش ظاهر للولد. مفيش خصم ولا نقاط سالبة، ومفيش مقارنة بين ولد وولد.";
    wrap.appendChild(note);
    return wrap;
  }

  function shortDate(iso) {
    try {
      var d = new Date(iso);
      return new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long" }).format(d);
    } catch (e) { return "—"; }
  }

  /* الضغط المطوّل بيفتح التقييم: مفيش رقم سري ينسى، وبرضه مخفي عن الولد */
  function longPress(el, fn, ms) {
    var timer = null;
    function start(e) {
      if (e && e.type === "pointerdown" && e.button > 0) return;
      clearTimeout(timer);
      timer = setTimeout(function () { timer = null; fn(); }, ms || 650);
    }
    function cancel() { clearTimeout(timer); timer = null; }
    el.classList.add("pressable");
    el.setAttribute("role", "button");
    el.tabIndex = 0;
    el.addEventListener("pointerdown", start);
    el.addEventListener("pointerup", cancel);
    el.addEventListener("pointerleave", cancel);
    el.addEventListener("pointercancel", cancel);
    el.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    el.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); }
    });
  }

  /* ---------- بيانات الولد ---------- */
  /* بيفتح شيت فوق التاني من غير ما يبقى في ٣ طبقات فوق بعض */
  function openOver(id, keep) {
    Array.prototype.forEach.call(document.querySelectorAll(".sheet"), function (s) {
      if (s.id === id || s.id === keep) return;
      if (!s.classList.contains("show")) return;
      s.classList.remove("show");
      setTimeout(function () { if (!s.classList.contains("show")) s.hidden = true; }, 240);
    });
    showSheet(id);
  }

  function openKidData(id) {
    var doc = K.getKid(id);
    if (!doc) return;
    state.kidId = id;
    var parts = ["tasks", "eval", "points", "money", "cal", "all"];
    var ul = $("kidPartsList");
    ul.textContent = "";
    $("kidDataTitle").textContent = "بيانات " + doc.name;
    parts.forEach(function (part) {
      var p = K.payload(id, part);
      var li = document.createElement("li");
      var info = document.createElement("div");
      info.className = "part-info";
      var b = document.createElement("b");
      b.textContent = K.PART_NAMES[part];
      var small = document.createElement("small");
      if (part === "tasks") small.textContent = num((p.data.tasks || []).length) + " مهمة";
      else if (part === "eval") small.textContent = K.evalOf(id).filled ? "٢٠ سمة · " + num(K.evalOf(id).total) + " من " + num(K.TOTAL_MAX) : "لسه مفيش تقييم";
      else if (part === "points") small.textContent = num(((p.data.points || {}).log || []).length) + " حركة نقاط";
      else if (part === "money") small.textContent = num((((p.data.money || {}).entries) || []).length) + " حركة فلوس";
      else if (part === "cal") small.textContent = num((((p.data.cal || {}).events) || []).length) + " حدث · " + num((((p.data.cal || {}).lessons) || []).length) + " حصة";
      else small.textContent = "كل حاجة: مهامه وتقييمه ونقاطه ومصروفه وتقويمه";
      info.appendChild(b);
      info.appendChild(small);

      var dl = document.createElement("button");
      dl.type = "button";
      dl.className = "mini";
      dl.textContent = "تنزيل";
      dl.onclick = function () {
        S.download(p, K.fileName(id, part));
        toast("نزل ملف " + K.PART_NAMES[part] + " لوحده.");
      };
      var sh = document.createElement("button");
      sh.type = "button";
      sh.className = "mini";
      sh.textContent = "ابعت";
      sh.onclick = function () {
        S.shareOrDownload(p, K.fileName(id, part), "رفيق — " + doc.name + " — " + K.PART_NAMES[part]).then(function (how) {
          if (how === "downloaded") toast("المشاركة مش متاحة هنا، نزّلناه لك ملف.");
        });
      };
      li.appendChild(info);
      li.appendChild(dl);
      li.appendChild(sh);
      ul.appendChild(li);
    });
    openOver("sheetKidData", "sheetKid");
  }

  function onKidFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = K.parseImport(String(reader.result || ""));
      if (!parsed.ok) { toast(parsed.error); return; }
      state.importPayload = parsed.payload;
      state.importTarget = state.kidId;
      $("kidImportFile").textContent = file.name;
      var pv = K.previewImport(parsed.payload, state.importTarget);
      var ul = $("kidImportPreview");
      ul.textContent = "";
      pv.rows.forEach(function (r) {
        var li = document.createElement("li");
        var info = document.createElement("div");
        info.className = "part-info";
        var b = document.createElement("b");
        b.textContent = r.name;
        var s1 = document.createElement("small");
        s1.textContent = r.summary;
        var s2 = document.createElement("small");
        s2.textContent = r.detail;
        info.appendChild(b); info.appendChild(s1); info.appendChild(s2);
        li.appendChild(info);
        ul.appendChild(li);
      });
      openOver("sheetKidImport", "sheetKid");
    };
    reader.onerror = function () { toast("مش قادر أقرأ الملف."); };
    reader.readAsText(file);
  }

  function applyKidImport() {
    if (!state.importPayload) return;
    var res = K.applyImport(state.importPayload, state.importTarget);
    state.importPayload = null;
    if (!res || !res.ok) { toast((res && res.error) || "الاستيراد ما تمّش."); return; }
    hideSheets();
    refreshKids();
    if (state.kidId === res.kidId) { renderKid(); }
    var bits = [];
    if (res.added) bits.push(num(res.added) + " مهمة");
    if (res.evalApplied) bits.push("التقييم");
    if (res.calAdded) bits.push(num(res.calAdded) + " حاجة في تقويمه");
    if (res.created) bits.push("مساحة " + res.kidName);
    toast(bits.length ? "اتضاف: " + bits.join(" · ") : "كله موجود عندك بالفعل، مفيش جديد.");
  }

  /* ---------- أحداث ---------- */
  function wire() {
    $("tabToday").addEventListener("click", function () { setTab("today"); });
    if ($("tabOverview")) $("tabOverview").addEventListener("click", function () { setTab("overview"); });
    if ($("tabMe")) $("tabMe").addEventListener("click", function () { setTab("me"); });
    /* التابات تحت ٣ بس: اليومي، نظرة، أنا. باقي الأقسام بتتفتح من كروت «نظرة» */
    if ($("tabKids")) $("tabKids").addEventListener("click", function () { setTab("kids"); });
    if ($("tabCal")) $("tabCal").addEventListener("click", function () { setTab("cal"); });
    document.addEventListener("click", function (e) {
      var back = e.target && e.target.closest ? e.target.closest("[data-back]") : null;
      if (back) setTab(back.dataset.back || "overview");
    });

    $("btnAddKid").addEventListener("click", function () {
      $("kidNameInput").value = "";
      showSheet("sheetAddKid");
      setTimeout(function () { try { $("kidNameInput").focus(); } catch (e) { /* مش مشكلة */ } }, 260);
    });
    $("kidAddForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var made = K.addKid($("kidNameInput").value);
      if (!made) { toast("اكتب اسم الولد الأول."); return; }
      hideSheets();
      refreshKids();
      toast("اتعملت مساحة لـ " + made.name + ".");
    });

    $("kidsList").addEventListener("click", function (e) {
      var card = e.target.closest("[data-kid]");
      if (!card) return;
      openKid(card.dataset.kid);
    });

    $("kidBody").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-act]");
      if (!btn) return;
      var act = btn.dataset.act;
      var id = state.kidId;
      if (!id) return;

      if (act === "done") {
        var doc = K.getKid(id);
        var task = null;
        for (var i = 0; i < doc.tasks.length; i++) if (doc.tasks[i].id === btn.dataset.task) { task = doc.tasks[i]; break; }
        if (!task) return;
        var key = periodOf(task);
        var before = K.stateOf(task, key).done;
        K.markDone(id, task.id, key);
        renderKid();
        refreshKids();
        if (!before) toast("متسجلة «تم». مستنية موافقتك.");
        return;
      }
      if (act === "approve") {
        var d2 = K.getKid(id);
        var t2 = null;
        for (var j = 0; j < d2.tasks.length; j++) if (d2.tasks[j].id === btn.dataset.task) { t2 = d2.tasks[j]; break; }
        if (!t2) return;
        K.approve(id, t2.id, periodOf(t2));
        renderKid();
        refreshKids();
        toast("اتعتمدت: " + num(t2.points) + " نقطة لـ " + d2.name + ".");
        return;
      }
      if (act === "del-task") {
        var removed = K.removeTask(id, btn.dataset.task);
        if (!removed) return;
        renderKid();
        refreshKids();
        toast("اتشالت: " + removed.task.title, "رجّعها", function () {
          K.restoreTask(id, removed.task, removed.index);
          renderKid();
          refreshKids();
        });
        return;
      }
      if (act === "score") {
        K.setScore(id, btn.dataset.axis, btn.dataset.idx, Number(btn.dataset.val));
        renderKid();
        return;
      }
      if (act === "del-kid") { state.confirmDelete = true; renderKid(); return; }
      if (act === "del-kid-no") { state.confirmDelete = false; renderKid(); return; }
      if (act === "del-kid-yes") { deleteKid(); return; }
      if (act === "open-data") { openKidData(id); return; }
      if (act === "open-lessons" && window.RafiqCalUI) { window.RafiqCalUI.openLessons(id); return; }
      if (act === "open-cal" && window.RafiqCalUI) { window.RafiqCalUI.openEventSheet({ owner: id, date: window.RafiqCal.dateKey(new Date()) }); return; }
    });

    $("kidBody").addEventListener("submit", function (e) {
      if (e.target.id !== "kidTaskForm") return;
      e.preventDefault();
      var input = $("kidTaskInput");
      var made = K.addTask(state.kidId, {
        title: input.value,
        type: $("kidTaskType").value,
        points: Number($("kidTaskPoints").value)
      });
      if (!made) { toast("اكتب اسم المهمة الأول."); return; }
      renderKid();
      refreshKids();
      toast("اتضافت: " + made.title);
      var again = $("kidTaskInput");
      if (again) again.focus();
    });


    $("btnKidImport").addEventListener("click", function () { $("kidFileInput").click(); });
    $("kidFileInput").addEventListener("change", function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = "";
      onKidFile(f);
    });
    $("btnApplyKidImport").addEventListener("click", applyKidImport);
  }

  wire();
  var saved = null;
  try { saved = localStorage.getItem(TAB_KEY); } catch (e) { saved = null; }
  /* لو آخر شاشة كانت قسم من الأقسام، نفتح «نظرة» بدل تاب مش موجود */
  if (saved !== "today" && saved !== "overview" && saved !== "me") saved = "overview";
  /* لو آخر شاشة كانت مقفولة، نفتح «نظرة» بدل ما نسأل الرقم على طول */
  if (saved && window.RafiqLock && window.RafiqLock.needsPin(saved)) saved = "overview";
  setTab(VIEWS[saved] ? saved : "today");
  refreshKids();

  function kEl(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function kBtn(text, cls) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = cls || "mini";
    b.textContent = text;
    return b;
  }
  function kDate(dt) {
    try { return new Intl.DateTimeFormat("ar-EG", { weekday: "short", day: "numeric", month: "short" }).format(dt); } catch (e) { return ""; }
  }
  /* ================== طبقة الأولاد: سلسلة أيام + شارات صغيرة + شريط أسبوعي ================== */
  var KID_LAYER_KEY = "rafiq.kidlayer.v1";
  var KID_BADGES = [3, 7, 14, 30];
  var KID_REWARDS = [
    "حكاية قبل النوم من اختياره",
    "هو اللي يختار أكلة النهاردة",
    "نلعب مع بعض ربع ساعة",
    "مشوار صغير معاه لوحده",
    "نقعد نتكلم شوية من غير موبايل",
    "نعمل حاجة بيحبها سوا"
  ];
  function kidLayerDoc() {
    try {
      var d = JSON.parse(localStorage.getItem(KID_LAYER_KEY) || "null");
      if (!d || typeof d !== "object" || !d.kids || typeof d.kids !== "object") d = { kids: {} };
      return d;
    } catch (e) { return { kids: {} }; }
  }
  function saveKidLayer(d) { try { localStorage.setItem(KID_LAYER_KEY, JSON.stringify(d)); } catch (e) {} }
  function kDayKey(dt) {
    var d = dt || new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1 < 10 ? "0" : "") + (d.getMonth() + 1) + "-" + (d.getDate() < 10 ? "0" : "") + d.getDate();
  }
  function kidLayerOf(d, id) {
    if (!d.kids[id]) d.kids[id] = { days: {}, badges: [] };
    if (!d.kids[id].days) d.kids[id].days = {};
    if (!Array.isArray(d.kids[id].badges)) d.kids[id].badges = [];
    return d.kids[id];
  }
  function kidStreak(rec) {
    var days = rec.days || {}, n = 0, cur = new Date();
    if (!days[kDayKey(cur)]) cur.setDate(cur.getDate() - 1);
    while (days[kDayKey(cur)]) { n++; cur.setDate(cur.getDate() - 1); }
    return n;
  }
  function syncKidBadges(rec) {
    var have = {}, n = kidStreak(rec), added = [];
    rec.badges.forEach(function (b) { if (b && b.title) have[b.title] = true; });
    KID_BADGES.forEach(function (t) {
      var title = "سلسلة " + num(t) + " يوم";
      if (n >= t && !have[title]) { rec.badges.push({ title: title, at: new Date().toISOString() }); added.push(title); }
    });
    return added;
  }
  function kidWeekDays() {
    var out = [], now = new Date(), start = new Date(now);
    start.setDate(now.getDate() - ((now.getDay() + 1) % 7));
    for (var i = 0; i < 7; i++) { var d = new Date(start); d.setDate(start.getDate() + i); out.push(d); }
    return out;
  }
  function renderKidLayer() {
    var box = $("kidLayer");
    if (!box) return;
    var kids = [];
    try { kids = K.listKids() || []; } catch (e) { kids = []; }
    var d = kidLayerDoc();
    box.textContent = "";
    var head = kEl("div", "kid-head");
    head.appendChild(kEl("b", null, "سلسلة أيام كل ولد"));
    head.appendChild(kEl("small", "hint", "هادية — من غير درجات ولا مقارنة"));
    box.appendChild(head);
    if (!kids.length) {
      box.appendChild(kEl("p", "hint", "أضف ولد الأول من فوق، وبعدها دوس «تمام النهاردة» كل يوم."));
      return;
    }
    kids.forEach(function (kid) {
      var rec = kidLayerOf(d, kid.id);
      syncKidBadges(rec);
      var row = kEl("div", "kid-row");
      var top = kEl("div", "kid-top");
      top.appendChild(kEl("b", "kid-name", kid.name));
      var st = kidStreak(rec);
      top.appendChild(kEl("span", "kid-streak", st ? num(st) + " يوم ورا بعض" : "لسه البداية"));
      row.appendChild(top);

      var wk = kEl("div", "kid-week");
      var wd = kidWeekDays(), done = 0;
      wd.forEach(function (dt) {
        var on = !!rec.days[kDayKey(dt)];
        if (on) done++;
        var dot = kEl("i", "kid-dot" + (on ? " on" : "") + (kDayKey(dt) === kDayKey() ? " today" : ""));
        dot.setAttribute("title", kDate(dt));
        wk.appendChild(dot);
      });
      row.appendChild(wk);
      row.appendChild(kEl("small", "kid-week-lbl", "الأسبوع ده: " + num(done) + " من ٧"));

      var todayOn = !!rec.days[kDayKey()];
      var mark = kBtn(todayOn ? "تمام النهاردة ✓" : "تمام النهاردة", "mini kid-mark" + (todayOn ? " on" : ""));
      mark.type = "button";
      mark.addEventListener("click", function () {
        var dd = kidLayerDoc();
        var rr = kidLayerOf(dd, kid.id);
        var tk = kDayKey();
        if (rr.days[tk]) delete rr.days[tk]; else rr.days[tk] = true;
        var got = syncKidBadges(rr);
        saveKidLayer(dd);
        renderKidLayer();
        if (got.length) toast("شارة جديدة لـ " + kid.name + ": " + got[got.length - 1]);
      });
      row.appendChild(mark);

      if (rec.badges.length) {
        var bg = kEl("div", "kid-badges");
        rec.badges.slice(-4).forEach(function (b) { bg.appendChild(kEl("span", "kid-badge", b.title)); });
        row.appendChild(bg);
      }
      var rIdx = (new Date().getDate() + String(kid.name).length) % KID_REWARDS.length;
      row.appendChild(kEl("small", "kid-reward", "مكافأة الأسبوع (غير مادية): " + KID_REWARDS[rIdx]));
      box.appendChild(row);
    });
  }

  window.RafiqKidsUI = { refresh: refreshKids, refreshKid: refreshKids, setTab: setTab, openKid: openKid };
})();
