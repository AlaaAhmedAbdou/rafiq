/* رفيق — التنبيهات المحلية (الواجهة والتشغيل).
   الإشعار من المتصفح على الجهاز بس، ومفيش أي إرسال خارجي. لو الإشعار مقفول، بنعرض شريط جوه رفيق. */
(function () {
  "use strict";

  var R = window.RafiqReminders;
  var UI = window.RafiqUI || {};
  var $ = function (id) { return document.getElementById(id); };
  var AR = new Intl.NumberFormat("ar-EG");
  function num(v) { return AR.format(v); }
  function toast(t, a, fn) { if (UI.toast) UI.toast(t, a, fn); }

  var TICK_MS = 60000;
  var timer = null;

  function notifSupported() { return typeof window.Notification !== "undefined"; }
  function permission() { return notifSupported() ? Notification.permission : "unsupported"; }

  function askPermission() {
    if (!notifSupported()) return Promise.resolve("unsupported");
    if (Notification.permission === "granted") return Promise.resolve("granted");
    if (Notification.permission === "denied") return Promise.resolve("denied");
    try {
      var res = Notification.requestPermission(function (p) { return p; });
      if (res && typeof res.then === "function") return res.then(function (p) { return p; });
      return Promise.resolve(Notification.permission);
    } catch (e) {
      return Promise.resolve(Notification.permission);
    }
  }

  function showDeviceNotice(item) {
    var opts = {
      body: item.body,
      tag: "rafiq-rem-" + item.kind + "-" + new Date().toISOString().slice(0, 10),
      dir: "rtl",
      lang: "ar",
      icon: "icons/icon.svg",
      badge: "icons/icon.svg"
    };
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready.then(function (reg) {
          if (reg && reg.showNotification) reg.showNotification(item.title, opts);
        }).catch(function () { /* مش مشكلة */ });
        return true;
      }
      if (notifSupported() && Notification.permission === "granted") {
        new Notification(item.title, opts);
        return true;
      }
    } catch (e) { /* مش مشكلة */ }
    return false;
  }

  /* ---------- الشريط جوه رفيق ---------- */
  function renderBar() {
    var host = $("remBar");
    if (!host) return;
    host.textContent = "";
    var st = R.settings();
    var items = R.pending(new Date());
    if (!items.length) { host.hidden = true; return; }
    host.hidden = false;
    var line = document.createElement("div");
    line.className = "rem-line";
    var head = document.createElement("div");
    head.className = "rem-head";
    var b = document.createElement("b");
    b.textContent = st.on ? "فيه حاجات مستنية" : "فيه حاجات مستنية (التنبيه مقفول)";
    head.appendChild(b);
    var tag = document.createElement("span");
    tag.className = "rem-chip";
    tag.textContent = num(R.pendingCount(new Date())) + " بند";
    head.appendChild(tag);
    line.appendChild(head);
    var ul = document.createElement("ul");
    ul.className = "rem-list";
    items.forEach(function (it) {
      var li = document.createElement("li");
      var t = document.createElement("b");
      t.textContent = it.title;
      li.appendChild(t);
      li.appendChild(document.createTextNode(" — " + it.body));
      ul.appendChild(li);
    });
    line.appendChild(ul);
    host.appendChild(line);
  }

  /* ---------- التشغيل ---------- */
  function fireDue(silent) {
    var due = R.dueNow(new Date());
    if (!due.length) return 0;
    var shown = 0;
    due.forEach(function (item) {
      R.markFired(item.kind, new Date());
      if (permission() === "granted" && showDeviceNotice(item)) shown++;
      else if (!silent) toast(item.title + " — " + item.body);
    });
    renderBar();
    if (shown) toast(due.length === 1 ? "وصلك تنبيه: " + due[0].title : "وصلك " + num(due.length) + " تنبيهات");
    return due.length;
  }

  function tick() { fireDue(false); renderSettingsSection(); }

  function start() {
    if (timer) clearInterval(timer);
    timer = setInterval(tick, TICK_MS);
    setTimeout(function () { fireDue(true); }, 4000);
  }

  /* ---------- قسم الإعدادات ---------- */
  function renderSettingsSection() {
    var host = $("setRemBody");
    if (!host) return;
    var st = R.settings();
    host.textContent = "";
    if ($("setRemOn")) $("setRemOn").checked = !!st.on;

    var perm = permission();
    var note = $("setRemNote");
    if (note) {
      if (perm === "unsupported") note.textContent = "المتصفح ده مش بيدعم الإشعارات من الجهاز. الشريط جوه رفيق هيفضل يوريك اللي مستني.";
      else if (perm === "denied") note.textContent = "الإشعارات مرفوضة من إعدادات المتصفح. تقدر تفتحها من هناك، والشريط جوه رفيق شغال.";
      else if (!st.on) note.textContent = "التنبيه مقفول. الشريط جوه رفيق بيفضل يوريك اللي مستني من غير إشعارات.";
      else note.textContent = "الإشعار بيوصل والتطبيق مفتوح أو في الخلفية، ومش بيوصل لما التطبيق مقفول خالص. كله على الجهاز ومفيش أي إرسال خارجي.";
    }

    R.KINDS.forEach(function (k) {
      var it = R.item(k.id);
      var row = document.createElement("div");
      row.className = "rem-row";
      var lab = document.createElement("label");
      lab.className = "check-row";
      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.id = "remOn-" + k.id;
      cb.checked = !!it.on;
      cb.dataset.remKind = k.id;
      lab.appendChild(cb);
      var span = document.createElement("span");
      span.textContent = k.name;
      lab.appendChild(span);
      row.appendChild(lab);

      var timeWrap = document.createElement("label");
      timeWrap.className = "rem-time";
      var tin = document.createElement("input");
      tin.type = "time";
      tin.id = "remTime-" + k.id;
      tin.value = it.time;
      tin.dataset.remTime = k.id;
      tin.setAttribute("aria-label", "وقت تنبيه " + k.name);
      timeWrap.appendChild(tin);
      var ar = document.createElement("span");
      ar.className = "rem-time-ar";
      ar.textContent = clock(it.time);
      timeWrap.appendChild(ar);
      row.appendChild(timeWrap);
      host.appendChild(row);

      var hint = document.createElement("p");
      hint.className = "hint rem-hint";
      var pend = R.pending(new Date()).filter(function (p) { return p.kind === k.id; })[0];
      hint.textContent = k.hint + (pend ? " · مستني دلوقتي: " + num(pend.count) : " · مفيش مستني");
      host.appendChild(hint);
    });

    var foot = document.createElement("div");
    foot.className = "two rem-foot";
    var test = document.createElement("button");
    test.type = "button";
    test.className = "btn";
    test.id = "btnRemTest";
    test.textContent = "جرّب تنبيه";
    foot.appendChild(test);
    var reset = document.createElement("button");
    reset.type = "button";
    reset.className = "btn";
    reset.id = "btnRemReset";
    reset.textContent = "رجّع المواعيد الافتراضية";
    foot.appendChild(reset);
    host.appendChild(foot);

    var next = R.nextTime(new Date());
    var nx = document.createElement("p");
    nx.className = "hint";
    nx.textContent = st.on ? (next ? "أقرب تنبيه: " + next.name + " الساعة " + clock(next.time) : "مفيش تنبيه تاني النهاردة.") : "";
    host.appendChild(nx);
  }

  function clock(hhmm) {
    var p = String(hhmm).split(":");
    var h = Number(p[0]), m = Number(p[1]);
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return num(h12) + ":" + (m < 10 ? "٠" : "") + num(m) + (h < 12 ? " ص" : " م");
  }

  function applyMaster(want) {
    if (!want) {
      R.saveSettings({ on: false });
      renderSettingsSection();
      renderBar();
      toast("التنبيه اتقفل. الشريط جوه رفيق بيفضل شغال.");
      return;
    }
    askPermission().then(function (p) {
      if (p === "granted") {
        R.saveSettings({ on: true });
        renderSettingsSection();
        renderBar();
        toast("التنبيهات شغالة على الجهاز.");
      } else if (p === "unsupported") {
        R.saveSettings({ on: true });
        renderSettingsSection();
        renderBar();
        toast("المتصفح مش بيدعم الإشعارات، فالتنبيه هيظهر جوه رفيق بس.");
      } else if (p === "denied") {
        R.saveSettings({ on: true });
        renderSettingsSection();
        renderBar();
        toast("إشعارات المتصفح مرفوضة، فالتنبيه هيظهر جوه رفيق بس.");
      } else {
        R.saveSettings({ on: true });
        renderSettingsSection();
        renderBar();
        toast("الصلاحية مش متاحة هنا، فالتنبيه هيظهر جوه رفيق بس.");
      }
    });
  }

  function wire() {
    if ($("setRemOn")) {
      $("setRemOn").addEventListener("change", function (e) { applyMaster(!!e.target.checked); });
    }
    if ($("setRemBody")) {
      $("setRemBody").addEventListener("change", function (e) {
        var t = e.target;
        if (t.dataset.remKind) {
          var made = R.saveItem(t.dataset.remKind, { on: !!t.checked });
          if (made) { renderBar(); toast((made.on ? "اتفتح تنبيه " : "اتقفل تنبيه ") + nameOf(t.dataset.remKind)); }
          return;
        }
        if (t.dataset.remTime) {
          var madeT = R.saveItem(t.dataset.remTime, { time: t.value });
          if (madeT) { toast("وقت " + nameOf(t.dataset.remTime) + ": " + clock(madeT.time)); renderSettingsSection(); }
          return;
        }
      });
      $("setRemBody").addEventListener("click", function (e) {
        var b = e.target.closest("button");
        if (!b) return;
        if (b.id === "btnRemTest") {
          var items = R.pending(new Date());
          var first = items[0] || { title: "تنبيه تجريبي", body: "كده التنبيه بيوصلك على الجهاز." };
          if (permission() === "granted" && showDeviceNotice(first)) toast("بعتنالك تنبيه تجريبي على الجهاز.");
          else toast(first.title + " — " + first.body);
          return;
        }
        if (b.id === "btnRemReset") {
          R.KINDS.forEach(function (k) { R.saveItem(k.id, R.DEFAULTS[k.id]); });
          renderSettingsSection();
          toast("رجعت المواعيد الافتراضية.");
          return;
        }
      });
    }
  }

  function nameOf(id) {
    var hit = R.KINDS.filter(function (k) { return k.id === id; })[0];
    return hit ? hit.name : id;
  }

  /* أي شيت يفتح أو يقفل، أو التطبيق يرجع للشاشة: نحدّث الشريط والقسم */
  function hookUI() {
    var ui = window.RafiqUI;
    if (ui && !ui.__remHooked) {
      var origShow = ui.showSheet;
      var origHide = ui.hideSheets;
      ui.showSheet = function (id) {
        var r = origShow ? origShow.apply(ui, arguments) : null;
        setTimeout(function () { renderSettingsSection(); renderBar(); }, 60);
        return r;
      };
      ui.hideSheets = function () {
        var r = origHide ? origHide.apply(ui, arguments) : null;
        setTimeout(function () { renderSettingsSection(); renderBar(); }, 260);
        return r;
      };
      ui.__remHooked = true;
    }
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) { fireDue(true); renderBar(); renderSettingsSection(); }
    });
  }

  wire();
  hookUI();
  start();
  if (document.readyState !== "loading") { renderSettingsSection(); renderBar(); }
  else document.addEventListener("DOMContentLoaded", function () { renderSettingsSection(); renderBar(); });

  window.RafiqRemindersUI = { refresh: function () { renderSettingsSection(); renderBar(); }, fire: function () { return fireDue(false); } };
})();
