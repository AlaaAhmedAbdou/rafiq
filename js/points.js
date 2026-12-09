/* رفيق — واجهة نظام النقاط والمكافآت */
(function () {
  "use strict";

  var K = window.RafiqKids;
  var P = window.RafiqPoints;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };

  var AR = new Intl.NumberFormat("ar-EG");
  var AR2 = new Intl.NumberFormat("ar-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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

  var state = { kidId: null, tab: "items", editItem: null, editReward: null, logItem: null, logCount: 1 };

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
    wrap.appendChild(actions);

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

    return wrap;
  }

  /* ---------- شاشة «سجّل عمل» ---------- */
  function openLog(kidId) {
    state.kidId = kidId;
    state.logItem = null;
    state.logCount = 1;
    renderLog();
    openFresh("sheetLog");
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
    var items = sys.items.filter(function (i) { return i.kind !== "note"; });
    if (!items.length) { body.appendChild(el("p", "pt-empty", "مفيش أعمال في القايمة. زوّدها من نظام النقاط.")); }
    P.CATEGORIES.forEach(function (cat) {
      var group = items.filter(function (i) { return i.category === cat; });
      if (!group.length) return;
      body.appendChild(el("div", "pt-sec-title", cat));
      var list = el("ul", "pt-list");
      group.forEach(function (i) {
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
    var notes = sys.items.filter(function (i) { return i.kind === "note"; });
    if (notes.length) {
      body.appendChild(el("div", "pt-sec-title", "ملاحظة (مش نقاط)"));
      var nl = el("ul", "pt-list");
      notes.forEach(function (i) {
        var li = el("li", "pt-row");
        var b3 = btn("", "pt-log-note", { item: i.id });
        b3.className = "pt-pick";
        var t2 = el("span", "pt-row-main");
        t2.appendChild(el("b", null, i.name));
        t2.appendChild(el("small", null, "بتتسجل للأب، مش بتنقص رصيد"));
        b3.appendChild(t2);
        li.appendChild(b3);
        nl.appendChild(li);
      });
      body.appendChild(nl);
    }
  }

  function itemById(id) {
    var items = P.system().items;
    for (var i = 0; i < items.length; i++) if (items[i].id === id) return items[i];
    return null;
  }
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

  /* ---------- شاشة نظام النقاط (الإعدادات) ---------- */
  function openSystem() {
    state.tab = "items";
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
    [["items", "الأعمال"], ["rewards", "المكافآت"]].forEach(function (t) {
      var b = btn(t[1], "pt-tab", { tab: t[0] }, state.tab === t[0] ? "on" : "");
      b.setAttribute("aria-pressed", state.tab === t[0] ? "true" : "false");
      tabs.appendChild(b);
    });
    body.appendChild(tabs);

    var hint = el("p", "pt-hint", "القاعدة الأساس: الأقوال ١ والأفعال ١٠ — يعني القرآن ١ لكل آية، والعمل ١٠. القيم اللي في القايمة زي ما هي، وتقدر تغيّر أي رقم من هنا، والتغيير بيسري من ساعته على اللي جاي بس، والنقاط اللي اتكسبت قبل كده ما بتتغيرش.");
    body.appendChild(hint);

    if (state.tab === "items") body.appendChild(itemsPanel(sys));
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

      if (act === "pt-log") { openLog(b.dataset.kid); return; }
      if (act === "pt-claim") { openClaim(b.dataset.kid); return; }
      if (act === "pt-log-pick") {
        var it = itemById(b.dataset.item);
        if (!it) return;
        state.logItem = it;
        state.logCount = 1;
        renderLog();
        return;
      }
      if (act === "pt-log-note") {
        var nt = itemById(b.dataset.item);
        if (!nt) return;
        P.addEntry(state.kidId, nt.id, 1);
        hideSheets();
        toast("اتسجلت ملاحظة: " + nt.name + " — مش بتنقص رصيد");
        refreshAll();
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
          kind: $("ptItemKind").value
        };
        if (!String(vals.name).trim()) { toast("اكتب اسم العمل الأول."); return; }
        if (state.editItem) { P.updateItem(state.editItem.id, vals); state.editItem = null; toast("اتحفظ التعديل"); }
        else { P.addItem(vals); toast("اتضاف: " + String(vals.name).trim()); }
        renderSystem();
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

  window.RafiqPointsUI = { kidBlock: kidBlock, openSystem: openSystem, openLog: openLog, openClaim: openClaim, totalFor: totalFor };
})();
