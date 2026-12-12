/* رفيق — نجوم تحفيز الولد: نجوم إنجاز، مستويات وشكل بيكبر، ألقاب، تحدّي أسبوعي، احتفال محلي، ومفاجأة يختارها هو.
   كله على الجهاز. النجمة مابتتنزلش أبدًا، مفيش مقارنة بين ولد وولد، مفيش عقاب ولا خصم، ومفيش فلوس ولا حاجة بتتشرى.
   النقاط المالية بتفضل في نظام النقاط لوحده. */
(function (root) {
  "use strict";

  var KEY = "rafiq.kidstars.v1";
  var VERSION = 1;
  var ARF = new Intl.NumberFormat("ar-EG");
  function num(v) { return ARF.format(v); }
  function starsWord(n) {
    if (n === 1) return "نجمة واحدة";
    if (n === 2) return "نجمتين";
    if (n >= 3 && n <= 10) return num(n) + " نجوم";
    return num(n) + " نجمة";
  }
  function daysWord(n) {
    if (n === 1) return "يوم واحد";
    if (n === 2) return "يومين";
    if (n >= 3 && n <= 10) return num(n) + " أيام";
    return num(n) + " يوم";
  }

  var MILESTONES = [
    { id: "t10",  group: "tasks",  need: 10,  label: "١٠ مهام" },
    { id: "t25",  group: "tasks",  need: 25,  label: "٢٥ مهمة" },
    { id: "t50",  group: "tasks",  need: 50,  label: "٥٠ مهمة" },
    { id: "t100", group: "tasks",  need: 100, label: "١٠٠ مهمة" },
    { id: "w50",  group: "week",   need: 50,  label: "٥٠٪ في الأسبوع" },
    { id: "w75",  group: "week",   need: 75,  label: "٧٥٪ في الأسبوع" },
    { id: "w100", group: "week",   need: 100, label: "١٠٠٪ في الأسبوع" },
    { id: "s3",   group: "streak", need: 3,   label: "٣ أيام ورا بعض" },
    { id: "s7",   group: "streak", need: 7,   label: "٧ أيام ورا بعض" },
    { id: "s14",  group: "streak", need: 14,  label: "١٤ يوم ورا بعض" },
    { id: "s30",  group: "streak", need: 30,  label: "٣٠ يوم ورا بعض" }
  ];

  /* كل ٥ نجوم = مستوى ولقب جديد، والشكل بيكبر مع المستوى */
  var TITLES = ["بذرة صغيرة", "برعم", "شتلة", "شجرة صغيرة", "شجرة وارفة", "شجرة مثمرة", "بستان صغير", "بستان كبير"];
  var SHAPES = ["seed", "sprout", "plant", "tree", "tree-fruit"];

  var CHALLENGES = [
    { id: "c-days", title: "٥ أيام فيهم مهمة يومية", target: 5, kind: "days" },
    { id: "c-tasks", title: "١٠ مهام في الأسبوع", target: 10, kind: "done" },
    { id: "c-weekly", title: "٣ مهام أسبوعية", target: 3, kind: "weekly" },
    { id: "c-follow", title: "٧ أيام متابعة", target: 7, kind: "days" }
  ];

  var SURPRISES = [
    "حكاية قبل النوم تختارها إنت",
    "نشاط في البيت مع الأسرة",
    "لعبة جماعية في الحديقة",
    "أغنية أو نشيد نسمعه مع بعض",
    "رسمة نعملها سوا",
    "وقت حكايات مع بابا وماما",
    "نلعب لعبة مفيدة سوا",
    "نعمل حاجة حلوة بإيدينا"
  ];

  function K() { return root.RafiqKids || null; }
  function S() { return root.RafiqStore || null; }

  function read() {
    var doc = null;
    try { doc = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object") doc = {};
    if (!doc.kids || typeof doc.kids !== "object") doc.kids = {};
    return doc;
  }
  function save(doc) {
    doc.version = VERSION;
    doc.updatedAt = new Date().toISOString();
    try { localStorage.setItem(KEY, JSON.stringify(doc)); return true; } catch (e) { return false; }
  }
  function rec(kidId) {
    var doc = read();
    var r = doc.kids[kidId];
    if (!r || typeof r !== "object") r = { earned: [], earnedAt: {}, seen: 0, surprises: {}, challengeStars: {}, weekCelebrated: "" };
    if (!Array.isArray(r.earned)) r.earned = [];
    if (!r.earnedAt || typeof r.earnedAt !== "object") r.earnedAt = {};
    if (!r.surprises || typeof r.surprises !== "object") r.surprises = {};
    if (!r.challengeStars || typeof r.challengeStars !== "object") r.challengeStars = {};
    return r;
  }
  function writeRec(kidId, r) {
    var doc = read();
    doc.kids[kidId] = r;
    return save(doc);
  }

  function dayStart() {
    try { var st = S(); return st && st.getSettings ? st.getSettings().dayStart : 4; } catch (e) { return 4; }
  }
  function dayKeyOf(d) { try { return S().dayKey(d, dayStart()); } catch (e) { return ""; } }
  function weekKeyOf(d) { try { return K().weekKey(d, dayStart()); } catch (e) { return ""; } }

  function isDone(entry) { return !!(entry && (entry.done || entry.approved)); }

  /* ---------- الحساب من بيانات الولد نفسها ---------- */
  function stats(kidId) {
    var out = { tasks: 0, weekPct: 0, weekDone: 0, weekTotal: 0, streak: 0, bestStreak: 0, weekDays: 0, weekTasksDone: 0, weeklyDone: 0 };
    var doc = K() && K().getKid ? K().getKid(kidId) : null;
    if (!doc) return out;
    var now = new Date();
    var wk = weekKeyOf(now);
    var daily = doc.tasks.filter(function (t) { return t.type !== "weekly"; });
    var weekly = doc.tasks.filter(function (t) { return t.type === "weekly"; });

    doc.tasks.forEach(function (t) {
      Object.keys(t.checks || {}).forEach(function (k) {
        if (isDone(t.checks[k])) out.tasks++;
      });
    });

    var total = 0, done = 0, days = 0;
    for (var i = 0; i < 7; i++) {
      var d = new Date(now.getTime());
      d.setDate(d.getDate() - i);
      if (weekKeyOf(d) !== wk) continue;
      var k = dayKeyOf(d);
      var dayAny = false;
      daily.forEach(function (t) {
        total++;
        if (isDone(t.checks && t.checks[k])) { done++; dayAny = true; }
      });
      if (dayAny) days++;
    }
    weekly.forEach(function (t) {
      total++;
      if (isDone(t.checks && t.checks[wk])) { done++; out.weeklyDone++; }
    });
    out.weekDone = done;
    out.weekTotal = total;
    out.weekPct = total ? Math.round((done / total) * 100) : 0;
    out.weekDays = days;
    out.weekTasksDone = done;

    /* السلسلة: أيام ورا بعض فيهم إنجاز. لو النهاردة لسه فاضي، بنحسب من إمبارح من غير ما نكسر حاجة */
    var run = 0;
    for (var j = 0; j < 200; j++) {
      var day = new Date(now.getTime());
      day.setDate(day.getDate() - j);
      var kk = dayKeyOf(day);
      var any = false;
      daily.forEach(function (t) { if (isDone(t.checks && t.checks[kk])) any = true; });
      if (any) run++;
      else if (j === 0) continue;
      else break;
    }
    out.streak = run;

    /* أطول سلسلة اتسجلت قبل كده: عشان الكسر ما يبقاش خسارة */
    var r = rec(kidId);
    if (run > (Number(r.bestStreak) || 0)) { r.bestStreak = run; writeRec(kidId, r); }
    out.bestStreak = Math.max(run, Number(r.bestStreak) || 0);
    return out;
  }

  function challenge(kidId, st) {
    var wi = weekIndex();
    var ch = CHALLENGES[wi % CHALLENGES.length];
    var s = st || stats(kidId);
    var val = ch.kind === "days" ? s.weekDays : (ch.kind === "weekly" ? s.weeklyDone : s.weekTasksDone);
    return { id: ch.id, title: ch.title, target: ch.target, value: Math.min(val, ch.target), pct: Math.min(100, Math.round((val / ch.target) * 100)), done: val >= ch.target, weekKey: weekKeyOf(new Date()) };
  }

  function weekIndex() {
    var d = new Date();
    var start = new Date(d.getFullYear(), 0, 1);
    return Math.floor((d - start) / 604800000);
  }

  /* ---------- النجوم: بتزيد بس، وبتتسجل أول ما تتحقق ---------- */
  function sync(kidId) {
    var st = stats(kidId);
    var r = rec(kidId);
    var added = [];
    MILESTONES.forEach(function (m) {
      var met = m.group === "tasks" ? st.tasks >= m.need : (m.group === "week" ? st.weekPct >= m.need : st.streak >= m.need);
      if (met && r.earned.indexOf(m.id) < 0) {
        r.earned.push(m.id);
        r.earnedAt[m.id] = new Date().toISOString();
        added.push(m);
      }
    });
    /* نجمة التحدّي الأسبوعي: مرة واحدة لكل أسبوع، وبتفضل بعد كده */
    var ch = challenge(kidId, st);
    if (ch.done && !r.challengeStars[ch.weekKey]) {
      r.challengeStars[ch.weekKey] = ch.title;
      added.push({ id: "ch-" + ch.weekKey, label: "تحدّي الأسبوع: " + ch.title });
    }
    if (added.length) {
      r.pending = (Array.isArray(r.pending) ? r.pending : []).concat(added.map(function (m) { return m.label; }));
      writeRec(kidId, r);
    }
    return { rec: r, added: added, stats: st, challenge: ch };
  }

  function challengeStarCount(r) { return Object.keys(r.challengeStars || {}).length; }

  function levelOf(kidId) {
    var r = rec(kidId);
    var stars = r.earned.length + challengeStarCount(r);
    var lvl = Math.floor(stars / 5) + 1;
    var idx = Math.min(lvl - 1, TITLES.length - 1);
    return {
      stars: stars,
      level: lvl,
      title: TITLES[idx],
      shape: SHAPES[Math.min(lvl - 1, SHAPES.length - 1)],
      nextAt: lvl * 5,
      toNext: Math.max(0, lvl * 5 - stars),
      isTop: lvl >= TITLES.length
    };
  }

  /* ---------- مفاجأة الأسبوع: غير مادية وهو اللي يختارها ---------- */
  function surpriseOptions(kidId) {
    var wi = weekIndex() + String(kidId).length;
    var out = [];
    for (var i = 0; i < 3; i++) out.push(SURPRISES[(wi * 3 + i) % SURPRISES.length]);
    return out;
  }
  function surpriseOf(kidId) {
    var r = rec(kidId);
    return r.surprises[weekKeyOf(new Date())] || "";
  }
  function pickSurprise(kidId, name) {
    var r = rec(kidId);
    r.surprises[weekKeyOf(new Date())] = String(name || "").slice(0, 80);
    writeRec(kidId, r);
    return r.surprises[weekKeyOf(new Date())];
  }

  /* ---------- احتفال محلي (نفس احتفال الكبار، كله على الجهاز) ---------- */
  /* أيقونات مرسومة جوه التطبيق بدل الإيموجي، عشان الشكل يبقى واحد على أي جهاز */
  function iconSvg(kind) {
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "gm-cel-ic");
    svg.setAttribute("aria-hidden", "true");
    function add(tag, attrs) {
      var n = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
      svg.appendChild(n);
      return n;
    }
    if (kind === "sun") {
      add("circle", { cx: 12, cy: 12, r: 4.6, fill: "#e6b84a" });
      for (var i = 0; i < 8; i++) {
        var a = (Math.PI * 2 * i) / 8;
        var x1 = 12 + Math.cos(a) * 7.2, y1 = 12 + Math.sin(a) * 7.2;
        var x2 = 12 + Math.cos(a) * 9.6, y2 = 12 + Math.sin(a) * 9.6;
        add("line", { x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1), stroke: "#d9a63a", "stroke-width": 1.7, "stroke-linecap": "round" });
      }
    } else if (kind === "castle") {
      add("path", { d: "M3 20V9h4V6h3v3h4V6h3v3h4v11z", fill: "#b7cdb9", stroke: "#5C8A6B", "stroke-width": 1.4, "stroke-linejoin": "round" });
      add("rect", { x: 10.4, y: 14, width: 3.2, height: 6, rx: 1, fill: "#5C8A6B" });
    } else {
      add("path", { d: "M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5 6.1 20.6l1.2-6.5L2.5 9.5l6.6-.9z", fill: "#e6b84a", stroke: "#c99a2e", "stroke-width": 1.2 });
    }
    return svg;
  }

  function celebrate(lines) {
    if (!document.body || document.querySelector(".gm-cel")) return;
    var wrap = el("div", "gm-cel");
    var card = el("div", "gm-cel-card");
    var title = el("b", "gm-cel-title");
    title.appendChild(iconSvg("star"));
    title.appendChild(el("span", null, "أحسنت"));
    card.appendChild(title);
    (lines || []).forEach(function (t) {
      var o = (t && typeof t === "object") ? t : { text: String(t || ""), icon: "star" };
      var line = el("span", "gm-cel-line");
      line.appendChild(iconSvg(o.icon || "star"));
      line.appendChild(el("span", null, o.text || ""));
      card.appendChild(line);
    });
    card.appendChild(el("small", "gm-cel-hint", "دوس في أي مكان تكمل"));
    wrap.appendChild(card);
    var colors = ["#5C8A6B", "#d9b382", "#b7cdb9", "#e6c86e"];
    for (var i = 0; i < 14; i++) {
      var c = el("i", "gm-cel-conf");
      c.style.left = (6 + Math.round(Math.random() * 88)) + "%";
      c.style.animationDelay = (Math.random() * 1.2).toFixed(2) + "s";
      c.style.background = colors[i % colors.length];
      wrap.appendChild(c);
    }
    var close = function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); };
    wrap.addEventListener("click", close);
    setTimeout(close, 5200);
    document.body.appendChild(wrap);
  }

  function celebrateIfNew(kidId, s) {
    var r = rec(kidId);
    var lines = [];
    var pend = Array.isArray(r.pending) ? r.pending.slice() : [];
    pend.forEach(function (l) { lines.push({ icon: "star", text: "نجمة جديدة: " + l }); });
    if (pend.length) r.pending = [];
    var lv = levelOf(kidId);
    var starsNow = r.earned.length + challengeStarCount(r);
    var wk = weekKeyOf(new Date());
    if (s.stats.weekPct >= 100 && s.stats.weekTotal > 0 && r.weekCelebrated !== wk) {
      lines.push({ icon: "castle", text: "خلصت أسبوعك كله ١٠٠٪" });
      r.weekCelebrated = wk;
    }
    if (lv.level > Number(r.lastLevel || 1)) {
      lines.push({ icon: "sun", text: "مستوى جديد: " + num(lv.level) + " · " + lv.title });
      r.lastLevel = lv.level;
    }
    if (!lines.length) return;
    r.seen = starsNow;
    writeRec(kidId, r);
    celebrate(lines);
  }

  /* ---------- الرسم ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  var NS = "http://www.w3.org/2000/svg";

  function starSvg(on) {
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "kst-star-svg" + (on ? " on" : ""));
    svg.setAttribute("aria-hidden", "true");
    var p = document.createElementNS(NS, "path");
    p.setAttribute("d", "M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5 6.1 20.6l1.2-6.5L2.5 9.5l6.6-.9z");
    p.setAttribute("fill", on ? "#e6b84a" : "none");
    p.setAttribute("stroke", on ? "#c99a2e" : "#cfc3a8");
    p.setAttribute("stroke-width", "1.4");
    svg.appendChild(p);
    return svg;
  }

  /* شكل بيكبر مع المستوى: بذرة ← برعم ← شتلة ← شجرة ← شجرة مثمرة */
  function plantSvg(level) {
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("class", "kst-plant");
    svg.setAttribute("aria-hidden", "true");
    function add(tag, attrs) {
      var n = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
      svg.appendChild(n);
      return n;
    }
    add("ellipse", { cx: 50, cy: 88, rx: 30, ry: 6, fill: "#e8dfc9" });
    if (level <= 1) {
      add("ellipse", { cx: 50, cy: 82, rx: 9, ry: 7, fill: "#8d7b5a" });
      add("path", { d: "M50 78c0-6 3-9 6-11", stroke: "#7d9b6a", "stroke-width": 2.4, fill: "none", "stroke-linecap": "round" });
    } else if (level === 2) {
      add("path", { d: "M50 86V62", stroke: "#6f8f5f", "stroke-width": 3.4, fill: "none", "stroke-linecap": "round" });
      add("ellipse", { cx: 42, cy: 62, rx: 9, ry: 5.5, fill: "#8fae74", transform: "rotate(-18 42 62)" });
      add("ellipse", { cx: 58, cy: 58, rx: 8, ry: 5, fill: "#a2bd85", transform: "rotate(16 58 58)" });
    } else if (level === 3) {
      add("path", { d: "M50 86V44", stroke: "#6f8f5f", "stroke-width": 4, fill: "none", "stroke-linecap": "round" });
      add("ellipse", { cx: 38, cy: 66, rx: 12, ry: 7, fill: "#8fae74", transform: "rotate(-20 38 66)" });
      add("ellipse", { cx: 62, cy: 58, rx: 11, ry: 6.5, fill: "#a2bd85", transform: "rotate(18 62 58)" });
      add("ellipse", { cx: 40, cy: 48, rx: 10, ry: 6, fill: "#9dba80", transform: "rotate(-14 40 48)" });
    } else {
      add("path", { d: "M50 88V40", stroke: "#7a6a4a", "stroke-width": 5, fill: "none", "stroke-linecap": "round" });
      add("circle", { cx: 50, cy: 34, r: 20, fill: "#8fae74" });
      add("circle", { cx: 34, cy: 44, r: 13, fill: "#9dba80" });
      add("circle", { cx: 66, cy: 44, r: 13, fill: "#a2bd85" });
      add("circle", { cx: 50, cy: 20, r: 11, fill: "#a8c48c" });
      if (level >= 5) {
        add("circle", { cx: 40, cy: 30, r: 3.6, fill: "#d98aa8" });
        add("circle", { cx: 60, cy: 38, r: 3.6, fill: "#e6b84a" });
        add("circle", { cx: 52, cy: 22, r: 3.4, fill: "#c25b5b" });
      }
      if (level >= 6) {
        add("circle", { cx: 30, cy: 50, r: 3.2, fill: "#d98aa8" });
        add("circle", { cx: 70, cy: 50, r: 3.2, fill: "#e6b84a" });
      }
    }
    return svg;
  }

  /* ---------- كارت النجوم جوه شاشة الولد ---------- */
  function kidBlock(doc) {
    if (!doc || !doc.id) return null;
    var s = sync(doc.id);
    var r = s.rec;
    var st = s.stats;
    var lv = levelOf(doc.id);
    var ch = s.challenge;

    var wrap = el("div", "kst-wrap");

    var head = el("div", "kst-head");
    head.appendChild(el("b", "kst-title", "نجوم التحفيز"));
    head.appendChild(el("span", "kst-count", num(lv.stars) + " نجمة"));
    wrap.appendChild(head);

    var lvRow = el("div", "kst-level");
    lvRow.appendChild(plantSvg(lv.level));
    var lvTxt = el("div", "kst-level-txt");
    lvTxt.appendChild(el("b", "kst-level-name", "المستوى " + num(lv.level) + " · " + lv.title));
    lvTxt.appendChild(el("small", "kst-level-sub", lv.isTop ? "وصلت لآخر مستوى — والنجوم بتزيد" : ("فاضل " + starsWord(lv.toNext) + " للمستوى اللي بعده")));
    var lvBar = el("div", "home-bar");
    var lvFill = el("i", "home-bar-fill");
    lvFill.style.width = Math.max(4, Math.round(((lv.stars % 5) / 5) * 100)) + "%";
    lvBar.appendChild(lvFill);
    lvTxt.appendChild(lvBar);
    lvRow.appendChild(lvTxt);
    wrap.appendChild(lvRow);

    var strip = el("div", "kst-stars");
    MILESTONES.forEach(function (m) {
      var got = r.earned.indexOf(m.id) >= 0;
      var box = el("span", "kst-star" + (got ? " on" : ""));
      box.appendChild(starSvg(got));
      box.appendChild(el("small", null, m.label));
      strip.appendChild(box);
    });
    wrap.appendChild(strip);

    var chBox = el("div", "kst-challenge" + (ch.done ? " is-done" : ""));
    var chHead = el("div", "kst-ch-head");
    chHead.appendChild(el("b", null, "تحدّي الأسبوع: " + ch.title));
    chHead.appendChild(el("span", "kst-ch-xp", num(ch.value) + " من " + num(ch.target)));
    chBox.appendChild(chHead);
    var chBar = el("div", "home-bar");
    var chFill = el("i", "home-bar-fill");
    chFill.style.width = Math.max(4, ch.pct) + "%";
    chBar.appendChild(chFill);
    chBox.appendChild(chBar);
    chBox.appendChild(el("small", "kst-ch-lbl", ch.done ? "خلصت التحدّي — خدت نجمة الأسبوع" : "كمّل وهو بيتحرك لوحده"));
    wrap.appendChild(chBox);

    var wkBox = el("div", "kst-week");
    var wkHead = el("div", "kst-week-head");
    wkHead.appendChild(el("span", null, "أسبوعك"));
    wkHead.appendChild(el("b", null, num(st.weekPct) + "٪"));
    wkBox.appendChild(wkHead);
    var bar = el("div", "home-bar");
    var fill = el("i", "home-bar-fill");
    fill.style.width = Math.max(4, st.weekPct) + "%";
    bar.appendChild(fill);
    wkBox.appendChild(bar);
    wkBox.appendChild(el("small", "kst-week-lbl", st.weekTotal ? (num(st.weekDone) + " من " + num(st.weekTotal) + " خلصوا الأسبوع ده") : "لسه مفيش مهام في الأسبوع ده"));
    wkBox.appendChild(el("small", "kst-week-lbl", "أطول سلسلة: " + daysWord(st.bestStreak) + " — والنجوم اللي خدتها بتفضل معاك دايمًا"));
    wrap.appendChild(wkBox);

    var picked = surpriseOf(doc.id);
    var sBox = el("div", "kst-surprise");
    sBox.appendChild(el("div", "kst-sec-title", "مفاجأة الأسبوع"));
    if (picked) {
      sBox.appendChild(el("p", "kst-picked", "اخترت: " + picked));
    } else {
      sBox.appendChild(el("p", "kst-hint", "اختار حاجة تعملها الأسبوع ده — مفيش فلوس ومفيش حاجة بتتشرى."));
      var opts = el("div", "kst-picks");
      surpriseOptions(doc.id).forEach(function (name) {
        var b = el("button", "btn small", name);
        b.type = "button";
        b.addEventListener("click", function () {
          pickSurprise(doc.id, name);
          if (root.RafiqKidsUI && root.RafiqKidsUI.openKid) root.RafiqKidsUI.openKid(doc.id);
        });
        opts.appendChild(b);
      });
      sBox.appendChild(opts);
    }
    wrap.appendChild(sBox);

    celebrateIfNew(doc.id, s);
    return wrap;
  }

  var api = {
    VERSION: VERSION, MILESTONES: MILESTONES, TITLES: TITLES, CHALLENGES: CHALLENGES, SURPRISES: SURPRISES,
    stats: stats, challenge: challenge, sync: sync, levelOf: levelOf,
    surpriseOptions: surpriseOptions, surpriseOf: surpriseOf, pickSurprise: pickSurprise,
    celebrate: celebrate, kidBlock: kidBlock
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqKidStars = api;
  root.RafiqKidStarsUI = { kidBlock: kidBlock };
})(typeof globalThis !== "undefined" ? globalThis : this);
