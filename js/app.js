/* رفيق — واجهة قسم «اليومي» */
(function () {
  "use strict";

  var S = window.RafiqStore;
  var P = window.RafiqPrayer;
  var $ = function (id) { return document.getElementById(id); };
  /* أرقام عربي-هندية زي الورد */
  var AR = new Intl.NumberFormat("ar-EG");
  function num(n) { return AR.format(n); }
  /* أرقام عربية حتى لو النص جاي من مكان تاني */
  function arDigits(str) {
    return String(str).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[Number(d)]; });
  }
  function plural(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return few;
    return many;
  }
  function tasksWord(n) { return plural(n, "تاسك", "تاسكين", "تاسكات", "تاسك"); }
  function daysWord(n) { return plural(n, "يوم", "يومين", "أيام", "يوم"); }

  /* وشوش المزاج — SVG عشان تطلع زي ما هي على أي تليفون */
  var FACES = {
    great: '<circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M10 13.4c.9-1.3 2-1.9 3-1.9s2.1.6 3 1.9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M20 13.4c.9-1.3 2-1.9 3-1.9s2.1.6 3 1.9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" transform="translate(-6.5 0)"/><path d="M9.5 18.6c1.7 3 4 4.4 6.5 4.4s4.8-1.4 6.5-4.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    good: '<circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="11.5" cy="13.5" r="1.5" fill="currentColor"/><circle cx="20.5" cy="13.5" r="1.5" fill="currentColor"/><path d="M10.5 19.2c1.4 2 3.2 3 5.5 3s4.1-1 5.5-3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    ok: '<circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="11.5" cy="13.5" r="1.5" fill="currentColor"/><circle cx="20.5" cy="13.5" r="1.5" fill="currentColor"/><path d="M11 20.5h10" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    low: '<circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="11.5" cy="13.5" r="1.5" fill="currentColor"/><circle cx="20.5" cy="13.5" r="1.5" fill="currentColor"/><path d="M10.5 22c1.3-2 3.2-3 5.5-3s4.2 1 5.5 3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    tired: '<circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9.6 13.6h4M18.4 13.6h4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M12.2 21.2c1.2-1 2.4-1.5 3.8-1.5s2.6.5 3.8 1.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'
  };

  var settings = S.getSettings();
  var dayKey = S.dayKey(new Date(), settings.dayStart);
  var times = null;
  var pendingImport = null;
  var toastTimer = null;

  /* ---------- theme ---------- */
  function applyTheme() {
    var root = document.documentElement;
    if (!settings.theme || settings.theme === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", settings.theme);
  }

  /* ---------- header ---------- */
  var gregFmt = new Intl.DateTimeFormat("ar-EG", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  function renderHeader() {
    var now = new Date();
    var wall = P.wallParts(now, settings.city !== "custom" ? P.cityById(settings.city) : null);
    var d = new Date(wall.year, wall.month - 1, wall.day);
    $("gregDate").textContent = gregFmt.format(d);
    $("hijriDate").textContent = P.hijri(d, settings.hijriAdjust);
    var h = wall.hour;
    $("greeting").textContent = h >= 4 && h < 12 ? "صباح الخير" : h >= 12 && h < 22 ? "مساء الخير" : "سهرة طيبة";
    var city = P.cityById(settings.city);
    $("cityName").textContent = city ? city.name.replace(/\s*\(.*\)$/, "") : "موقع مخصص";
  }

  /* ---------- prayer ---------- */
  function renderPrayer() {
    times = P.forSettings(new Date(), settings);
    var nowMin = times.wall.hour * 60 + times.wall.minute;
    var nx = P.next(times, nowMin);
    $("nextName").textContent = nx.name;
    $("nextTime").textContent = P.formatTime(nx.at);
    var left = Math.max(0, nx.left);
    $("countdown").textContent = left < 1 ? "دلوقتي" : "باقي " + P.duration(left);

    var strip = $("strip");
    strip.textContent = "";
    $("sunriseLine").textContent = "الشروق " + P.formatTime(times.sunrise);
    P.PRAYER_IDS.forEach(function (id) {
      var li = document.createElement("li");
      var at = times[id];
      if (id === nx.id) li.className = "is-next";
      else if (at != null && at <= nowMin) li.className = "is-past";
      var n = document.createElement("span");
      n.className = "p-name";
      n.textContent = P.NAMES[id];
      var t = document.createElement("span");
      t.className = "p-time";
      var bits = P.formatTime(at).split(" ");
      t.textContent = bits[0];
      if (bits[1]) {
        var sfx = document.createElement("span");
        sfx.className = "sfx";
        sfx.textContent = bits[1];
        t.appendChild(sfx);
      }
      li.appendChild(n); li.appendChild(t);
      strip.appendChild(li);
    });
  }

  /* ---------- score ---------- */
  var CIRC = 2 * Math.PI * 36;
  function renderScore() {
    var s = S.score(dayKey);
    $("scoreNum").textContent = num(s.shown);
    $("ringFg").style.strokeDashoffset = String(CIRC * (1 - s.shown / 100));
    $("ringFg").style.opacity = s.shown > 0 ? "1" : "0";
    var line;
    if (s.empty) line = "لسه مفيش حاجة النهاردة. ابدأ بتاسك واحد.";
    else {
      var parts = [];
      if (s.total) parts.push(num(s.done) + " من " + num(s.total) + " " + tasksWord(s.total));
      else parts.push("مفيش تاسكات");
      parts.push(s.hasMood ? "المزاج: " + S.moodLabel(s.moodId) : "المزاج لسه");
      line = parts.join(" · ");
    }
    $("scoreLine").textContent = line;

    var chips = [];
    if (s.total) chips.push({ t: "خلصت " + num(s.done) + " من " + num(s.total), on: s.done > 0 });
    if (s.hasMood) chips.push({ t: "المزاج متسجل", on: true });
    if (s.allDone) chips.push({ t: "خلّصت القائمة", on: true });
    if (s.extra) chips.push({ t: "زيادة " + num(s.extra), on: true });
    if (!chips.length) chips.push({ t: "كل تاسك ١٠ نقاط", on: false }, { t: "المزاج ١٠", on: false });

    var wrap = $("scoreChips");
    wrap.textContent = "";
    chips.forEach(function (c) {
      var li = document.createElement("li");
      li.textContent = c.t;
      if (c.on) li.className = "on";
      wrap.appendChild(li);
    });
  }

  /* ---------- tasks ---------- */
  var checkSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function renderTasks() {
    var list = S.getTasks(dayKey);
    var done = list.filter(function (t) { return t.done; }).length;
    $("taskCount").textContent = num(done) + " من " + num(list.length);

    var ul = $("taskList");
    ul.textContent = "";
    list.forEach(function (t) {
      var li = document.createElement("li");
      li.className = "task" + (t.done ? " done" : "");
      li.dataset.id = t.id;

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "check";
      btn.dataset.act = "toggle";
      btn.setAttribute("aria-pressed", t.done ? "true" : "false");
      btn.setAttribute("aria-label", (t.done ? "إلغاء تمييز " : "تمييز ") + t.text);
      btn.innerHTML = checkSvg;

      var span = document.createElement("span");
      span.className = "task-text";
      span.textContent = t.text;

      var del = document.createElement("button");
      del.type = "button";
      del.className = "task-del";
      del.dataset.act = "delete";
      del.setAttribute("aria-label", "حذف " + t.text);
      del.textContent = "✕";

      li.appendChild(btn); li.appendChild(span); li.appendChild(del);
      ul.appendChild(li);
    });
    $("taskEmpty").hidden = list.length > 0;
  }

  function renderMood() {
    var cur = S.getMood(dayKey);
    var wrap = $("moods");
    if (!wrap.children.length) {
      S.MOODS.forEach(function (m) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "mood";
        b.dataset.mood = m.id;
        b.setAttribute("aria-pressed", "false");
        var face = document.createElement("span");
        face.className = "face";
        face.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true">' + (FACES[m.id] || "") + "</svg>";
        var t = document.createElement("span");
        t.className = "t"; t.textContent = m.label;
        b.appendChild(face); b.appendChild(t);
        wrap.appendChild(b);
      });
    }
    Array.prototype.forEach.call(wrap.children, function (b) {
      b.setAttribute("aria-pressed", cur && cur.id === b.dataset.mood ? "true" : "false");
    });
    $("moodNote").textContent = cur ? "مسجل: " + S.moodLabel(cur.id) : "";
  }

  function renderAll() {
    renderHeader();
    renderPrayer();
    renderScore();
    renderTasks();
    renderMood();
    renderDataSheet();
  }

  /* ---------- sheets ---------- */
  var openSheet = null;
  var sheetGen = 0;
  function showSheet(id) {
    var sheet = $(id);
    if (!sheet) return;
    sheetGen++;
    Array.prototype.forEach.call(document.querySelectorAll(".sheet"), function (s) {
      if (s !== sheet) { s.classList.remove("show"); s.hidden = true; }
    });
    $("backdrop").hidden = false;
    sheet.hidden = false;
    document.body.classList.add("sheet-open");
    openSheet = sheet;
    var gen = sheetGen;
    requestAnimationFrame(function () {
      if (gen !== sheetGen) return;
      $("backdrop").classList.add("show");
      sheet.classList.add("show");
    });
    var focusable = sheet.querySelector("select, button, input");
    if (focusable && !/iPhone|iPad/.test(navigator.userAgent)) focusable.focus({ preventScroll: true });
  }
  function hideSheets() {
    sheetGen++;
    var gen = sheetGen;
    Array.prototype.forEach.call(document.querySelectorAll(".sheet"), function (s) {
      s.classList.remove("show");
      setTimeout(function () { if (gen === sheetGen && !s.classList.contains("show")) s.hidden = true; }, 240);
    });
    $("backdrop").classList.remove("show");
    setTimeout(function () { if (gen === sheetGen) $("backdrop").hidden = true; }, 220);
    document.body.classList.remove("sheet-open");
    openSheet = null;
  }

  function toast(text, actionLabel, action, ms) {
    var el = $("toast");
    $("toastText").textContent = text;
    var btn = $("toastAction");
    if (actionLabel) {
      btn.hidden = false;
      btn.textContent = actionLabel;
      btn.onclick = function () { hideToast(); action && action(); };
    } else {
      btn.hidden = true;
      btn.onclick = null;
    }
    el.hidden = false;
    requestAnimationFrame(function () { el.classList.add("show"); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, ms || 4200);
  }
  function hideToast() {
    var el = $("toast");
    el.classList.remove("show");
    setTimeout(function () { el.hidden = true; }, 200);
  }

  /* ---------- data sheet ---------- */
  function counts() {
    var tasks = S.buildPayload("tasks").data.tasks.days || {};
    var mood = S.buildPayload("mood").data.mood.days || {};
    var days = Object.keys(tasks);
    var total = days.reduce(function (n, k) { return n + tasks[k].length; }, 0);
    var done = days.reduce(function (n, k) { return n + tasks[k].filter(function (t) { return t.done; }).length; }, 0);
    return { days: days.length, total: total, done: done, moodDays: Object.keys(mood).length };
  }
  function renderDataSheet() {
    var c = counts();
    var city = P.cityById(settings.city);
    var rows = [
      { part: "tasks", name: "التاسكات", info: c.days ? num(c.days) + " " + daysWord(c.days) + " · " + num(c.total) + " " + tasksWord(c.total) : "لسه فاضي" },
      { part: "mood", name: "المزاج", info: c.moodDays ? num(c.moodDays) + " " + daysWord(c.moodDays) + " متسجل" : "لسه فاضي" },
      { part: "settings", name: "إعدادات المواقيت", info: (city ? city.name.replace(/\s*\(.*\)$/, "") : "موقع مخصص") + " · " + num(settings.dayStart) + " الصبح" }
    ];
    var ul = $("partsList");
    ul.textContent = "";
    rows.forEach(function (r) {
      var li = document.createElement("li");
      var info = document.createElement("div");
      info.className = "part-info";
      var b = document.createElement("b");
      b.textContent = r.name;
      var small = document.createElement("small");
      small.textContent = r.info;
      info.appendChild(b); info.appendChild(small);

      var dl = document.createElement("button");
      dl.type = "button"; dl.className = "mini"; dl.textContent = "تنزيل";
      dl.onclick = function () { exportPart(r.part); };

      var sh = document.createElement("button");
      sh.type = "button"; sh.className = "mini"; sh.textContent = "ابعت";
      sh.onclick = function () { sharePart(r.part); };

      li.appendChild(info); li.appendChild(dl); li.appendChild(sh);
      ul.appendChild(li);
    });

    var secSafety = S.lastSectionSafety ? S.lastSectionSafety() : null;
    if ($("btnSectionSafety")) $("btnSectionSafety").hidden = !secSafety;
    var safety = S.lastSafety();
    var secShow = secSafety;
    if (safety || secShow) {
      $("safetyBlock").hidden = false;
      if ($("btnSafety")) $("btnSafety").hidden = !safety;
      var pick = safety || secShow;
      var d = new Date(pick.at);
      var dayTxt = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long" }).format(d);
      var timeTxt = new Intl.DateTimeFormat("ar-EG", { hour: "numeric", minute: "2-digit" }).format(d);
      var secName = pick.section === "kids" ? "الأولاد" : pick.section === "traits" ? "السمات" : pick.section === "habits" ? "العادات" : pick.section === "home" ? "البيت" : "";
      $("safetyNote").textContent = dayTxt + " · " + timeTxt + (pick.reason ? " · " + pick.reason : (secName ? " · نسخة أمان قبل استرجاع " + secName : ""));
    } else {
      $("safetyBlock").hidden = true;
    }
  }

  function exportPart(part) {
    S.download(S.buildPayload(part), S.fileName(part));
    toast("نزل ملف " + S.PART_NAMES[part] + " لوحده.");
  }
  function sharePart(part) {
    S.shareOrDownload(S.buildPayload(part), S.fileName(part), "رفيق — " + S.PART_NAMES[part]).then(function (how) {
      if (how === "downloaded") toast("المشاركة مش متاحة هنا، نزّلناه لك ملف.");
    });
  }

  /* ---------- import ---------- */
  function onFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = S.parseImport(String(reader.result || ""));
      if (!parsed.ok) { toast(parsed.error); return; }
      pendingImport = parsed.payload;
      renderImportPreview(file.name, parsed.payload);
      showSheet("sheetImport");
    };
    reader.onerror = function () { toast("مش قادر أقرأ الملف."); };
    reader.readAsText(file);
  }

  function renderImportPreview(name, payload) {
    $("importFile").textContent = name;
    var pv = S.previewImport(payload);
    var ul = $("importPreview");
    ul.textContent = "";
    pv.rows.forEach(function (r) {
      var li = document.createElement("li");
      var info = document.createElement("div");
      info.className = "part-info";
      var b = document.createElement("b");
      b.textContent = r.name;
      var small = document.createElement("small");
      small.textContent = arDigits(r.summary);
      var detail = document.createElement("small");
      detail.textContent = arDigits(r.detail);
      info.appendChild(b); info.appendChild(small); info.appendChild(detail);
      li.appendChild(info);
      ul.appendChild(li);
    });
    $("importSettingsWrap").hidden = !pv.hasSettings;
    $("importSettings").checked = false;
    $("importNote").textContent = "مش هيتم مسح أي حاجة عندك. الموجود بيفضل زي ما هو، والناقص بس هو اللي بيتضاف. وفي نسخة أمان بتتحفظ قبل الإضافة.";
  }

  function applyPendingImport() {
    if (!pendingImport) return;
    var result = S.applyImport(pendingImport, { useSettings: $("importSettings").checked });
    pendingImport = null;
    hideSheets();
    renderAll();
    var bits = [];
    if (result.tasksAdded) bits.push(num(result.tasksAdded) + " " + tasksWord(result.tasksAdded));
    if (result.moodAdded) bits.push(result.moodAdded === 1 ? "يوم مزاج" : result.moodAdded === 2 ? "يومين مزاج" : num(result.moodAdded) + " " + daysWord(result.moodAdded) + " مزاج");
    if (result.settingsApplied) bits.push("الإعدادات");
    var text = bits.length ? "اتضاف: " + bits.join(" · ") : "مفيش جديد يتضاف، كله موجود عندك.";
    toast(text, "تراجع", function () { undoLastImport(); }, 6000);
  }

  function undoLastImport() {
    var safety = S.lastSafety();
    if (!safety || !safety.payload) { toast("مفيش نسخة أمان أترجع لها."); return; }
    S.replaceAll(safety.payload);
    settings = S.getSettings();
    applyTheme();
    renderAll();
    toast("رجعنا زي ما كان قبل الاستيراد.");
  }

  /* ---------- settings sheet ---------- */
  function renderSettingsSheet() {
    var secS = S.lastSectionSafety ? S.lastSectionSafety() : null;
    if ($("btnSectionSafety")) $("btnSectionSafety").hidden = !secS;
    if (secS && $("safetyBlock")) $("safetyBlock").hidden = false;
    var sel = $("setCity");
    if (!sel.children.length) {
      P.CITIES.forEach(function (c) {
        var o = document.createElement("option");
        o.value = c.id; o.textContent = c.name;
        sel.appendChild(o);
      });
    }
    sel.value = P.cityById(settings.city) ? settings.city : "custom";
    $("setDayStart").value = String(settings.dayStart);
    $("setMethod").value = settings.method;
    $("setMadhab").value = settings.madhab;
    $("setTheme").value = settings.theme || "auto";

    var offs = $("offsets");
    if (!offs.children.length) {
      ["fajr", "dhuhr", "asr", "maghrib", "isha"].forEach(function (id) {
        var label = document.createElement("label");
        label.textContent = P.NAMES[id];
        var inp = document.createElement("input");
        inp.type = "number"; inp.min = "-30"; inp.max = "30"; inp.step = "1";
        inp.dataset.offset = id;
        inp.setAttribute("inputmode", "numeric");
        inp.setAttribute("aria-label", "تعديل دقايق " + P.NAMES[id]);
        label.appendChild(inp);
        offs.appendChild(label);
      });
    }
    Array.prototype.forEach.call(offs.querySelectorAll("input"), function (inp) {
      inp.value = String(settings.offsets[inp.dataset.offset] || 0);
    });
    renderPrayerPreview();
  }

  function renderPrayerPreview() {
    var t = P.forSettings(new Date(), settings);
    var wrap = $("prayerPreview");
    wrap.textContent = "";
    P.PRAYER_IDS.forEach(function (id) {
      var cell = document.createElement("span");
      var n = document.createElement("span");
      n.textContent = P.NAMES[id];
      var b = document.createElement("b");
      b.textContent = P.formatTime(t[id]);
      cell.appendChild(n); cell.appendChild(b);
      wrap.appendChild(cell);
    });
  }

  function updateSettings(patch) {
    settings = S.saveSettings(patch);
    applyTheme();
    renderHeader();
    renderPrayer();
    renderPrayerPreview();
    renderDataSheet();
  }

  /* ---------- events ---------- */
  function wire() {
    $("taskForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var input = $("taskInput");
      var t = S.addTask(dayKey, input.value);
      if (!t) { input.focus(); return; }
      input.value = "";
      renderTasks();
      renderScore();
      input.focus();
    });

    $("taskList").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-act]");
      if (!btn) return;
      var li = btn.closest(".task");
      var id = li && li.dataset.id;
      if (!id) return;
      if (btn.dataset.act === "toggle") {
        S.toggleTask(dayKey, id);
        renderTasks(); renderScore();
      } else if (btn.dataset.act === "delete") {
        var removed = S.deleteTask(dayKey, id);
        renderTasks(); renderScore();
        if (removed) toast("اتشال: " + removed.task.text, "رجّعه", function () {
          S.restoreTask(dayKey, removed.task, removed.index);
          renderTasks(); renderScore();
        });
      }
    });

    $("moods").addEventListener("click", function (e) {
      var btn = e.target.closest("[data-mood]");
      if (!btn) return;
      var m = S.setMood(dayKey, btn.dataset.mood);
      renderMood(); renderScore();
      if (!m) toast("شيلنا تسجيل المزاج.");
    });

    $("btnSettings").addEventListener("click", function () { renderSettingsSheet(); showSheet("sheetSettings"); });
    $("btnCity").addEventListener("click", function () { renderSettingsSheet(); showSheet("sheetSettings"); });
    $("btnData").addEventListener("click", function () { renderDataSheet(); showSheet("sheetData"); });
    $("btnParts").addEventListener("click", function () { renderDataSheet(); showSheet("sheetData"); });

    $("btnSave").addEventListener("click", function () {
      S.saveSafety("نسخة يدوية");
      S.download(S.buildPayload("all"), S.fileName("all"));
      toast("نزلت نسخة كاملة على تليفونك.");
    });
    $("btnSave2").addEventListener("click", function () {
      S.saveSafety("نسخة يدوية");
      S.download(S.buildPayload("all"), S.fileName("all"));
      toast("نزلت نسخة كاملة على تليفونك.");
    });
    $("btnSafety").addEventListener("click", function () {
      var safety = S.lastSafety();
      if (!safety) return;
      S.download(safety.payload, "rafiq-safety.json");
      toast("نزلت آخر نسخة أمان.");
    });
    if ($("btnSectionSafety")) {
      $("btnSectionSafety").addEventListener("click", function () {
        var entry = S.lastSectionSafety ? S.lastSectionSafety() : null;
        if (!entry) return;
        if (!S.restoreSectionSafety(entry)) { toast("معرفناش نرجّع النسخة — المساحة مليانة."); return; }
        renderAll();
        toast("رجّعنا بيانات " + (entry.section === "kids" ? "الأولاد" : entry.section === "traits" ? "السمات" : entry.section === "habits" ? "العادات" : "البيت") + " زي ما كانت قبل الاسترجاع.");
      });
    }

    $("btnImport").addEventListener("click", function () { $("fileInput").click(); });
    $("btnImport2").addEventListener("click", function () { $("fileInput").click(); });
    $("fileInput").addEventListener("change", function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = "";
      onFile(f);
    });
    $("btnApplyImport").addEventListener("click", applyPendingImport);

    $("backdrop").addEventListener("click", hideSheets);
    document.addEventListener("click", function (e) {
      if (e.target && e.target.closest && e.target.closest("[data-close]")) hideSheets();
    });
    window.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && (openSheet || document.body.classList.contains("sheet-open"))) hideSheets();
    }, true);

    $("setDayStart").addEventListener("change", function (e) {
      var oldKey = dayKey;
      updateSettings({ dayStart: Number(e.target.value) });
      var newKey = S.dayKey(new Date(), settings.dayStart);
      if (newKey !== oldKey) { dayKey = newKey; renderTasks(); renderMood(); renderScore(); }
    });
    $("setCity").addEventListener("change", function (e) {
      var city = P.cityById(e.target.value);
      updateSettings({ city: e.target.value, lat: city ? city.lat : settings.lat, lng: city ? city.lng : settings.lng });
    });
    $("setMethod").addEventListener("change", function (e) { updateSettings({ method: e.target.value }); });
    $("setMadhab").addEventListener("change", function (e) { updateSettings({ madhab: e.target.value }); });
    $("setTheme").addEventListener("change", function (e) { updateSettings({ theme: e.target.value }); });
    $("offsets").addEventListener("change", function (e) {
      var inp = e.target.closest("[data-offset]");
      if (!inp) return;
      var v = Math.max(-30, Math.min(30, Number(inp.value) || 0));
      inp.value = String(v);
      var offs = Object.assign({}, settings.offsets);
      offs[inp.dataset.offset] = v;
      updateSettings({ offsets: offs });
    });
  }

  /* ---------- ticker ---------- */
  function tick() {
    var key = S.dayKey(new Date(), settings.dayStart);
    if (key !== dayKey) {
      dayKey = key;
      renderHeader();
      renderScore();
      renderTasks();
      renderMood();
    }
    renderPrayer();
  }

  /* ---------- جسر بسيط للأقسام التانية (الأولاد) ---------- */
  window.RafiqUI = { showSheet: showSheet, hideSheets: hideSheets, toast: toast };

  applyTheme();
  renderAll();
  wire();
  renderSettingsSheet();
  setInterval(tick, 20000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) tick(); });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () { /* offline shell is a bonus */ });
    });
  }
})();
