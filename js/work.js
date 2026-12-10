/* رفيق — واجهة قسم «العمل»: تابين (مهام العمل / متابعات)، إضافة بند،
   تغيير الحالة بالضغط (مفتوح ← مستني رد ← خلص)، وملخص فوق.
   من غير أي مقارنة ولا تحذيرات ملوّنة، وكله على الجهاز. */
(function () {
  "use strict";

  var W = window.RafiqWork;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  function toast(t) { if (UI.toast) UI.toast(t); }
  function clean(v) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim(); }

  var state = { tab: "task" };

  function statusChip(st) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "wk-chip" + (st === "done" ? " done" : st === "waiting" ? " waiting" : "");
    b.setAttribute("aria-pressed", st === "done" ? "true" : "false");
    b.textContent = W.statusName(st);
    b.title = "اضغط تغيّر الحالة";
    return b;
  }

  function renderSummary() {
    var box = $("workSummary");
    if (!box) return;
    var s = W.summary(new Date());
    box.textContent = "";
    function cell(label, val) {
      var d = document.createElement("div");
      d.className = "home-stat";
      var l = document.createElement("span");
      l.className = "home-stat-label";
      l.textContent = label;
      var v = document.createElement("span");
      v.className = "home-stat-val";
      v.textContent = num(val);
      d.appendChild(l);
      d.appendChild(v);
      box.appendChild(d);
    }
    cell("مفتوح", s.open);
    cell("مستني رد", s.waiting);
    cell("خلص (٧ أيام)", s.doneWeek);
    var line = $("workLine");
    if (line) {
      var bits = [];
      if (s.soon) bits.push(num(s.soon) + " مستحق خلال ٣ أيام");
      if (s.late) bits.push(num(s.late) + " فات ميعاده");
      line.textContent = s.total ? (bits.length ? bits.join(" · ") : "مفيش حاجة مستعجلة النهاردة.") : "لسه مفيش بنود شغل مسجّلة.";
    }
  }

  function renderList() {
    var box = $("workList");
    if (!box) return;
    var list = W.items(state.tab);
    box.textContent = "";
    var empty = $("workEmpty");
    if (empty) empty.hidden = list.length > 0;
    var today = W.dateKey(new Date());

    list.forEach(function (it) {
      var row = document.createElement("li");
      row.className = "wk-row" + (it.status === "done" ? " done" : "");

      var chip = statusChip(it.status);
      chip.addEventListener("click", function () {
        W.cycle(it.id);
        renderSummary();
        renderList();
      });
      row.appendChild(chip);

      var body = document.createElement("div");
      body.className = "wk-body";
      var txt = document.createElement("span");
      txt.className = "wk-text";
      txt.textContent = it.text;
      body.appendChild(txt);

      var meta = [];
      meta.push(W.kindName(it.kind));
      if (it.who) meta.push(it.who);
      if (it.due) {
        var d = new Date(it.due + "T00:00:00");
        var late = it.status !== "done" && it.due < today;
        meta.push((late ? "فات: " : "ميعاد: ") + new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "short" }).format(d));
      }
      if (meta.length) {
        var m = document.createElement("small");
        m.className = "wk-meta";
        m.textContent = meta.join(" · ");
        body.appendChild(m);
      }
      if (it.ref) {
        var a = document.createElement("a");
        a.className = "wk-ref";
        a.href = it.ref;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = "اللينك المرجعي";
        body.appendChild(a);
      }
      row.appendChild(body);

      var del = document.createElement("button");
      del.type = "button";
      del.className = "task-del";
      del.setAttribute("aria-label", "شيل " + it.text);
      del.textContent = "×";
      del.addEventListener("click", function () {
        var back = W.byId(it.id);
        W.remove(it.id);
        renderSummary();
        renderList();
        if (UI.toast && back) {
          UI.toast("اتشال من العمل.", "رجّعه", function () { W.restore(back); renderSummary(); renderList(); }, 6000);
        }
      });
      row.appendChild(del);

      box.appendChild(row);
    });
  }

  function renderTabs() {
    var box = $("workTabs");
    if (!box) return;
    box.textContent = "";
    [["task", "مهام العمل"], ["follow", "متابعات"]].forEach(function (pair) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "link-btn";
      b.setAttribute("aria-pressed", state.tab === pair[0] ? "true" : "false");
      if (state.tab === pair[0]) b.classList.add("on");
      b.textContent = pair[1];
      b.addEventListener("click", function () {
        state.tab = pair[0];
        var inp = $("workInput");
        if (inp) inp.placeholder = pair[0] === "follow" ? "متابعة جديدة… (مين مستني رد منه)" : "مهمة شغل جديدة…";
        renderTabs();
        renderList();
      });
      box.appendChild(b);
    });
    var kind = $("workKind");
    if (kind) kind.value = state.tab === "follow" ? "follow" : "task";
  }

  function refresh() {
    try { renderSummary(); } catch (e) { /* مش مشكلة */ }
    try { renderTabs(); } catch (e) { /* مش مشكلة */ }
    try { renderList(); } catch (e) { /* مش مشكلة */ }
  }

  function wire() {
    var form = $("workForm");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var inp = $("workInput");
        var who = $("workWho");
        var due = $("workDue");
        var v = clean(inp ? inp.value : "");
        if (!v) { toast("اكتب اسم البند الأول."); return; }
        var made = W.add({
          text: v,
          kind: state.tab === "follow" ? "follow" : "task",
          who: clean(who ? who.value : ""),
          due: due && /^\d{4}-\d{2}-\d{2}$/.test(due.value || "") ? due.value : ""
        });
        if (!made) { toast("مش قادر أحفظ البند."); return; }
        if (inp) inp.value = "";
        if (who) who.value = "";
        if (due) due.value = "";
        refresh();
        if (window.RafiqOverviewUI) { try { window.RafiqOverviewUI.refresh(); } catch (err) { /* مش مشكلة */ } }
        if (window.RafiqMeUI) { try { window.RafiqMeUI.refresh(); } catch (err) { /* مش مشكلة */ } }
        toast("اتضاف في العمل.");
      });
    }
    var meet = $("workMeeting");
    if (meet) {
      meet.addEventListener("click", function () {
        var v = clean(($("workInput") || {}).value);
        var made = W.add({ text: v || "اجتماع شغل", kind: "meeting", who: clean(($("workWho") || {}).value) });
        if (!made) { toast("اكتب اسم الاجتماع الأول."); return; }
        var inp = $("workInput");
        if (inp) inp.value = "";
        refresh();
        toast("اتسجل اجتماع في العمل.");
      });
    }
  }

  window.RafiqWorkUI = { refresh: refresh };

  function boot() {
    try { wire(); } catch (e) { /* مش مشكلة */ }
    try {
      if (localStorage.getItem("rafiq.tab.v1") === "work") refresh();
    } catch (e) { /* مش مشكلة */ }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
