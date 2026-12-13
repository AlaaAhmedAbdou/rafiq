/* رفيق — واجهة ميزات v2: ميقاتي (تشيك الصلوات والأذكار)، الوعود، الصحة وتقرير الدكتور،
   التعلّم اليومي، الوارد والفرز، تصدير Obsidian Markdown، دليل تثبيت PWA، ونظام التحفيز الشخصي (هادئ / حازم). */
(function (root) {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  /* الفاصلة العشرية العربية (٫) مش ليها شكل في الخط، فبنستخدم نقطة واضحة */
  function num(v) { return AR.format(v).replace(/\u066B/g, "."); }
  function arDigits(s) { return String(s).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[+d]; }); }
  function arFullDate(key) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(key || ""));
    if (!m) return String(key || "");
    try {
      return new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", year: "numeric" }).format(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    } catch (e) { return String(key || ""); }
  }

  function L() { return root.RafiqLife || null; }
  function toast(t, a, fn, ms) { if (root.RafiqUI && root.RafiqUI.toast) root.RafiqUI.toast(t, a, fn, ms); }
  function showSheet(id) { if (root.RafiqUI && root.RafiqUI.showSheet) root.RafiqUI.showSheet(id); }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  /* ================== 1. ميقاتي: أزرار تشيك سريعة للصلوات والأذكار ================== */
  function renderWorship() {
    var wrap = $("worshipStrip");
    var life = L();
    if (!wrap || !life) return;
    var day = life.todayKey();
    var done = life.worshipOf(day);
    wrap.textContent = "";
    life.WORSHIP_ITEMS.forEach(function (w) {
      var on = done.indexOf(w.id) >= 0;
      var b = el("button", "miq-chip" + (on ? " on" : ""), (on ? "✓ " : "") + w.label);
      b.type = "button";
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.addEventListener("click", function () {
        var r = life.toggleWorship(w.id, day);
        renderWorship();
        renderGame();
        if (r && r.on) toast("تقبّل الله · " + w.label);
      });
      wrap.appendChild(b);
    });
  }

  /* ================== 2. نظام التحفيز الشخصي والوضع الحازم (لك أنت أولًا) ================== */
  function motivationMsg(m) {
    if (m.mode === "strict") {
      if (m.urgent) return "⚠️ باقي وقت قليل قبل قفل اليوم — أنقذ سلسلتك وقفّل اللي فاضل دلوقتي!";
      if (m.workLate > 0) return "عندك " + num(m.workLate) + " بند شغل متأخر — ابدأ بأصعب واحد وخلصه.";
      if (m.grade === "A+" || m.grade === "A") return "انضباط ممتاز (" + m.grade + ") — حافظ على نفس الرتم ولا تتهاون.";
      return "تقييمك الأسبوعي الحالي " + m.grade + " — كل مهمة أو صلاة بترفع طاقتك فورًا.";
    }
    if (m.todayPrayers === 5 && m.todayAdhkar === 2) return "ما شاء الله! قفّلت صلواتك وأذكارك النهاردة بالكامل.";
    if (m.tasksDoneToday >= 3) return "إنجاز جميل النهاردة (" + num(m.tasksDoneToday) + " تاسكات) — كمّل بخطوة هادية.";
    if (m.learningStreak >= 3) return "سلسلة تعلّمك وصلت " + num(m.learningStreak) + " أيام ورا بعض!";
    return "خطوة صغيرة النهاردة بتفرق في مستواك الشخصي وحديقة عاداتك.";
  }

  function renderGame() {
    var card = $("personalGameCard");
    var body = $("personalGameBody");
    var life = L();
    if (!card || !body || !life) return;
    var g = life.gameDoc();
    var m = life.personalMetrics();

    /* تحديث أزرار الوضع */
    ["quiet", "calm", "strict"].forEach(function (mode) {
      var btn = $("gameMode_" + mode);
      if (btn) {
        btn.classList.toggle("on", g.mode === mode);
        btn.setAttribute("aria-pressed", g.mode === mode ? "true" : "false");
      }
    });

    card.classList.toggle("is-urgent", g.mode === "strict" && m.urgent);
    body.textContent = "";

    if (g.mode === "quiet") {
      body.appendChild(el("p", "hint", "الوضع الصامت مفعّل — التحفيز والشارات مخفية بهدوء. تقدر ترجّع «هادئ» أو «حازم» في أي وقت."));
      return;
    }

    /* المستوى والـ XP الشخصي */
    var top = el("div", "gm-top");
    top.appendChild(el("b", "gm-lvl", "المستوى " + num(m.level) + " · " + m.title));
    top.appendChild(el("span", "gm-xp", num(m.xp) + " XP"));
    body.appendChild(top);

    var bar = el("div", "home-bar");
    var fill = el("i", "home-bar-fill");
    fill.style.width = Math.max(4, m.levelPct) + "%";
    bar.appendChild(fill);
    body.appendChild(bar);

    body.appendChild(el("p", "gm-msg", motivationMsg(m)));

    /* XP «خطتي»: صغير على تسجيل الخطوة، وأكبر على إنجاز الهدف */
    body.appendChild(el("p", "hint", "«خطتي»: " + num(m.planSteps || 0) + " خطوة مسجلة · " + num(m.planGoals || 0) + " هدف خلص = +" + num(m.planXp || 0) + " XP"));

    var meta = el("div", "gm-stats");
    meta.appendChild(el("span", "gm-pill", m.gardenStage));
    meta.appendChild(el("span", "gm-pill", "🔥 الفجر: " + num(m.fajrStreak) + " يوم"));
    meta.appendChild(el("span", "gm-pill", "📚 التعلّم: " + num(m.learningStreak) + " يوم"));

    /* تحدي الأسبوع */
    var ch = m.challenge;
    if (ch) {
      var chBox = el("div", "gm-challenge" + (ch.done ? " is-done" : ""));
      var chHead = el("div", "gm-ch-head");
      chHead.appendChild(el("b", "gm-ch-title", "تحدي الأسبوع: " + ch.title));
      chHead.appendChild(el("span", "gm-ch-xp", "+" + num(ch.xp) + " XP"));
      chBox.appendChild(chHead);
      chBox.appendChild(el("small", "gm-ch-desc", ch.desc));
      var bar = el("div", "gm-ch-bar");
      var fill = el("i", "gm-ch-fill");
      fill.style.width = Math.round((ch.progress / ch.target) * 100) + "%";
      bar.appendChild(fill);
      chBox.appendChild(bar);
      chBox.appendChild(el("small", "gm-ch-progress", ch.done ? "خلصته — خدت المكافأة 🎉" : num(ch.progress) + " من " + num(ch.target)));
      meta.appendChild(chBox);
    }

    /* معرض الشارات: محفوظة بالتاريخ */
    var seenB = {};
    var saved = (m.badgesSaved || []).filter(function (b) {
      var t = b && (b.title || (typeof b === "string" ? b : ""));
      if (!t || seenB[t]) return false;
      seenB[t] = true;
      return true;
    });
    if (saved.length) {
      var gal = el("div", "gm-badges");
      gal.appendChild(el("b", "gm-badges-title", "معرض الشارات (" + num(saved.length) + ")"));
      var grid = el("div", "gm-badges-grid");
      saved.slice().reverse().slice(0, 12).forEach(function (b) {
        var box = el("div", "gm-badge");
        box.appendChild(el("span", "gm-badge-name", (b && b.title) ? b.title : String(b)));
        var d = new Date(b.at);
        if (!isNaN(d.getTime())) box.appendChild(el("small", "gm-badge-date", num(d.getDate()) + "/" + num(d.getMonth() + 1) + "/" + arDigits(d.getFullYear())));
        grid.appendChild(box);
      });
      gal.appendChild(grid);
      meta.appendChild(gal);
    }
    body.appendChild(meta);

    /* خريطة السنة: XP كل شهر */
    var yr = m.year;
    if (yr && yr.months && yr.months.length) {
      var yBox = el("div", "gm-year");
      var yHead = el("div", "gm-year-head");
      yHead.appendChild(el("b", "gm-year-title", "خريطة السنة " + arDigits(yr.y)));
      yHead.appendChild(el("span", "gm-year-total", num(yr.total) + " XP السنة"));
      yBox.appendChild(yHead);
      var yGrid = el("div", "gm-year-grid");
      var yMax = 1;
      yr.months.forEach(function (mo) { if (mo.xp > yMax) yMax = mo.xp; });
      yr.months.forEach(function (mo) {
        var cell = el("div", "gm-year-cell" + (mo.current ? " is-now" : ""));
        var bb = el("i", "gm-year-bar");
        bb.style.height = Math.max(4, Math.round((mo.xp / yMax) * 44)) + "px";
        cell.appendChild(bb);
        cell.appendChild(el("small", "gm-year-xp", mo.xp ? num(mo.xp) : "·"));
        cell.appendChild(el("small", "gm-year-mo", mo.label));
        yGrid.appendChild(cell);
      });
      yBox.appendChild(yGrid);
      yBox.appendChild(el("small", "gm-year-note", yr.best
        ? ("أقوى شهر: " + yr.best.label + " · " + num(yr.best.xp) + " XP — الخريطة بتكبر كل ما تجمع نقاط")
        : "الخريطة هتمتلي شهر ورا شهر — كل XP بتجمعه بيتسجل في شهره"));
      body.appendChild(yBox);
    }

    /* الشارات الحالية بتظهر في المعرض بتاريخها، فمش بنكرّرها تحته */
    if (m.badges.length && !saved.length) {
      var bWrap = el("div", "gm-badges");
      m.badges.forEach(function (b) { bWrap.appendChild(el("span", "gm-badge", b)); });
      body.appendChild(bWrap);
    }

    /* طبقة الوضع الحازم (للكبار فقط) */
    if (g.mode === "strict") {
      var stBox = el("div", "gm-strict");
      var hpRow = el("div", "gm-top");
      hpRow.appendChild(el("b", null, "⚡ طاقة وانضباط اليوم (HP)"));
      hpRow.appendChild(el("span", "gm-grade", "التقييم الأسبوعي: " + m.grade + " (" + num(m.hp) + "٪)"));
      stBox.appendChild(hpRow);

      var hpBar = el("div", "home-bar");
      var hpFill = el("i", "home-bar-fill gm-hp-fill");
      hpFill.style.width = m.hp + "%";
      hpBar.appendChild(hpFill);
      stBox.appendChild(hpBar);

      /* غرامة الصدقة التلقائية */
      var sdRow = el("div", "gm-sadaqah");
      sdRow.appendChild(el("span", null, "صدقة الالتزام المستحقة: " + num(m.unpaidSadaqah) + " ج"));
      var sdBtn = el("button", "mini", "+ سجّل صدقة التزام (" + num(g.sadaqahAmount || 50) + " ج)");
      sdBtn.type = "button";
      sdBtn.addEventListener("click", function () {
        life.addSadaqahPledge("تقصير في التزام يومي", g.sadaqahAmount || 50);
        renderGame();
        toast("اتسجلت صدقة التزام — ربنا يتقبل ويقوّيك.");
      });
      sdRow.appendChild(sdBtn);
      stBox.appendChild(sdRow);

      var unpaid = g.sadaqahLog.filter(function (x) { return !x.paid; }).slice(0, 3);
      unpaid.forEach(function (u) {
        var r = el("div", "gm-sadaqah-item");
        r.appendChild(el("small", null, u.reason + " · " + num(u.amount) + " ج (" + u.date + ")"));
        var pay = el("button", "mini", "تصدّقت ✓");
        pay.type = "button";
        pay.addEventListener("click", function () {
          life.toggleSadaqahPaid(u.id);
          renderGame();
          toast("تقبّل الله صدقتك!");
        });
        r.appendChild(pay);
        stBox.appendChild(r);
      });

      body.appendChild(stBox);
    }

    /* احتفال محلي عند شارة جديدة أو ترقية مستوى */
    var seenLvl = Number(g.seenLevel) || 0;
    var celLines = [];
    (m.newBadges || []).forEach(function (b) { celLines.push("شارة جديدة: " + ((b && b.title) ? b.title : String(b))); });
    if (seenLvl && m.level > seenLvl) celLines.push("طلعت المستوى " + num(m.level) + " · " + m.title);
    if (m.level !== seenLvl) { try { life.saveGame({ seenLevel: m.level }); } catch (e) {} }
    if (celLines.length) celebrate(celLines);
  }

  /* ---------- احتفال محلي (كله على الجهاز، من غير نت) ---------- */
  function celebrate(lines) {
    if (document.querySelector(".gm-cel")) return;
    var wrap = el("div", "gm-cel");
    var card = el("div", "gm-cel-card");
    card.appendChild(el("b", "gm-cel-title", "أحسنت 👏"));
    (lines || []).forEach(function (t) { card.appendChild(el("span", "gm-cel-line", t)); });
    card.appendChild(el("small", "gm-cel-hint", "دوس في أي مكان تكمل"));
    wrap.appendChild(card);
    var colors = ["#5C8A6B", "#d9b382", "#b7cdb9", "#e6c86e"];
    for (var i = 0; i < 14; i++) {
      var c = el("i", "gm-cel-conf");
      c.style.left = (6 + Math.round(Math.random() * 88)) + "%";
      c.style.animationDelay = (Math.random() * 1.2).toFixed(2) + "s";
      c.style.background = colors[i % colors.length];
      wrap.appendChild(c);
    }
    var close = function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); };
    wrap.addEventListener("click", close);
    setTimeout(close, 5200);
    document.body.appendChild(wrap);
  }

  /* ---------- تعديل بند في مكانه بدل الحذف بس ---------- */
  function editBtn(label, fn) {
    var b = el("button", "task-edit", "✎");
    b.type = "button";
    b.setAttribute("aria-label", label || "تعديل");
    b.addEventListener("click", fn);
    return b;
  }
  function editInline(li, fields, onSave, onCancel) {
    var box = el("div", "edit-inline");
    var inputs = {};
    fields.forEach(function (f) {
      var wrap = el("label", "edit-field");
      wrap.appendChild(el("span", "edit-label", f.label));
      var inp;
      if (f.type === "select") {
        inp = el("select", "edit-input");
        (f.options || []).forEach(function (o) {
          var op = document.createElement("option");
          op.value = o.v;
          op.textContent = o.t;
          inp.appendChild(op);
        });
        inp.value = f.value == null ? "" : String(f.value);
      } else {
        inp = el("input", "edit-input");
        inp.type = f.type || "text";
        if (f.placeholder) inp.placeholder = f.placeholder;
        if (f.type === "number") { inp.step = f.step || "any"; inp.inputMode = "decimal"; }
        inp.value = f.value == null ? "" : String(f.value);
      }
      inputs[f.key] = inp;
      wrap.appendChild(inp);
      box.appendChild(wrap);
    });
    var acts = el("div", "edit-actions");
    var save = el("button", "btn primary edit-save", "حفظ");
    save.type = "button";
    save.addEventListener("click", function () {
      var out = {};
      Object.keys(inputs).forEach(function (k) { out[k] = inputs[k].value; });
      onSave(out);
    });
    var cancel = el("button", "btn edit-cancel", "إلغاء");
    cancel.type = "button";
    cancel.addEventListener("click", function () { if (onCancel) onCancel(); });
    acts.appendChild(save);
    acts.appendChild(cancel);
    box.appendChild(acts);
    li.textContent = "";
    li.appendChild(box);
    var first = box.querySelector(".edit-input");
    if (first) { try { first.focus(); } catch (e) { /* مش مشكلة */ } }
  }

  /* ================== 3. الوعود والمتابعات (Two-Way CRM) ================== */
  function renderPromises() {
    var wrap = $("lifePromisesList");
    var cnt = $("lifePromisesCount");
    var life = L();
    if (!wrap || !life) return;
    var list = life.promisesList();
    var open = list.filter(function (p) { return !p.done; });
    if (cnt) cnt.textContent = num(open.length) + " مفتوح";
    wrap.textContent = "";
    if (!list.length) {
      wrap.appendChild(el("p", "empty", "مفيش وعود مسجلة لسه. سجّل بالصوت «وعدت أحمد...» أو أضف تحت."));
      return;
    }
    list.slice(0, 12).forEach(function (p) {
      var li = el("li", "task" + (p.done ? " done" : ""));
      var chk = el("button", "check");
      chk.type = "button";
      chk.setAttribute("aria-pressed", p.done ? "true" : "false");
      chk.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      chk.addEventListener("click", function () { life.togglePromise(p.id); renderPromises(); renderGame(); });
      var txt = el("div", "task-text");
      txt.appendChild(el("b", null, (p.dir === "i_promised" ? "➡️ وعدتُ " : "⬅️ وعدني ") + p.person + ": "));
      txt.appendChild(document.createTextNode(p.text + (p.due ? " · " + p.due : "")));
      var wa = el("a", "mini", "واتساب");
      wa.href = life.waShareUrl((p.dir === "i_promised" ? "وعدتُ " : "متابعة مع ") + p.person + ": " + p.text);
      wa.target = "_blank"; wa.rel = "noopener";
      var del = el("button", "task-del", "✕");
      del.type = "button";
      del.addEventListener("click", function () { life.removePromise(p.id); renderPromises(); });
      var ed = editBtn("تعديل الوعد", function () {
        editInline(li, [
          { key: "text", label: "الوعد", value: p.text },
          { key: "person", label: "مع مين", value: p.person },
          { key: "dir", label: "النوع", type: "select", value: p.dir, options: [{ v: "i_promised", t: "أنا وعدت" }, { v: "promised_me", t: "هو وعدني" }] },
          { key: "due", label: "الميعاد", type: "date", value: p.due || "" }
        ], function (vals) {
          var r = life.updatePromise(p.id, vals);
          renderPromises();
          toast(r ? "اتعدّل الوعد." : "مش قادر أعدّله.");
        }, function () { renderPromises(); });
      });
      li.appendChild(chk); li.appendChild(txt); li.appendChild(wa); li.appendChild(ed); li.appendChild(del);
      wrap.appendChild(li);
    });
  }

  /* ================== 4. الصحة (وزن، ضغط، نوم، أدوية) + تقرير الدكتور ================== */
  /* ---------- رسم بياني للقياسات + متوسط ٧ و٣٠ يوم ---------- */
  function healthChartCard() {
    var life = L();
    var host = $("lifeHealthChart");
    if (!life || !host) return;
    var list = (life.healthList() || []).slice().sort(function (a, b) { return String(a.date) < String(b.date) ? 1 : -1; });
    function keysBack(n) {
      var out = [], d = new Date();
      for (var i = 0; i < n; i++) {
        var dt = new Date(d.getFullYear(), d.getMonth(), d.getDate() - i);
        out.push(dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0"));
      }
      return out;
    }
    function valOf(x, field) {
      if (field === "sys") return parseInt(String((x && x.bp) || "").split("/")[0], 10) || null;
      var v = x ? x[field] : null;
      return v == null || !isFinite(v) ? null : Number(v);
    }
    function avg(field, n) {
      var keys = keysBack(n), sum = 0, cnt = 0;
      list.forEach(function (x) {
        var v = valOf(x, field);
        if (v == null || keys.indexOf(String(x.date)) < 0) return;
        sum += v; cnt++;
      });
      return cnt ? Math.round((sum / cnt) * 10) / 10 : null;
    }
    host.textContent = "";
    var card = el("section", "card hl-chart-card");
    card.appendChild(el("b", "hl-chart-title", "القياسات على مدى الأيام"));
    var tiles = el("div", "hl-avg");
    [["الوزن", "weight", "كجم"], ["النوم", "sleep", "س"], ["الضغط", "sys", ""]].forEach(function (t) {
      var box = el("div", "hl-avg-box");
      box.appendChild(el("span", "hl-avg-label", t[0]));
      var a7 = avg(t[1], 7), a30 = avg(t[1], 30);
      box.appendChild(el("b", "hl-avg-val", a7 == null ? "—" : num(a7) + (t[2] ? " " + t[2] : "")));
      box.appendChild(el("small", "hl-avg-sub", "٣٠ يوم: " + (a30 == null ? "—" : num(a30) + (t[2] ? " " + t[2] : ""))));
      tiles.appendChild(box);
    });
    card.appendChild(tiles);
    [["weight", "الوزن", "#5C8A6B"], ["sleep", "النوم", "#7C93B5"], ["sys", "الضغط العالي", "#B4655E"]].forEach(function (c) {
      var pts = [];
      list.slice(0, 30).reverse().forEach(function (x) {
        var v = valOf(x, c[0]);
        if (v != null) pts.push(v);
      });
      if (pts.length < 2) return;
      var row = el("div", "hl-spark");
      row.appendChild(el("span", "hl-spark-name", c[1]));
      var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 100 30");
      svg.setAttribute("preserveAspectRatio", "none");
      svg.setAttribute("class", "hl-spark-svg");
      var min = Math.min.apply(null, pts), max = Math.max.apply(null, pts);
      if (max === min) max = min + 1;
      var d = pts.map(function (v, i) {
        var x = (i / (pts.length - 1)) * 100;
        var y = 27 - ((v - min) / (max - min)) * 24;
        return (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
      }).join(" ");
      var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", c[2]);
      path.setAttribute("stroke-width", "1.6");
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
      path.setAttribute("vector-effect", "non-scaling-stroke");
      svg.appendChild(path);
      row.appendChild(svg);
      row.appendChild(el("span", "hl-spark-last", num(pts[pts.length - 1])));
      card.appendChild(row);
    });
    if (!card.querySelector(".hl-spark")) card.appendChild(el("p", "hint", "سجّل قياسين على الأقل عشان يظهر الرسم."));
    host.appendChild(card);
  }

  function renderHealth() {
    var wrap = $("lifeHealthList");
    var medsWrap = $("lifeMedsList");
    var life = L();
    if (!life) return;
    var today = life.todayKey();
    try { healthChartCard(); } catch (e) { /* مش مشكلة */ }

    if (medsWrap) {
      var meds = life.medsList();
      medsWrap.textContent = "";
      if (!meds.length) {
        medsWrap.appendChild(el("p", "hint", "مفيش أدوية مسجلة — أضف أي دوا بتاخده بانتظام لتتابعه يوميًا بضغطة."));
      } else {
        meds.forEach(function (m) {
          var taken = life.isMedTaken(m.id, today);
          var li = el("li", "task" + (taken ? " done" : ""));
          var chk = el("button", "check");
          chk.type = "button";
          chk.setAttribute("aria-pressed", taken ? "true" : "false");
          chk.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
          chk.addEventListener("click", function () {
            var r = life.toggleMedTaken(m.id, today);
            renderHealth();
            if (r && r.on) toast("تم تسجيل جرعة: " + m.name);
          });
          var txt = el("span", "task-text", m.name + (m.dose ? " · " + m.dose : "") + (m.time ? " · " + m.time : ""));
          var del = el("button", "task-del", "✕");
          del.type = "button";
          del.addEventListener("click", function () { life.removeMed(m.id); renderHealth(); });
          var ed = editBtn("تعديل الدوا", function () {
            editInline(li, [
              { key: "name", label: "اسم الدوا", value: m.name },
              { key: "dose", label: "الجرعة", value: m.dose || "" },
              { key: "time", label: "الميعاد", value: m.time || "", placeholder: "٨:٠٠ ص" }
            ], function (vals) {
              var r = life.updateMed(m.id, vals);
              renderHealth();
              toast(r ? "اتعدّل الدوا." : "اكتب اسم الدوا.");
            }, function () { renderHealth(); });
          });
          var slotTimes = life.medTimes ? life.medTimes(m) : [];
          if (slotTimes.length) {
            chk.style.display = "none";
            var sub = el("div", "med-slots");
            slotTimes.forEach(function (t) {
              var st = life.slotState(m.id, t, today);
              var srow = el("div", "med-slot" + (st === "taken" ? " is-taken" : (st === "missed" ? " is-missed" : "")));
              srow.appendChild(el("span", "med-slot-time", t));
              var yes = el("button", "med-chip" + (st === "taken" ? " on" : ""), "خدت");
              yes.type = "button";
              yes.setAttribute("aria-pressed", st === "taken" ? "true" : "false");
              yes.addEventListener("click", function () { life.setSlot(m.id, t, "taken", today); renderHealth(); toast("تم تسجيل جرعة " + t + " من " + m.name); });
              var no = el("button", "med-chip" + (st === "missed" ? " on-missed" : ""), "فوّتت");
              no.type = "button";
              no.setAttribute("aria-pressed", st === "missed" ? "true" : "false");
              no.addEventListener("click", function () { life.setSlot(m.id, t, "missed", today); renderHealth(); });
              srow.appendChild(yes); srow.appendChild(no);
              sub.appendChild(srow);
            });
            li.className = "task has-slots";
          }
          li.appendChild(chk); li.appendChild(txt); li.appendChild(ed); li.appendChild(del);
          if (typeof sub !== "undefined" && sub) li.appendChild(sub);
          medsWrap.appendChild(li);
        });
      }
    }

    if (wrap) {
      var list = life.healthList();
      wrap.textContent = "";
      if (!list.length) {
        wrap.appendChild(el("p", "empty", "لسه مفيش قياسات صحية. سجّل وزنك أو ضغطك أو نومك هنا أو بالصوت."));
        return;
      }
      list.slice(0, 8).forEach(function (x) {
        var li = el("li", "task");
        var bits = [arFullDate(x.date)];
        if (x.weight != null) bits.push("وزن " + num(x.weight) + " كجم");
        if (x.bp) bits.push("ضغط " + arDigits(x.bp));
        if (x.sleep != null) bits.push("نوم " + num(x.sleep) + " س");
        if (x.symptom) bits.push(x.symptom);
        if (x.note) bits.push(x.note);
        var txt = el("span", "task-text", bits.join(" · "));
        var del = el("button", "task-del", "✕");
        del.type = "button";
        del.addEventListener("click", function () { life.removeHealth(x.id); renderHealth(); });
        var ed = editBtn("تعديل القياس", function () {
          editInline(li, [
            { key: "date", label: "التاريخ", type: "date", value: x.date },
            { key: "weight", label: "الوزن (كجم)", type: "number", value: x.weight == null ? "" : x.weight },
            { key: "bp", label: "الضغط", value: x.bp || "", placeholder: "١٢٠/٨٠" },
            { key: "sleep", label: "النوم (ساعة)", type: "number", value: x.sleep == null ? "" : x.sleep },
            { key: "note", label: "ملاحظة", value: x.note || "" }
          ], function (vals) {
            var r = life.updateHealth(x.id, vals);
            renderHealth();
            toast(r ? "اتعدّل القياس." : "سيب قياس واحد على الأقل.");
          }, function () { renderHealth(); });
        });
        li.appendChild(txt); li.appendChild(ed); li.appendChild(del);
        wrap.appendChild(li);
      });
    }
  }

  /* ================== 4ب. فلوسي الشخصية (منفصلة عن البيت) ================== */
  function renderWallet() {
    var tiles = $("lifeWalletTiles");
    var listEl = $("lifeWalletList");
    var life = L();
    if (!life || !tiles || !listEl) return;
    var sum = life.walletSummary();
    tiles.textContent = "";
    [
      ["دخلي الشخصي", num(sum.inSum) + " ج"],
      ["مصاريفي الشخصية", num(sum.outSum) + " ج"],
      ["الصافي (الشهر)", num(sum.balance) + " ج"]
    ].forEach(function (pair) {
      var box = el("div", "home-stat");
      box.appendChild(el("span", "home-stat-label", pair[0]));
      box.appendChild(el("b", "home-stat-val", pair[1]));
      tiles.appendChild(box);
    });

    var items = life.walletList();
    listEl.textContent = "";
    if (!items.length) {
      listEl.appendChild(el("p", "empty", "محفظتك الشخصية فاضية لسه — منفصلة تمامًا عن مصاريف البيت."));
      return;
    }
    items.slice(0, 10).forEach(function (x) {
      var li = el("li", "task");
      var sign = x.kind === "in" ? "+" : "−";
      var txt = el("span", "task-text", sign + num(x.amount) + " ج · " + x.category + (x.note ? " — " + x.note : "") + " (" + arFullDate(x.date) + ")");
      var del = el("button", "task-del", "✕");
      del.type = "button";
      del.addEventListener("click", function () { life.removeWallet(x.id); renderWallet(); });
      var ed = editBtn("تعديل الحركة", function () {
        var cats = (life.WALLET_CATS || []).map(function (c) { return { v: c, t: c }; });
        editInline(li, [
          { key: "kind", label: "النوع", type: "select", value: x.kind, options: [{ v: "out", t: "مصروف" }, { v: "in", t: "دخل" }] },
          { key: "amount", label: "المبلغ (ج)", type: "number", value: x.amount },
          { key: "category", label: "التصنيف", type: "select", value: x.category, options: cats },
          { key: "note", label: "ملاحظة", value: x.note || "" },
          { key: "date", label: "التاريخ", type: "date", value: x.date }
        ], function (vals) {
          var r = life.updateWallet(x.id, vals);
          renderWallet();
          toast(r ? "اتعدّلت الحركة." : "المبلغ لازم يكون أكبر من صفر.");
        }, function () { renderWallet(); });
      });
      li.appendChild(txt); li.appendChild(ed); li.appendChild(del);
      listEl.appendChild(li);
    });
  }

  /* ================== 4ج. معرض الرسومات السريعة ================== */
  function drawingName(d) {
    var t = String((d && d.title) || "رسمة").replace(/[\\/:*?"<>|]/g, " ").trim().slice(0, 40) || "رسمة";
    return "رسمة-" + t + ".png";
  }
  function downloadDrawing(d) {
    try {
      var a = document.createElement("a");
      a.href = d.dataUrl;
      a.download = drawingName(d);
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast("نزّلت الرسمة على جهازك.");
    } catch (e) { toast("مش قادر أنزّل الرسمة."); }
  }
  function shareDrawing(d) {
    try {
      if (navigator.canShare && window.File) {
        var parts = String(d.dataUrl).split(",");
        var mime = (/data:([^;]+)/.exec(parts[0]) || [])[1] || "image/png";
        var bin = atob(parts[1] || "");
        var arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        var file = new File([arr], drawingName(d), { type: mime });
        if (navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: d.title || "رسمة" }).catch(function () { /* المستخدم قفل */ });
          return;
        }
      }
      downloadDrawing(d);
      toast("المشاركة المباشرة مش متاحة هنا — نزّلتلك الصورة تبعتها بنفسك.");
    } catch (e) {
      downloadDrawing(d);
    }
  }

  function renderDrawings() {
    var wrap = $("keepDrawGallery");
    var life = L();
    if (!wrap || !life) return;
    var list = life.drawingsList();
    wrap.textContent = "";
    if (!list.length) { wrap.appendChild(el("p", "hint", "لسه مفيش رسومات محفوظة.")); return; }
    list.slice(0, 6).forEach(function (d) {
      var box = el("div", "dr-item");
      var img = document.createElement("img");
      img.src = d.dataUrl; img.alt = d.title;
      var foot = el("div", "dr-foot");
      foot.appendChild(el("small", null, d.title));
      var acts = el("div", "dr-actions");
      var dl = el("button", "mini", "نزّل");
      dl.type = "button";
      dl.setAttribute("aria-label", "نزّل الرسمة");
      dl.addEventListener("click", function () { downloadDrawing(d); });
      var sh = el("button", "mini", "شارك");
      sh.type = "button";
      sh.setAttribute("aria-label", "شارك الرسمة");
      sh.addEventListener("click", function () { shareDrawing(d); });
      acts.appendChild(dl);
      acts.appendChild(sh);
      var del = el("button", "task-del", "✕");
      del.type = "button";
      del.addEventListener("click", function () { life.removeDrawing(d.id); renderDrawings(); });
      acts.appendChild(del);
      foot.appendChild(acts);
      box.appendChild(img); box.appendChild(foot);
      wrap.appendChild(box);
    });
  }

  /* ================== 5. التعلّم اليومي والكورسات (Spec ميقاتي) ================== */
  function renderLearning() {
    var wrap = $("lifeLearnBody");
    var life = L();
    if (!wrap || !life) return;
    var doc = life.learningDoc();
    var today = life.todayKey();
    var learnedToday = !!(doc.days[today] && doc.days[today].done);
    var streak = life.learningStreak();
    wrap.textContent = "";

    var top = el("div", "gm-sadaqah");
    top.appendChild(el("span", null, "سلسلة التعلّم: " + num(streak) + " يوم" + (learnedToday ? " · ✅ اتعلمت النهاردة" : "")));
    var btn = el("button", learnedToday ? "mini" : "btn primary small", learnedToday ? "إلغاء اليوم" : "✓ اتعلمت النهاردة");
    btn.type = "button";
    btn.addEventListener("click", function () {
      if (learnedToday) life.unmarkLearnedToday(today);
      else life.markLearnedToday("تعلّم يومي", today);
      renderLearning(); renderGame();
      if (!learnedToday) toast("عاش! سلسلة التعلّم زادت.");
    });
    top.appendChild(btn);
    wrap.appendChild(top);

    if (doc.courses.length) {
      var ul = el("ul", "home-list");
      doc.courses.forEach(function (c) {
        var pct = Math.round((c.done / Math.max(1, c.total)) * 100);
        var li = el("li", "home-row");
        var main = el("span", "home-row-main");
        main.appendChild(el("b", null, c.title));
        main.appendChild(el("small", null, num(c.done) + " من " + num(c.total) + " " + c.unit + " (" + num(pct) + "٪) · متبقي " + num(Math.max(0, Number((c.total - c.done).toFixed(1)))) + " " + c.unit));
        var ops = el("span", "home-row-ops");
        var plus = el("button", "mini", "+١");
        plus.type = "button";
        plus.addEventListener("click", function () { life.stepCourse(c.id, 1); renderLearning(); renderGame(); });
        var del = el("button", "task-del", "✕");
        del.type = "button";
        del.addEventListener("click", function () { life.removeCourse(c.id); renderLearning(); });
        ops.appendChild(plus); ops.appendChild(del);
        li.appendChild(main); li.appendChild(ops);
        ul.appendChild(li);
      });
      wrap.appendChild(ul);
    }
  }

  /* ================== 6. الوارد والفرز السريع (Inbox Triage) ================== */
  function renderInbox() {
    var wrap = $("lifeInboxList");
    var cnt = $("lifeInboxCount");
    var life = L();
    if (!wrap || !life) return;
    var items = life.inboxList();
    if (cnt) cnt.textContent = num(items.length);
    wrap.textContent = "";
    if (!items.length) {
      wrap.appendChild(el("p", "empty", "صندوق الوارد فاضي — ممتاز!"));
      return;
    }
    items.slice(0, 15).forEach(function (it) {
      var row = el("div", "ai-card");
      row.appendChild(el("p", "task-text", it.text));
      var acts = el("div", "inbox-acts");
      [
        ["تاسك", "task"], ["شغل", "work"], ["وعد", "promise"], ["ملاحظة", "journal"], ["أرشفة", "archive"]
      ].forEach(function (pair) {
        var b = el("button", "mini", pair[0]);
        b.type = "button";
        b.addEventListener("click", function () {
          if (pair[1] !== "archive" && root.RafiqAI && root.RafiqAI.commitActions) {
            root.RafiqAI.commitActions([{ type: pair[1], title: it.text }]);
          }
          life.removeInbox(it.id);
          renderInbox();
          toast("تم الفرز: " + pair[0]);
        });
        acts.appendChild(b);
      });
      row.appendChild(acts);
      wrap.appendChild(row);
    });
  }

  /* ================== 7. تذكير النسخة الاحتياطية (7 أيام) ================== */
  function renderBackupReminder() {
    var box = $("lifeBackupRemind");
    var life = L();
    if (!box || !life) return;
    var days = life.backupDaysSince();
    if (days !== null && days < 7) { box.hidden = true; return; }
    box.hidden = false;
    box.textContent = days === null
      ? "💡 تذكير أمان: لسه ما أخدتش نسخة احتياطية — احفظ نسخة JSON مشفرة على تليفونك."
      : "💡 عدّى " + num(days) + " يوم على آخر نسخة احتياطية — يفضل تاخد نسخة النهاردة.";
  }

  function refresh() {
    try { renderWorship(); } catch (e) {}
    try { renderGame(); } catch (e) {}
    try { renderPromises(); } catch (e) {}
    try { renderHealth(); } catch (e) {}
    try { renderWallet(); } catch (e) {}
    try { renderDrawings(); } catch (e) {}
    try { renderLearning(); } catch (e) {}
    try { renderInbox(); } catch (e) {}
    try { renderBackupReminder(); } catch (e) {}
  }

  function wire() {
    var life = L();
    if (!life) return;

    /* أزرار وضع التحفيز (صامت / هادئ / حازم) */
    ["quiet", "calm", "strict"].forEach(function (mode) {
      var b = $("gameMode_" + mode);
      if (b) b.addEventListener("click", function () {
        life.saveGame({ mode: mode });
        renderGame();
        toast(mode === "strict" ? "الوضع الحازم شغّال — مفيش أعذار!" : mode === "calm" ? "الوضع الهادئ شغّال." : "الوضع الصامت شغّال.");
      });
    });

    /* فورم الوعود */
    var pf = $("lifePromiseForm");
    if (pf) {
      pf.addEventListener("submit", function (e) {
        e.preventDefault();
        var dir = $("lifePromiseDir") ? $("lifePromiseDir").value : "i_promised";
        var per = $("lifePromisePerson") ? $("lifePromisePerson").value : "";
        var txt = $("lifePromiseText") ? $("lifePromiseText").value : "";
        if (!txt.trim()) return;
        life.addPromise({ dir: dir, person: per, text: txt });
        if ($("lifePromiseText")) $("lifePromiseText").value = "";
        renderPromises(); renderGame();
        toast("اتسجل الوعد.");
      });
    }

    /* فورم الصحة (وزن، ضغط، نوم، أعراض) + الأدوية + تقرير الدكتور */
    var hf = $("lifeHealthForm");
    if (hf) {
      hf.addEventListener("submit", function (e) {
        e.preventDefault();
        var wt = $("lifeHealthWeight") ? $("lifeHealthWeight").value : "";
        var bp = $("lifeHealthBp") ? $("lifeHealthBp").value : "";
        var sl = $("lifeHealthSleep") ? $("lifeHealthSleep").value : "";
        var sy = $("lifeHealthSym") ? $("lifeHealthSym").value : "";
        var nt = $("lifeHealthNote") ? $("lifeHealthNote").value : "";
        if (!wt && !bp.trim() && !sl && !sy.trim() && !nt.trim()) return;
        life.addHealth({ weight: wt, bp: bp, sleep: sl, symptom: sy, note: nt });
        ["lifeHealthWeight", "lifeHealthBp", "lifeHealthSleep", "lifeHealthSym", "lifeHealthNote"].forEach(function (id) {
          if ($(id)) $(id).value = "";
        });
        renderHealth();
        toast("اتسجل في المتابعة الصحية.");
      });
    }
    var mf = $("lifeMedForm");
    if (mf) {
      mf.addEventListener("submit", function (e) {
        e.preventDefault();
        var nm = $("lifeMedName") ? $("lifeMedName").value : "";
        var ds = $("lifeMedDose") ? $("lifeMedDose").value : "";
        var tm = $("lifeMedTime") ? $("lifeMedTime").value : "";
        if (!nm.trim()) return;
        life.addMed({ name: nm, dose: ds, time: tm });
        ["lifeMedName", "lifeMedDose", "lifeMedTime"].forEach(function (id) { if ($(id)) $(id).value = ""; });
        renderHealth();
        toast("اتضاف الدوا لجدولك اليومي.");
      });
    }
    var docBtn = $("lifeDoctorReport");
    if (docBtn) {
      docBtn.addEventListener("click", function () {
        life.downloadText("rafiq-تقرير-طبي-" + life.todayKey() + ".html", life.doctorReportHtml(), "text/html;charset=utf-8");
        toast("نزل تقرير الدكتور جاهز للطباعة أو المشاركة.");
      });
    }

    /* فورم فلوسي الشخصية */
    var wf = $("lifeWalletForm");
    if (wf) {
      wf.addEventListener("submit", function (e) {
        e.preventDefault();
        var kind = $("lifeWalletKind") ? $("lifeWalletKind").value : "out";
        var amt = $("lifeWalletAmount") ? $("lifeWalletAmount").value : "";
        var cat = $("lifeWalletCat") ? $("lifeWalletCat").value : "شخصي";
        var note = $("lifeWalletNote") ? $("lifeWalletNote").value : "";
        if (!(Number(amt) > 0)) return;
        life.addWallet({ kind: kind, amount: amt, category: cat, note: note });
        if ($("lifeWalletAmount")) $("lifeWalletAmount").value = "";
        if ($("lifeWalletNote")) $("lifeWalletNote").value = "";
        renderWallet();
        toast(kind === "in" ? "اتسجل دخل شخصي." : "اتسجل مصروف شخصي (منفصل عن البيت).");
      });
    }

    /* ================== زر + العائم بنمط Google Keep (Speed-Dial FAB) ================== */
    var fab = $("keepFab");
    var fabMain = $("keepFabMain");
    function closeFab() {
      if (!fab) return;
      fab.classList.remove("open");
      if (fabMain) fabMain.setAttribute("aria-expanded", "false");
    }
    if (fab && fabMain) {
      fabMain.addEventListener("click", function () {
        var on = fab.classList.toggle("open");
        fabMain.setAttribute("aria-expanded", on ? "true" : "false");
      });
      fab.addEventListener("click", function (e) {
        var b = e.target.closest("[data-keep]");
        if (!b) return;
        var act = b.dataset.keep;
        closeFab();
        if (act === "text") {
          if (root.RafiqNotesUI && root.RafiqNotesUI.open) root.RafiqNotesUI.open("me", "notes");
        } else if (act === "list") {
          showSheet("sheetKeepList");
        } else if (act === "audio") {
          if (root.RafiqKidsUI && root.RafiqKidsUI.setTab) root.RafiqKidsUI.setTab("today");
          var mic = $("aiMicBtn");
          if (mic) { mic.scrollIntoView({ behavior: "smooth", block: "center" }); mic.click(); }
        } else if (act === "draw") {
          renderDrawings();
          showSheet("sheetKeepDraw");
          initDrawCanvas();
        } else if (act === "image") {
          var sc = $("scanOpen");
          if (sc) sc.click();
          else showSheet("sheetScan");
        } else if (act === "task") {
          if (root.RafiqTasksUI && root.RafiqTasksUI.open) root.RafiqTasksUI.open("today");
        }
      });
      document.addEventListener("click", function (e) {
        if (fab.classList.contains("open") && !fab.contains(e.target)) closeFab();
      });
    }

    /* حفظ قائمة Checklist سريعة بنمط Keep */
    var klf = $("keepListForm");
    if (klf) {
      klf.addEventListener("submit", function (e) {
        e.preventDefault();
        var title = $("keepListTitle") ? $("keepListTitle").value.trim() : "";
        var raw = $("keepListItems") ? $("keepListItems").value : "";
        var lines = raw.split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
        if (!title && !lines.length) return;
        var N = root.RafiqNotes;
        if (N && N.addNote) {
          var note = N.addNote("me", title || "قائمة سريعة", "قائمة");
          if (note && N.addItem) {
            lines.forEach(function (ln) { N.addItem("me", note.id, ln); });
          }
        }
        if ($("keepListTitle")) $("keepListTitle").value = "";
        if ($("keepListItems")) $("keepListItems").value = "";
        if (root.RafiqUI && root.RafiqUI.hideSheets) root.RafiqUI.hideSheets();
        if (root.RafiqMeUI && root.RafiqMeUI.refresh) root.RafiqMeUI.refresh();
        toast("اتحفظت القائمة في ملاحظاتك.");
      });
    }

    /* لوحة الرسم الحر (Keep Drawing Canvas) */
    var drawInited = false;
    var drawColor = "#34302a";
    function initDrawCanvas() {
      var cvs = $("keepDrawCanvas");
      if (!cvs || drawInited) return;
      drawInited = true;
      var ctx = cvs.getContext("2d");
      ctx.fillStyle = "#fffcf5";
      ctx.fillRect(0, 0, cvs.width, cvs.height);
      var drawing = false;
      function pt(e) {
        var r = cvs.getBoundingClientRect();
        var cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
        var cy = (e.touches ? e.touches[0].clientY : e.clientY) - r.top;
        return { x: cx * (cvs.width / r.width), y: cy * (cvs.height / r.height) };
      }
      function startD(e) {
        drawing = true;
        var p = pt(e);
        ctx.beginPath(); ctx.moveTo(p.x, p.y);
        ctx.strokeStyle = drawColor; ctx.lineWidth = 3.2; ctx.lineCap = "round"; ctx.lineJoin = "round";
        e.preventDefault();
      }
      function moveD(e) {
        if (!drawing) return;
        var p = pt(e);
        ctx.lineTo(p.x, p.y); ctx.stroke();
        e.preventDefault();
      }
      function endD() { drawing = false; }
      cvs.addEventListener("pointerdown", startD);
      cvs.addEventListener("pointermove", moveD);
      window.addEventListener("pointerup", endD);

      var cols = $("keepDrawColors");
      if (cols) {
        cols.addEventListener("click", function (e) {
          var b = e.target.closest("[data-col]");
          if (!b) return;
          drawColor = b.dataset.col;
          Array.prototype.forEach.call(cols.querySelectorAll("[data-col]"), function (x) { x.classList.toggle("on", x === b); });
        });
      }
      var clr = $("keepDrawClear");
      if (clr) clr.addEventListener("click", function () { ctx.fillStyle = "#fffcf5"; ctx.fillRect(0, 0, cvs.width, cvs.height); });
      function shrinkCanvas(c) {
        try {
          var w = c.width, h = c.height, max = 900;
          if (w > max) { h = Math.round(h * max / w); w = max; }
          var tmp = document.createElement("canvas");
          tmp.width = w; tmp.height = h;
          var tctx = tmp.getContext("2d");
          tctx.fillStyle = "#fffcf5"; tctx.fillRect(0, 0, w, h);
          tctx.drawImage(c, 0, 0, w, h);
          return tmp.toDataURL("image/jpeg", 0.72);
        } catch (e) { return c.toDataURL("image/png"); }
      }
      var sv = $("keepDrawSave");
      if (sv) sv.addEventListener("click", function () {
        var title = $("keepDrawTitle") ? $("keepDrawTitle").value.trim() : "";
        var saved = life.addDrawing(title, shrinkCanvas(cvs));
        if (!saved) {
          toast("مساحة الجهاز مليانة، الرسمة محصلتش. امسح رسمة قديمة من المعرض وجرب تاني.");
          return;
        }
        if ($("keepDrawTitle")) $("keepDrawTitle").value = "";
        ctx.fillStyle = "#fffcf5"; ctx.fillRect(0, 0, cvs.width, cvs.height);
        renderDrawings();
        toast("اتحفظت الرسمة على جهازك.");
      });
    }

    /* فورم إضافة كورس */
    var cf = $("lifeCourseForm");
    if (cf) {
      cf.addEventListener("submit", function (e) {
        e.preventDefault();
        var t = $("lifeCourseTitle") ? $("lifeCourseTitle").value : "";
        var tot = $("lifeCourseTotal") ? $("lifeCourseTotal").value : 10;
        if (!t.trim()) return;
        life.addCourse({ title: t, total: tot });
        if ($("lifeCourseTitle")) $("lifeCourseTitle").value = "";
        renderLearning();
        toast("اتضاف الكورس.");
      });
    }

    /* تصدير Obsidian Markdown */
    var mdBtn = $("btnExportObsidian");
    if (mdBtn) {
      mdBtn.addEventListener("click", function () {
        life.downloadText("Rafiq-" + life.todayKey() + ".md", life.exportObsidianMd(), "text/markdown;charset=utf-8");
        toast("نزل ملف Markdown جاهز للـ Obsidian Vault.");
      });
    }

    /* دليل تثبيت PWA */
    var instBtn = $("btnInstallGuide");
    if (instBtn) instBtn.addEventListener("click", function () { showSheet("sheetInstallPWA"); });

    /* تسجيل تاريخ النسخة الاحتياطية عند أي ضغط على أزرار الحفظ */
    ["btnSave", "btnSave2", "btnBackupAll", "btnBackupEnc"].forEach(function (id) {
      var b = $(id);
      if (b) b.addEventListener("click", function () {
        life.markBackupDone();
        renderBackupReminder();
      });
    });

    refresh();
  }

  root.RafiqLifeUI = { refresh: refresh };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();
})(typeof globalThis !== "undefined" ? globalThis : this);
