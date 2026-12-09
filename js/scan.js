/* رفيق — واجهة السكانر: تصوير صفحة، كشف حدود الورقة، تصحيح منظور، تحسين، واختيار القسم.
   كله على الجهاز. الصور بتتحفظ في أرشيف كل قسم. */
(function (root) {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var S = function () { return root.RafiqScan || null; };
  var C = function () { return root.RafiqScanCore || null; };
  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function toast(t, l, f) { if (root.RafiqUI && root.RafiqUI.toast) root.RafiqUI.toast(t, l, f); }
  function showSheet(id) { if (root.RafiqUI && root.RafiqUI.showSheet) root.RafiqUI.showSheet(id); }
  function hideSheets() { if (root.RafiqUI && root.RafiqUI.hideSheets) root.RafiqUI.hideSheets(); }

  var MODES = [
    { id: "color", name: "ملون" },
    { id: "bw", name: "أبيض وأسود" },
    { id: "enhanced", name: "محسّن" }
  ];
  var st = {
    src: null,        /* {canvas, width, height} */
    srcData: null,    /* ImageData للصورة الأصلية */
    quad: null,       /* 4 نقاط */
    auto: true,
    mode: "color",
    section: "me",
    marked: false,
    busy: false,
    filter: "all"
  };

  function ctxOf(cv) { return cv.getContext("2d"); }

  /* ---------- أدوات ---------- */
  function setStatus(msg) {
    var el = $("scanStatus");
    if (el) el.textContent = msg || "";
  }
  function setBusy(on, msg) {
    st.busy = !!on;
    var b = $("scanSave");
    if (b) b.disabled = !!on;
    setStatus(msg || "");
  }

  function drawSourcePreview() {
    var cv = $("scanEdit");
    if (!cv || !st.src) return;
    var box = $("scanEditWrap");
    var maxW = box ? box.clientWidth : 340;
    if (!maxW) maxW = 340;
    var s = Math.min(1, maxW / st.src.width);
    cv.width = Math.round(st.src.width * s);
    cv.height = Math.round(st.src.height * s);
    ctxOf(cv).drawImage(st.src.canvas, 0, 0, cv.width, cv.height);
    positionHandles();
  }

  function positionHandles() {
    var cv = $("scanEdit"), box = $("scanEditWrap");
    if (!cv || !box || !st.quad) return;
    var sx = cv.width / st.src.width, sy = cv.height / st.src.height;
    var rect = cv.getBoundingClientRect(), hostRect = box.getBoundingClientRect();
    var ox = rect.left - hostRect.left, oy = rect.top - hostRect.top;
    var hs = box.querySelectorAll(".scan-handle");
    for (var i = 0; i < hs.length && i < 4; i++) {
      hs[i].style.left = (ox + st.quad[i].x * sx) + "px";
      hs[i].style.top = (oy + st.quad[i].y * sy) + "px";
    }
    var ol = box.querySelector(".scan-quad");
    if (ol && cv.width) {
      var pts = st.quad.map(function (p) { return (ox + p.x * sx) + "," + (oy + p.y * sy); }).join(" ");
      ol.setAttribute("points", pts);
    }
  }

  function renderResult() {
    if (!st.src) return;
    var quad = st.quad || [{ x: 0, y: 0 }, { x: st.src.width - 1, y: 0 }, { x: st.src.width - 1, y: st.src.height - 1 }, { x: 0, y: st.src.height - 1 }];
    var outW, outH;
    var dw = Math.abs(quad[1].x - quad[0].x) + Math.abs(quad[2].x - quad[3].x);
    var dh = Math.abs(quad[3].y - quad[0].y) + Math.abs(quad[2].y - quad[1].y);
    var ratio = Math.max(0.2, (dw / 2) / Math.max(1, dh / 2));
    var targetW = 1240;
    outW = targetW;
    outH = Math.round(targetW / ratio);
    if (outH > 1750) { outH = 1750; outW = Math.round(1750 * ratio); }
    var warped = C().warp(st.srcData, quad, outW, outH);
    if (!warped) { setStatus("مقدرتش أعدّل الصورة، جرّب صورة تانية."); return; }
    var enh = C().enhance(warped, st.mode);
    var cv = $("scanOut");
    cv.width = enh.width; cv.height = enh.height;
    var cx = ctxOf(cv);
    var img = cx.createImageData(enh.width, enh.height);
    img.data.set(enh.data);
    cx.putImageData(img, 0, 0);
    $("scanEmpty").hidden = true;
    $("scanResultWrap").hidden = false;
    $("scanSave").disabled = st.busy;
  }

  function runHash() {
    var chip = $("scanMark");
    if (!chip) return;
    chip.hidden = true;
    try {
      var r = C().hashSignal(st.srcData);
      if (r && r.found) {
        st.marked = true;
        chip.hidden = false;
        chip.textContent = "لقيت العلامة #";
      } else {
        st.marked = false;
      }
    } catch (e) { st.marked = false; }
  }

  function handleFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type || "")) { toast("اختار صورة من الكاميرا أو الجهاز."); return; }
    setBusy(true, "بجهّز الصورة…");
    var url = URL.createObjectURL(file);
    var im = new Image();
    im.onload = function () {
      var maxSide = 1600;
      var s = Math.min(1, maxSide / Math.max(im.naturalWidth, im.naturalHeight));
      var cv = document.createElement("canvas");
      cv.width = Math.round(im.naturalWidth * s);
      cv.height = Math.round(im.naturalHeight * s);
      ctxOf(cv).drawImage(im, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      st.src = { canvas: cv, width: cv.width, height: cv.height };
      st.srcData = ctxOf(cv).getImageData(0, 0, cv.width, cv.height);
      var q = null;
      try { if (C().houghQuad) q = C().houghQuad(st.srcData, 480); } catch (e) { q = null; }
      if (!q) { try { q = C().largestBrightQuad(st.srcData); } catch (e) { q = null; } }
      if (q) { st.quad = q; st.auto = true; }
      else {
        st.quad = [{ x: cv.width * 0.06, y: cv.height * 0.06 }, { x: cv.width * 0.94, y: cv.height * 0.06 },
                   { x: cv.width * 0.94, y: cv.height * 0.94 }, { x: cv.width * 0.06, y: cv.height * 0.94 }];
        st.auto = false;
      }
      var editBox = document.querySelector(".scan-edit-box");
      if (editBox) editBox.open = !st.auto;
      var autoNote = $("scanAutoNote");
      if (autoNote) autoNote.textContent = st.auto ? "لقيت حدود الورقة تلقائي. تقدر تعدّلها." : "معرفتش أحدد حدود الورقة. اسحب الأركان بنفسك.";
      setBusy(false, "");
      $("scanPick").hidden = true;
      $("scanStage").hidden = false;
      drawSourcePreview();
      renderResult();
      runHash();
      if (root.RafiqScanCore) setStatus("");
    };
    im.onerror = function () { setBusy(false, ""); toast("الصورة مش مقروءة."); };
    im.src = url;
  }

  /* ---------- سحب الأركان ---------- */
  function wireHandles() {
    var box = $("scanEditWrap");
    if (!box) return;
    var hs = box.querySelectorAll(".scan-handle");
    Array.prototype.forEach.call(hs, function (h, idx) {
      h.addEventListener("pointerdown", function (ev) {
        ev.preventDefault();
        h.setPointerCapture(ev.pointerId);
        var cv = $("scanEdit");
        var rect = cv.getBoundingClientRect();
        var sx = st.src.width / cv.width, sy = st.src.height / cv.height;
        function move(e) {
          var x = (e.clientX - rect.left) * sx, y = (e.clientY - rect.top) * sy;
          x = Math.max(0, Math.min(st.src.width - 1, x));
          y = Math.max(0, Math.min(st.src.height - 1, y));
          st.quad[idx] = { x: x, y: y };
          st.auto = false;
          positionHandles();
        }
        function up() {
          h.removeEventListener("pointermove", move);
          h.removeEventListener("pointerup", up);
          h.removeEventListener("pointercancel", up);
          renderResult();
        }
        h.addEventListener("pointermove", move);
        h.addEventListener("pointerup", up);
        h.addEventListener("pointercancel", up);
      });
    });
  }

  /* ---------- القسم ---------- */
  function renderSections() {
    var box = $("scanSections");
    if (!box) return;
    var v = S();
    box.textContent = "";
    (v ? v.SECTIONS : []).forEach(function (sec) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "scan-sec" + (st.section === sec.id ? " on" : "");
      b.setAttribute("aria-pressed", st.section === sec.id ? "true" : "false");
      b.textContent = sec.name;
      b.addEventListener("click", function () { st.section = sec.id; renderSections(); renderArchive(); });
      box.appendChild(b);
    });
  }

  /* ---------- الأرشيف ---------- */
  function renderArchive() {
    var box = $("scanArchive");
    if (!box) return;
    var v = S();
    var items = v ? (st.filter === "all" ? v.all() : v.bySection(st.filter)) : [];
    var cnt = $("scanArchiveCount");
    if (cnt) cnt.textContent = items.length ? n(items.length) + " صفحة" : "مفيش صفحات";
    box.textContent = "";
    if (!items.length) {
      var p = document.createElement("p");
      p.className = "hint";
      p.textContent = "لسه مفيش صفحات محفوظة. صوّر صفحة واختار القسم وهتظهر هنا.";
      box.appendChild(p);
      return;
    }
    var ul = document.createElement("ul");
    ul.className = "scan-grid";
    items.forEach(function (it) {
      var li = document.createElement("li");
      li.className = "scan-thumb";
      var b = document.createElement("button");
      b.type = "button";
      b.className = "scan-thumb-btn";
      b.setAttribute("aria-label", "افتح صفحة " + (v.sectionName(it.section)));
      var im = document.createElement("img");
      im.alt = "";
      im.loading = "lazy";
      b.appendChild(im);
      var cap = document.createElement("span");
      cap.className = "scan-thumb-cap";
      cap.textContent = v.sectionName(it.section);
      b.appendChild(cap);
      b.addEventListener("click", function () { openViewer(it); });
      li.appendChild(b);
      ul.appendChild(li);
      v.getBlob(it.id).then(function (blob) {
        if (!blob) return;
        im.src = URL.createObjectURL(blob);
      }).catch(function () { /* مش مشكلة */ });
    });
    box.appendChild(ul);
  }

  var viewerItem = null;
  function openViewer(it) {
    viewerItem = it;
    var v = S();
    $("scanViewTitle").textContent = v.sectionName(it.section);
    $("scanViewMeta").textContent = new Date(it.at).toLocaleString("ar-EG");
    var img = $("scanViewImg");
    img.removeAttribute("src");
    v.getBlob(it.id).then(function (blob) {
      if (blob) img.src = URL.createObjectURL(blob);
    });
    showSheet("sheetScanView");
  }

  /* ---------- الحفظ ---------- */
  function save() {
    if (!st.src || st.busy) return;
    var v = S();
    if (!v) { toast("السكانر مش جاهز."); return; }
    setBusy(true, "بحفظ على جهازك…");
    var cv = $("scanOut");
    var done = function (blob) {
      if (!blob) { setBusy(false, ""); toast("مقدرتش أجهّز الصورة."); return; }
      v.add(blob, { section: st.section, mode: st.mode, marked: st.marked, w: cv.width, h: cv.height }).then(function () {
        setBusy(false, "");
        toast("الصفحة اتحفظت في " + v.sectionName(st.section) + ".", "شوف الأرشيف", function () { openSheet(); });
        st.filter = "all";
        renderArchive();
        var cc = $("scanCount");
        if (cc) { cc.textContent = n(v.count()); cc.hidden = v.count() === 0; }
      }).catch(function () {
        setBusy(false, "");
        toast("مساحة الجهاز مش كفاية للحفظ.");
      });
    };
    if (cv.toBlob) cv.toBlob(done, "image/jpeg", 0.86);
    else done(null);
  }

  function resetStage() {
    st.src = null; st.srcData = null; st.quad = null; st.auto = true; st.marked = false;
    $("scanPick").hidden = false;
    $("scanStage").hidden = true;
    $("scanEmpty").hidden = false;
    $("scanResultWrap").hidden = true;
    var chip = $("scanMark");
    if (chip) chip.hidden = true;
    var f = $("scanFile");
    if (f) f.value = "";
    setStatus("");
  }

  function openSheet() {
    renderSections();
    renderArchive();
    showSheet("sheetScan");
  }

  function wire() {
    var open = $("scanOpen");
    if (open) open.addEventListener("click", openSheet);
    var pick = $("scanPick");
    if (pick) pick.addEventListener("click", function () { var f = $("scanFile"); if (f) f.click(); });
    var f = $("scanFile");
    if (f) f.addEventListener("change", function () { handleFile(f.files && f.files[0]); });
    var save2 = $("scanSave");
    if (save2) save2.addEventListener("click", save);
    var again = $("scanAgain");
    if (again) again.addEventListener("click", resetStage);
    var modes = $("scanModes");
    if (modes) {
      Array.prototype.forEach.call(modes.querySelectorAll("button"), function (b) {
        b.addEventListener("click", function () {
          st.mode = b.getAttribute("data-mode");
          Array.prototype.forEach.call(modes.querySelectorAll("button"), function (x) {
            var on = x === b;
            x.classList.toggle("on", on);
            x.setAttribute("aria-pressed", on ? "true" : "false");
          });
          if (st.src) renderResult();
        });
      });
    }
    var del = $("scanViewDel");
    if (del) del.addEventListener("click", function () {
      if (!viewerItem) return;
      S().remove(viewerItem.id).then(function () {
        hideSheets();
        renderArchive();
        toast("الصفحة اتحذفت من الجهاز.");
      });
    });
    var note = $("scanNote");
    if (note) note.addEventListener("click", function () {
      var v = S();
      var N = root.RafiqNotes;
      if (!viewerItem || !N || !N.addNote) return;
      var txt = "صفحة سكانر من قسم " + v.sectionName(viewerItem.section);
      var nn = N.addNote("me", txt, "ملاحظة");
      if (nn) { hideSheets(); toast("اتضافت في ملاحظاتك.", "افتح مساحتي", function () { var t = $("tabMe"); if (t) t.click(); }); }
    });
    var filter = $("scanFilter");
    if (filter) {
      Array.prototype.forEach.call(filter.querySelectorAll("button"), function (b) {
        b.addEventListener("click", function () {
          st.filter = b.getAttribute("data-sec");
          Array.prototype.forEach.call(filter.querySelectorAll("button"), function (x) {
            var on = x === b;
            x.classList.toggle("on", on);
            x.setAttribute("aria-pressed", on ? "true" : "false");
          });
          renderArchive();
        });
      });
    }
    wireHandles();
    var cnt = $("scanCount");
    if (cnt) { var c0 = S() ? S().count() : 0; cnt.textContent = n(c0); cnt.hidden = c0 === 0; }
  }

  root.RafiqScanUI = { open: openSheet, refresh: function () { renderArchive(); var c = $("scanCount"); if (c) { var k = S() ? S().count() : 0; c.textContent = n(k); c.hidden = k === 0; } } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();
})(typeof globalThis !== "undefined" ? globalThis : this);
