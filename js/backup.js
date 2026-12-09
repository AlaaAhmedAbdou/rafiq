/* رفيق — واجهة النسخة الشاملة والاسترجاع */
(function () {
  "use strict";

  var B = window.RafiqBackup;
  var S = window.RafiqStore;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  function toast(t, a, fn, ms) { if (UI.toast) UI.toast(t, a, fn, ms); }
  function showSheet(id) { if (UI.showSheet) UI.showSheet(id); }
  function hideSheets() { if (UI.hideSheets) UI.hideSheets(); }

  var pending = null;
  var picked = {};

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function download() {
    var p = B.build();
    S.download(p, B.fileName());
    toast("نزلت النسخة الشاملة — فيها كل حاجة.");
  }
  function share() {
    var p = B.build();
    S.shareOrDownload(p, B.fileName(), "رفيق — نسخة شاملة").then(function (how) {
      if (how === "downloaded") toast("المشاركة مش متاحة هنا، نزّلناها لك ملف.");
    });
  }

  function onFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = B.parse(String(reader.result || ""));
      if (!parsed.ok) { toast(parsed.error); return; }
      pending = parsed.payload;
      picked = {};
      renderPreview(file.name, parsed.payload);
      showSheet("sheetBackup");
    };
    reader.onerror = function () { toast("مش قادر أقرأ الملف."); };
    reader.readAsText(file);
  }

  function renderPreview(name, payload) {
    var body = $("backupBody");
    if (!body) return;
    body.textContent = "";
    var pv = B.preview(payload);
    body.appendChild(el("p", "hint", "الملف: " + name));
    if (pv.exportedAt) {
      var d = new Date(pv.exportedAt);
      body.appendChild(el("p", "hint", "اتعمل في " + num(d.getDate()) + "/" + num(d.getMonth() + 1) + "/" + num(d.getFullYear())));
    }
    body.appendChild(el("p", "hint", "الاسترجاع بيضيف الناقص بس. أي حاجة عندك هتفضل زي ما هي، ومفيش أي مسح."));
    if (pv.kidsInFile && pv.kidsInFile > pv.kidsHere) {
      body.appendChild(el("p", "hint", "الملف فيه " + num(pv.kidsInFile) + " ولد وعندك " + num(pv.kidsHere) + "، فالزيادة هتتضاف كمساحة جديدة."));
    }

    var list = el("ul", "bk-list");
    pv.rows.forEach(function (r) {
      var li = el("li", "bk-row");
      var lab = el("label", "check-row");
      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = true;
      cb.dataset.bkSection = r.id;
      picked[r.id] = true;
      lab.appendChild(cb);
      var wrap = el("span", "bk-info");
      wrap.appendChild(el("b", null, r.name));
      wrap.appendChild(el("small", null, r.bits));
      lab.appendChild(wrap);
      li.appendChild(lab);
      list.appendChild(li);
    });
    body.appendChild(list);

    var setWrap = el("label", "check-row");
    var setCb = document.createElement("input");
    setCb.type = "checkbox";
    setCb.id = "bkSettings";
    setWrap.appendChild(setCb);
    setWrap.appendChild(el("span", null, "رجّع الإعدادات كمان (المواقيت والتنبيهات)"));
    body.appendChild(setWrap);
    body.appendChild(el("p", "hint", "من غير ما تعلّم هنا، الإعدادات عندك مش هتتغير."));

    var row = el("div", "two");
    var yes = el("button", "btn primary", "استرجع المختار");
    yes.type = "button";
    yes.id = "btnBkApply";
    row.appendChild(yes);
    var no = el("button", "btn", "إلغاء");
    no.type = "button";
    no.id = "btnBkCancel";
    row.appendChild(no);
    body.appendChild(row);
  }

  function applyPicked() {
    if (!pending) return;
    var sections = Object.keys(picked).filter(function (k) { return picked[k]; });
    if (!sections.length) { toast("اختار حاجة واحدة على الأقل."); return; }
    var withSettings = !!($("bkSettings") && $("bkSettings").checked);
    var res = B.apply(pending, { sections: sections, settings: withSettings });
    pending = null;
    hideSheets();
    if (window.RafiqAppRefresh) window.RafiqAppRefresh();
    if (window.RafiqKidsUI && window.RafiqKidsUI.refreshKid) window.RafiqKidsUI.refreshKid();
    var text = res.done.length ? "اتضاف: " + res.done.join(" · ") : "مفيش حاجة اتضافت.";
    toast(text, null, null, 6000);
  }

  function wire() {
    if ($("btnBackupAll")) $("btnBackupAll").addEventListener("click", download);
    if ($("btnBackupShare")) $("btnBackupShare").addEventListener("click", share);
    if ($("btnBackupRestore")) $("btnBackupRestore").addEventListener("click", function () { if ($("backupFileInput")) $("backupFileInput").click(); });
    if ($("backupFileInput")) {
      $("backupFileInput").addEventListener("change", function (e) {
        var f = e.target.files && e.target.files[0];
        e.target.value = "";
        onFile(f);
      });
    }
    if ($("backupBody")) {
      $("backupBody").addEventListener("change", function (e) {
        var t = e.target;
        if (t.dataset && t.dataset.bkSection) picked[t.dataset.bkSection] = !!t.checked;
      });
      $("backupBody").addEventListener("click", function (e) {
        var b = e.target.closest("button");
        if (!b) return;
        if (b.id === "btnBkApply") { applyPicked(); return; }
        if (b.id === "btnBkCancel") { pending = null; hideSheets(); return; }
      });
    }
  }

  wire();
  window.RafiqBackupUI = { download: download, share: share, openRestore: function () { if ($("backupFileInput")) $("backupFileInput").click(); } };
})();
