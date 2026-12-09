/* رفيق — حساب مواقيت الصلاة محليًا على الجهاز، بدون إنترنت وبدون إرسال الموقع لأي حاجة. */
(function (root) {
  "use strict";

  var METHODS = {
    egypt:   { fajr: 19.5, isha: 17.5 },
    makkah:  { fajr: 18.5, ishaMin: 90 },
    mwl:     { fajr: 18.0, isha: 17.0 },
    isna:    { fajr: 15.0, isha: 15.0 },
    karachi: { fajr: 18.0, isha: 18.0 }
  };

  var CITIES = [
    { id: "zagazig",  name: "الزقازيق (الشرقية)", lat: 30.5877, lng: 31.5020, tz: "Africa/Cairo" },
    { id: "cairo",    name: "القاهرة",            lat: 30.0444, lng: 31.2357, tz: "Africa/Cairo" },
    { id: "alex",     name: "الإسكندرية",          lat: 31.2001, lng: 29.9187, tz: "Africa/Cairo" },
    { id: "tanta",    name: "طنطا",               lat: 30.7865, lng: 31.0004, tz: "Africa/Cairo" },
    { id: "mansoura", name: "المنصورة",           lat: 31.0409, lng: 31.3785, tz: "Africa/Cairo" },
    { id: "asyut",    name: "أسيوط",              lat: 27.1809, lng: 31.1837, tz: "Africa/Cairo" },
    { id: "luxor",    name: "الأقصر",             lat: 25.6872, lng: 32.6396, tz: "Africa/Cairo" },
    { id: "makkah",   name: "مكة المكرمة",         lat: 21.4225, lng: 39.8262, tz: "Asia/Riyadh" },
    { id: "madinah",  name: "المدينة المنورة",     lat: 24.4672, lng: 39.6111, tz: "Asia/Riyadh" },
    { id: "riyadh",   name: "الرياض",             lat: 24.7136, lng: 46.6753, tz: "Asia/Riyadh" },
    { id: "jeddah",   name: "جدة",                lat: 21.4858, lng: 39.1925, tz: "Asia/Riyadh" },
    { id: "dubai",    name: "دبي",                lat: 25.2048, lng: 55.2708, tz: "Asia/Dubai" },
    { id: "kuwait",   name: "الكويت",             lat: 29.3759, lng: 47.9774, tz: "Asia/Kuwait" },
    { id: "doha",     name: "الدوحة",             lat: 25.2854, lng: 51.5310, tz: "Asia/Qatar" },
    { id: "amman",    name: "عمّان",              lat: 31.9539, lng: 35.9106, tz: "Asia/Amman" },
    { id: "london",   name: "لندن",               lat: 51.5072, lng: -0.1276, tz: "Europe/London" },
    { id: "newyork",  name: "نيويورك",            lat: 40.7128, lng: -74.0060, tz: "America/New_York" },
    { id: "custom",   name: "موقع مخصص",          lat: 30.0444, lng: 31.2357, tz: null }
  ];

  var NAMES = { fajr: "الفجر", sunrise: "الشروق", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء" };
  var ORDER = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
  var PRAYER_IDS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];

  function cityById(id) {
    for (var i = 0; i < CITIES.length; i++) if (CITIES[i].id === id) return CITIES[i];
    return null;
  }

  var fmtCache = {};
  function clockFormatter(tz) {
    if (!fmtCache[tz]) {
      fmtCache[tz] = new Intl.DateTimeFormat("en-US", {
        timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
      });
    }
    return fmtCache[tz];
  }

  function wallParts(date, city) {
    var d = date instanceof Date ? date : new Date();
    if (city && city.tz) {
      try {
        var parts = clockFormatter(city.tz).formatToParts(d);
        var get = function (t) { var p = parts.find(function (x) { return x.type === t; }); return Number(p && p.value); };
        return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour") % 24, minute: get("minute"), second: get("second") };
      } catch (e) { /* fall through to device clock */ }
    }
    return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds() };
  }

  function tzOffsetHours(date, city, wall) {
    var d = date instanceof Date ? date : new Date();
    if (city && city.tz) {
      try {
        var p = wall || wallParts(d, city);
        var asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
        var base = Math.floor(d.getTime() / 1000) * 1000;
        return Math.round((asUTC - base) / 60000) / 60;
      } catch (e) { /* fall through */ }
    }
    return -d.getTimezoneOffset() / 60;
  }

  /* خوارزمية شمسية بسيطة (نفس اللي في الورد) — ترجع دقايق من نص الليل بالتوقيت المحلي للمدينة */
  function calc(date, lat, lng, tzHours, method, madhab, offsets) {
    var d2r = Math.PI / 180, r2d = 180 / Math.PI;
    var y = date.getFullYear(), m = date.getMonth() + 1, day = date.getDate();
    var a = Math.floor((14 - m) / 12), yr = y + 4800 - a, mo = m + 12 * a - 3;
    var jd = day + Math.floor((153 * mo + 2) / 5) + 365 * yr + Math.floor(yr / 4) - Math.floor(yr / 100) + Math.floor(yr / 400) - 32045 - 0.5 - lng / 360;
    var D = jd - 2451545.0;
    var g = (357.529 + 0.98560028 * D) % 360;
    var q = (280.459 + 0.98564736 * D) % 360;
    var L = (q + 1.915 * Math.sin(g * d2r) + 0.020 * Math.sin(2 * g * d2r)) % 360;
    var e = 23.439 - 0.00000036 * D;
    var RA = Math.atan2(Math.cos(e * d2r) * Math.sin(L * d2r), Math.cos(L * d2r)) * r2d / 15;
    var decl = Math.asin(Math.sin(e * d2r) * Math.sin(L * d2r)) * r2d;
    var norm24 = function (v) { return ((v % 24) + 24) % 24; };
    var eqt = q / 15 - norm24(RA);
    var dhuhr = 12 + tzHours - lng / 15 - eqt;

    function sunAngleTime(angle, ccw) {
      var cosH = (-Math.sin(angle * d2r) - Math.sin(lat * d2r) * Math.sin(decl * d2r)) / (Math.cos(lat * d2r) * Math.cos(decl * d2r));
      if (cosH < -1 || cosH > 1) return NaN;
      var h = Math.acos(cosH) * r2d / 15;
      return dhuhr + (ccw ? -h : h);
    }

    var pm = METHODS[method] || METHODS.egypt;
    var fajr = sunAngleTime(pm.fajr, true);
    var sunrise = sunAngleTime(0.833, true);
    var maghrib = sunAngleTime(0.833, false);
    var factor = madhab === "hanafi" ? 2 : 1;
    var asrAlt = Math.atan(1 / (factor + Math.tan(Math.abs(lat - decl) * d2r))) * r2d;
    var asr = sunAngleTime(-asrAlt, false);
    var isha = pm.ishaMin
      ? (Number.isFinite(maghrib) ? maghrib + pm.ishaMin / 60 : NaN)
      : sunAngleTime(pm.isha, false);

    if ((!Number.isFinite(fajr) || !Number.isFinite(isha)) && Number.isFinite(sunrise) && Number.isFinite(maghrib)) {
      var night = ((sunrise - maghrib) % 24 + 24) % 24;
      if (!Number.isFinite(fajr)) fajr = sunrise - night / 7;
      if (!Number.isFinite(isha)) isha = maghrib + night / 7;
    }

    var toMin = function (h, off) {
      return Number.isFinite(h) ? Math.round(norm24(h) * 60 + (Number(off) || 0)) : null;
    };
    var o = offsets || {};
    return {
      fajr: toMin(fajr, o.fajr),
      sunrise: toMin(sunrise, 0),
      dhuhr: toMin(dhuhr, o.dhuhr),
      asr: toMin(asr, o.asr),
      maghrib: toMin(maghrib, o.maghrib),
      isha: toMin(isha, o.isha)
    };
  }

  /* مواقيت اليوم حسب إعدادات المستخدم */
  function forSettings(now, settings) {
    var s = settings || {};
    var city = s.city && s.city !== "custom" ? cityById(s.city) : null;
    var lat = Number(s.lat);
    var lng = Number(s.lng);
    if (!Number.isFinite(lat)) lat = city ? city.lat : 30.0444;
    if (!Number.isFinite(lng)) lng = city ? city.lng : 31.2357;
    var wall = wallParts(now, city);
    var date = new Date(wall.year, wall.month - 1, wall.day);
    var tz = tzOffsetHours(now, city, wall);
    var times = calc(date, lat, lng, tz, s.method || "egypt", s.madhab || "shafii", s.offsets || {});
    times.wall = wall;
    times.tz = tz;
    return times;
  }

  function toMinutes(wall) { return wall.hour * 60 + wall.minute; }

  /* الصلاة الجاية (الشروق مش صلاة) + الوقت الباقي */
  function next(times, nowMin) {
    for (var i = 0; i < PRAYER_IDS.length; i++) {
      var id = PRAYER_IDS[i];
      var at = times[id];
      if (at != null && at > nowMin) return { id: id, name: NAMES[id], at: at, left: at - nowMin };
    }
    var fajr = times.fajr;
    return { id: "fajr", name: NAMES.fajr, at: fajr, left: (fajr + 1440) - nowMin, tomorrow: true };
  }

  var timeFmt = null;
  function formatTime(mins) {
    if (mins == null || !Number.isFinite(mins)) return "—";
    var m = ((mins % 1440) + 1440) % 1440;
    /* المواقيت بأرقام لاتينية: أوضح على الموبايل */
    if (!timeFmt) timeFmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { hour: "numeric", minute: "2-digit" });
    return timeFmt.format(new Date(2000, 0, 1, Math.floor(m / 60), m % 60));
  }

  function arNum(v) { return String(v); }

  function duration(mins) {
    var m = Math.max(0, Math.round(mins));
    var h = Math.floor(m / 60), mm = m % 60;
    if (h && mm) return arNum(h) + " س " + arNum(mm) + " د";
    if (h) return arNum(h) + " س";
    return arNum(mm) + " د";
  }

  function hijri(date, adjust) {
    var adj = Number(adjust) || 0;
    var d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + adj);
    try {
      return new Intl.DateTimeFormat("ar-EG-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" }).format(d);
    } catch (e) { return ""; }
  }

  var api = {
    METHODS: METHODS, CITIES: CITIES, NAMES: NAMES, ORDER: ORDER, PRAYER_IDS: PRAYER_IDS,
    cityById: cityById, calc: calc, forSettings: forSettings, wallParts: wallParts,
    toMinutes: toMinutes, next: next, formatTime: formatTime, duration: duration, hijri: hijri
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqPrayer = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
