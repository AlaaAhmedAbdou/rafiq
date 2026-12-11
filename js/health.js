/* رفيق — واجهة «الصحة»: وزن، ضغط، نوم في سجل يومي، ودوا بمواعيده.
   أرقام وسجل بس — مفيش نصائح طبية ولا تشخيص ولا ألوان تحذير. */
(function () {
  "use strict";

  var H = window.RafiqHealth;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  var ARD = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long" });
  function toast(t, a, fn, ms) { if (UI.toast) UI.toast(t, a, fn, ms); }
  function clean(v) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim(); }

  function dayLabel(key) {
    if (!key) return "";
    var today = H.dateKey(new Date());
    if (key === today) return "النهاردة";
    var d = new Date(key + "T00:00:00");
    return ARD.format(d);
  }

  function renderTiles() {
    var box = $("hlTiles");
    if (!box) return;
    var s = H.summary(new Date());
    box.textContent = "";
    function tile(label, val, sub) {
      var d = document.createElement("div");
      d.className = "home-stat";
      var l = document.createElement("span");
      l.className = "home-stat-label";
      l.textContent = label;
      var v = document.createElement("span");
      v.className = "home-stat-val";
      v.textContent = val;
      d.appendChild(l);
      d.appendChild(v);
      if (sub) {
        var s2 = document.createElement("small");
        s2.className = "hl-sub";
        s2.textContent = sub;
        d.appendChild(s2);
      }
      box.appendChild(d);
    }
    var L = s.latest;
    tile("الوزن", L.weight ? num(L.weight.v) + " كجم" : "—", L.weight ? dayLabel(L.weight.date) : "لسه مفيش");
    tile("الضغط", L.sys && L.dia ? num(L.sys.v) + "/" + num(L.dia.v) : "—", L.sys ? dayLabel(L.sys.date) : "لسه مفيش");
    tile("النوم", s.sleepAvg != null ? num(s.sleepAvg) + " ساعة" : (L.sleep ? num(L.sleep.v) + " ساعة" : "—"), s.sleepAvg != null ? (s.sleepDays === 1 ? "متوسط يوم واحد" : "متوسط " + num(s.sleepDays) + " أيام") : (L.sleep ? dayLabel(L.sleep.date) : "لسه مفيش"));
    var cnt = $("hlCount");
    if (cnt) cnt.textContent = s.readings ? num(s.readings) + " يوم مسجّل" : "لسه مفيش";
    var line = $("hlLine");
    if (line) {
      line.textContent = s.meds
        ? ("الدوا النهاردة: خدت " + num(s.takenToday) + " من " + num(s.meds))
        : "مفيش دوا متسجل.";
    }
  }

  function renderToday() {
    var box = $("hlToday");
    if (!box) return;
    var t = H.summary(new Date()).today;
    box.textContent = "";
    if (!t) {
      var p = document.createElement("p");
      p.className = "hint";
      p.textContent = "لسه مفيش أرقام النهاردة. اكتب وزنك أو ضغطك أو ساعات نومك تحت واضغط حفظ.";
      box.appendChild(p);
      return;
    }
    var ul = document.createElement("ul");
    ul.className = "home-list";
    [["الوزن", t.weight != null ? num(t.weight) + " كجم" : null],
     ["الضغط", t.sys != null && t.dia != null ? num(t.sys) + "/" + num(t.dia) : null],
     ["النوم", t.sleep != null ? num(t.sleep) + " ساعة" : null],
     ["ملاحظة", t.note || null]].forEach(function (pair) {
      if (!pair[1]) return;
      var li = document.createElement("li");
      li.className = "hl-row";
      var k = document.createElement("span");
      k.className = "hl-k";
      k.textContent = pair[0];
      var v = document.createElement("span");
      v.className = "hl-v";
      v.textContent = pair[1];
      li.appendChild(k);
      li.appendChild(v);
      ul.appendChild(li);
    });
    box.appendChild(ul);
  }

  function renderMeds() {
    var box = $("hlMeds");
    if (!box) return;
    var list = H.meds();
    var today = H.dateKey(new Date());
    var took = H.takenOn(today);
    box.textContent = "";
    var empty = $("hlMedEmpty");
    if (empty) empty.hidden = list.length > 0;
    var mc = $("hlMedCount");
    if (mc) mc.textContent = list.length ? num(list.length) + " دوا" : "٠";
    list.forEach(function (m) {
      var li = document.createElement("li");
      li.className = "hl-med" + (m.active ? "" : " off");

      var b = document.createElement("button");
      b.type = "button";
      b.className = "check" + (took.indexOf(m.id) >= 0 ? " on" : "");
      b.setAttribute("aria-pressed", took.indexOf(m.id) >= 0 ? "true" : "false");
      b.setAttribute("aria-label", (took.indexOf(m.id) >= 0 ? "شيل علامة " : "علّم إنك خدت ") + m.name);
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      b.addEventListener("click", function () {
        H.toggleTaken(today, m.id);
        renderMeds();
        renderTiles();
      });
      li.appendChild(b);

      var body = document.createElement("div");
      body.className = "hl-med-body";
      var nm = document.createElement("span");
      nm.className = "hl-med-name";
      nm.textContent = m.name + (m.dose ? " · " + m.dose : "");
      body.appendChild(nm);
      if (m.times.length) {
        var t2 = document.createElement("small");
        t2.className = "hl-med-times";
        t2.textContent = m.times.join(" · ");
        body.appendChild(t2);
      }
      li.appendChild(body);

      var del = document.createElement("button");
      del.type = "button";
      del.className = "task-del";
      del.setAttribute("aria-label", "شيل " + m.name);
      del.textContent = "×";
      del.addEventListener("click", function () {
        var gone = H.removeMed(m.id);
        renderMeds();
        renderTiles();
        if (gone) toast("اتشال من الدوا.", "رجّعه", function () { H.restoreMed(gone.med); renderMeds(); renderTiles(); }, 6000);
      });
      li.appendChild(del);
      box.appendChild(li);
    });
  }

  function renderLog() {
    var box = $("hlLog");
    if (!box) return;
    var list = H.readings().slice(0, 30);
    box.textContent = "";
    var empty = $("hlLogEmpty");
    if (empty) empty.hidden = list.length > 0;
    list.forEach(function (r) {
      var li = document.createElement("li");
      li.className = "hl-row";
      var k = document.createElement("span");
      k.className = "hl-k";
      k.textContent = dayLabel(r.date);
      var v = document.createElement("span");
      v.className = "hl-v";
      var bits = [];
      if (r.weight != null) bits.push(num(r.weight) + " كجم");
      if (r.sys != null && r.dia != null) bits.push(num(r.sys) + "/" + num(r.dia));
      if (r.sleep != null) bits.push(num(r.sleep) + " ساعة نوم");
      if (r.note) bits.push(r.note);
      v.textContent = bits.join(" · ");
      li.appendChild(k);
      li.appendChild(v);
      var del = document.createElement("button");
      del.type = "button";
      del.className = "task-del";
      del.setAttribute("aria-label", "شيل سجل " + dayLabel(r.date));
      del.textContent = "×";
      del.addEventListener("click", function () {
        var gone = H.removeReading(r.id);
        renderLog();
        renderTiles();
        renderToday();
        if (gone) toast("اتشال من السجل.", "رجّعه", function () { H.restoreReading(gone.reading); renderLog(); renderTiles(); renderToday(); }, 6000);
      });
      li.appendChild(del);
      box.appendChild(li);
    });
  }

  function refresh() {
    try { renderTiles(); } catch (e) { /* مش مشكلة */ }
    try { renderToday(); } catch (e) { /* مش مشكلة */ }
    try { renderMeds(); } catch (e) { /* مش مشكلة */ }
    try { renderLog(); } catch (e) { /* مش مشكلة */ }
  }

  function wire() {
    var form = $("hlForm");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var w = $("hlWeight"), s = $("hlSys"), d = $("hlDia"), sl = $("hlSleep"), nt = $("hlNote");
        var made = H.addReading({
          date: H.dateKey(new Date()),
          weight: clean(w ? w.value : ""),
          sys: clean(s ? s.value : ""),
          dia: clean(d ? d.value : ""),
          sleep: clean(sl ? sl.value : ""),
          note: clean(nt ? nt.value : "")
        });
        if (!made) { toast("اكتب رقم واحد على الأقل (وزن أو ضغط أو نوم)."); return; }
        [w, s, d, sl, nt].forEach(function (el) { if (el) el.value = ""; });
        refresh();
        if (window.RafiqOverviewUI) { try { window.RafiqOverviewUI.refresh(); } catch (err) { /* مش مشكلة */ } }
        toast("اتسجل النهاردة.");
      });
    }
    var mform = $("hlMedForm");
    if (mform) {
      mform.addEventListener("submit", function (e) {
        e.preventDefault();
        var nm = $("hlMedName"), dose = $("hlMedDose"), times = $("hlMedTimes");
        var name = clean(nm ? nm.value : "");
        if (!name) { toast("اكتب اسم الدوا الأول."); return; }
        var made = H.addMed({
          name: name,
          dose: clean(dose ? dose.value : ""),
          times: clean(times ? times.value : "").split(/[،,\s]+/).filter(function (x) { return /^\d{1,2}:\d{2}$/.test(x); })
        });
        if (!made) { toast("مش قادر أحفظ الدوا."); return; }
        [nm, dose, times].forEach(function (el) { if (el) el.value = ""; });
        refresh();
        toast("اتضاف في الدوا.");
      });
    }
  }

  window.RafiqHealthUI = { refresh: refresh };

  function boot() {
    try { wire(); } catch (e) { /* مش مشكلة */ }
    try {
      if (localStorage.getItem("rafiq.tab.v1") === "health") refresh();
    } catch (e) { /* مش مشكلة */ }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
