/* رفيق — اختيار البيانات قبل أي إرسال أو تصدير.
   شاشة تشييك على الأقسام، بتتحفظ آخر اختيار على الجهاز، ومفيش أي إرسال تلقائي. */
(function (root) {
  "use strict";

  var KEY = "rafiq.share.scope.v1";
  var AR = new Intl.NumberFormat("ar-EG");
  function n(v) { return AR.format(v); }

  var SECTIONS = [
    { id: "tasks", name: "مهام" },
    { id: "points", name: "نقاط" },
    { id: "habits", name: "عادات" },
    { id: "health", name: "صحة" },
    { id: "wallet", name: "محفظة" },
    { id: "promises", name: "وعود" },
    { id: "notes", name: "ملاحظات" },
    { id: "drawings", name: "رسم" },
    { id: "family", name: "أهل" },
    { id: "home", name: "بيت" },
    { id: "car", name: "عربية" },
    { id: "learning", name: "تعلّم" }
  ];

  function readAll() {
    try {
      var raw = localStorage.getItem(KEY);
      var doc = raw ? JSON.parse(raw) : null;
      return doc && typeof doc === "object" ? doc : {};
    } catch (e) { return {}; }
  }
  function writeAll(doc) {
    try { localStorage.setItem(KEY, JSON.stringify(doc)); } catch (e) { /* مش مشكلة */ }
  }

  /* الافتراضي: بيانات الولد اللي انت واقف عليه بس (مهامه ونقاطه وعاداته) */
  function defaultsFor(kind, kidId) {
    var out = {};
    SECTIONS.forEach(function (s) { out[s.id] = false; });
    if (kind === "kid") {
      out.tasks = true;
      out.points = true;
      out.habits = true;
    } else {
      out.tasks = true;
      out.notes = true;
      out.points = true;
      out.habits = true;
    }
    return out;
  }

  function keyOf(kind, kidId) { return kind + "|" + String(kidId || "me"); }

  function get(kind, kidId) {
    var all = readAll();
    var saved = all[keyOf(kind, kidId)];
    var base = defaultsFor(kind, kidId);
    if (!saved || typeof saved !== "object") return base;
    SECTIONS.forEach(function (s) {
      if (typeof saved[s.id] === "boolean") base[s.id] = saved[s.id];
    });
    return base;
  }

  function save(kind, kidId, sel) {
    var all = readAll();
    var clean = {};
    SECTIONS.forEach(function (s) { clean[s.id] = !!(sel && sel[s.id]); });
    all[keyOf(kind, kidId)] = clean;
    writeAll(all);
    return clean;
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /* شاشة الاختيار: بترجّع الاختيار في onDone، أو null لو اتلغى */
  function open(opts) {
    var kind = (opts && opts.kind) || "kid";
    var kidId = opts && opts.kidId;
    var title = (opts && opts.title) || "إيه اللي هيتبعت؟";
    var note = (opts && opts.note) || "اللي مش متعلّم عليه مش هيتحط في النص ولا في الملف خالص.";
    var onDone = opts && opts.onDone;
    var sel = get(kind, kidId);

    var old = document.getElementById("shareScopeSheet");
    if (old) old.remove();

    var wrap = el("div", "ss-wrap");
    wrap.id = "shareScopeSheet";
    var sheet = el("section", "ss-sheet");
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", title);

    var head = el("div", "ss-head");
    head.appendChild(el("b", null, title));
    var x = el("button", "ss-x", "✕");
    x.type = "button";
    x.setAttribute("aria-label", "إلغاء");
    head.appendChild(x);
    sheet.appendChild(head);
    sheet.appendChild(el("p", "ss-note", note));

    var grid = el("div", "ss-grid");
    var boxes = {};
    SECTIONS.forEach(function (s) {
      var lab = el("label", "ss-item");
      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = !!sel[s.id];
      cb.setAttribute("aria-label", s.name);
      boxes[s.id] = cb;
      lab.appendChild(cb);
      lab.appendChild(el("span", null, s.name));
      grid.appendChild(lab);
    });
    sheet.appendChild(grid);

    var acts = el("div", "ss-acts");
    var go = el("button", "btn primary", (opts && opts.confirmLabel) || "كمّل");
    go.type = "button";
    var cancel = el("button", "btn", "إلغاء");
    cancel.type = "button";
    acts.appendChild(go);
    acts.appendChild(cancel);
    sheet.appendChild(acts);
    wrap.appendChild(sheet);

    function close() {
      if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap);
      document.removeEventListener("keydown", onKey);
    }
    function onKey(e) { if (e.key === "Escape") { close(); if (onDone) onDone(null); } }

    x.addEventListener("click", function () { close(); if (onDone) onDone(null); });
    cancel.addEventListener("click", function () { close(); if (onDone) onDone(null); });
    go.addEventListener("click", function () {
      var picked = {};
      SECTIONS.forEach(function (s) { picked[s.id] = !!boxes[s.id].checked; });
      save(kind, kidId, picked);
      close();
      if (onDone) onDone(picked);
    });
    wrap.addEventListener("click", function (e) {
      if (e.target === wrap) { close(); if (onDone) onDone(null); }
    });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(wrap);
    return wrap;
  }

  var api = { SECTIONS: SECTIONS, get: get, save: save, open: open, defaultsFor: defaultsFor };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqShareScope = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
