/* رفيق — تقرير الولد الجاهز للمشاركة.
   بيجهّز نص قصير (مهامه، نقاطه، عاداته، الأسبوع) وبيخلي الأب يبعته بنفسه
   على واتساب أو ينسخه. مفيش أي إرسال تلقائي ومفيش سيرفر ولا رفع. */
(function (root) {
  "use strict";

  var AR = new Intl.NumberFormat("ar-EG");
  function n(v) { return AR.format(v); }
  var ARD = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long" });

  function K() { return root.RafiqKids; }
  function HB() { return root.RafiqHabits; }
  function P() { return root.RafiqPoints; }

  function kidName(id) {
    try {
      var list = K() && K().listKids ? (K().listKids() || []) : [];
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].name || "";
    } catch (e) { /* مش مشكلة */ }
    return "";
  }

  /* نص التقرير: أرقامه هو بس، من غير مقارنة ولا ترتيب ولا كلام عن غيره */
  function build(kidId, now) {
    var when = now instanceof Date ? now : new Date();
    var name = kidName(kidId);
    var lines = [];
    lines.push("تقرير " + (name ? name : "الولد") + " — " + ARD.format(when));

    try {
      var s = K() && K().todaySummary ? K().todaySummary(kidId) : null;
      if (s) lines.push("مهام النهاردة: خلّص " + n(s.done || 0) + " من " + n(s.daily || 0));
    } catch (e) { /* مش مشكلة */ }

    try {
      var pts = K() && K().points ? K().points(kidId) : null;
      if (pts && typeof pts.total === "number") lines.push("نقاطه: " + n(pts.total));
    } catch (e) { /* مش مشكلة */ }

    try {
      var hb = HB();
      if (hb && hb.weekScore) {
        var w = hb.weekScore(kidId, when);
        if (w) {
          lines.push("العادات: " + n(w.done || 0) + " علامة في الأسبوع" + (w.days ? " · " + n(w.days) + " يوم فيها علامات" : ""));
        }
      }
    } catch (e) { /* مش مشكلة */ }

    try {
      var P2 = P();
      if (P2 && P2.balance) {
        var b = P2.balance(kidId);
        var bits = [];
        if (b.pending) bits.push(n(b.pending) + " نقطة مستنية موافقة");
        if (b.pendingClaims) bits.push(n(b.pendingClaims) + " طلب مكافأة");
        if (bits.length) lines.push("مستني منك: " + bits.join(" · "));
      }
    } catch (e) { /* مش مشكلة */ }

    try {
      var list = K() && K().listKids ? (K().listKids() || []) : [];
      var mine = null;
      for (var i = 0; i < list.length; i++) if (list[i].id === kidId) mine = list[i];
      if (mine && Array.isArray(mine.tasks)) {
        var open = mine.tasks.filter(function (t) { return !t.done; });
        if (open.length) {
          lines.push("فاضل له: " + open.slice(0, 5).map(function (t) { return t.text; }).join(" · "));
        }
      }
    } catch (e) { /* مش مشكلة */ }

    if (lines.length === 1) lines.push("لسه مفيش حاجة متسجّلة النهاردة.");
    lines.push("");
    lines.push("من رفيق — كل الأرقام من اللي اتسجل على التليفون.");
    return lines.join("\n");
  }

  function whatsappUrl(text) {
    return "https://wa.me/?text=" + encodeURIComponent(text);
  }

  /* فتح شيت التقرير: نص جاهز + زرار واتساب + زرار نسخ */
  function open(kidId) {
    var text = build(kidId);
    var box = document.getElementById("kidReportText");
    var wa = document.getElementById("kidReportWa");
    var copy = document.getElementById("kidReportCopy");
    var title = document.getElementById("kidReportTitle");
    var name = kidName(kidId);
    if (title) title.textContent = name ? "تقرير " + name : "تقرير";
    if (box) box.value = text;
    if (wa) wa.href = whatsappUrl(text);
    if (copy && !copy.dataset.wired) {
      copy.dataset.wired = "1";
      copy.addEventListener("click", function () {
        var t = (document.getElementById("kidReportText") || {}).value || "";
        function ok() { if (root.RafiqUI && root.RafiqUI.toast) root.RafiqUI.toast("اتنسخ. الصقه فين ما تحب."); }
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(t).then(ok, fallback);
            return;
          }
        } catch (e) { /* مش مشكلة */ }
        fallback();
        function fallback() {
          var el = document.getElementById("kidReportText");
          if (!el) return;
          el.removeAttribute("readonly");
          el.select();
          try { document.execCommand("copy"); ok(); } catch (e) { /* مش مشكلة */ }
          el.setAttribute("readonly", "readonly");
        }
      });
    }
    if (root.RafiqUI && root.RafiqUI.showSheet) root.RafiqUI.showSheet("sheetKidReport");
  }

  var api = { build: build, whatsappUrl: whatsappUrl, kidName: kidName, open: open };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqKidReport = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
