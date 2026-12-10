/* رفيق — القفل الاختياري: رقم سري لأقسام معيّنة، ومقفول افتراضيًا.
   ده ستارة على الجهاز مش خزنة: الرقم بيتخزن بصمة مش الرقم نفسه،
   وكل حاجة على الجهاز، ومفيش أي إرسال لأي مكان. */
(function () {
  "use strict";

  var KEY = "rafiq.lock.v1";
  var VERSION = 1;
  var ALL = ["home", "me", "kids", "traits", "family", "car", "cal", "habits"];
  var NAMES = {
    home: "البيت والفلوس", me: "مساحتي واليوميات", kids: "الأولاد", traits: "السمات",
    family: "الأهل", car: "العربية", cal: "التقويم", habits: "العادات"
  };

  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  function $(id) { return document.getElementById(id); }
  function toast(t) { if (window.RafiqUI && window.RafiqUI.toast) window.RafiqUI.toast(t); }

  /* بصمة بسيطة (مش تشفير) — كافية لستارة محلية */
  function hash(text) {
    var h = 2166136261;
    var s = "rafiq-lock:" + String(text);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + "-" + (s.length % 97);
  }
  function digits(v) { return String(v == null ? "" : v).replace(/\D/g, "").slice(0, 6); }

  function read() {
    var doc = null;
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) doc = JSON.parse(raw);
    } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object") doc = {};
    return {
      version: VERSION,
      enabled: doc.enabled === true && !!doc.hash,
      hash: typeof doc.hash === "string" ? doc.hash : "",
      sections: Array.isArray(doc.sections) ? doc.sections.filter(function (s) { return ALL.indexOf(s) >= 0; }) : [],
      lastBackupAt: typeof doc.lastBackupAt === "string" ? doc.lastBackupAt : ""
    };
  }
  function write(doc) {
    doc.version = VERSION;
    try { localStorage.setItem(KEY, JSON.stringify(doc)); return true; } catch (e) { return false; }
  }

  var unlockedThisRun = false;

  function isEnabled() { return read().enabled; }
  function sections() { return read().sections; }
  function setSections(list) {
    var doc = read();
    doc.sections = (Array.isArray(list) ? list : []).filter(function (s) { return ALL.indexOf(s) >= 0; });
    write(doc);
    return doc.sections;
  }
  function setPin(pin) {
    var p = digits(pin);
    if (p.length < 4) return false;
    var doc = read();
    doc.hash = hash(p);
    write(doc);
    return true;
  }
  function checkPin(pin) {
    var doc = read();
    if (!doc.hash) return false;
    return hash(digits(pin)) === doc.hash;
  }
  function enable() {
    var doc = read();
    if (!doc.hash) return false;
    doc.enabled = true;
    write(doc);
    unlockedThisRun = false;
    return true;
  }
  function disable() {
    var doc = read();
    doc.enabled = false;
    write(doc);
    unlockedThisRun = true;
    return true;
  }
  function needsPin(section) {
    var doc = read();
    if (!doc.enabled) return false;
    if (unlockedThisRun) return false;
    return doc.sections.indexOf(section) >= 0;
  }
  function unlock(pin) {
    if (!checkPin(pin)) return false;
    unlockedThisRun = true;
    return true;
  }
  function unlockNow() { unlockedThisRun = true; }
  function lockNow() { unlockedThisRun = false; }

  /* ---------- النسخة الاحتياطية: آخر مرة + التنبيه ---------- */
  function markBackup() {
    var doc = read();
    doc.lastBackupAt = new Date().toISOString();
    write(doc);
  }
  function daysSinceBackup() {
    var doc = read();
    if (!doc.lastBackupAt) return null;
    var t = new Date(doc.lastBackupAt).getTime();
    if (!isFinite(t)) return null;
    return Math.floor((Date.now() - t) / 86400000);
  }

  /* ---------- شاشة الرقم السري ---------- */
  var pending = null;

  function askPin(then) {
    pending = then || null;
    var inp = $("lockPin");
    var err = $("lockErr");
    if (err) { err.hidden = true; err.textContent = ""; }
    if (inp) inp.value = "";
    if (window.RafiqUI && window.RafiqUI.showSheet) window.RafiqUI.showSheet("sheetLock");
    setTimeout(function () { try { if (inp) inp.focus(); } catch (e) { /* مش مشكلة */ } }, 260);
  }

  function wirePin() {
    var form = $("lockForm");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var inp = $("lockPin");
      var err = $("lockErr");
      var v = digits(inp ? inp.value : "");
      if (v.length < 4) {
        if (err) { err.hidden = false; err.textContent = "الرقم ٤ أرقام على الأقل."; }
        return;
      }
      if (!unlock(v)) {
        if (err) { err.hidden = false; err.textContent = "الرقم مش صح. جرّب تاني."; }
        if (inp) { inp.value = ""; inp.focus(); }
        return;
      }
      if (window.RafiqUI && window.RafiqUI.hideSheets) window.RafiqUI.hideSheets();
      var fn = pending;
      pending = null;
      if (fn) fn();
    });
    var cancel = $("lockCancel");
    if (cancel) cancel.addEventListener("click", function () {
      pending = null;
      if (window.RafiqUI && window.RafiqUI.hideSheets) window.RafiqUI.hideSheets();
    });
  }

  /* ---------- إعدادات القفل ---------- */
  function renderSettings() {
    var box = $("lockSections");
    if (!box) return;
    var doc = read();
    box.textContent = "";
    ALL.forEach(function (id) {
      var lab = document.createElement("label");
      lab.className = "check-row";
      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.value = id;
      cb.checked = doc.sections.indexOf(id) >= 0;
      cb.addEventListener("change", function () {
        var list = [];
        Array.prototype.forEach.call(box.querySelectorAll("input[type=checkbox]"), function (x) {
          if (x.checked) list.push(x.value);
        });
        setSections(list);
      });
      lab.appendChild(cb);
      var sp = document.createElement("span");
      sp.textContent = NAMES[id] || id;
      lab.appendChild(sp);
      box.appendChild(lab);
    });

    var en = $("lockEnabled");
    if (en) en.checked = doc.enabled;
    var note = $("lockNote");
    if (note) {
      note.textContent = doc.enabled
        ? (doc.sections.length ? "القفل شغال على " + num(doc.sections.length) + " قسم. بيتفتح بالرقم مرة واحدة في كل فتحة للتطبيق." : "القفل شغال، بس مفيش قسم متحدد — اختار الأقسام اللي تتقفل.")
        : "القفل مقفول. لما تفعّله، الأقسام اللي تختارها بتطلب رقم سري.";
    }
  }

  function wireSettings() {
    var en = $("lockEnabled");
    if (en) en.addEventListener("change", function () {
      if (en.checked) {
        var doc = read();
        if (!doc.hash) {
          en.checked = false;
          toast("اكتب رقم سري الأول واحفظه، وبعدها فعّل القفل.");
          var pin = $("lockNewPin");
          if (pin) pin.focus();
          return;
        }
        if (!doc.sections.length) {
          en.checked = false;
          toast("اختار قسم واحد على الأقل يتقفل.");
          return;
        }
        enable();
        toast("القفل اتفعّل.");
      } else {
        var p = $("lockNewPin");
        if (p) p.value = "";
        disable();
        toast("القفل اتقفل.");
      }
      renderSettings();
    });

    var save = $("lockSavePin");
    if (save) save.addEventListener("click", function () {
      var inp = $("lockNewPin");
      var v = digits(inp ? inp.value : "");
      if (v.length < 4) { toast("الرقم ٤ أرقام على الأقل."); return; }
      if (!setPin(v)) { toast("مش قادر أحفظ الرقم."); return; }
      if (inp) inp.value = "";
      toast("الرقم اتسجّل.");
      renderSettings();
    });
  }

  /* ---------- تنبيه النسخة الاحتياطية ---------- */
  function reminderLine() {
    var d = daysSinceBackup();
    if (d === null) return null;
    if (d < 7) return null;
    return d;
  }

  window.RafiqLock = {
    ALL: ALL, NAMES: NAMES,
    read: read, isEnabled: isEnabled, sections: sections, setSections: setSections,
    setPin: setPin, checkPin: checkPin, enable: enable, disable: disable,
    needsPin: needsPin, unlock: unlock, unlockNow: unlockNow, lockNow: lockNow,
    markBackup: markBackup, daysSinceBackup: daysSinceBackup, reminderLine: reminderLine,
    askPin: askPin, renderSettings: renderSettings
  };

  function boot() {
    try { wirePin(); } catch (e) { /* مش مشكلة */ }
    try { wireSettings(); } catch (e) { /* مش مشكلة */ }
    try { renderSettings(); } catch (e) { /* مش مشكلة */ }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
