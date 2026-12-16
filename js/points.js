/* رفيق — واجهة نظام النقاط والمكافآت */
(function () {
  "use strict";

  var K = window.RafiqKids;
  var P = window.RafiqPoints;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };

  var AR = new Intl.NumberFormat("ar-EG");
  var AR2 = new Intl.NumberFormat("ar-EG", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  function num(v) { return AR.format(v); }
  function money(v) { return AR2.format(v); }
  var DF = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long" });
  function dayLabel(iso) {
    try { return DF.format(new Date(iso)); } catch (e) { return ""; }
  }
  function toast(t, a, fn, ms) { if (UI.toast) UI.toast(t, a, fn, ms); }
  function showSheet(id) { if (UI.showSheet) UI.showSheet(id); }
  function hideSheets() { if (UI.hideSheets) UI.hideSheets(); }
  /* شاشة واحدة في المرة: نقفل اللي مفتوح قبل ما نفتح الجديدة */
  function openFresh(id) {
    hideSheets();
    setTimeout(function () { showSheet(id); }, 40);
  }
  /* نقفل شاشة المكافآت ونرجع لشاشة الولد */
  function closeClaim() {
    var s = $("sheetClaim");
    if (s && !s.hidden) hideSheets();
  }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function btn(label, act, data, cls) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "pt-btn" + (cls ? " " + cls : "");
    b.textContent = label;
    if (act) b.dataset.act = act;
    if (data) Object.keys(data).forEach(function (k) { b.dataset[k] = data[k]; });
    return b;
  }

  var state = { kidId: null, tab: "stars", editItem: null, editReward: null, logItem: null, logCount: 1, starOpen: null, editStarItem: null, reviewOpen: false, moneyMode: "in", moneySplit: false };
  var S = window.RafiqStore;
  function todayKey() { try { return S.dayKey(new Date(), S.getSettings().dayStart); } catch (e) { return ""; } }
  function starSvg(color, cls) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", cls || "pt-star-svg");
    var p2 = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p2.setAttribute("d", "M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5 6.1 20.6l1.2-6.5L2.5 9.5l6.6-.9z");
    p2.setAttribute("fill", color);
    svg.appendChild(p2);
    return svg;
  }

  /* ---------- رصيد موحّد: نقاط المهام + نقاط الأعمال - المكافآت المستلمة ---------- */
  function totalFor(kidId) {
    var b = P.balance(kidId);
    return b.points;
  }

  /* ---------- كارت النقاط جوه شاشة الولد ---------- */
  function kidBlock(doc) {
    var b = P.balance(doc.id);
    var sys = P.system();
    var wrap = el("div", "pt-block");

    var head = el("div", "pt-head");
    var top = el("div", "pt-top");
    top.appendChild(el("span", "pt-label", "رصيد النقاط"));
    top.appendChild(el("b", "pt-bal", num(b.points)));
    if (sys.rate.enabled) top.appendChild(el("span", "pt-egp", "= " + money(b.egp) + " " + sys.rate.unit));
    head.appendChild(top);
    var sub = el("div", "pt-sub");
    var bits = [];
    if (b.pending) bits.push("مستني موافقتك: " + num(b.pending) + " نقطة");
    if (b.pendingClaims) bits.push("طلبات مكافأة: " + num(b.pendingClaims));
    if (b.spent) bits.push("اتصرف: " + num(b.spent) + " نقطة");
    sub.textContent = bits.length ? bits.join(" · ") : "النقاط بتزيد بس، ومفيش خصم أبدًا";
    head.appendChild(sub);
    wrap.appendChild(head);

    var actions = el("div", "pt-actions");
    actions.appendChild(btn("سجّل عمل", "pt-log", { kid: doc.id }));
    actions.appendChild(btn("اطلب مكافأة", "pt-claim", { kid: doc.id }));
    actions.appendChild(btn("تقرير", "pt-report", { kid: doc.id }));
    wrap.appendChild(actions);

    /* النجوم بقت عرض تقدّم بس: مش رصيد تاني ومش بتتسجل منها نقاط منفصلة */
    var starProg = P.starProgress ? (P.starProgress(doc.id) || []) : [];
    if (starProg.length) {
      wrap.appendChild(el("div", "pt-sec-title", "نجاحات"));
      var strip = el("div", "pt-stars");
      starProg.forEach(function (x) {
        var box = el("span", "pt-star");
        box.appendChild(starSvg(x.color));
        var txt = el("span", "pt-star-txt");
        txt.appendChild(el("b", null, String(x.name).replace("النجمة ", "")));
        txt.appendChild(el("small", null, num(x.count) + " عمل"));
        box.appendChild(txt);
        strip.appendChild(box);
      });
      wrap.appendChild(strip);
      wrap.appendChild(el("p", "pt-hint", "النجاحات دي عرض تقدّم بس. الرصيد واحد: " + num(b.points) + " نقطة."));
    }

    /* مستني الموافقة */
    var pend = P.kidLog(doc.id);
    var pendEntries = pend.log.filter(function (e) { return e.status === "pending"; });
    var pendClaims = pend.claims.filter(function (c) { return c.status === "pending"; });
    if (pendEntries.length || pendClaims.length) {
      wrap.appendChild(el("div", "pt-sec-title", "مستني موافقتك"));
      var list = el("ul", "pt-list");
      pendEntries.forEach(function (e) {
        var li = el("li", "pt-row");
        var txt = el("span", "pt-row-main");
        txt.appendChild(el("b", null, e.name));
        var meta = e.rule === "once" ? "" : " · " + num(e.count) + " " + P.ruleUnit(e.rule);
        txt.appendChild(el("small", null, num(e.total) + " نقطة" + meta + " · " + dayLabel(e.at)));
        li.appendChild(txt);
        var ops = el("span", "pt-row-ops");
        ops.appendChild(btn("أوافق", "pt-approve-entry", { kid: doc.id, entry: e.id }, "ok"));
        ops.appendChild(btn("امسح", "pt-del-entry", { kid: doc.id, entry: e.id }));
        li.appendChild(ops);
        list.appendChild(li);
      });
      pendClaims.forEach(function (c) {
        var li = el("li", "pt-row");
        var txt = el("span", "pt-row-main");
        txt.appendChild(el("b", null, "مكافأة: " + c.name));
        txt.appendChild(el("small", null, num(c.cost) + " نقطة · " + dayLabel(c.at)));
        li.appendChild(txt);
        var ops = el("span", "pt-row-ops");
        ops.appendChild(btn("أوافق", "pt-approve-claim", { kid: doc.id, claim: c.id }, "ok"));
        ops.appendChild(btn("ارفض", "pt-reject-claim", { kid: doc.id, claim: c.id }));
        li.appendChild(ops);
        list.appendChild(li);
      });
      wrap.appendChild(list);
    }

    /* المصروف وجرار التوفير */
    var mb = P.moneyBalance(doc.id);
    var mwrap = el("div", "pt-block money");
    var mhead = el("div", "pt-head");
    var mtop = el("div", "pt-top");
    mtop.appendChild(el("span", "pt-label", "المصروف"));
    mtop.appendChild(el("b", "pt-bal", money(mb.total)));
    mtop.appendChild(el("span", "pt-egp", mb.unit));
    mhead.appendChild(mtop);
    var jline = el("div", "pt-jars-line");
    P.jars().forEach(function (j) {
      var jr = el("span", "pt-jar");
      jr.appendChild(el("small", null, j.name));
      jr.appendChild(el("b", null, money(mb.jars[j.id] || 0)));
      jline.appendChild(jr);
    });
    mhead.appendChild(jline);
    mwrap.appendChild(mhead);
    var macts = el("div", "pt-actions");
    macts.appendChild(btn("زوّد دخل", "pt-money-in", { kid: doc.id }));
    macts.appendChild(btn("سجّل مصروف", "pt-money-out", { kid: doc.id }));
    macts.appendChild(btn("حوّل نقاط لفلوس", "pt-money-x", { kid: doc.id }));
    mwrap.appendChild(macts);
    wrap.appendChild(mwrap);

    /* المكافآت: سطر مختصر، والقايمة الكاملة في «اطلب مكافأة» */
    if (sys.rewards.length) {
      var priced = sys.rewards.filter(function (r) { return r.cost != null; });
      wrap.appendChild(el("div", "pt-sec-title", "المكافآت"));
      var affordable = priced.filter(function (r) { return b.points >= r.cost; });
      if (affordable.length) {
        var al = el("ul", "pt-list");
        affordable.slice(0, 2).forEach(function (r) {
          var li = el("li", "pt-row");
          var txt = el("span", "pt-row-main");
          txt.appendChild(el("b", null, r.name));
          txt.appendChild(el("small", null, num(r.cost) + " نقطة · كفاية"));
          li.appendChild(txt);
          li.appendChild(btn("اطلبها", "pt-claim-one", { kid: doc.id, reward: r.id }, "ok"));
          al.appendChild(li);
        });
        wrap.appendChild(al);
      } else if (priced.length) {
        var cheapest = priced.slice().sort(function (a, c) { return a.cost - c.cost; })[0];
        wrap.appendChild(el("p", "pt-hint", "أقرب مكافأة: " + cheapest.name + " — فاضل " + num(cheapest.cost - b.points) + " نقطة · " + num(priced.length) + " من " + num(sys.rewards.length) + " بسعرها"));
      } else {
        wrap.appendChild(el("p", "pt-hint", "لسه مفيش مكافأة محددة بسعرها. حدّدها من نظام النقاط."));
      }
      if (affordable.length) wrap.appendChild(el("p", "pt-hint", num(priced.length) + " من " + num(sys.rewards.length) + " مكافأة بسعرها"));
    }

    /* سُلّم المكافآت الشهرية المتدرّج (٨ شرائح + جوائز الوقت الخاص + بونص ترحيل الشهر) */
    if (P.monthlyTier) {
      var tf = P.monthlyTier(doc.id);
      var tCard = el("div", "tier-card");
      var tHead = el("div", "gm-top");
      tHead.appendChild(el("b", null, "🏆 سُلّم الشهر الحالي · شريحة " + tf.current.label));
      tHead.appendChild(el("span", "gm-xp", tf.next ? "فاضل " + num(tf.toNext) + " نقطة" : "أعلى شريحة!"));
      tCard.appendChild(tHead);
      var tBar = el("div", "home-bar");
      var tFill = el("i", "home-bar-fill");
      tFill.style.width = Math.max(6, tf.pct) + "%";
      tBar.appendChild(tFill);
      tCard.appendChild(tBar);
      var tList = el("ul", "tier-list");
      (tf.current.rewards || []).forEach(function (rw) {
        tList.appendChild(el("li", null, "• " + rw));
      });
      tCard.appendChild(tList);
      var offer = P.rolloverOffer(doc.id);
      if (offer && offer.eligible) {
        tCard.appendChild(btn("🎁 خُد بونص الشهر اللي فات (+" + num(offer.bonus) + " نقطة)", "pt-rollover", { kid: doc.id, month: offer.sourceMonth }, "ok wide"));
      } else if (offer && offer.claimed) {
        tCard.appendChild(el("small", "muted", "بونص الشهر اللي فات اتصرف بالفعل."));
      }
      wrap.appendChild(tCard);
    }

    /* جدول الـ ٧ أيام (ملخص أسبوعي سريع للطفل لوحده بدون مقارنة) */
    if (P.weekMatrix) {
      var wm = P.weekMatrix(doc.id);
      var wCard = el("div", "tier-card");
      var wHead = el("div", "gm-top");
      wHead.appendChild(el("b", null, "📅 جدول الـ ٧ أيام"));
      wHead.appendChild(el("span", "gm-xp", "الأسبوع: " + num(wm.weekTotal) + " نقطة"));
      wCard.appendChild(wHead);
      var wGrid = el("div", "wk7-grid");
      wm.days.forEach(function (d) {
        var cell = el("div", "wk7-day" + (d.pts > 0 ? " on" : ""));
        cell.appendChild(el("small", null, d.label));
        cell.appendChild(el("b", null, num(d.pts)));
        wGrid.appendChild(cell);
      });
      wCard.appendChild(wGrid);
      wCard.appendChild(el("p", "wk7-sum", "الرصيد المتاح: " + num(wm.cumulative) + " نقطة · اتصرف في جوائز: " + num(wm.spent) + " نقطة · قاعدة الأقوال ١ / الأفعال ١٠"));
      wrap.appendChild(wCard);
    }

    /* الملاحظات: بتتسجل ومش بتنقص رصيد */
    var notes = pend.log.filter(function (e) { return e.kind === "note"; }).slice(0, 3);
    if (notes.length) {
      wrap.appendChild(el("div", "pt-sec-title", "ملاحظات"));
      var nl = el("ul", "pt-list notes");
      notes.forEach(function (n) {
        var li = el("li", "pt-row");
        var txt = el("span", "pt-row-main");
        txt.appendChild(el("b", null, n.name));
        txt.appendChild(el("small", null, dayLabel(n.at) + " · في التقييم السلوكي، مش خصم"));
        li.appendChild(txt);
        nl.appendChild(li);
      });
      wrap.appendChild(nl);
    }

    /* مراجعة اليوم: تعلّم من غير نقاط */
    var rv = P.reviewItems();
    if (rv.length) {
      var dk = todayKey();
      var done = P.reviewDay(doc.id, dk);
      wrap.appendChild(el("div", "pt-sec-title", "مراجعة اليوم"));
      var rhead = el("div", "pt-review-head");
      rhead.appendChild(el("span", "pt-sub", num(done.length) + " من " + num(rv.length) + " · من غير نقاط"));
      rhead.appendChild(btn(state.reviewOpen ? "اقفل" : "افتح", "pt-review-toggle", { kid: doc.id }));
      wrap.appendChild(rhead);
      if (state.reviewOpen) {
        var rl = el("ul", "pt-list review");
        rv.forEach(function (name, idx) {
          var li = el("li", "pt-row");
          var isOn = done.indexOf(idx) >= 0;
          var b2 = btn("", "pt-review-item", { kid: doc.id, idx: String(idx) });
          b2.className = "pt-check-row" + (isOn ? " on" : "");
          b2.appendChild(el("span", "pt-tick", isOn ? "✓" : ""));
          b2.appendChild(el("span", "pt-row-main", name));
          li.appendChild(b2);
          rl.appendChild(li);
        });
        wrap.appendChild(rl);
      }
    }

    return wrap;
  }

  /* ---------- شاشة «سجّل عمل» ---------- */
  function openLog(kidId, starId) {
    state.kidId = kidId;
    state.logItem = null;
    state.logCount = 1;
    state.logStar = starId || null;
    renderLog();
    openFresh("sheetLog");
    if (state.logStar) setTimeout(scrollToStar, 430);
  }

  function renderLog() {
    var body = $("logBody");
    if (!body) return;
    body.textContent = "";
    var doc = K.getKid(state.kidId);
    if (!doc) return;
    $("logTitle").textContent = "سجّل عمل · " + doc.name;

    if (state.logItem) {
      var item = state.logItem;
      var panel = el("div", "pt-log-panel");
      panel.appendChild(el("b", "pt-log-name", item.name));
      panel.appendChild(el("small", null, num(item.points) + " نقطة " + P.ruleLabel(item.rule)));
      if (item.rule !== "once") {
        var stepper = el("div", "pt-stepper");
        stepper.appendChild(btn("−", "pt-count-minus"));
        var cnt = el("b", "pt-count", num(state.logCount));
        stepper.appendChild(cnt);
        stepper.appendChild(btn("+", "pt-count-plus"));
        panel.appendChild(stepper);
        panel.appendChild(el("div", "pt-total", "الإجمالي: " + num(P.entryTotal(item, state.logCount)) + " نقطة"));
      }
      var ops = el("div", "pt-actions");
      ops.appendChild(btn("سجّل", "pt-log-save", null, "ok"));
      ops.appendChild(btn("رجوع", "pt-log-cancel"));
      panel.appendChild(ops);
      body.appendChild(panel);
      return;
    }

    var sys = P.system();
    var acts = P.actions();
    if (!acts.length) { body.appendChild(el("p", "pt-empty", "مفيش أعمال في القايمة. زوّدها من نظام النقاط.")); }
    var groups = [];
    if (sys.mode === "stars") {
      sys.stars.forEach(function (st) {
        var g = acts.filter(function (i) { return i.star && i.star.id === st.id; });
        if (g.length) groups.push({ id: st.id, title: st.name + " · " + num(st.points) + " نقطة", color: st.color, items: g });
      });
    } else {
      P.CATEGORIES.forEach(function (cat) {
        var g = acts.filter(function (i) { return i.category === cat; });
        if (g.length) groups.push({ title: cat, items: g });
      });
    }
    var focusEl = null;
    groups.forEach(function (grp) {
      var title = el("div", "pt-sec-title");
      if (grp.id) title.dataset.star = grp.id;
      if (grp.color) title.appendChild(starSvg(grp.color, "pt-star-svg sm"));
      title.appendChild(document.createTextNode(" " + grp.title));
      if (grp.id && state.logStar === grp.id) focusEl = title;
      body.appendChild(title);
      var list = el("ul", "pt-list");
      grp.items.forEach(function (i) {
        var li = el("li", "pt-row");
        var b2 = btn("", "pt-log-pick", { item: i.id });
        b2.className = "pt-pick";
        var txt = el("span", "pt-row-main");
        txt.appendChild(el("b", null, i.name));
        var meta = i.points ? num(i.points) + " نقطة " + P.ruleLabel(i.rule) : "بدون قيمة لسه";
        txt.appendChild(el("small", null, meta));
        b2.appendChild(txt);
        li.appendChild(b2);
        list.appendChild(li);
      });
      body.appendChild(list);
    });

    var notes = P.notesList();
    if (notes.length) {
      body.appendChild(el("div", "pt-sec-title", "ملاحظة (مش نقاط)"));
      var nl = el("ul", "pt-list");
      notes.forEach(function (n) {
        var li = el("li", "pt-row");
        var b3 = btn("", "pt-note-pick", { note: n.name });
        b3.className = "pt-pick";
        var t2 = el("span", "pt-row-main");
        t2.appendChild(el("b", null, n.name));
        t2.appendChild(el("small", null, "بتتسجل للأب، مش بتنقص رصيد"));
        b3.appendChild(t2);
        li.appendChild(b3);
        nl.appendChild(li);
      });
      body.appendChild(nl);
    }
  }

  function scrollToStar() {
    if (!state.logStar) return;
    var body = $("logBody");
    var sheet = $("sheetLog");
    if (!body || !sheet) return;
    var hit = body.querySelector('.pt-sec-title[data-star="' + state.logStar + '"]');
    if (!hit) return;
    try {
      var delta = hit.getBoundingClientRect().top - sheet.getBoundingClientRect().top;
      var target = sheet.scrollTop + delta - 10;
      if (sheet.scrollTo) sheet.scrollTo({ top: target, behavior: "smooth" });
      else sheet.scrollTop = target;
    } catch (e) { /* مش مشكلة */ }
  }

  function itemById(id) { return P.actionById(id); }
  function rewardById(id) {
    var rs = P.system().rewards;
    for (var i = 0; i < rs.length; i++) if (rs[i].id === id) return rs[i];
    return null;
  }

  /* ---------- شاشة «اطلب مكافأة» ---------- */
  function openClaim(kidId) {
    state.kidId = kidId;
    renderClaim();
    openFresh("sheetClaim");
  }
  function renderClaim() {
    var body = $("claimBody");
    if (!body) return;
    body.textContent = "";
    var doc = K.getKid(state.kidId);
    if (!doc) return;
    $("claimTitle").textContent = "اطلب مكافأة · " + doc.name;
    var b = P.balance(state.kidId);
    var sys = P.system();
    var head = el("div", "pt-head");
    var top = el("div", "pt-top");
    top.appendChild(el("span", "pt-label", "رصيده"));
    top.appendChild(el("b", "pt-bal", num(b.points)));
    if (sys.rate.enabled) top.appendChild(el("span", "pt-egp", "= " + money(b.egp) + " " + sys.rate.unit));
    head.appendChild(top);
    body.appendChild(head);

    if (!sys.rewards.length) { body.appendChild(el("p", "pt-empty", "مفيش مكافآت في القايمة. زوّدها من نظام النقاط.")); return; }
    var list = el("ul", "pt-list");
    sys.rewards.forEach(function (r) {
      var li = el("li", "pt-row");
      var txt = el("span", "pt-row-main");
      txt.appendChild(el("b", null, r.name));
      if (r.cost == null) txt.appendChild(el("small", "pt-noprice", "حدّد سعرها من نظام النقاط"));
      else txt.appendChild(el("small", null, num(r.cost) + " نقطة" + (b.points >= r.cost ? "" : " · فاضل " + num(r.cost - b.points))));
      li.appendChild(txt);
      if (r.cost != null && b.points >= r.cost) li.appendChild(btn("اطلبها", "pt-claim-one", { kid: state.kidId, reward: r.id }, "ok"));
      list.appendChild(li);
    });
    body.appendChild(list);
  }

  /* ---------- شاشة المصروف ---------- */
  function openMoney(kidId, mode) {
    state.kidId = kidId;
    state.moneyMode = mode || "in";
    state.moneySplit = false;
    renderMoney();
    openFresh("sheetMoney");
  }

  function renderMoney() {
    var body = $("moneyBody");
    if (!body) return;
    body.textContent = "";
    var doc = K.getKid(state.kidId);
    if (!doc) return;
    var mb = P.moneyBalance(state.kidId);
    var sys = P.system();
    $("moneyTitle").textContent = "المصروف · " + doc.name;

    var head = el("div", "pt-head");
    var top = el("div", "pt-top");
    top.appendChild(el("span", "pt-label", "الإجمالي"));
    top.appendChild(el("b", "pt-bal", money(mb.total)));
    top.appendChild(el("span", "pt-egp", mb.unit));
    head.appendChild(top);
    var jl = el("div", "pt-jars-line");
    P.jars().forEach(function (j) {
      var jr = el("span", "pt-jar");
      jr.appendChild(el("small", null, j.name + " · " + num(j.pct) + "٪"));
      jr.appendChild(el("b", null, money(mb.jars[j.id] || 0)));
      jl.appendChild(jr);
    });
    head.appendChild(jl);
    body.appendChild(head);

    var tabs = el("div", "pt-tabs");
    [["in", "دخل"], ["out", "مصروف"], ["x", "تحويل نقاط"]].forEach(function (t) {
      var b = btn(t[1], "pt-money-mode", { mode: t[0] }, state.moneyMode === t[0] ? "on" : "");
      b.setAttribute("aria-pressed", state.moneyMode === t[0] ? "true" : "false");
      tabs.appendChild(b);
    });
    body.appendChild(tabs);

    var form = el("form", "pt-form");
    form.id = "ptMoneyForm";
    form.autocomplete = "off";

    if (state.moneyMode === "x") {
      form.appendChild(el("p", "pt-hint", "كل " + num(sys.rate.pointsPerUnit || 400) + " نقطة = ١ " + sys.rate.unit + " · الرصيد: " + num(P.balance(state.kidId).points) + " نقطة"));
      var pIn = document.createElement("input");
      pIn.type = "number"; pIn.id = "ptMoneyPoints"; pIn.min = "1"; pIn.step = "50";
      pIn.placeholder = "عدد النقاط";
      pIn.setAttribute("aria-label", "عدد النقاط");
      form.appendChild(pIn);
    } else {
      var aIn = document.createElement("input");
      aIn.type = "number"; aIn.id = "ptMoneyAmount"; aIn.min = "0"; aIn.step = "0.5";
      aIn.placeholder = state.moneyMode === "in" ? "المبلغ بالجنيه" : "المبلغ اللي اتصرف";
      aIn.setAttribute("aria-label", "المبلغ");
      form.appendChild(aIn);
    }

    var sel = document.createElement("select");
    sel.id = "ptMoneyJar";
    sel.setAttribute("aria-label", "الجرة");
    P.jars().forEach(function (j) {
      var o = document.createElement("option");
      o.value = j.id;
      o.textContent = j.name + " (" + money(mb.jars[j.id] || 0) + ")";
      sel.appendChild(o);
    });
    if (state.moneyMode === "in" && state.moneySplit) sel.disabled = true;
    form.appendChild(sel);

    if (state.moneyMode === "in") {
      var lbl = el("label", "pt-check");
      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.id = "ptMoneySplit";
      cb.checked = !!state.moneySplit;
      lbl.appendChild(cb);
      lbl.appendChild(el("span", null, "قسّم على الجرار بالنسب"));
      form.appendChild(lbl);
    }

    var noteIn = document.createElement("input");
    noteIn.type = "text"; noteIn.id = "ptMoneyNote"; noteIn.maxLength = 60;
    noteIn.placeholder = "ملاحظة (اختياري)";
    noteIn.setAttribute("aria-label", "ملاحظة");
    form.appendChild(noteIn);

    var sub = document.createElement("button");
    sub.type = "submit";
    sub.className = "pt-btn ok wide";
    sub.textContent = state.moneyMode === "in" ? "أضف دخل" : state.moneyMode === "out" ? "سجّل مصروف" : "حوّل وحط في الجرة";
    form.appendChild(sub);
    body.appendChild(form);

    body.appendChild(el("div", "pt-sec-title", "آخر الحركة"));
    var list = P.moneyEntries(state.kidId);
    if (!list.length) body.appendChild(el("p", "pt-empty", "لسه مفيش حركة."));
    else {
      var ul = el("ul", "pt-list");
      list.slice(0, 40).forEach(function (e) {
        var li = el("li", "pt-row");
        var t2 = el("span", "pt-row-main");
        var jarName = (P.jarById(e.jarId) || {}).name || "";
        t2.appendChild(el("b", null, (e.dir === "out" ? "− " : "+ ") + money(e.amount) + " " + mb.unit));
        var bits = [jarName, dayLabel(e.at)];
        if (e.kind === "exchange") bits.unshift("استبدال " + num(e.pointsSpent) + " نقطة");
        if (e.note) bits.unshift(e.note);
        t2.appendChild(el("small", null, bits.join(" · ")));
        li.appendChild(t2);
        var ops = el("span", "pt-row-ops");
        ops.appendChild(btn("امسح", "pt-del-money", { entry: e.id, kid: state.kidId }));
        li.appendChild(ops);
        ul.appendChild(li);
      });
      body.appendChild(ul);
    }
  }

  /* ---------- شاشة نظام النقاط (الإعدادات) ---------- */
  function openSystem() {
    state.tab = "items";
    state.starOpen = null;
    state.editItem = null;
    state.editReward = null;
    renderSystem();
    openFresh("sheetPoints");
  }

  function renderSystem() {
    var body = $("pointsBody");
    if (!body) return;
    body.textContent = "";
    var sys = P.system();

    var tabs = el("div", "pt-tabs");
    [["rewards", "المكافآت"], ["items", "القايمة"], ["money", "المصروف"], ["rules", "القواعد"]].forEach(function (t) {
      var b = btn(t[1], "pt-tab", { tab: t[0] }, state.tab === t[0] ? "on" : "");
      b.setAttribute("aria-pressed", state.tab === t[0] ? "true" : "false");
      tabs.appendChild(b);
    });
    body.appendChild(tabs);

    var hint = el("p", "pt-hint", "القاعدة الأساس: الأقوال ١ والأفعال ١٠ — يعني القرآن ١ لكل آية، والعمل ١٠. القيم اللي في القايمة زي ما هي، وتقدر تغيّر أي رقم من هنا، والتغيير بيسري من ساعته على اللي جاي بس، والنقاط اللي اتكسبت قبل كده ما بتتغيرش.");
    body.appendChild(hint);

    if (state.tab === "items") body.appendChild(itemsPanel(sys));
    else if (state.tab === "money") body.appendChild(moneyPanel(sys));
    else if (state.tab === "rules") body.appendChild(rulesPanel());
    else body.appendChild(rewardsPanel(sys));

    /* إعدادات عامة */
    var foot = el("div", "pt-foot");
    foot.appendChild(el("div", "pt-sec-title", "سعر الصرف"));
    var rateRow = el("div", "pt-rate");
    var lbl = el("label", "pt-check");
    var cb = document.createElement("input");
    cb.type = "checkbox";
    cb.id = "ptRateOn";
    cb.checked = !!sys.rate.enabled;
    lbl.appendChild(cb);
    lbl.appendChild(el("span", null, "أظهر الرصيد بالجنيه"));
    rateRow.appendChild(lbl);
    var per = document.createElement("input");
    per.type = "number";
    per.id = "ptRateValue";
    per.min = "1";
    per.step = "50";
    per.value = String(sys.rate.pointsPerUnit || 400);
    per.setAttribute("aria-label", "عدد النقاط لكل جنيه");
    rateRow.appendChild(per);
    rateRow.appendChild(el("span", "pt-rate-txt", "نقطة = ١ " + sys.rate.unit));
    foot.appendChild(rateRow);

    foot.appendChild(el("div", "pt-sec-title", "القايمة الافتراضية"));
    var restore = btn("رجّع القايمة الافتراضية", "pt-restore", null, "wide");
    foot.appendChild(restore);
    foot.appendChild(el("p", "pt-hint", "بيرجّع الأعمال والمكافآت اللي في ملفك اللي ناقصة بس. أي حاجة انت ضفتها أو عدّلتها بتفضل زي ما هي."));
    body.appendChild(foot);
  }

  function starsPanel(sys) {
    var wrap = el("div", "pt-panel");
    wrap.appendChild(el("p", "pt-hint", "كل عمل تابع لنجمة، والنجمة هي اللي بتحدد قيمته. لو غيّرت قيمة نجمة، كل أعمالها بتتغير معاها — والقيم اللي اتسجلت قبل كده بتفضل زي ما هي."));
    if (!sys.stars.length) {
      wrap.appendChild(el("p", "pt-empty", "مفيش نجوم لسه. اضغط «رجّع القايمة الافتراضية» تحت."));
      return wrap;
    }
    sys.stars.forEach(function (st) {
      var open = state.starOpen === st.id;
      var row = el("div", "pt-star-row" + (open ? " open" : ""));
      var head = el("div", "pt-star-head");
      var pick = btn("", "pt-star-toggle", { star: st.id });
      pick.className = "pt-pick";
      var txt = el("span", "pt-row-main");
      var nm = el("b", null, "");
      nm.appendChild(starSvg(st.color, "pt-star-svg sm"));
      nm.appendChild(document.createTextNode(" " + st.name));
      txt.appendChild(nm);
      txt.appendChild(el("small", null, num(st.points) + " نقطة · " + num(P.starItemsOf(st.id).length) + " عمل"));
      pick.appendChild(txt);
      head.appendChild(pick);
      row.appendChild(head);

      if (open) {
        var panel = el("div", "pt-star-panel");
        var nameLbl = el("label", "pt-field");
        nameLbl.appendChild(el("span", null, "اسم النجمة"));
        var nameIn = document.createElement("input");
        nameIn.type = "text";
        nameIn.value = st.name;
        nameIn.dataset.act = "pt-star-name";
        nameIn.dataset.star = st.id;
        nameIn.setAttribute("aria-label", "اسم النجمة");
        nameLbl.appendChild(nameIn);
        panel.appendChild(nameLbl);

        var ptsLbl = el("label", "pt-field");
        ptsLbl.appendChild(el("span", null, "قيمة النجمة بالنقاط"));
        var ptsIn = document.createElement("input");
        ptsIn.type = "number";
        ptsIn.min = "0";
        ptsIn.step = "1";
        ptsIn.value = String(st.points);
        ptsIn.dataset.act = "pt-star-points";
        ptsIn.dataset.star = st.id;
        ptsIn.setAttribute("aria-label", "قيمة النجمة");
        ptsLbl.appendChild(ptsIn);
        panel.appendChild(ptsLbl);
        panel.appendChild(el("p", "pt-hint", "التغيير بيسري على اللي جاي بس؛ النقاط اللي اتسجلت قبل كده ما بتتغيرش."));

        panel.appendChild(el("div", "pt-sec-title", "أعمال النجمة"));
        var list = el("ul", "pt-list");
        P.starItemsOf(st.id).forEach(function (i) {
          var li = el("li", "pt-row");
          var t2 = el("span", "pt-row-main");
          t2.appendChild(el("b", null, i.name));
          t2.appendChild(el("small", null, P.ruleLabel(i.rule) + " · " + num(st.points) + " نقطة"));
          li.appendChild(t2);
          var ops = el("span", "pt-row-ops");
          ops.appendChild(btn("حذف", "pt-del-sitem", { item: i.id, star: st.id }));
          li.appendChild(ops);
          list.appendChild(li);
        });
        panel.appendChild(list);

        var form = el("form", "pt-form");
        form.id = "ptStarItemForm";
        form.autocomplete = "off";
        var inName = document.createElement("input");
        inName.type = "text";
        inName.id = "ptStarItemName";
        inName.maxLength = 80;
        inName.placeholder = "عمل جديد تحت " + st.name;
        inName.setAttribute("aria-label", "عمل جديد");
        form.appendChild(inName);
        var inRule = document.createElement("select");
        inRule.id = "ptStarItemRule";
        inRule.setAttribute("aria-label", "القاعدة");
        P.RULES.forEach(function (r) {
          var o = document.createElement("option");
          o.value = r.id; o.textContent = r.label;
          inRule.appendChild(o);
        });
        form.appendChild(inRule);
        var addB = document.createElement("button");
        addB.type = "submit";
        addB.className = "pt-btn ok wide";
        addB.textContent = "أضف عمل";
        addB.dataset.star = st.id;
        form.appendChild(addB);
        panel.appendChild(form);
        row.appendChild(panel);
      }
      wrap.appendChild(row);
    });
    return wrap;
  }

  function moneyPanel(sys) {
    var wrap = el("div", "pt-panel");
    wrap.appendChild(el("p", "pt-hint", "جرار المصروف: الدخل بيتقسم عليها بالنسب اللي انت تحددها. النسبة مش لازم تكون ١٠٠، والحساب بيتم على مجموع النسب."));
    var total = 0;
    sys.money.jars.forEach(function (j) {
      total += Number(j.pct) || 0;
      var row = el("div", "pt-star-row");
      var head = el("div", "pt-star-head");
      var nm = el("span", "pt-row-main");
      nm.appendChild(el("b", null, j.name));
      head.appendChild(nm);
      var ops = el("span", "pt-row-ops");
      ops.appendChild(btn("حذف", "pt-jar-del", { jar: j.id }));
      head.appendChild(ops);
      row.appendChild(head);
      var panel = el("div", "pt-star-panel");
      var edit = el("div", "pt-jar-edit");
      var nameLbl = el("label", "pt-field grow");
      nameLbl.appendChild(el("span", null, "اسم الجرة"));
      var nameIn = document.createElement("input");
      nameIn.type = "text"; nameIn.value = j.name;
      nameIn.dataset.act = "pt-jar-name"; nameIn.dataset.jar = j.id;
      nameIn.setAttribute("aria-label", "اسم الجرة");
      nameLbl.appendChild(nameIn);
      edit.appendChild(nameLbl);
      var pctLbl = el("label", "pt-field pct");
      pctLbl.appendChild(el("span", null, "النسبة ٪"));
      var pctIn = document.createElement("input");
      pctIn.type = "number"; pctIn.min = "0"; pctIn.max = "100"; pctIn.step = "5";
      pctIn.value = String(j.pct);
      pctIn.dataset.act = "pt-jar-pct"; pctIn.dataset.jar = j.id;
      pctIn.setAttribute("aria-label", "نسبة الجرة");
      pctLbl.appendChild(pctIn);
      edit.appendChild(pctLbl);
      panel.appendChild(edit);
      row.appendChild(panel);
      wrap.appendChild(row);
    });
    wrap.appendChild(el("p", "pt-hint", "مجموع النسب: " + num(total) + "٪"));
    var form = el("form", "pt-form");
    form.id = "ptJarForm";
    form.autocomplete = "off";
    var nIn = document.createElement("input");
    nIn.type = "text"; nIn.id = "ptJarName"; nIn.maxLength = 30;
    nIn.placeholder = "جرة جديدة";
    nIn.setAttribute("aria-label", "جرة جديدة");
    form.appendChild(nIn);
    var pIn = document.createElement("input");
    pIn.type = "number"; pIn.id = "ptJarPct"; pIn.min = "0"; pIn.max = "100"; pIn.step = "5";
    pIn.placeholder = "النسبة ٪";
    pIn.setAttribute("aria-label", "نسبة الجرة الجديدة");
    form.appendChild(pIn);
    var addB = document.createElement("button");
    addB.type = "submit";
    addB.className = "pt-btn ok wide";
    addB.textContent = "أضف جرة";
    form.appendChild(addB);
    wrap.appendChild(form);
    wrap.appendChild(el("p", "pt-hint", "سعر استبدال النقاط بالفلوس من إعداد «سعر الصرف» تحت: " + num(sys.rate.pointsPerUnit || 400) + " نقطة = ١ " + sys.rate.unit + (sys.rate.enabled ? "" : " (الإعداد مقفول حاليًا)")));
    return wrap;
  }

  function rulesPanel() {
    var wrap = el("div", "pt-panel");
    var ST = window.RafiqStars || { RULES_TEXT: [], CONSEQUENCES: [] };
    wrap.appendChild(el("p", "pt-hint", "للقراءة بس. مفيش أي خصم ولا عقاب بيدخل التطبيق، والنقاط بتزيد بس."));
    wrap.appendChild(el("div", "pt-sec-title", "لائحة القواعد والقوانين"));
    var ul = el("ul", "pt-list");
    (ST.RULES_TEXT || []).forEach(function (t) {
      var li = el("li", "pt-row");
      var t2 = el("span", "pt-row-main");
      t2.appendChild(el("b", null, t));
      li.appendChild(t2);
      ul.appendChild(li);
    });
    wrap.appendChild(ul);
    wrap.appendChild(el("div", "pt-sec-title", "العواقب"));
    var ul2 = el("ul", "pt-list");
    (ST.CONSEQUENCES || []).forEach(function (t) {
      var li = el("li", "pt-row");
      var t2 = el("span", "pt-row-main");
      t2.appendChild(el("b", null, t));
      li.appendChild(t2);
      ul2.appendChild(li);
    });
    wrap.appendChild(ul2);
    return wrap;
  }

  function itemsPanel(sys) {
    var wrap = el("div", "pt-panel");
    var form = el("form", "pt-form");
    form.id = "ptItemForm";
    form.autocomplete = "off";

    var name = document.createElement("input");
    name.type = "text";
    name.id = "ptItemName";
    name.maxLength = 60;
    name.placeholder = "اسم العمل";
    name.setAttribute("aria-label", "اسم العمل");
    form.appendChild(name);

    var cat = document.createElement("select");
    cat.id = "ptItemCat";
    cat.setAttribute("aria-label", "التصنيف");
    P.CATEGORIES.forEach(function (c) {
      var o = document.createElement("option");
      o.value = c; o.textContent = c;
      cat.appendChild(o);
    });
    form.appendChild(cat);

    var pts = document.createElement("input");
    pts.type = "number";
    pts.id = "ptItemPoints";
    pts.min = "0";
    pts.step = "1";
    pts.placeholder = "النقاط";
    pts.setAttribute("aria-label", "النقاط");
    form.appendChild(pts);

    var rule = document.createElement("select");
    rule.id = "ptItemRule";
    rule.setAttribute("aria-label", "القاعدة");
    P.RULES.forEach(function (r) {
      var o = document.createElement("option");
      o.value = r.id; o.textContent = r.label;
      rule.appendChild(o);
    });
    form.appendChild(rule);

    var kind = document.createElement("select");
    kind.id = "ptItemKind";
    kind.setAttribute("aria-label", "النوع");
    [["action", "عمل بيدي نقاط"], ["note", "ملاحظة (مش نقاط)"]].forEach(function (k) {
      var o = document.createElement("option");
      o.value = k[0]; o.textContent = k[1];
      kind.appendChild(o);
    });
    form.appendChild(kind);

    var kws = document.createElement("input");
    kws.type = "text";
    kws.id = "ptItemKeywords";
    kws.maxLength = 120;
    kws.placeholder = "كلمات مفتاحية للتسجيل السريع (مثال: صلى، صلاة)";
    kws.setAttribute("aria-label", "كلمات مفتاحية");
    form.appendChild(kws);

    var submit = document.createElement("button");
    submit.type = "submit";
    submit.className = "pt-btn ok wide";
    submit.textContent = state.editItem ? "احفظ التعديل" : "أضف عمل";
    form.appendChild(submit);

    if (state.editItem) {
      name.value = state.editItem.name;
      cat.value = state.editItem.category;
      pts.value = String(state.editItem.points);
      rule.value = state.editItem.rule;
      kind.value = state.editItem.kind;
      kws.value = (state.editItem.keywords || []).join("، ");
      form.appendChild(btn("إلغاء التعديل", "pt-cancel-item", null, "wide"));
    }
    wrap.appendChild(form);

    var list = el("ul", "pt-list");
    sys.items.forEach(function (i) {
      var li = el("li", "pt-row");
      var txt = el("span", "pt-row-main");
      txt.appendChild(el("b", null, i.name));
      var meta = i.kind === "note"
        ? "ملاحظة · مش بتدخل الرصيد"
        : (i.points ? num(i.points) + " نقطة " + P.ruleLabel(i.rule) : "بدون قيمة لسه") + " · " + i.category;
      txt.appendChild(el("small", null, meta));
      if (i.keywords && i.keywords.length) txt.appendChild(el("small", null, "كلمات: " + i.keywords.join("، ")));
      li.appendChild(txt);
      var ops = el("span", "pt-row-ops");
      ops.appendChild(btn("تعديل", "pt-edit-item", { item: i.id }));
      ops.appendChild(btn("حذف", "pt-del-item", { item: i.id }));
      li.appendChild(ops);
      list.appendChild(li);
    });
    wrap.appendChild(list);
    return wrap;
  }

  function rewardsPanel(sys) {
    var wrap = el("div", "pt-panel");
    var form = el("form", "pt-form");
    form.id = "ptRewardForm";
    form.autocomplete = "off";

    var name = document.createElement("input");
    name.type = "text";
    name.id = "ptRewardName";
    name.maxLength = 60;
    name.placeholder = "اسم المكافأة";
    name.setAttribute("aria-label", "اسم المكافأة");
    form.appendChild(name);

    var cost = document.createElement("input");
    cost.type = "number";
    cost.id = "ptRewardCost";
    cost.min = "0";
    cost.step = "1";
    cost.placeholder = "سعرها بالنقاط (سيبه فاضي لو مش عارف)";
    cost.setAttribute("aria-label", "سعر المكافأة");
    form.appendChild(cost);

    var submit = document.createElement("button");
    submit.type = "submit";
    submit.className = "pt-btn ok wide";
    submit.textContent = state.editReward ? "احفظ التعديل" : "أضف مكافأة";
    form.appendChild(submit);

    if (state.editReward) {
      name.value = state.editReward.name;
      cost.value = state.editReward.cost == null ? "" : String(state.editReward.cost);
      form.appendChild(btn("إلغاء التعديل", "pt-cancel-reward", null, "wide"));
    }
    wrap.appendChild(form);

    var list = el("ul", "pt-list");
    sys.rewards.forEach(function (r) {
      var li = el("li", "pt-row");
      var txt = el("span", "pt-row-main");
      txt.appendChild(el("b", null, r.name));
      if (r.cost == null) txt.appendChild(el("small", "pt-noprice", "بدون سعر · حدّد سعرها"));
      else txt.appendChild(el("small", null, num(r.cost) + " نقطة" + (r.priceFrom ? " · " + r.priceFrom : "")));
      li.appendChild(txt);
      var ops = el("span", "pt-row-ops");
      ops.appendChild(btn("تعديل", "pt-edit-reward", { reward: r.id }));
      ops.appendChild(btn("حذف", "pt-del-reward", { reward: r.id }));
      li.appendChild(ops);
      list.appendChild(li);
    });
    wrap.appendChild(list);
    return wrap;
  }

  /* ---------- التحديث بعد أي تغيير ---------- */
  function refreshAll() {
    if (window.RafiqKidsUI) {
      window.RafiqKidsUI.refresh();
      if (state.kidId && K.getKid(state.kidId)) window.RafiqKidsUI.openKid(state.kidId);
    }
  }

  /* ---------- الأحداث ---------- */
  function wire() {
    var sysBtn = $("btnPointSystem");
    if (sysBtn) sysBtn.addEventListener("click", openSystem);

    document.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-act]") : null;
      if (!b) return;
      var act = b.dataset.act;
      if (act.indexOf("pt-") !== 0) return;

      if (act === "pt-log") { openLog(b.dataset.kid, b.dataset.star || null); return; }
      if (act === "pt-rollover") {
        var kidId = b.dataset.kid, sourceMonth = b.dataset.month;
        b.disabled = true;
        function claim() {
          var made = P.claimRolloverBonus(kidId, sourceMonth);
          refreshAll();
          toast(made ? "اتضاف بونص الشهر اللي فات (+" + num(made.total) + " نقطة)." : "البونص مش متاح دلوقتي أو اتصرف بالفعل.");
        }
        if (navigator.locks && navigator.locks.request) {
          navigator.locks.request("rafiq-rollover:" + kidId, claim).catch(function () {
            refreshAll(); toast("ماقدرناش نصرف البونص، جرّب تاني.");
          });
        } else claim();
        return;
      }
      if (act === "pt-claim") { openClaim(b.dataset.kid); return; }
      if (act === "pt-log-pick") {
        var it = itemById(b.dataset.item);
        if (!it) return;
        state.logItem = it;
        state.logCount = 1;
        renderLog();
        return;
      }
      if (act === "pt-note-pick") {
        var made0 = P.addNoteEntry(state.kidId, b.dataset.note);
        hideSheets();
        if (made0) toast("اتسجلت ملاحظة: " + made0.name + " — مش بتنقص رصيد");
        setTimeout(function () { refreshAll(); }, 60);
        return;
      }
      if (act === "pt-mode") {
        P.setMode(b.dataset.mode);
        renderSystem();
        refreshAll();
        toast(b.dataset.mode === "stars" ? "بقى النظام: النجوم" : "بقى النظام: القوايم القديمة");
        return;
      }
      if (act === "pt-star-toggle") {
        state.starOpen = state.starOpen === b.dataset.star ? null : b.dataset.star;
        renderSystem();
        return;
      }
      if (act === "pt-del-sitem") {
        var gs = P.removeStarItem(b.dataset.item);
        if (!gs) return;
        renderSystem();
        toast("اتشال: " + gs.item.name, "رجّعه", function () {
          P.restoreStarItem(gs.item, gs.index);
          renderSystem();
        });
        return;
      }
      if (act === "pt-money-in") { openMoney(b.dataset.kid, "in"); return; }
      if (act === "pt-money-out") { openMoney(b.dataset.kid, "out"); return; }
      if (act === "pt-money-x") { openMoney(b.dataset.kid, "x"); return; }
      if (act === "pt-money-mode") { state.moneyMode = b.dataset.mode; renderMoney(); return; }
      if (act === "pt-del-money") {
        var dm = P.removeMoneyEntry(b.dataset.kid, b.dataset.entry);
        if (!dm) return;
        renderMoney();
        refreshAll();
        toast("اتشالت حركة " + money(dm.entry.amount), "رجّعها", function () {
          P.restoreMoneyEntry(b.dataset.kid, dm.entry, dm.index);
          renderMoney();
          refreshAll();
        });
        return;
      }
      if (act === "pt-jar-del") {
        var dj = P.removeJar(b.dataset.jar);
        if (!dj) { toast("لازم تفضل جرة واحدة على الأقل."); return; }
        renderSystem();
        toast("اتشالت جرة " + dj.jar.name, "رجّعها", function () {
          P.restoreJar(dj.jar, dj.index);
          renderSystem();
        });
        return;
      }
      if (act === "pt-review-toggle") {
        state.reviewOpen = !state.reviewOpen;
        refreshAll();
        return;
      }
      if (act === "pt-review-item") {
        P.toggleReview(b.dataset.kid, todayKey(), Number(b.dataset.idx));
        /* بنعلّم في مكانه من غير ما نعيد رسم الشاشة كلها */
        var nowOn = !b.classList.contains("on");
        b.classList.toggle("on", nowOn);
        var tick = b.querySelector(".pt-tick");
        if (tick) tick.textContent = nowOn ? "✓" : "";
        var cnt = document.querySelector(".pt-review-head .pt-sub");
        if (cnt) {
          var rvAll = P.reviewItems();
          var dNow = P.reviewDay(b.dataset.kid, todayKey());
          cnt.textContent = num(dNow.length) + " من " + num(rvAll.length) + " · من غير نقاط";
        }
        return;
      }
      if (act === "pt-count-plus") { state.logCount = Math.min(200, state.logCount + 1); renderLog(); return; }
      if (act === "pt-count-minus") { state.logCount = Math.max(1, state.logCount - 1); renderLog(); return; }
      if (act === "pt-log-cancel") { state.logItem = null; renderLog(); return; }
      if (act === "pt-log-save") {
        if (!state.logItem) return;
        var made = P.addEntry(state.kidId, state.logItem.id, state.logCount);
        state.logItem = null;
        hideSheets();
        if (made) toast("اتسجل: " + made.name + (made.total ? " · " + num(made.total) + " نقطة مستنية موافقتك" : ""));
        setTimeout(function () { refreshAll(); }, 60);
        return;
      }
      if (act === "pt-approve-entry") {
        var ok = P.approveEntry(b.dataset.kid, b.dataset.entry);
        refreshAll();
        if (ok) toast("اتضاف " + num(ok.total) + " نقطة");
        return;
      }
      if (act === "pt-del-entry") {
        var rem = P.removeEntry(b.dataset.kid, b.dataset.entry);
        refreshAll();
        if (rem) toast("اتشال: " + rem.entry.name, "رجّعه", function () {
          P.restoreEntry(b.dataset.kid, rem.entry, rem.index);
          refreshAll();
        });
        return;
      }
      if (act === "pt-report") {
        if (window.RafiqKidReport) window.RafiqKidReport.open(b.dataset.kid);
        return;
      }
      if (act === "pt-claim-one") {
        var res = P.addClaim(b.dataset.kid, b.dataset.reward);
        refreshAll();
        if (res && res.error) toast(res.error);
        else if (res) toast("الطلب راح للأب: " + res.name);
        return;
      }
      if (act === "pt-approve-claim") {
        var r2 = P.approveClaim(b.dataset.kid, b.dataset.claim);
        closeClaim();
        refreshAll();
        if (r2 && r2.error) toast(r2.error);
        else if (r2) toast("اتعتمدت: " + r2.name);
        return;
      }
      if (act === "pt-reject-claim") {
        var r3 = P.rejectClaim(b.dataset.kid, b.dataset.claim);
        closeClaim();
        refreshAll();
        if (r3) toast("اترفضت: " + r3.name);
        return;
      }
      if (act === "pt-tab") { state.tab = b.dataset.tab; state.editItem = null; state.editReward = null; renderSystem(); return; }
      if (act === "pt-edit-item") { state.editItem = itemById(b.dataset.item); state.tab = "items"; renderSystem(); return; }
      if (act === "pt-cancel-item") { state.editItem = null; renderSystem(); return; }
      if (act === "pt-del-item") {
        var gone = P.removeItem(b.dataset.item);
        if (!gone) return;
        renderSystem();
        toast("اتشال: " + gone.item.name, "رجّعه", function () {
          P.restoreItem(gone.item, gone.index);
          renderSystem();
        });
        return;
      }
      if (act === "pt-edit-reward") { state.editReward = rewardById(b.dataset.reward); state.tab = "rewards"; renderSystem(); return; }
      if (act === "pt-cancel-reward") { state.editReward = null; renderSystem(); return; }
      if (act === "pt-del-reward") {
        var gone2 = P.removeReward(b.dataset.reward);
        if (!gone2) return;
        renderSystem();
        toast("اتشالت: " + gone2.reward.name, "رجّعها", function () {
          P.restoreReward(gone2.reward, gone2.index);
          renderSystem();
        });
        return;
      }
      if (act === "pt-restore") {
        var added = P.restoreDefaults();
        renderSystem();
        toast("اتضاف " + num(added.addedItems) + " عمل و " + num(added.addedRewards) + " مكافأة من القايمة الافتراضية");
        return;
      }
    });

    document.addEventListener("submit", function (e) {
      if (e.target.id === "ptItemForm") {
        e.preventDefault();
        var vals = {
          name: $("ptItemName").value,
          category: $("ptItemCat").value,
          points: Number($("ptItemPoints").value) || 0,
          rule: $("ptItemRule").value,
          kind: $("ptItemKind").value,
          keywords: $("ptItemKeywords") ? $("ptItemKeywords").value : ""
        };
        if (!String(vals.name).trim()) { toast("اكتب اسم العمل الأول."); return; }
        if (state.editItem) { P.updateItem(state.editItem.id, vals); state.editItem = null; toast("اتحفظ التعديل"); }
        else { P.addItem(vals); toast("اتضاف: " + String(vals.name).trim()); }
        renderSystem();
        return;
      }
      if (e.target.id === "ptMoneyForm") {
        e.preventDefault();
        var jarSel = $("ptMoneyJar");
        var noteVal = $("ptMoneyNote") ? $("ptMoneyNote").value : "";
        if (state.moneyMode === "x") {
          var made3 = P.exchangePoints(state.kidId, { points: Number($("ptMoneyPoints").value) || 0, jarId: jarSel.value });
          if (!made3) { toast("اكتب عدد النقاط."); return; }
          if (made3.error) { toast(made3.error); return; }
          renderMoney();
          refreshAll();
          toast("اتحول " + money(made3.amount) + " جنيه في " + (P.jarById(made3.jarId) || {}).name);
          return;
        }
        var amt = Number($("ptMoneyAmount").value) || 0;
        if (state.moneyMode === "in") {
          var inc = P.addIncome(state.kidId, { amount: amt, jarId: jarSel.value, note: noteVal, split: state.moneySplit, kind: "allowance" });
          if (!inc) { toast("اكتب المبلغ."); return; }
          renderMoney();
          refreshAll();
          toast("اتضاف دخل " + money(amt) + " جنيه");
          return;
        }
        var exp = P.addExpense(state.kidId, { amount: amt, jarId: jarSel.value, note: noteVal });
        if (!exp) { toast("اكتب المبلغ."); return; }
        if (exp.error) { toast(exp.error); return; }
        renderMoney();
        refreshAll();
        toast("اتسجل مصروف " + money(amt) + " جنيه");
        return;
      }
      if (e.target.id === "ptJarForm") {
        e.preventDefault();
        var jm = P.addJar($("ptJarName").value, Number($("ptJarPct").value) || 0);
        if (!jm) { toast("اكتب اسم الجرة."); return; }
        renderSystem();
        toast("اتضافت جرة " + jm.name);
        return;
      }
      if (e.target.id === "ptStarItemForm") {
        e.preventDefault();
        var starId = e.target.querySelector("button[type=submit]").dataset.star;
        var nmv = $("ptStarItemName").value;
        var made2 = P.addStarItem(starId, { name: nmv, rule: $("ptStarItemRule").value });
        if (!made2) { toast("اكتب اسم العمل الأول."); return; }
        renderSystem();
        toast("اتضاف: " + made2.name);
        return;
      }
      if (e.target.id === "ptRewardForm") {
        e.preventDefault();
        var rv = { name: $("ptRewardName").value, cost: $("ptRewardCost").value };
        if (!String(rv.name).trim()) { toast("اكتب اسم المكافأة الأول."); return; }
        if (state.editReward) { P.updateReward(state.editReward.id, rv); state.editReward = null; toast("اتحفظ التعديل"); }
        else { P.addReward(rv); toast("اتضافت: " + String(rv.name).trim()); }
        renderSystem();
        return;
      }
    });

    document.addEventListener("change", function (e) {
      if (e.target.id === "ptMoneySplit") { state.moneySplit = e.target.checked; return; }
      if (e.target.dataset && e.target.dataset.act === "pt-jar-pct") {
        var jp = P.setJar(e.target.dataset.jar, { pct: Number(e.target.value) });
        renderSystem();
        if (jp) toast(jp.name + ": " + num(jp.pct) + "٪");
        return;
      }
      if (e.target.dataset && e.target.dataset.act === "pt-jar-name") {
        var jn = P.setJar(e.target.dataset.jar, { name: e.target.value });
        renderSystem();
        if (jn) toast("الاسم بقى: " + jn.name);
        return;
      }
      if (e.target.dataset && e.target.dataset.act === "pt-star-points") {
        var stp = P.setStarPoints(e.target.dataset.star, Number(e.target.value));
        renderSystem();
        if (stp) toast("قيمة " + stp.name + " بقت " + num(stp.points) + " نقطة — من دلوقتي");
        return;
      }
      if (e.target.dataset && e.target.dataset.act === "pt-star-name") {
        var stn = P.renameStar(e.target.dataset.star, e.target.value);
        renderSystem();
        if (stn) toast("الاسم اتغير: " + stn.name);
        return;
      }
      if (e.target.id === "ptRateOn") {
        P.setRate(e.target.checked, Number($("ptRateValue").value) || 400);
        renderSystem();
        refreshAll();
        toast(e.target.checked ? "الرصيد هيظهر بالجنيه كمان" : "الرصيد بالنقاط بس");
        return;
      }
      if (e.target.id === "ptRateValue") {
        var sys = P.system();
        P.setRate(sys.rate.enabled, Number(e.target.value) || 400);
        renderSystem();
        refreshAll();
        return;
      }
    });
  }

  P.seedIfEmpty();
  wire();

  window.RafiqPointsUI = { kidBlock: kidBlock, openSystem: openSystem, openLog: openLog, openClaim: openClaim, openMoney: openMoney, totalFor: totalFor };
})();
