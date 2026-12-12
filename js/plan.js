/* رفيق — واجهة «أهدافي» (المرحلة ١): الجوانب الأربعة + رؤية سطرين لكل جانب + الأدوار كوسم.
   مفيش نسبة إنجاز ولا أرقام ولا لوم. كل حاجة على الجهاز. */
(function () {
  "use strict";

  var P = window.RafiqPlan;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };
  function toast(t) { if (UI.toast) UI.toast(t); }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function renderSides(doc) {
    var host = $("planSides");
    if (!host) return;
    host.textContent = "";
    P.SIDES.forEach(function (s) {
      var card = el("div", "plan-side");
      var head = el("div", "plan-side-head");
      head.appendChild(el("b", "plan-side-name", s.name));
      head.appendChild(el("small", "plan-side-tag", "رؤية اختيارية"));
      card.appendChild(head);
      var ta = document.createElement("textarea");
      ta.className = "plan-vision";
      ta.rows = 2;
      ta.maxLength = 200;
      ta.placeholder = "سطرين: شكل الجانب ده بعد ٣ سنين…";
      ta.value = doc.sides[s.id].vision || "";
      ta.setAttribute("aria-label", "رؤية جانب " + s.name);
      ta.addEventListener("change", function () {
        P.saveVision(s.id, ta.value);
        ta.value = P.read().sides[s.id].vision;
        toast("اتحفظت رؤية «" + s.name + "».");
      });
      card.appendChild(ta);
      host.appendChild(card);
    });
  }

  function renderRoles(doc) {
    var host = $("planRoles");
    if (!host) return;
    host.textContent = "";
    if (!doc.roles.length) {
      host.appendChild(el("p", "hint", "لسه مفيش أدوار. اكتب ٣ لـ٦ أدوار (أب، زوج، ابن، معلم، نفسي) — وسم بس، من غير وزن ولا ترتيب."));
    } else {
      var wrap = el("div", "plan-chips");
      doc.roles.forEach(function (r) {
        var chip = el("span", "plan-chip");
        chip.appendChild(el("span", null, r.name));
        var x = el("button", "plan-chip-x", "✕");
        x.type = "button";
        x.setAttribute("aria-label", "شيل دور " + r.name);
        x.addEventListener("click", function () {
          P.removeRole(r.id);
          render();
          toast("اتشال «" + r.name + "».");
        });
        chip.appendChild(x);
        wrap.appendChild(chip);
      });
      host.appendChild(wrap);
    }
    var form = el("form", "plan-role-form");
    form.autocomplete = "off";
    var input = document.createElement("input");
    input.type = "text";
    input.maxLength = 24;
    input.placeholder = "دور جديد…";
    input.setAttribute("aria-label", "دور جديد");
    var add = el("button", "btn small", "أضف");
    add.type = "submit";
    form.appendChild(input);
    form.appendChild(add);
    if (doc.roles.length >= 6) {
      input.disabled = true;
      add.disabled = true;
      form.appendChild(el("p", "hint", "الحد ٦ أدوار — شيل واحد الأول."));
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var before = P.read().roles.length;
      var d = P.addRole(input.value);
      if (d.roles.length === before) { toast("اكتب اسم دور جديد."); return; }
      input.value = "";
      render();
      toast("اتضاف الدور.");
    });
    host.appendChild(form);
  }

  /* أهدافك الشخصية: بتعيش هنا، والبيانات نفسها في تخزين رفيق القديم من غير أي مسح */
  function renderGoals() {
    var host = $("planGoals");
    var G = window.RafiqGoals;
    if (!host || !G || !G.goals) return;
    host.textContent = "";
    var list = G.goals("me") || [];
    if (!list.length) {
      host.appendChild(el("p", "hint", "لسه مفيش أهداف. اكتب هدف واحد في السطر اللي تحت، وزوّد خطوة أو خطوتين."));
    }
    list.forEach(function (g) {
      var row = el("div", "plan-goal" + (g.done ? " done" : ""));
      row.appendChild(el("b", "plan-goal-title", g.title));
      if (g.steps && g.steps.length) {
        var ul = el("ul", "plan-steps");
        g.steps.forEach(function (st) {
          var li = el("li", "plan-step");
          var cb = document.createElement("input");
          cb.type = "checkbox";
          cb.checked = !!st.done;
          cb.setAttribute("aria-label", st.text);
          cb.addEventListener("change", function () {
            G.toggleStep("me", g.id, st.id);
            render();
            toast(cb.checked ? "الخطوة اتعلّمت." : "الخطوة رجعت مفتوحة.");
          });
          li.appendChild(cb);
          li.appendChild(el("span", null, st.text));
          ul.appendChild(li);
        });
        row.appendChild(ul);
      }
      var addRow = el("form", "plan-step-form");
      var inp = document.createElement("input");
      inp.type = "text";
      inp.maxLength = 120;
      inp.placeholder = "خطوة قادمة…";
      inp.setAttribute("aria-label", "خطوة قادمة للهدف " + g.title);
      var btn = el("button", "link-btn", "أضف خطوة");
      btn.type = "submit";
      addRow.appendChild(inp);
      addRow.appendChild(btn);
      addRow.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!inp.value.trim()) return;
        G.addStep("me", g.id, inp.value);
        render();
        toast("اتضافت الخطوة.");
      });
      row.appendChild(addRow);
      host.appendChild(row);
    });

    var form = el("form", "plan-goal-form");
    form.autocomplete = "off";
    var t = document.createElement("input");
    t.type = "text";
    t.maxLength = 120;
    t.placeholder = "هدف جديد…";
    t.setAttribute("aria-label", "هدف شخصي جديد");
    var b = el("button", "btn small", "أضف هدف");
    b.type = "submit";
    form.appendChild(t);
    form.appendChild(b);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!t.value.trim()) return;
      G.addGoal("me", { title: t.value });
      render();
      toast("اتضاف الهدف.");
    });
    host.appendChild(form);
  }

  function renderLine() {
    var line = $("planLine");
    if (!line || !P.line) return;
    line.textContent = P.line();
  }

  function render() {
    if (!$("planSides")) return;
    var doc = P.read();
    renderSides(doc);
    renderGoals();
    renderRoles(doc);
    renderLine();
  }

  window.RafiqPlanUI = { refresh: render };
  if (document.readyState !== "loading") render();
  else document.addEventListener("DOMContentLoaded", render);
})();
