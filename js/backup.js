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

  function markBackup() {
    if (window.RafiqLock && window.RafiqLock.markBackup) window.RafiqLock.markBackup();
  }

  /* قبل أي تصدير: شاشة اختيار البيانات (وبتتحفظ) */
  function withScope(kind, title, done) {
    var SS = window.RafiqShareScope;
    if (!SS || !SS.open) { done(null); return; }
    SS.open({
      kind: kind,
      kidId: "me",
      title: title,
      confirmLabel: "كمّل التصدير",
      note: "اللي مش متعلّم عليه مش هيتحط في الملف خالص.",
      onDone: function (sel) { if (sel) done(sel); }
    });
  }

  function download() {
    withScope("backup", "إيه اللي يتحط في النسخة الشاملة؟", function (sel) {
      var p = sel ? B.buildFiltered(sel) : B.build();
      S.download(p, B.fileName());
      markBackup();
      toast("نزلت النسخة الشاملة — فيها الأقسام اللي اخترتها.");
    });
  }

  /* ---------- نسخة مشفرة بكلمة سر ---------- */
  function b64(buf) {
    var bytes = new Uint8Array(buf), s2 = "";
    for (var i = 0; i < bytes.length; i++) s2 += String.fromCharCode(bytes[i]);
    return btoa(s2);
  }
  function fromB64(str) {
    var bin = atob(str), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function subtle() { return (window.crypto && window.crypto.subtle) ? window.crypto.subtle : null; }

  function deriveKey(pass, salt, iter) {
    var enc = new TextEncoder();
    return subtle().importKey("raw", enc.encode(pass), { name: "PBKDF2" }, false, ["deriveKey"]).then(function (base) {
      return subtle().deriveKey({ name: "PBKDF2", salt: salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    });
  }

  function encryptPayload(payload, pass) {
    var sm = subtle();
    if (!sm) return Promise.reject(new Error("المتصفح ده مش بيدعم التشفير."));
    var salt = window.crypto.getRandomValues(new Uint8Array(16));
    var iv = window.crypto.getRandomValues(new Uint8Array(12));
    var iter = 120000;
    return deriveKey(pass, salt, iter).then(function (key) {
      var text = JSON.stringify(payload);
      return sm.encrypt({ name: "AES-GCM", iv: iv }, key, new TextEncoder().encode(text));
    }).then(function (ct) {
      return {
        app: "rafiq",
        part: "backup-enc",
        enc: "aes-gcm",
        v: 1,
        iter: iter,
        salt: b64(salt),
        iv: b64(iv),
        data: b64(ct),
        exportedAt: new Date().toISOString()
      };
    });
  }

  function decryptPayload(env, pass) {
    var sm = subtle();
    if (!sm) return Promise.reject(new Error("المتصفح ده مش بيدعم التشفير."));
    return deriveKey(pass, fromB64(env.salt), Number(env.iter) || 120000).then(function (key) {
      return sm.decrypt({ name: "AES-GCM", iv: fromB64(env.iv) }, key, fromB64(env.data));
    }).then(function (buf) {
      return JSON.parse(new TextDecoder().decode(buf));
    });
  }

  /* شاشة كلمة السر */
  var passJob = null;
  function askPass(opts) {
    var title = $("sheetPassTitle"), hint = $("passHint"), err = $("passErr");
    if (title) title.textContent = opts.title;
    if (hint) hint.textContent = opts.hint;
    if (err) { err.hidden = true; err.textContent = ""; }
    var a = $("passInput"), b = $("passConfirm"), wrap = $("passConfirmWrap");
    if (a) a.value = "";
    if (b) b.value = "";
    if (wrap) wrap.hidden = !opts.confirm;
    passJob = opts.onOk;
    showSheet("sheetPass");
    setTimeout(function () { try { if (a) a.focus(); } catch (e) { /* مش مشكلة */ } }, 260);
  }

  function wirePass() {
    var ok = $("passOk"), cancel = $("passCancel");
    if (ok) ok.addEventListener("click", function () {
      var a = $("passInput"), b = $("passConfirm"), err = $("passErr");
      var v = a ? String(a.value || "") : "";
      var v2 = b ? String(b.value || "") : "";
      if (v.length < 6) { if (err) { err.hidden = false; err.textContent = "كلمة السر ٦ حروف على الأقل."; } return; }
      if (!$("passConfirmWrap").hidden && v !== v2) { if (err) { err.hidden = false; err.textContent = "الكلمتين مش زي بعض."; } return; }
      var job = passJob;
      if (job) job(v);
    });
    if (cancel) cancel.addEventListener("click", function () { passJob = null; hideSheets(); });

    var enc = $("btnBackupEnc");
    if (enc) enc.addEventListener("click", function () {
      if (!subtle()) { toast("المتصفح ده مش بيدعم التشفير."); return; }
      askPass({
        title: "نسخة مشفرة",
        hint: "اختار كلمة سر للنسخة. هتحتاجها لما ترجّع الملف، ومفيش استرجاع لو ضاعت.",
        confirm: true,
        onOk: function (pass) {
          encryptPayload(B.build(), pass).then(function (env) {
            S.download(env, B.fileName().replace(/\.json$/, "") + "-مشفرة.json");
            markBackup();
            passJob = null;
            hideSheets();
            toast("نزلت النسخة المشفرة.");
          }).catch(function () { toast("مش قادر أعمل النسخة المشفرة."); });
        }
      });
    });
  }
  function share() {
    withScope("backup", "إيه اللي يتحط في النسخة اللي هتتبعت؟", function (sel) {
      var p = sel ? B.buildFiltered(sel) : B.build();
      S.shareOrDownload(p, B.fileName(), "رفيق — نسخة شاملة").then(function (how) {
        if (how === "downloaded") toast("المشاركة مش متاحة هنا، نزّلناها لك ملف.");
      });
    });
  }

  function onFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var text = String(reader.result || "");
      var maybeEnc = null;
      try {
        var obj = JSON.parse(text);
        if (obj && obj.enc === "aes-gcm" && obj.data) maybeEnc = obj;
      } catch (e) { maybeEnc = null; }
      if (maybeEnc) {
        askPass({
          title: "النسخة مقفولة",
          hint: "اكتب كلمة السر اللي عملت بيها النسخة دي.",
          confirm: false,
          onOk: function (pass) {
            decryptPayload(maybeEnc, pass).then(function (inner) {
              passJob = null;
              hideSheets();
              var parsed = B.parse(JSON.stringify(inner));
              if (!parsed.ok) { toast(parsed.error); return; }
              pending = parsed.payload;
              picked = {};
              renderPreview(file.name, parsed.payload);
              showSheet("sheetBackup");
            }).catch(function () {
              var err = $("passErr");
              if (err) { err.hidden = false; err.textContent = "كلمة السر مش صح، أو الملف بايظ."; }
            });
          }
        });
        return;
      }
      var parsed = B.parse(text);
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

  function boot() {
    wire();
    wirePass();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  window.RafiqBackupUI = { download: download, share: share, openRestore: function () { if ($("backupFileInput")) $("backupFileInput").click(); } };
})();
