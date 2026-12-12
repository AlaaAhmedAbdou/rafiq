/* رفيق — واجهة إعدادات العرض والراحة + دليل الاستخدام */
(function () {
  "use strict";

  var A = window.RafiqA11y;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };
  function toast(t, a, fn) { if (UI.toast) UI.toast(t, a, fn); }
  function showSheet(id) { if (UI.showSheet) UI.showSheet(id); }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function renderSettings() {
    var host = $("setA11yBody");
    if (!host) return;
    var st = A.settings();
    host.textContent = "";

    var sizeWrap = el("div", "a11y-sizes");
    A.SIZES.forEach(function (s) {
      var b = el("button", "a11y-size" + (st.size === s.id ? " on" : ""), s.name);
      b.type = "button";
      b.dataset.a11ySize = s.id;
      b.setAttribute("aria-pressed", st.size === s.id ? "true" : "false");
      sizeWrap.appendChild(b);
    });
    host.appendChild(sizeWrap);

    var calm = el("label", "check-row");
    var cbCalm = document.createElement("input");
    cbCalm.type = "checkbox";
    cbCalm.id = "a11yCalm";
    cbCalm.checked = !!st.calm;
    calm.appendChild(cbCalm);
    calm.appendChild(el("span", null, "حركة أقل (الانتقالات تتقفل)"));
    host.appendChild(calm);

    var con = el("label", "check-row");
    var cbCon = document.createElement("input");
    cbCon.type = "checkbox";
    cbCon.id = "a11yContrast";
    cbCon.checked = !!st.contrast;
    con.appendChild(cbCon);
    con.appendChild(el("span", null, "تباين أعلى (خط وحدود أوضح)"));
    host.appendChild(con);

    var foot = el("div", "two a11y-foot");
    var guide = el("button", "btn", "إزاي تستخدم رفيق");
    guide.type = "button";
    guide.id = "btnGuide";
    foot.appendChild(guide);
    var reset = el("button", "btn", "رجّع الافتراضي");
    reset.type = "button";
    reset.id = "btnA11yReset";
    foot.appendChild(reset);
    host.appendChild(foot);
  }

  /* ---------- دليل الاستخدام ---------- */
  var GUIDE = [
    ["اليومي", "مواقيت الصلاة والعداد، سكور اليوم، تاسكاتك، مزاجك، وشريط اللي مستني من التنبيهات."],
    ["الأولاد", "كل ولد في مساحة لوحده: مهامه ونقاطه ومصروفه وتقييمه، وكروت السمات والعادات والسجل والملاحظات والأهداف."],
    ["السمات والمواضيع", "سمات حسب سن الولد، وكل سمة فيها علامات التحقق وإزاي تزرعها وموقف تستغله، مع أفكار عامة."],
    ["العادات", "حلقة اليوم وعلامات كل عادة، أهداف الشهر، والسلسلة. الأسبوع بيبدأ السبت."],
    ["التقويم", "مواعيدك وحصص الأولاد، وتنبيه قبل الحصة بوقت تحدده."],
    ["العربية", "بيانات العربية ومصاريفها ومواعيد الرخصة والتأمين والصيانة، ومتوسط الاستهلاك."],
    ["الأهل", "قايمة القرايب، سجل الزيارة والمكالمة، وتذكير صلة الرحم والمناسبات."],
    ["البيت", "الفواتير، وميزانية الشهر بقسمي الدخل والصرف مع المخطط والمحقق والفرق والرسمة الشهرية."],
    ["البيانات", "كل جزء ينزل لوحده، وفيه نسخة شاملة بملف واحد ترجّعها في أي وقت. الاسترجاع بيضيف بس."],
    ["الإعدادات", "بداية اليوم، المدينة وطريقة حساب المواقيت، المظهر، التنبيهات، وحجم الخط والراحة."]
  ];

  function renderGuide() {
    var body = $("guideBody");
    if (!body) return;
    body.textContent = "";
    body.appendChild(el("p", "hint", "كل قسم في سطرين. مفيش أي حاجة بتطلع من التليفون، وكل البيانات على الجهاز."));
    var ul = el("ul", "guide-list");
    GUIDE.forEach(function (row) {
      var li = el("li", "guide-row");
      li.appendChild(el("b", null, row[0]));
      li.appendChild(el("small", null, row[1]));
      ul.appendChild(li);
    });
    body.appendChild(ul);
    var dl = el("a", "btn small guide-dl", "افتح دليل رفيق الكامل");
    dl.href = "docs/rafiq-guide.html";
    dl.target = "_blank";
    dl.rel = "noopener";
    body.appendChild(dl);
    body.appendChild(el("p", "hint", "لو حابب تكبّر الخط: الإعدادات ← العرض والراحة ← كبير أو أكبر."));
  }

  function applyAll(st) {
    A.apply(st);
  }

  function wire() {
    if ($("setA11yBody")) {
      $("setA11yBody").addEventListener("click", function (e) {
        var b = e.target.closest("button");
        if (!b) return;
        if (b.dataset.a11ySize) {
          var st = A.save({ size: b.dataset.a11ySize });
          applyAll(st);
          renderSettings();
          toast("حجم الخط: " + A.sizeById(st.size).name);
          return;
        }
        if (b.id === "btnGuide") { renderGuide(); showSheet("sheetGuide"); return; }
        if (b.id === "btnA11yReset") {
          var d = A.restoreDefaults();
          applyAll(d);
          renderSettings();
          toast("رجعت إعدادات العرض الافتراضية.");
          return;
        }
      });
      $("setA11yBody").addEventListener("change", function (e) {
        var t = e.target;
        if (t.id === "a11yCalm") {
          var st = A.save({ calm: !!t.checked });
          applyAll(st);
          toast(st.calm ? "الحركة اتقفلت." : "الحركة رجعت.");
          return;
        }
        if (t.id === "a11yContrast") {
          var sc = A.save({ contrast: !!t.checked });
          applyAll(sc);
          toast(sc.contrast ? "التباين زاد." : "التباين رجع عادي.");
          return;
        }
      });
    }
  }

  wire();
  if (document.readyState !== "loading") renderSettings();
  else document.addEventListener("DOMContentLoaded", renderSettings);

  window.RafiqA11yUI = { refresh: renderSettings, openGuide: function () { renderGuide(); showSheet("sheetGuide"); } };
})();
