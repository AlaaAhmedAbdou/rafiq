/* رفيق — بحث واحد في كل حاجة: المهام، المصاريف، الأولاد، الأهل، السمات، الملاحظات.
   بيقرا من اللي على الجهاز بس، ومفيش أي حاجة بتطلع بره. */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(isFinite(Number(v)) ? Math.round(Number(v)) : 0); }

  /* توحيد الحروف عشان البحث يلقط «أحمد» و«احمد» و«إحمد» */
  function norm(s) {
    return String(s == null ? "" : s)
      .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
      .replace(/[٠-٩]/g, function (d) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(d)); })
      .replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[Number(d)]; })
      .replace(/\s+/g, " ")
      .trim().toLowerCase();
  }

  function pad(v) { return String(v).padStart(2, "0"); }
  /* التواريخ بأرقام عربي-هندية زي باقي التطبيق */
  function arDate(k) { return String(k || "").replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[Number(d)]; }); }
  function dateKey(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function monthKey(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1); }

  function go(section) {
    if (window.RafiqKidsUI && window.RafiqKidsUI.setTab) window.RafiqKidsUI.setTab(section);
  }
  function hide() { if (window.RafiqUI && window.RafiqUI.hideSheets) window.RafiqUI.hideSheets(); }

  /* ---------- بناء الفهرس ---------- */
  function buildIndex() {
    var out = [];
    var now = new Date();

    /* المهام (قوايم وتواريخ) */
    try {
      var T = window.RafiqTasks;
      (T && T.all ? (T.all() || []) : []).forEach(function (t) {
        var bits = [];
        if (T.listName) bits.push(T.listName(t.listId));
        if (t.due) bits.push(arDate(t.due));
        if (t.done) bits.push("خلصت");
        out.push({ group: "المهام", text: t.text, sub: bits.join(" · "), tab: "me" });
      });
    } catch (e) { /* مش مشكلة */ }

    /* فلوسي */
    try {
      var MM = window.RafiqMyMoney;
      (MM && MM.entries ? (MM.entries() || []) : []).forEach(function (e) {
        out.push({ group: "فلوسي", text: (e.cat || "حركة") + (e.note ? " · " + e.note : ""), sub: (e.kind === "in" ? "دخل " : "مصروف ") + num(e.amount) + " ج · " + arDate(e.date), tab: "mymoney" });
      });
    } catch (e) { /* مش مشكلة */ }

    /* الصحة: الدوا والسجل */
    try {
      var HL = window.RafiqHealth;
      if (HL) {
        (HL.meds() || []).forEach(function (m) {
          var bits = ["دوا"];
          if (m.dose) bits.push(m.dose);
          if (m.times && m.times.length) bits.push(m.times.join(" · "));
          out.push({ group: "الصحة", text: m.name, sub: bits.join(" · "), tab: "health" });
        });
        (HL.readings() || []).slice(0, 60).forEach(function (r) {
          var bits = [];
          if (r.weight != null) bits.push(num(r.weight) + " كجم");
          if (r.sys != null && r.dia != null) bits.push(num(r.sys) + "/" + num(r.dia));
          if (r.sleep != null) bits.push(num(r.sleep) + " ساعة نوم");
          if (r.note) bits.push(r.note);
          if (!bits.length) return;
          out.push({ group: "الصحة", text: bits.join(" · "), sub: arDate(r.date), tab: "health" });
        });
      }
    } catch (e) { /* مش مشكلة */ }

    /* بنود العمل */
    try {
      var WK = window.RafiqWork;
      (WK && WK.items ? (WK.items() || []) : []).forEach(function (w) {
        var bits = [WK.kindName(w.kind), WK.statusName(w.status)];
        if (w.who) bits.push(w.who);
        if (w.due) bits.push(arDate(w.due));
        out.push({ group: "العمل", text: w.text, sub: bits.join(" · "), tab: "work" });
      });
    } catch (e) { /* مش مشكلة */ }

    /* تاسكات اليومي */
    try {
      var S = window.RafiqStore;
      var seen = {};
      for (var i = 0; i < 30; i++) {
        var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        var k = S && S.dayKey ? S.dayKey(d) : dateKey(d);
        (S.getTasks(k) || []).forEach(function (t) {
          if (seen[t.text]) return;
          seen[t.text] = true;
          out.push({ group: "تاسكات اليومي", text: t.text, sub: arDate(k), tab: "today" });
        });
      }
    } catch (e) { /* مش مشكلة */ }

    /* المصاريف والفواتير */
    try {
      var H = window.RafiqHome;
      if (H && H.entries) {
        var months = {};
        for (var m = 0; m < 4; m++) months[monthKey(new Date(now.getFullYear(), now.getMonth() - m, 1))] = true;
        Object.keys(months).forEach(function (mk) {
          (H.entries(mk) || []).forEach(function (e) {
            var label = (e.kind === "in" ? "دخل " : "مصروف ") + num(e.amount) + " ج";
            out.push({ group: "المصاريف", text: e.note || "حركة", sub: label + (e.date ? " · " + arDate(e.date) : ""), tab: "home" });
          });
        });
      }
      if (H && H.bills) (H.bills() || []).forEach(function (b) {
        out.push({ group: "المصاريف", text: b.name || "فاتورة", sub: "فاتورة · " + (b.amount ? num(b.amount) + " ج" : "من غير مبلغ"), tab: "home" });
      });
    } catch (e) { /* مش مشكلة */ }

    /* الأولاد ومهامهم */
    try {
      var K = window.RafiqKids;
      (K && K.listKids ? (K.listKids() || []) : []).forEach(function (kid) {
        out.push({ group: "الأولاد", text: kid.name, sub: "مساحة الولد", tab: "kids", kid: kid.id });
        var doc = K.getKid(kid.id);
        ((doc && doc.tasks) || []).forEach(function (t) {
          out.push({ group: "الأولاد", text: t.text, sub: kid.name, tab: "kids", kid: kid.id });
        });
      });
    } catch (e) { /* مش مشكلة */ }

    /* الأهل */
    try {
      var F = window.RafiqFamily;
      (F && F.people ? (F.people() || []) : []).forEach(function (p) {
        out.push({ group: "الأهل", text: p.name, sub: p.relation || "قريب", tab: "family" });
      });
    } catch (e) { /* مش مشكلة */ }

    /* السمات */
    try {
      var TR = window.RafiqTraits;
      (TR && TR.general ? (TR.general() || []) : []).forEach(function (t) {
        out.push({ group: "السمات", text: t.name || t.title || "", sub: "موضوع عام", tab: "traits" });
      });
    } catch (e) { /* مش مشكلة */ }

    /* الملاحظات */
    try {
      var N = window.RafiqNotes;
      if (N && N.notes) {
        var ids = ["me"];
        try { (window.RafiqKids.listKids() || []).forEach(function (k) { ids.push(k.id); }); } catch (e) { /* مش مشكلة */ }
        ids.forEach(function (id) {
          (N.notes(id) || []).forEach(function (x) {
            var sub = id === "me" ? "ملاحظاتي" : "ملاحظات ولد";
            var tab = id === "me" ? "me" : "kids";
            var head = String(x.text || "").slice(0, 90);
            if (!head && x.image) head = "ملاحظة بصورة";
            if (!head && x.draw) head = "ملاحظة برسمة";
            if (head) out.push({ group: "الملاحظات", text: head, sub: sub, tab: tab });
            (x.items || []).forEach(function (it) {
              out.push({ group: "الملاحظات", text: String(it.text || "").slice(0, 90), sub: sub, tab: tab });
            });
          });
        });
      }
    } catch (e) { /* مش مشكلة */ }

    out.forEach(function (r) { r.key = norm(r.text); r.subKey = norm(r.sub); });
    return out;
  }

  function run(query) {
    var q = norm(query);
    var box = $("searchResults");
    var empty = $("searchEmpty");
    if (!box) return;
    box.textContent = "";
    if (q.length < 2) {
      if (empty) { empty.hidden = false; empty.textContent = "اكتب حرفين على الأقل."; }
      return;
    }
    var all = buildIndex();
    var hits = all.filter(function (r) { return r.key.indexOf(q) >= 0 || r.subKey.indexOf(q) >= 0; }).slice(0, 40);
    if (empty) {
      empty.hidden = hits.length > 0;
      empty.textContent = "مفيش حاجة بالاسم ده.";
    }
    var lastGroup = null, ul = null;
    hits.forEach(function (r) {
      if (r.group !== lastGroup) {
        lastGroup = r.group;
        var h = document.createElement("p");
        h.className = "hint sr-group";
        h.textContent = r.group;
        box.appendChild(h);
        ul = document.createElement("ul");
        ul.className = "home-list ov-rows";
        box.appendChild(ul);
      }
      var li = document.createElement("li");
      var b = document.createElement("button");
      b.type = "button";
      b.className = "home-row ov-row";
      var main = document.createElement("span");
      main.className = "home-row-main";
      var t = document.createElement("b");
      t.textContent = r.text;
      main.appendChild(t);
      if (r.sub) {
        var s = document.createElement("small");
        s.textContent = r.sub;
        main.appendChild(s);
      }
      b.appendChild(main);
      b.addEventListener("click", function () {
        hide();
        go(r.tab);
        if (r.kid && window.RafiqKidsUI && window.RafiqKidsUI.openKid) {
          setTimeout(function () { window.RafiqKidsUI.openKid(r.kid); }, 320);
        }
      });
      li.appendChild(b);
      ul.appendChild(li);
    });
  }

  function wire() {
    var btn = $("btnSearch");
    if (btn) btn.addEventListener("click", function () {
      var inp = $("searchInput");
      if (inp) inp.value = "";
      var box = $("searchResults");
      if (box) box.textContent = "";
      var empty = $("searchEmpty");
      if (empty) { empty.hidden = false; empty.textContent = "اكتب حرفين على الأقل."; }
      if (window.RafiqUI && window.RafiqUI.showSheet) window.RafiqUI.showSheet("sheetSearch");
      setTimeout(function () { try { if (inp) inp.focus(); } catch (e) { /* مش مشكلة */ } }, 260);
    });
    var inp = $("searchInput");
    if (inp) {
      var timer = null;
      inp.addEventListener("input", function () {
        if (timer) clearTimeout(timer);
        var v = inp.value;
        timer = setTimeout(function () { run(v); }, 160);
      });
      inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); run(inp.value); } });
    }
  }

  window.RafiqSearch = { run: run, buildIndex: buildIndex, norm: norm };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();
})();
