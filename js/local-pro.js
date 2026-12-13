/* رفيق — إضافات v2.3 المحلية بالكامل (بدون أي سيرفر):
   1) وضع الطفل (Kid Mode) المقفل بـ PIN للخروج
   2) بلوكات مواقيت الصلاة داخل شاشة التقويم
   3) كارت «الـ 30 يوم الجايين» في نظرة
   4) تحليل «صرفت في إيه؟» المعزول لكل من البيت وفلوسي الشخصية
   5) بطاقة «ملخص الأسبوع» الجاهزة للتصدير إلى Obsidian (.md) */
(function (root) {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  function toast(t, a, fn) { if (root.RafiqUI && root.RafiqUI.toast) root.RafiqUI.toast(t, a, fn); }
  function showSheet(id) { if (root.RafiqUI && root.RafiqUI.showSheet) root.RafiqUI.showSheet(id); }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  /* ================== 1. وضع الطفل (Kid Mode) المقفل للخروج ================== */
  var kidModeId = null;

  function renderKidMode() {
    var ov = $("kidModeOverlay");
    var body = $("kidModeBody");
    var K = root.RafiqKids;
    var H = root.RafiqHabits;
    if (!ov || !body || !K) return;
    var kids = K.listKids() || [];
    if (!kids.length) { toast("أضف ولد الأول من قسم الأولاد."); return; }
    var kid = kids.filter(function (k) { return k.id === kidModeId; })[0] || kids[0];
    kidModeId = kid.id;

    body.textContent = "";
    if (kids.length > 1) {
      var sw = el("div", "km-switch");
      kids.forEach(function (k) {
        var b = el("button", "miq-chip" + (k.id === kid.id ? " on" : ""), k.name);
        b.type = "button";
        b.addEventListener("click", function () { kidModeId = k.id; renderKidMode(); });
        sw.appendChild(b);
      });
      body.appendChild(sw);
    }

    var pts = (root.RafiqPointsUI && root.RafiqPointsUI.totalFor) ? root.RafiqPointsUI.totalFor(kid.id) : (K.points ? K.points(kid.id).total : 0);
    var hero = el("div", "card km-hero");
    hero.appendChild(el("h2", null, "أهلاً يا " + kid.name + " 🌟"));
    hero.appendChild(el("p", "km-pts", "رصيدك الحالي: " + num(pts) + " نقطة"));
    hero.appendChild(el("p", "hint", "علّم على عاداتك النهاردة وشوف تقدّمك — النقاط بتزيد بس!"));
    body.appendChild(hero);

    if (H && H.habits) {
      var day = H.dateKey(new Date());
      var hCard = el("section", "card");
      var hList = H.habits() || [];
      var doneCnt = 0;
      hList.forEach(function (x) { if (H.isDone(kid.id, day, x.habit.id)) doneCnt++; });
      var head = el("div", "card-head");
      head.appendChild(el("h3", null, "عاداتي النهاردة"));
      head.appendChild(el("span", "count", num(doneCnt) + " من " + num(hList.length)));
      hCard.appendChild(head);

      var ul = el("ul", "task-list");
      hList.forEach(function (x) {
        var on = H.isDone(kid.id, day, x.habit.id);
        var li = el("li", "task" + (on ? " done" : ""));
        var chk = el("button", "check");
        chk.type = "button";
        chk.setAttribute("aria-pressed", on ? "true" : "false");
        chk.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        chk.addEventListener("click", function () {
          H.toggle(kid.id, day, x.habit.id);
          renderKidMode();
          if (root.RafiqHabitsUI && root.RafiqHabitsUI.refresh) root.RafiqHabitsUI.refresh();
        });
        li.appendChild(chk);
        li.appendChild(el("span", "task-text", x.habit.name));
        ul.appendChild(li);
      });
      hCard.appendChild(ul);
      body.appendChild(hCard);
    }

    ov.hidden = false;
    document.body.classList.add("kid-mode-on");
  }

  function exitKidMode() {
    var ov = $("kidModeOverlay");
    var doExit = function () {
      if (ov) ov.hidden = true;
      document.body.classList.remove("kid-mode-on");
      toast("رجعت لوضع ولي الأمر.");
    };
    if (root.RafiqLock && root.RafiqLock.hasPin && root.RafiqLock.hasPin()) {
      root.RafiqLock.askPin(doExit);
    } else {
      doExit();
    }
  }

  /* ================== 2. بلوكات مواقيت الصلاة داخل شاشة التقويم ================== */
  function renderCalPrayerBlocks() {
    var box = $("calPrayerBlocks");
    var P = root.RafiqPrayer;
    var S = root.RafiqStore;
    if (!box || !P || !S) return;
    var times = P.forSettings(new Date(), S.getSettings());
    box.textContent = "";
    box.appendChild(el("span", "cal-pr-lbl", "مواقيت الصلاة (خطط مواعيدك حواليها):"));
    var row = el("div", "cal-pr-row");
    P.PRAYER_IDS.forEach(function (id) {
      var chip = el("span", "cal-pr-chip", P.NAMES[id] + " " + P.formatTime(times[id]));
      row.appendChild(chip);
    });
    box.appendChild(row);
  }

  /* ================== 3. كارت «الـ 30 يوم الجايين» في نظرة ================== */
  function renderNext30() {
    var box = $("ovNext30List");
    var cnt = $("ovNext30Count");
    if (!box) return;
    var items = [];
    var now = new Date();
    var today = root.RafiqLife ? root.RafiqLife.todayKey(now) : now.toISOString().slice(0, 10);

    /* 1. العربية: رخصة / تأمين / صيانة / زيت */
    try {
      if (root.RafiqCar && root.RafiqCar.duesStatus) {
        (root.RafiqCar.duesStatus(now) || []).forEach(function (r) {
          if (!r || !r.status) return;
          if (r.status.state === "late" || (r.status.state === "due" && r.status.days <= 30)) {
            items.push({ tag: "🚗 العربية", text: r.due.name, meta: r.status.state === "late" ? "متأخر " + num(r.status.days) + " يوم" : "بعد " + num(r.status.days) + " يوم", sort: r.status.state === "late" ? -r.status.days : r.status.days });
          }
        });
      }
    } catch (e) {}

    /* 2. فواتير البيت غير المدفوعة */
    try {
      if (root.RafiqHome && root.RafiqHome.billsStatus) {
        (root.RafiqHome.billsStatus(now) || []).forEach(function (r) {
          if (!r || !r.status) return;
          if (r.status.state === "late" || (r.status.state === "due" && r.status.days <= 30)) {
            items.push({ tag: "🏠 البيت", text: "فاتورة " + r.bill.name + (r.bill.amount ? " (" + num(r.bill.amount) + " ج)" : ""), meta: r.status.state === "late" ? "متأخرة" : "خلال " + num(r.status.days) + " يوم", sort: r.status.state === "late" ? -1 : r.status.days });
          }
        });
      }
    } catch (e) {}

    /* 3. الوعود المفتوحة */
    try {
      if (root.RafiqLife && root.RafiqLife.promisesList) {
        (root.RafiqLife.promisesList() || []).filter(function (p) { return !p.done; }).slice(0, 5).forEach(function (p) {
          items.push({ tag: "🤝 وعد", text: (p.dir === "i_promised" ? "وعدتُ " : "وعدني ") + p.person + ": " + p.text, meta: p.due || "مفتوح", sort: 10 });
        });
      }
    } catch (e) {}

    /* 4. مهام الشغل القريبة */
    try {
      if (root.RafiqWork && root.RafiqWork.items) {
        (root.RafiqWork.items() || []).filter(function (w) { return w.status !== "done" && w.due; }).forEach(function (w) {
          var diff = Math.round((new Date(w.due + "T00:00:00") - new Date(today + "T00:00:00")) / 86400000);
          if (diff <= 30) {
            items.push({ tag: "💼 العمل", text: w.text, meta: diff < 0 ? "متأخر " + num(Math.abs(diff)) + " يوم" : (diff === 0 ? "النهاردة" : "بعد " + num(diff) + " يوم"), sort: diff });
          }
        });
      }
    } catch (e) {}

    items.sort(function (a, b) { return a.sort - b.sort; });
    if (cnt) cnt.textContent = num(items.length);
    box.textContent = "";
    if (!items.length) {
      box.appendChild(el("p", "empty", "الـ ٣٠ يوم الجايين هاديين — مفيش تجديدات أو فواتير مستحقة قريبًا."));
      return;
    }
    items.slice(0, 10).forEach(function (it) {
      var li = el("li", "ov-kv");
      li.appendChild(el("span", "ov-k", it.tag + " · " + it.text));
      li.appendChild(el("span", "ov-v", it.meta));
      box.appendChild(li);
    });
  }

  /* ================== 4. بطاقة «صرفت في إيه؟» (معزولة للبيت أو لفلوسي الشخصية) ================== */
  function openSpendingSheet(scope) {
    var body = $("spendSheetBody");
    var title = $("spendSheetTitle");
    if (!body) return;
    body.textContent = "";
    var byCat = {};
    var total = 0;

    if (scope === "wallet" && root.RafiqLife) {
      if (title) title.textContent = "صرفت في إيه؟ (فلوسي الشخصية)";
      var ws = root.RafiqLife.walletSummary();
      byCat = ws.byCat || {};
      total = ws.outSum || 0;
    } else if (root.RafiqHome) {
      if (title) title.textContent = "صرفت في إيه؟ (البيت — الشهر ده)";
      var m = root.RafiqHome.monthKey(new Date());
      var cats = {};
      (root.RafiqHome.categories() || []).forEach(function (c) { cats[c.id] = c.name; });
      (root.RafiqHome.entries(m) || []).forEach(function (e) {
        if (e.kind !== "out") return;
        var nm = cats[e.category] || "أخرى";
        byCat[nm] = (byCat[nm] || 0) + (Number(e.amount) || 0);
        total += Number(e.amount) || 0;
      });
    }

    var sorted = Object.keys(byCat).map(function (k) { return { name: k, val: Math.round(byCat[k]) }; })
      .sort(function (a, b) { return b.val - a.val; });

    if (!sorted.length || !total) {
      body.appendChild(el("p", "empty", "لسه مفيش مصاريف متسجلة الشهر ده."));
    } else {
      body.appendChild(el("p", "hint", "إجمالي الصرف الشهر ده: " + num(Math.round(total)) + " ج — أعلى البنود:"));
      sorted.slice(0, 5).forEach(function (row) {
        var pct = Math.round((row.val / total) * 100);
        var wrap = el("div", "sp-row");
        var top = el("div", "gm-top");
        top.appendChild(el("b", null, row.name));
        top.appendChild(el("span", null, num(row.val) + " ج (" + num(pct) + "٪)"));
        var bar = el("div", "home-bar");
        var fill = el("i", "home-bar-fill");
        fill.style.width = Math.max(4, pct) + "%";
        bar.appendChild(fill);
        wrap.appendChild(top); wrap.appendChild(bar);
        body.appendChild(wrap);
      });
    }
    showSheet("sheetSpendBreakdown");
  }

  /* ================== 5. ملخص الجمعة / الأسبوع الشامل ================== */
  function openWeeklyReview() {
    var body = $("weeklyRevBody");
    var L = root.RafiqLife;
    if (!body || !L) return;
    var m = L.personalMetrics();
    var ws = L.walletSummary();
    var hl = L.healthList().slice(0, 7);
    var sleepArr = hl.filter(function (x) { return x.sleep != null; }).map(function (x) { return x.sleep; });
    var avgSleep = sleepArr.length ? (sleepArr.reduce(function (a, b) { return a + b; }, 0) / sleepArr.length).toFixed(1) + " س" : "—";
    var lastW = hl.filter(function (x) { return x.weight != null; })[0];

    body.textContent = "";
    var rows = [
      ["المستوى والتقييم الأسبوعي", "المستوى " + num(m.level) + " (" + m.title + ") · التقييم " + m.grade],
      ["الصلوات وسلسلة الفجر", "اليوم " + num(m.todayPrayers) + "/٥ · سلسلة الفجر " + num(m.fajrStreak) + " يوم"],
      ["الشغل والمهام", "أنجزت " + num(m.workDoneWeek) + " في الشغل" + (m.workLate ? " · متأخر " + num(m.workLate) : "")],
      ["الوعود والتعلّم", "وعود منجزة " + num(m.promisesDone) + " · سلسلة التعلّم " + num(m.learningStreak) + " يوم"],
      ["متابعتي الصحية (٧ أيام)", "متوسط النوم " + avgSleep + (lastW ? " · آخر وزن " + num(lastW.weight) + " كجم" : "")],
      ["فلوسي الشخصية (الشهر)", "دخل " + num(ws.inSum) + " ج · صرف " + num(ws.outSum) + " ج · صافي " + num(ws.balance) + " ج"]
    ];
    rows.forEach(function (r) {
      var d = el("div", "ov-kv");
      d.appendChild(el("span", "ov-k", r[0]));
      d.appendChild(el("span", "ov-v", r[1]));
      body.appendChild(d);
    });
    showSheet("sheetWeeklyReview");
  }

  function refresh() {
    try { renderCalPrayerBlocks(); } catch (e) {}
    try { renderNext30(); } catch (e) {}
  }

  function wire() {
    var kmBtn = $("btnKidMode");
    if (kmBtn) kmBtn.addEventListener("click", renderKidMode);
    var kmExit = $("btnKidModeExit");
    if (kmExit) kmExit.addEventListener("click", exitKidMode);
    var spHome = $("btnHomeSpend");
    if (spHome) spHome.addEventListener("click", function () { openSpendingSheet("home"); });
    var spWallet = $("btnWalletSpend");
    if (spWallet) spWallet.addEventListener("click", function () { openSpendingSheet("wallet"); });
    var wkRev = $("btnWeeklyReview");
    if (wkRev) wkRev.addEventListener("click", openWeeklyReview);
    var wkMd = $("btnWeeklyRevMd");
    if (wkMd) wkMd.addEventListener("click", function () {
      if (!root.RafiqLife) return;
      root.RafiqLife.downloadText("Rafiq-Weekly-" + root.RafiqLife.todayKey() + ".md", root.RafiqLife.exportObsidianMd(), "text/markdown;charset=utf-8");
      toast("نزل ملخص الأسبوع بصيغة Obsidian Markdown.");
    });

    /* تحديث تلقائي عند فتح نظرة أو التقويم */
    var tabOv = $("tabOverview");
    if (tabOv) tabOv.addEventListener("click", function () { setTimeout(renderNext30, 50); });
    document.addEventListener("click", function (e) {
      if (e.target && e.target.closest && e.target.closest("[data-open='cal']")) setTimeout(renderCalPrayerBlocks, 50);
    });

    refresh();
  }

  root.RafiqLocalPro = { refresh: refresh, openKidMode: renderKidMode, openSpendingSheet: openSpendingSheet, openWeeklyReview: openWeeklyReview };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();
})(typeof globalThis !== "undefined" ? globalThis : this);
