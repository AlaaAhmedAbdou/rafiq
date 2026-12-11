/* رفيق — الملاحظات ودفتر اليوميات (بيانات).
   ملاحظات حرة لكل ولد + دفتر يوميات بتاريخ. كل ولد في مفتاحه لوحده، ومفيش أي إرسال خارجي. */
(function (root) {
  "use strict";

  var VERSION = 1;
  var PREFIX = "rafiq.notes.";
  var ARF = new Intl.NumberFormat("ar-EG");
  function n(v) { return ARF.format(v); }
  function pad(v) { return String(v).padStart(2, "0"); }
  function clean(v, max) { return String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }
  function newId(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  /* صور ورسومات محفوظة جوه الجهاز نفسه (data URL) — بنرفض أي حاجة مش صورة أو كبيرة أوي */
  function mediaUrl(v) {
    var s = String(v == null ? "" : v);
    if (!/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) return "";
    return s.length <= 400000 ? s : "";
  }
  function dateKey(d) { var x = d instanceof Date ? d : new Date(); return x.getFullYear() + "-" + pad(x.getMonth() + 1) + "-" + pad(x.getDate()); }
  function parseKey(k) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(k || "")); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null; }
  /* "me" = المساحة الشخصية: نفس المستند المعزول بتاع صاحب التطبيق */
  function kidKey(kidId) { var id = kidId === "me" ? "" : kidId; return PREFIX + String(id || "").slice(0, 40) + ".v1"; }

  var TAGS = ["ملاحظة", "قوة", "محتاج دعم", "فكرة", "موقف"];

  /* ألوان الملاحظة: نفس الأسماء، والتلوين نفسه في CSS */
  var COLORS = ["none", "yellow", "green", "blue", "pink", "purple"];
  function normTags(list, fallbackTag) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (t) {
      var v = clean(t, 20);
      if (v && out.indexOf(v) < 0 && out.length < 4) out.push(v);
    });
    if (!out.length && fallbackTag) out.push(fallbackTag);
    if (!out.length) out.push("ملاحظة");
    return out;
  }
  function normItems(list) {
    var out = [];
    (Array.isArray(list) ? list : []).forEach(function (it) {
      if (!it || typeof it !== "object") return;
      var t = clean(it.text, 160);
      if (!t || out.length >= 40) return;
      out.push({
        id: typeof it.id === "string" && it.id ? it.id.slice(0, 30) : newId("i"),
        text: t,
        done: !!it.done
      });
    });
    return out;
  }
  function normNote(x) {
    if (!x || typeof x !== "object") return null;
    var text = clean(x.text, 600);
    var items = normItems(x.items);
    var image = mediaUrl(x.image);
    var draw = mediaUrl(x.draw);
    if (!text && !items.length && !image && !draw) return null;
    var ts = x.ts && !isNaN(new Date(x.ts).getTime()) ? new Date(x.ts).toISOString() : new Date().toISOString();
    var baseTag = TAGS.indexOf(x.tag) >= 0 ? x.tag : "ملاحظة";
    var tags = normTags(x.tags, x.tags ? null : baseTag);
    return {
      id: typeof x.id === "string" && x.id ? x.id.slice(0, 30) : newId("n"),
      ts: ts,
      text: text,
      tag: tags[0] || baseTag,
      tags: tags,
      color: COLORS.indexOf(x.color) >= 0 ? x.color : "none",
      pinned: !!x.pinned,
      items: items,
      image: image,
      draw: draw
    };
  }
  function normDiary(x) {
    if (!x || typeof x !== "object") return null;
    var text = clean(x.text, 1200);
    if (!text) return null;
    var d = parseKey(x.date) ? String(x.date) : dateKey(new Date());
    return {
      id: typeof x.id === "string" && x.id ? x.id.slice(0, 30) : newId("d"),
      date: d,
      text: text,
      updatedAt: x.updatedAt && !isNaN(new Date(x.updatedAt).getTime()) ? new Date(x.updatedAt).toISOString() : new Date().toISOString()
    };
  }

  function read(kidId) {
    var doc = null;
    try {
      var raw = localStorage.getItem(kidKey(kidId));
      if (raw) doc = JSON.parse(raw);
    } catch (e) { doc = null; }
    if (!doc || typeof doc !== "object") doc = {};
    return {
      version: VERSION,
      notes: (Array.isArray(doc.notes) ? doc.notes : []).map(normNote).filter(Boolean).slice(0, 500),
      diary: (Array.isArray(doc.diary) ? doc.diary : []).map(normDiary).filter(Boolean).slice(0, 1000)
    };
  }
  function write(kidId, doc) {
    doc.version = VERSION;
    try { localStorage.setItem(kidKey(kidId), JSON.stringify(doc)); return true; }
    catch (e) { return false; }
  }

  /* ---------- الملاحظات ---------- */
  function notes(kidId, tag) {
    var list = read(kidId).notes.slice().sort(function (a, b) { return a.ts < b.ts ? 1 : (a.ts > b.ts ? -1 : 0); });
    if (tag && tag !== "all") list = list.filter(function (x) { return x.tag === tag || (x.tags || []).indexOf(tag) >= 0; });
    return list;
  }

  /* لوحة الملاحظات: المثبتة فوق، وبحث، وفلتر وسم */
  function board(kidId, opts) {
    var o = opts || {};
    var q = clean(o.q, 60).toLowerCase();
    var tag = o.tag && o.tag !== "all" ? String(o.tag) : null;
    var list = notes(kidId, "all");
    if (tag) list = list.filter(function (x) { return (x.tags || []).indexOf(tag) >= 0 || x.tag === tag; });
    if (q) {
      list = list.filter(function (x) {
        var hay = [x.text, x.image ? "صورة" : "", x.draw ? "رسمة" : ""].concat(x.tags || []).concat((x.items || []).map(function (i) { return i.text; })).join(" ").toLowerCase();
        return hay.indexOf(q) >= 0;
      });
    }
    var pinned = list.filter(function (x) { return x.pinned; });
    var rest = list.filter(function (x) { return !x.pinned; });
    return { pinned: pinned, others: rest, total: list.length };
  }
  function updateNoteFields(kidId, id, patch) {
    var doc = read(kidId);
    var found = null;
    doc.notes.forEach(function (x) { if (x.id === id) found = x; });
    if (!found) return null;
    var pp = Object.assign({}, patch || {});
    if (pp.tag && !pp.tags) pp.tags = [pp.tag];
    Object.keys(pp).forEach(function (k) { found[k] = pp[k]; });
    var clean2 = normNote(found);
    if (!clean2) return null;
    var idx = doc.notes.indexOf(found);
    doc.notes[idx] = clean2;
    if (!write(kidId, doc)) return null;
    return clean2;
  }
  function togglePin(kidId, id) {
    var doc = read(kidId);
    var cur = null;
    doc.notes.forEach(function (x) { if (x.id === id) cur = x; });
    if (!cur) return null;
    return updateNoteFields(kidId, id, { pinned: !cur.pinned });
  }
  function setMedia(kidId, id, patch) {
    var pp = {};
    if (patch && "image" in patch) pp.image = mediaUrl(patch.image);
    if (patch && "draw" in patch) pp.draw = mediaUrl(patch.draw);
    return updateNoteFields(kidId, id, pp);
  }
  function setColor(kidId, id, color) {
    if (COLORS.indexOf(color) < 0) return null;
    return updateNoteFields(kidId, id, { color: color });
  }
  function setTags(kidId, id, tags) {
    var list = normTags(tags, null);
    return updateNoteFields(kidId, id, { tags: list, tag: list[0] });
  }
  function addItem(kidId, id, text) {
    var t = clean(text, 160);
    if (!t) return null;
    var doc = read(kidId);
    var cur = null;
    doc.notes.forEach(function (x) { if (x.id === id) cur = x; });
    if (!cur) return null;
    if ((cur.items || []).length >= 40) return null;
    var items = (cur.items || []).concat([{ id: newId("i"), text: t, done: false }]);
    return updateNoteFields(kidId, id, { items: items });
  }
  function toggleItem(kidId, id, itemId) {
    var doc = read(kidId);
    var cur = null;
    doc.notes.forEach(function (x) { if (x.id === id) cur = x; });
    if (!cur) return null;
    var items = (cur.items || []).map(function (it) { return it.id === itemId ? { id: it.id, text: it.text, done: !it.done } : it; });
    return updateNoteFields(kidId, id, { items: items });
  }
  function removeItem(kidId, id, itemId) {
    var doc = read(kidId);
    var cur = null;
    doc.notes.forEach(function (x) { if (x.id === id) cur = x; });
    if (!cur) return null;
    var items = (cur.items || []).filter(function (it) { return it.id !== itemId; });
    return updateNoteFields(kidId, id, { items: items });
  }
  function addNote(kidId, text, tag, extra) {
    var note = normNote(Object.assign({ text: text, tag: tag }, extra || {}));
    if (!note) return null;
    var doc = read(kidId);
    doc.notes.push(note);
    if (!write(kidId, doc)) return null;
    return note;
  }
  function updateNote(kidId, id, patch) {
    var doc = read(kidId), out = null;
    doc.notes = doc.notes.map(function (x) {
      if (x.id !== id) return x;
      var pp = Object.assign({}, patch || {});
      if (pp.tag && !pp.tags) pp.tags = [pp.tag];
      var merged = normNote(Object.assign({}, x, pp, { id: id }));
      if (merged) out = merged;
      return merged || x;
    });
    if (!out) return null;
    write(kidId, doc);
    return out;
  }
  function removeNote(kidId, id) {
    var doc = read(kidId), at = -1, gone = null;
    doc.notes = doc.notes.filter(function (x, i) { if (x.id === id) { at = i; gone = x; return false; } return true; });
    if (!gone) return null;
    write(kidId, doc);
    return { note: gone, index: at };
  }
  function restoreNote(kidId, note, index) {
    var x = normNote(note);
    if (!x) return null;
    var doc = read(kidId);
    doc.notes.splice(Math.max(0, Math.min(Number(index) || 0, doc.notes.length)), 0, x);
    write(kidId, doc);
    return x;
  }
  function notesCount(kidId) { return read(kidId).notes.length; }

  /* ---------- دفتر اليوميات ---------- */
  function diary(kidId, limit) {
    var list = read(kidId).diary.slice().sort(function (a, b) {
      if (a.date === b.date) return a.updatedAt < b.updatedAt ? 1 : -1;
      return a.date < b.date ? 1 : -1;
    });
    return limit ? list.slice(0, limit) : list;
  }
  function entryOf(kidId, dayKey) {
    var k = parseKey(dayKey) ? String(dayKey) : dateKey(new Date());
    var list = read(kidId).diary;
    for (var i = 0; i < list.length; i++) if (list[i].date === k) return list[i];
    return null;
  }
  /* كتابة أو تعديل يوم واحد (سطر واحد لكل يوم) */
  function saveEntry(kidId, dayKey, text) {
    var k = parseKey(dayKey) ? String(dayKey) : dateKey(new Date());
    var doc = read(kidId);
    var found = null;
    doc.diary.forEach(function (x) { if (x.date === k) found = x; });
    if (!String(text || "").trim()) {
      if (!found) return { removed: true };
      doc.diary = doc.diary.filter(function (x) { return x.date !== k; });
      write(kidId, doc);
      return { removed: true };
    }
    var made = normDiary({ id: found ? found.id : null, date: k, text: text, updatedAt: new Date().toISOString() });
    if (!made) return null;
    if (found) {
      doc.diary = doc.diary.map(function (x) { return x.date === k ? made : x; });
    } else {
      doc.diary.push(made);
    }
    write(kidId, doc);
    return made;
  }
  function diaryCount(kidId) { return read(kidId).diary.length; }
  function diaryStreak(kidId, today) {
    var doc = read(kidId);
    var have = {};
    doc.diary.forEach(function (x) { have[x.date] = true; });
    var d = today instanceof Date ? new Date(today.getFullYear(), today.getMonth(), today.getDate()) : new Date();
    var count = 0;
    for (var i = 0; i < 400; i++) {
      var k = dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - i));
      if (have[k]) count++;
      else if (i === 0) continue;
      else break;
    }
    return count;
  }

  /* ---------- التصدير والاستيراد ---------- */
  function payload(kidId, kidName) {
    var doc = read(kidId);
    return {
      app: "rafiq",
      kind: "notes",
      part: "notes",
      version: VERSION,
      exportedAt: new Date().toISOString(),
      data: { kid: clean(kidName, 40), notes: doc.notes, diary: doc.diary }
    };
  }
  function fileName(kidName) {
    var d = new Date();
    return "rafiq-ملاحظات-" + clean(kidName, 20) + "-" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".json";
  }
  function parseImport(text) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: "الملف مش ملف JSON صالح." }; }
    if (!obj || typeof obj !== "object") return { ok: false, error: "الملف فاضي أو مش مقروء." };
    if (obj.app !== "rafiq") return { ok: false, error: "الملف ده مش من رفيق." };
    if (obj.part !== "notes") return { ok: false, error: "الملف ده مش ملف ملاحظات." };
    if (Number(obj.version) > VERSION) return { ok: false, error: "الملف من نسخة أحدث من التطبيق." };
    var data = obj.data || {};
    var notes = (Array.isArray(data.notes) ? data.notes : []).map(normNote).filter(Boolean);
    var diary = (Array.isArray(data.diary) ? data.diary : []).map(normDiary).filter(Boolean);
    if (!notes.length && !diary.length) return { ok: false, error: "الملف مفيهوش أي ملاحظات." };
    return { ok: true, payload: { notes: notes, diary: diary } };
  }
  function previewImport(p, kidId) {
    var doc = read(kidId);
    var haveN = {}, haveD = {};
    doc.notes.forEach(function (x) { haveN[x.id] = true; });
    doc.diary.forEach(function (x) { haveD[x.date] = true; });
    var addNotes = p.notes.filter(function (x) { return !haveN[x.id]; }).length;
    var addDiary = p.diary.filter(function (x) { return !haveD[x.date]; }).length;
    var overlapDiary = p.diary.length - addDiary;
    return { addNotes: addNotes, addDiary: addDiary, overlapDiary: overlapDiary, total: addNotes + addDiary };
  }
  function applyImport(p, kidId) {
    var doc = read(kidId);
    var haveN = {}, haveD = {};
    doc.notes.forEach(function (x) { haveN[x.id] = true; });
    doc.diary.forEach(function (x) { haveD[x.date] = true; });
    var added = 0;
    p.notes.forEach(function (x) { if (!haveN[x.id]) { doc.notes.push(x); haveN[x.id] = true; added++; } });
    p.diary.forEach(function (x) { if (!haveD[x.date]) { doc.diary.push(x); haveD[x.date] = true; added++; } });
    write(kidId, doc);
    return { ok: true, added: added };
  }

  var api = {
    VERSION: VERSION, TAGS: TAGS, COLORS: COLORS, dateKey: dateKey,
    notes: notes, board: board, togglePin: togglePin, setColor: setColor, setTags: setTags, setMedia: setMedia,
    addItem: addItem, toggleItem: toggleItem, removeItem: removeItem,
    addNote: addNote, updateNote: updateNote, removeNote: removeNote, restoreNote: restoreNote, notesCount: notesCount,
    diary: diary, entryOf: entryOf, saveEntry: saveEntry, diaryCount: diaryCount, diaryStreak: diaryStreak,
    payload: payload, fileName: fileName, parseImport: parseImport, previewImport: previewImport, applyImport: applyImport
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqNotes = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
