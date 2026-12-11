/* رفيق — واجهة «فلوسي»: دخل شخصي ومصروف شخصي، منفصلين تمامًا عن البيت. */
(function () {
  "use strict";

  var M = window.RafiqMyMoney;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(Math.round(Number(v) || 0)); }
  var ARD = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long" });
  var ARM = new Intl.DateTimeFormat("ar-EG", { month: "long", year: "numeric" });
  function toast(t, a, fn, ms) { if (UI.toast) UI.toast(t, a, fn, ms); }
  function clean(v) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim(); }

  var state = { kind: "out", month: null };

  function currentMonth() { return state.month || M.monthKey(new Date()); }
  /* الأرقام السالبة بنكتبها بعلامة ناقص عربي واضحة بدل ما تتلخبط مع الاتجاه */
  function moneySigned(v) {
    var x = Math.round(Number(v) || 0);
    return (x < 0 ? "−" : "") + num(Math.abs(x)) + " ج";
  }

  function renderTiles() {
    var box = $("mmTiles");
    if (!box) return;
    var s = M.summary(new Date());
    box.textContent = "";
    [["دخل الشهر", moneySigned(s.inn)], ["مصروف الشهر", moneySigned(s.out)], ["اللي فاضل", moneySigned(s.left)]].forEach(function (pair) {
      var d = document.createElement("div");
      d.className = "home-stat";
      var l = document.createElement("span");
      l.className = "home-stat-label";
      l.textContent = pair[0];
      var v = document.createElement("span");
      v.className = "home-stat-val";
      v.textContent = pair[1];
      d.appendChild(l);
      d.appendChild(v);
      box.appendChild(d);
    });
    var cap = $("mmCount");
    if (cap) cap.textContent = s.count ? num(s.count) + " حركة" : "لسه مفيش";
    var line = $("mmLine");
    if (line) {
      line.textContent = s.count
        ? ("شهر " + ARM.format(new Date()) + " · " + (s.left >= 0 ? "فاضل " + moneySigned(s.left) : "زدت " + num(Math.abs(s.left)) + " ج على الدخل"))
        : "لسه مفيش حركات الشهر ده. سجّل أول دخل أو مصروف تحت.";
    }
  }

  function renderList() {
    var box = $("mmList");
    if (!box) return;
    var list = M.entries(currentMonth());
    box.textContent = "";
    var empty = $("mmEmpty");
    if (empty) empty.hidden = list.length > 0;
    list.forEach(function (e) {
      var li = document.createElement("li");
      li.className = "mm-row";
      var ico = document.createElement("span");
      ico.className = "mm-ico " + e.kind;
      ico.textContent = e.kind === "in" ? "↓" : "↑";
      li.appendChild(ico);

      var body = document.createElement("div");
      body.className = "mm-body";
      var t = document.createElement("span");
      t.className = "mm-title";
      t.textContent = e.cat + (e.note ? " · " + e.note : "");
      body.appendChild(t);
      var sub = document.createElement("small");
      sub.className = "mm-sub";
      sub.textContent = ARD.format(new Date(e.date + "T00:00:00"));
      body.appendChild(sub);
      li.appendChild(body);

      var amt = document.createElement("span");
      amt.className = "mm-amt " + e.kind;
      amt.textContent = (e.kind === "in" ? "+" : "−") + num(e.amount) + " ج";
      li.appendChild(amt);

      var del = document.createElement("button");
      del.type = "button";
      del.className = "task-del";
      del.setAttribute("aria-label", "شيل " + e.cat);
      del.textContent = "×";
      del.addEventListener("click", function () {
        var gone = M.remove(e.id);
        refresh();
        if (window.RafiqMeUI) { try { window.RafiqMeUI.refresh(); } catch (err) { /* مش مشكلة */ } }
        if (gone) toast("اتشالت الحركة.", "رجّعها", function () { M.restore(gone.entry); refresh(); if (window.RafiqMeUI) window.RafiqMeUI.refresh(); }, 6000);
      });
      li.appendChild(del);
      box.appendChild(li);
    });
  }

  function renderCats() {
    var sel = $("mmCat");
    if (!sel) return;
    var cur = sel.value;
    sel.textContent = "";
    M.cats().forEach(function (c) {
      var o = document.createElement("option");
      o.value = c;
      o.textContent = c;
      sel.appendChild(o);
    });
    if (cur) sel.value = cur;
  }

  function renderKinds() {
    var box = $("mmKinds");
    if (!box) return;
    box.textContent = "";
    [["out", "مصروف"], ["in", "دخل"]].forEach(function (pair) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "link-btn";
      b.setAttribute("aria-pressed", state.kind === pair[0] ? "true" : "false");
      if (state.kind === pair[0]) b.classList.add("on");
      b.textContent = pair[1];
      b.addEventListener("click", function () { state.kind = pair[0]; renderKinds(); });
      box.appendChild(b);
    });
  }

  function refresh() {
    try { renderKinds(); } catch (e) { /* مش مشكلة */ }
    try { renderCats(); } catch (e) { /* مش مشكلة */ }
    try { renderTiles(); } catch (e) { /* مش مشكلة */ }
    try { renderList(); } catch (e) { /* مش مشكلة */ }
  }

  function wire() {
    var form = $("mmForm");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var amount = $("mmAmount"), cat = $("mmCat"), note = $("mmNote");
      var made = M.add({
        date: M.dateKey(new Date()),
        kind: state.kind,
        amount: clean(amount ? amount.value : "").replace(/[^\d.]/g, ""),
        cat: clean(cat ? cat.value : ""),
        note: clean(note ? note.value : "")
      });
      if (!made) { toast("اكتب مبلغ أكبر من صفر."); return; }
      if (amount) amount.value = "";
      if (note) note.value = "";
      refresh();
      if (window.RafiqOverviewUI) { try { window.RafiqOverviewUI.refresh(); } catch (err) { /* مش مشكلة */ } }
      if (window.RafiqMeUI) { try { window.RafiqMeUI.refresh(); } catch (err) { /* مش مشكلة */ } }
      toast(state.kind === "in" ? "اتسجل دخل." : "اتسجل مصروف.");
    });
  }

  window.RafiqMyMoneyUI = { refresh: refresh };

  function boot() {
    try { wire(); } catch (e) { /* مش مشكلة */ }
    try {
      if (localStorage.getItem("rafiq.tab.v1") === "mymoney") refresh();
    } catch (e) { /* مش مشكلة */ }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
