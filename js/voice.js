/* رفيق — واجهة التسجيل الصوتي: تسجيل سريع على الجهاز، قائمة تسجيلات، تشغيل واسم وحذف.
   مفيش رفع ولا خدمة خارجية ولا تحويل صوت لنص. */
(function (root) {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var V = function () { return root.RafiqVoice || null; };
  var ARF = new Intl.NumberFormat("ar-EG");
  var ARF2 = new Intl.NumberFormat("ar-EG", { minimumIntegerDigits: 2, useGrouping: false });
  function n(v) { return ARF.format(v); }
  function pad(v) { return ARF2.format(Number(v) || 0); }
  function dur(ms) {
    var s = Math.max(0, Math.round((Number(ms) || 0) / 1000));
    var m = Math.floor(s / 60);
    return n(m) + ":" + pad(s % 60);
  }
  function when(ts) {
    var d = new Date(Number(ts) || Date.now());
    var hh = d.getHours(), ampm = hh < 12 ? "ص" : "م", h12 = hh % 12 === 0 ? 12 : hh % 12;
    return n(d.getDate()) + "/" + n(d.getMonth() + 1) + " · " + n(h12) + ":" + pad(d.getMinutes()) + " " + ampm;
  }
  function toast(t, l, f) { if (root.RafiqUI && root.RafiqUI.toast) root.RafiqUI.toast(t, l, f); }
  function showSheet(id) { if (root.RafiqUI && root.RafiqUI.showSheet) root.RafiqUI.showSheet(id); }

  var rec = { mr: null, chunks: [], startedAt: 0, timer: 0, stream: null };
  var player = { audio: null, id: null, url: null };

  function supported() {
    return !!(root.navigator && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && root.MediaRecorder);
  }
  function mime() {
    var tries = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
    if (!root.MediaRecorder || !MediaRecorder.isTypeSupported) return "";
    for (var i = 0; i < tries.length; i++) if (MediaRecorder.isTypeSupported(tries[i])) return tries[i];
    return "";
  }

  function setRecUI(on) {
    var card = $("ovRecCard");
    var b = $("recBtn");
    if (!card || !b) return;
    card.classList.toggle("recording", !!on);
    var lbl = b.querySelector(".rec-lbl b");
    var sub = b.querySelector(".rec-lbl small");
    if (lbl) lbl.textContent = on ? "وقف التسجيل" : "تسجيل سريع";
    if (sub) sub.textContent = on ? "بيسجل على جهازك" : "على الجهاز · من غير رفع";
    b.setAttribute("aria-pressed", on ? "true" : "false");
    var c = $("recCancel");
    if (c) c.hidden = !on;
    var t = $("recTimer");
    if (t) t.hidden = !on;
  }
  function tickTimer() {
    var t = $("recTimer");
    if (!t) return;
    t.textContent = dur(Date.now() - rec.startedAt);
  }

  function stopTracks() {
    try { if (rec.stream) rec.stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) { /* مش مشكلة */ }
    rec.stream = null;
  }
  function cleanup() {
    clearInterval(rec.timer);
    rec.timer = 0;
    stopTracks();
    rec.mr = null;
    rec.chunks = [];
    setRecUI(false);
  }

  function start() {
    if (!supported()) {
      toast("التسجيل مش مدعوم في المتصفح ده.");
      return;
    }
    var v = V();
    if (!v) { toast("التسجيل مش جاهز."); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      rec.stream = stream;
      var opts = {};
      var m = mime();
      if (m) opts.mimeType = m;
      var mr;
      try { mr = new MediaRecorder(stream, opts); } catch (e) { mr = new MediaRecorder(stream); }
      rec.mr = mr;
      rec.chunks = [];
      mr.addEventListener("dataavailable", function (e) { if (e.data && e.data.size) rec.chunks.push(e.data); });
      mr.addEventListener("stop", function () {
        var ms = Date.now() - rec.startedAt;
        var type = (m || mr.mimeType || "audio/webm");
        var blob = new Blob(rec.chunks, { type: type });
        var chunks = rec.chunks;
        cleanup();
        if (!chunks.length || !blob.size) { toast("التسجيل طلع فاضي، جرّب تاني."); return; }
        v.add(blob, ms, v.defaultName(ms)).then(function (item) {
          render();
          toast("التسجيل اتحفظ على جهازك (" + dur(item.ms) + ").", "افتح القايمة", function () { openList(); });
        }).catch(function () {
          toast("مقدرتش أحفظ التسجيل على الجهاز.");
        });
      });
      rec.startedAt = Date.now();
      mr.start(1000);
      setRecUI(true);
      tickTimer();
      rec.timer = setInterval(tickTimer, 500);
    }).catch(function () {
      toast("محتاج إذن المايك من إعدادات المتصفح.");
    });
  }
  function stop() {
    if (rec.mr && rec.mr.state !== "inactive") {
      try { rec.mr.stop(); } catch (e) { cleanup(); }
    } else cleanup();
  }
  function cancel() {
    var mr = rec.mr;
    cleanup();
    if (mr && mr.state !== "inactive") { try { mr.stop(); } catch (e) { /* مش مشكلة */ } }
    toast("اتلغى التسجيل.");
  }

  function toggleRecord() {
    if (rec.mr && rec.mr.state === "recording") stop(); else start();
  }

  /* ---------- التشغيل ---------- */
  function stopPlay() {
    if (player.audio) { try { player.audio.pause(); } catch (e) { /* مش مشكلة */ } }
    if (player.url) { try { URL.revokeObjectURL(player.url); } catch (e) { /* مش مشكلة */ } }
    player.audio = null; player.url = null; player.id = null;
    renderList();
  }
  function play(item) {
    var v = V();
    if (!v) return;
    if (player.id === item.id) { stopPlay(); return; }
    stopPlay();
    v.getBlob(item.id).then(function (blob) {
      if (!blob) { toast("الصوت مش موجود على الجهاز."); return; }
      var url = URL.createObjectURL(blob);
      var a = new Audio(url);
      player.audio = a; player.url = url; player.id = item.id;
      a.addEventListener("ended", function () { stopPlay(); });
      a.addEventListener("error", function () { stopPlay(); toast("مقدرتش أشغّل التسجيل."); });
      a.play().catch(function () { toast("مقدرتش أشغّل التسجيل."); });
      renderList();
    }).catch(function () { toast("الصوت مش موجود على الجهاز."); });
  }

  /* ---------- القايمة ---------- */
  function renderList() {
    var box = $("voiceList");
    if (!box) return;
    var v = V();
    var items = v ? v.list() : [];
    box.textContent = "";
    var cnt = $("voiceCount");
    if (cnt) cnt.textContent = items.length ? n(items.length) + " تسجيل · " + dur(v.totalMs()) : "مفيش تسجيلات";
    if (!items.length) {
      var p = document.createElement("p");
      p.className = "hint voice-empty";
      p.textContent = "لسه مفيش تسجيلات. دوس «تسجيل سريع» في «نظرة» وهيتحفظ هنا على جهازك.";
      box.appendChild(p);
      return;
    }
    var ul = document.createElement("ul");
    ul.className = "voice-list";
    items.forEach(function (it) {
      var li = document.createElement("li");
      li.className = "voice-item" + (player.id === it.id ? " playing" : "");

      var pb = document.createElement("button");
      pb.type = "button";
      pb.className = "voice-play";
      pb.setAttribute("aria-label", (player.id === it.id ? "وقّف " : "شغّل ") + it.name);
      pb.innerHTML = player.id === it.id
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="6" width="4" height="12" rx="1.2" fill="currentColor"/><rect x="13" y="6" width="4" height="12" rx="1.2" fill="currentColor"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5v11l9-5.5z" fill="currentColor"/></svg>';
      pb.addEventListener("click", function () { play(it); });
      li.appendChild(pb);

      var mid = document.createElement("div");
      mid.className = "voice-mid";
      var nb = document.createElement("button");
      nb.type = "button";
      nb.className = "voice-name";
      nb.textContent = it.name;
      nb.setAttribute("aria-label", "غيّر اسم " + it.name);
      nb.addEventListener("click", function () { startRename(li, it); });
      mid.appendChild(nb);
      var meta = document.createElement("span");
      meta.className = "voice-meta";
      meta.textContent = dur(it.ms) + " · " + when(it.at) + (it.noteId ? " · متربط بملاحظة" : "");
      mid.appendChild(meta);
      li.appendChild(mid);

      var nbtn = document.createElement("button");
      nbtn.type = "button";
      nbtn.className = "voice-note";
      nbtn.setAttribute("aria-label", "ضيف " + it.name + " لملاحظة");
      nbtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5h7.5L18.5 8.5V19.5H7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 12h5M10 15h3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
      nbtn.addEventListener("click", function () {
        var N = root.RafiqNotes;
        if (!N || !N.addNote) { toast("الملاحظات مش جاهزة."); return; }
        var note = N.addNote("me", "تسجيل صوتي: " + it.name + " (" + dur(it.ms) + ")", "ملاحظة");
        if (!note) { toast("مقدرتش أضيف الملاحظة."); return; }
        V().setNote(it.id, note.id);
        renderList();
        toast("اتضاف في ملاحظاتك.", "افتح مساحتي", function () {
          var t = $("tabMe"); if (t) t.click();
        });
      });
      li.appendChild(nbtn);

      var del = document.createElement("button");
      del.type = "button";
      del.className = "voice-del";
      del.setAttribute("aria-label", "احذف " + it.name);
      del.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12M9.5 7V5.5h5V7M8 7l.7 11h6.6L16 7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      del.addEventListener("click", function () {
        if (player.id === it.id) stopPlay();
        V().remove(it.id).then(function () { renderList(); render(); toast("التسجيل اتحذف من الجهاز."); });
      });
      li.appendChild(del);

      ul.appendChild(li);
    });
    box.appendChild(ul);
  }

  function startRename(li, it) {
    if (li.querySelector(".voice-rename")) return;
    var inp = document.createElement("input");
    inp.type = "text";
    inp.className = "voice-rename";
    inp.value = it.name;
    inp.maxLength = 60;
    inp.setAttribute("aria-label", "اسم التسجيل");
    var done = function (save) {
      if (save) {
        var nm = inp.value.trim();
        if (nm) V().rename(it.id, nm);
      }
      renderList();
    };
    inp.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); done(true); }
      else if (e.key === "Escape") { e.preventDefault(); done(false); }
    });
    inp.addEventListener("blur", function () { done(true); });
    var mid = li.querySelector(".voice-mid");
    var nb = li.querySelector(".voice-name");
    if (nb) nb.hidden = true;
    mid.insertBefore(inp, mid.firstChild);
    inp.focus();
    inp.select();
  }

  function openList() {
    renderList();
    showSheet("sheetVoice");
  }

  /* ---------- العداد فوق ---------- */
  function render() {
    var v = V();
    var b = $("recCount");
    if (b) {
      var c = v ? v.count() : 0;
      b.textContent = n(c);
      b.hidden = c === 0;
    }
  }

  function wire() {
    var b = $("recBtn");
    if (b) b.addEventListener("click", toggleRecord);
    var c = $("recCancel");
    if (c) c.addEventListener("click", cancel);
    var l = $("recListBtn");
    if (l) l.addEventListener("click", openList);
    if (!supported()) {
      var card = $("ovRecCard");
      if (card) card.classList.add("rec-unsupported");
    }
    render();
  }

  root.RafiqVoiceUI = { refresh: function () { render(); renderList(); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();
})(typeof globalThis !== "undefined" ? globalThis : this);
