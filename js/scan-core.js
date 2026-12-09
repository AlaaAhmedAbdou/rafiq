/* رفيق — نواة معالجة صور السكانر: كشف حدود الورقة، تصحيح المنظور، التحسين، وكشف علامة #.
   كله على الجهاز، من غير أي مكتبة خارجية. الدوال بتشتغل على {data, width, height}. */
(function (root) {
  "use strict";

  function toGray(img) {
    var d = img.data, w = img.width, h = img.height, out = new Uint8Array(w * h);
    for (var i = 0, p = 0; i < d.length; i += 4, p++) {
      out[p] = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
    }
    return out;
  }
  function toCanvas(img) {
    var c = root.document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    var cx = c.getContext("2d");
    if (typeof ImageData !== "undefined" && img instanceof ImageData) cx.putImageData(img, 0, 0);
    else if (img.canvas) cx.drawImage(img.canvas, 0, 0);
    else cx.drawImage(img, 0, 0);
    return c;
  }
  function downscale(img, maxW) {
    var w = img.width, h = img.height;
    if (w <= maxW) return img;
    var s = maxW / w, nw = Math.round(w * s), nh = Math.round(h * s);
    if (!root.document || !root.document.createElement) return img;
    var src = toCanvas(img);
    var c = root.document.createElement("canvas");
    c.width = nw; c.height = nh;
    var cx = c.getContext("2d");
    cx.drawImage(src, 0, 0, nw, nh);
    return cx.getImageData(0, 0, nw, nh);
  }

  /* ---------- كشف حدود الورقة ---------- */
  function otsu(gray) {
    var hist = new Array(256).fill(0), i;
    for (i = 0; i < gray.length; i++) hist[gray[i]]++;
    var total = gray.length, sum = 0;
    for (i = 0; i < 256; i++) sum += i * hist[i];
    var sumB = 0, wB = 0, best = 0, thr = 128;
    for (i = 0; i < 256; i++) {
      wB += hist[i];
      if (!wB) continue;
      var wF = total - wB;
      if (!wF) break;
      sumB += i * hist[i];
      var mB = sumB / wB, mF = (sum - sumB) / wF;
      var between = wB * wF * (mB - mF) * (mB - mF);
      if (between > best) { best = between; thr = i; }
    }
    return thr;
  }

  function largestBrightQuad(img) {
    var small = downscale(img, 160);
    var g = toGray(small), w = small.width, h = small.height;
    var sd = small.data, i;
    /* الورق: فاتح وقليل التشبّع. الخشب والقماش والظل بيتشبعوا أكتر، فبيستبعدوا */
    var p95 = percentile(g, 95);
    var lumThr = Math.max(95, p95 * 0.62);
    var mask = new Uint8Array(w * h);
    for (i = 0; i < g.length; i++) {
      var r0 = sd[i * 4], g0 = sd[i * 4 + 1], b0 = sd[i * 4 + 2];
      var mx = Math.max(r0, g0, b0), mn = Math.min(r0, g0, b0);
      var sat = mx <= 0 ? 0 : (mx - mn) / mx;
      mask[i] = (g[i] > lumThr && sat < 0.26) ? 1 : 0;
    }
    if (!mask.some(function (v) { return v; })) {
      for (i = 0; i < g.length; i++) mask[i] = g[i] > Math.max(110, otsu(g)) ? 1 : 0;
    }
    var seen = new Uint8Array(w * h), best = null, bestArea = 0;
    var stack = new Int32Array(w * h);
    for (var s = 0; s < w * h; s++) {
      if (!mask[s] || seen[s]) continue;
      var top = 0, count = 0, minX = w, maxX = 0, minY = h, maxY = 0;
      var s1 = Infinity, s2 = -Infinity, d1 = -Infinity, d2 = Infinity;
      var tl = null, br = null, tr = null, bl = null;
      stack[top++] = s; seen[s] = 1;
      while (top) {
        var p = stack[--top], x = p % w, y = (p - x) / w;
        count++;
        if (x < minX) { minX = x; tl = [x, y]; }
        if (x > maxX) { maxX = x; }
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        var sum = x + y, dif = x - y;
        if (sum < s1) { s1 = sum; tl = [x, y]; }
        if (sum > s2) { s2 = sum; br = [x, y]; }
        if (dif > d1) { d1 = dif; tr = [x, y]; }
        if (dif < d2) { d2 = dif; bl = [x, y]; }
        if (x > 0 && mask[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack[top++] = p - 1; }
        if (x < w - 1 && mask[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack[top++] = p + 1; }
        if (y > 0 && mask[p - w] && !seen[p - w]) { seen[p - w] = 1; stack[top++] = p - w; }
        if (y < h - 1 && mask[p + w] && !seen[p + w]) { seen[p + w] = 1; stack[top++] = p + w; }
      }
      if (count > bestArea) { bestArea = count; best = { tl: tl, tr: tr, br: br, bl: bl, area: count, w: w, h: h }; }
    }
    if (!best || bestArea < 0.18 * w * h) return null;
    if (!best.tl || !best.tr || !best.br || !best.bl) return null;
    var sx = img.width / best.w, sy = img.height / best.h;
    function up(p) { return { x: Math.min(img.width - 1, Math.max(0, p[0] * sx)), y: Math.min(img.height - 1, Math.max(0, p[1] * sy)) }; }
    var raw = [up(best.tl), up(best.tr), up(best.br), up(best.bl)];
    /* ترتيب الأركان: مركز، ثم زاوية، ثم نبدأ من أقرب ركن لأعلى-يسار، ونضمن اتجاه عقارب الساعة */
    var cx = 0, cy = 0;
    raw.forEach(function (p) { cx += p.x / 4; cy += p.y / 4; });
    var pts = raw.slice().sort(function (a, b) {
      return Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx);
    });
    var start = 0, bestSum = Infinity;
    for (var i = 0; i < 4; i++) {
      var sum = pts[i].x + pts[i].y;
      if (sum < bestSum) { bestSum = sum; start = i; }
    }
    var q = [];
    for (i = 0; i < 4; i++) q.push(pts[(start + i) % 4]);
    function cross(a, b, c) { return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x); }
    if (cross(q[0], q[1], q[2]) < 0) q = [q[0], q[3], q[2], q[1]];
    var quadArea = Math.abs(
      (q[0].x * q[1].y - q[1].x * q[0].y) + (q[1].x * q[2].y - q[2].x * q[1].y) +
      (q[2].x * q[3].y - q[3].x * q[2].y) + (q[3].x * q[0].y - q[0].x * q[3].y)) / 2;
    if (quadArea < 0.2 * img.width * img.height) return null;
    if (quadArea > 0.995 * img.width * img.height) return null;
    for (i = 0; i < 4; i++) {
      var prev = q[(i + 3) % 4], cur = q[i], next = q[(i + 1) % 4];
      var v1x = prev.x - cur.x, v1y = prev.y - cur.y, v2x = next.x - cur.x, v2y = next.y - cur.y;
      var ang = Math.atan2(Math.abs(v1x * v2y - v1y * v2x), v1x * v2x + v1y * v2y) * 180 / Math.PI;
      if (ang < 55 || ang > 125) return null;
    }
    /* لازم كل ضلع يكون معقول الطول */
    for (i = 0; i < 4; i++) {
      var a2 = q[i], b2 = q[(i + 1) % 4];
      if (Math.hypot(b2.x - a2.x, b2.y - a2.y) < 0.10 * Math.min(img.width, img.height)) return null;
    }
    return q;
  }

  /* كشف احتياطي: حدود الورقة من قوة الحواف (صفوف/أعمدة) — بيفترض إن الورقة شبه مستقيمة */
  function edgeQuad(img) {
    var small = downscale(img, 220);
    var g = toGray(small), w = small.width, h = small.height;
    var rowScore = new Float64Array(h), colScore = new Float64Array(w);
    for (var y = 1; y < h - 1; y++) {
      for (var x = 1; x < w - 1; x++) {
        var dy = Math.abs(g[(y + 1) * w + x] - g[(y - 1) * w + x]);
        var dx = Math.abs(g[y * w + x + 1] - g[y * w + x - 1]);
        rowScore[y] += dy; colScore[x] += dx;
      }
    }
    function peakIn(arr, from, to) {
      var best = -1, bi = -1, sum = 0, cnt = 0;
      for (var i = from; i < to; i++) { sum += arr[i]; cnt++; if (arr[i] > best) { best = arr[i]; bi = i; } }
      var avg = cnt ? sum / cnt : 0;
      return best > avg * 1.6 && best > 0 ? bi : -1;
    }
    var top = peakIn(rowScore, 0, Math.round(h * 0.45));
    var bottom = peakIn(rowScore, Math.round(h * 0.55), h);
    var left = peakIn(colScore, 0, Math.round(w * 0.45));
    var right = peakIn(colScore, Math.round(w * 0.55), w);
    var found = 0;
    if (top >= 0) found++; if (bottom >= 0) found++;
    if (left >= 0) found++; if (right >= 0) found++;
    if (found < 2) return null;
    if (top < 0) top = 0; if (left < 0) left = 0;
    if (bottom < 0) bottom = h - 1; if (right < 0) right = w - 1;
    if (bottom - top < h * 0.3 || right - left < w * 0.3) return null;
    var sx = img.width / w, sy = img.height / h;
    return [
      { x: left * sx, y: top * sy }, { x: right * sx, y: top * sy },
      { x: right * sx, y: bottom * sy }, { x: left * sx, y: bottom * sy }
    ];
  }

  /* ---------- تصحيح المنظور ---------- */
  function solveH(src, dst) {
    /* H بتحوّل dst (مستطيل) لـ src (الأربع نقاط)، 8 مجاهيل */
    var A = [], b = [], i;
    for (i = 0; i < 4; i++) {
      var x = dst[i].x, y = dst[i].y, u = src[i].x, v = src[i].y;
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    for (var c = 0; c < 8; c++) {
      var piv = c;
      for (var r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[piv][c])) piv = r;
      if (Math.abs(A[piv][c]) < 1e-9) return null;
      var tA = A[c]; A[c] = A[piv]; A[piv] = tA;
      var tb = b[c]; b[c] = b[piv]; b[piv] = tb;
      for (r = 0; r < 8; r++) {
        if (r === c) continue;
        var f = A[r][c] / A[c][c];
        if (!f) continue;
        for (var k = c; k < 8; k++) A[r][k] -= f * A[c][k];
        b[r] -= f * b[c];
      }
    }
    var hh = [];
    for (i = 0; i < 8; i++) hh.push(b[i] / A[i][i]);
    hh.push(1);
    return hh;
  }

  function warp(img, quad, outW, outH) {
    var src = img;
    var dst = [{ x: 0, y: 0 }, { x: outW - 1, y: 0 }, { x: outW - 1, y: outH - 1 }, { x: 0, y: outH - 1 }];
    var H = solveH(quad, dst);
    if (!H) return null;
    var sd = src.data, sw = src.width, sh = src.height;
    var out = new Uint8ClampedArray(outW * outH * 4);
    for (var y = 0; y < outH; y++) {
      for (var x = 0; x < outW; x++) {
        var den = H[6] * x + H[7] * y + H[8];
        var u = (H[0] * x + H[1] * y + H[2]) / den;
        var v = (H[3] * x + H[4] * y + H[5]) / den;
        var o = (y * outW + x) * 4;
        if (u < 0 || v < 0 || u > sw - 1.001 || v > sh - 1.001) {
          out[o] = 250; out[o + 1] = 248; out[o + 2] = 243; out[o + 3] = 255;
          continue;
        }
        var x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0;
        var i00 = (y0 * sw + x0) * 4, i10 = i00 + 4, i01 = i00 + sw * 4, i11 = i01 + 4;
        for (var ch = 0; ch < 3; ch++) {
          var a = sd[i00 + ch] + (sd[i10 + ch] - sd[i00 + ch]) * fx;
          var bb = sd[i01 + ch] + (sd[i11 + ch] - sd[i01 + ch]) * fx;
          out[o + ch] = a + (bb - a) * fy;
        }
        out[o + 3] = 255;
      }
    }
    return { data: out, width: outW, height: outH };
  }

  /* ---------- التحسين ---------- */
  function percentile(gray, p) {
    var hist = new Array(256).fill(0), i, total = gray.length;
    for (i = 0; i < gray.length; i++) hist[gray[i]]++;
    var target = total * p / 100, acc = 0;
    for (i = 0; i < 256; i++) { acc += hist[i]; if (acc >= target) return i; }
    return 255;
  }
  function blur3(gray, w, h) {
    var out = new Uint8Array(gray.length);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var s = 0, c = 0;
        for (var dy = -1; dy <= 1; dy++) {
          var yy = y + dy; if (yy < 0 || yy >= h) continue;
          for (var dx = -1; dx <= 1; dx++) {
            var xx = x + dx; if (xx < 0 || xx >= w) continue;
            s += gray[yy * w + xx]; c++;
          }
        }
        out[y * w + x] = s / c;
      }
    }
    return out;
  }
  function channelLevels(d, c, loP, hiP) {
    var hist = new Array(256).fill(0), i, total = d.length / 4;
    for (i = c; i < d.length; i += 4) hist[d[i]]++;
    var loT = total * loP / 100, hiT = total * hiP / 100, acc = 0, lo = 0, hi = 255;
    for (i = 0; i < 256; i++) { acc += hist[i]; if (acc >= loT) { lo = i; break; } }
    acc = 0;
    for (i = 0; i < 256; i++) { acc += hist[i]; if (acc >= hiT) { hi = i; break; } }
    return [lo, hi];
  }
  function enhance(img, mode) {
    var w = img.width, h = img.height, d = img.data, i, c, p;
    var out = new Uint8ClampedArray(d.length);
    if (mode === "color") {
      var lv = [channelLevels(d, 0, 1, 99), channelLevels(d, 1, 1, 99), channelLevels(d, 2, 1, 99)];
      for (i = 0; i < d.length; i += 4) {
        for (c = 0; c < 3; c++) {
          var lo0 = lv[c][0], span0 = Math.max(18, lv[c][1] - lv[c][0]);
          var v0 = (d[i + c] - lo0) * 255 / span0;
          out[i + c] = v0 < 0 ? 0 : v0 > 255 ? 255 : v0;
        }
        out[i + 3] = 255;
      }
      return { data: out, width: w, height: h };
    }
    var gray = toGray(img);
    if (mode === "bw") {
      var thr = otsu(gray);
      for (p = 0; p < gray.length; p++) {
        var val = gray[p] > thr ? 255 : 0;
        var o = p * 4;
        out[o] = out[o + 1] = out[o + 2] = val; out[o + 3] = 255;
      }
      return { data: out, width: w, height: h };
    }
    /* محسّن: تمديد من أغمق 0.5% لأفتح 99.5% + وضوح */
    var lo2 = percentile(gray, 0.5), hi2 = percentile(gray, 99.5);
    var span = Math.max(20, hi2 - lo2);
    var stretched = new Uint8Array(gray.length);
    for (i = 0; i < gray.length; i++) {
      var vv = (gray[i] - lo2) * 255 / span;
      stretched[i] = vv < 0 ? 0 : vv > 255 ? 255 : vv;
    }
    var bl = blur3(stretched, w, h);
    for (p = 0; p < stretched.length; p++) {
      var sh = stretched[p] + (stretched[p] - bl[p]) * 1.25;
      sh = sh < 0 ? 0 : sh > 255 ? 255 : sh;
      var oo = p * 4;
      out[oo] = out[oo + 1] = out[oo + 2] = sh; out[oo + 3] = 255;
    }
    return { data: out, width: w, height: h };
  }

  /* ---------- كشف # (اختياري) ---------- */
  function hashSignal(img) {
    var small = downscale(img, 700);
    var w = small.width, h = small.height, d = small.data;
    var g = toGray(small);
    /* متوسط محلي تقريبي: متوسط الصف/العمود مش كفاية، فنستخدم متوسط نافذة كبيرة عبر تصغير */
    var topH = Math.round(h * 0.5);
    /* متوسط محلي بإجمالي تراكمي (integral image) */
    var ii = new Float64Array((w + 1) * (h + 1));
    for (var iy = 0; iy < h; iy++) {
      var rowSum = 0;
      for (var ix = 0; ix < w; ix++) {
        rowSum += g[iy * w + ix];
        ii[(iy + 1) * (w + 1) + (ix + 1)] = ii[iy * (w + 1) + (ix + 1)] + rowSum;
      }
    }
    var rad = 15;
    function localMean(x, y) {
      var x0 = Math.max(0, x - rad), y0 = Math.max(0, y - rad);
      var x1 = Math.min(w - 1, x + rad), y1 = Math.min(h - 1, y + rad);
      var a = ii[y0 * (w + 1) + x0], b2 = ii[y0 * (w + 1) + (x1 + 1)];
      var c2 = ii[(y1 + 1) * (w + 1) + x0], dd = ii[(y1 + 1) * (w + 1) + (x1 + 1)];
      var area = (x1 - x0 + 1) * (y1 - y0 + 1);
      return (dd - b2 - c2 + a) / area;
    }
    var mask = new Uint8Array(w * topH);
    for (var y = 0; y < topH; y++) {
      for (var x = 0; x < w; x++) {
        var p = y * w + x;
        var lum = g[p];
        var blue = d[p * 4 + 2] - d[p * 4];
        mask[p] = ((localMean(x, y) - lum) > 24 || blue > 20) && lum < 242 ? 1 : 0;
      }
    }
    var seen = new Uint8Array(mask.length), comps = [], stack = new Int32Array(mask.length);
    for (var s = 0; s < mask.length; s++) {
      if (!mask[s] || seen[s]) continue;
      var top = 0, pts = [], minX = w, maxX = 0, minY = topH, maxY = 0;
      stack[top++] = s; seen[s] = 1;
      while (top) {
        var q = stack[--top], qx = q % w, qy = (q - qx) / w;
        pts.push([qx, qy]);
        if (qx < minX) minX = qx; if (qx > maxX) maxX = qx;
        if (qy < minY) minY = qy; if (qy > maxY) maxY = qy;
        for (var dy = -1; dy <= 1; dy++) {
          for (var dx = -1; dx <= 1; dx++) {
            var nx = qx + dx, ny = qy + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= topH) continue;
            var np = ny * w + nx;
            if (mask[np] && !seen[np]) { seen[np] = 1; stack[top++] = np; }
          }
        }
      }
      var bw = maxX - minX + 1, bh = maxY - minY + 1;
      if (pts.length < 60 || pts.length > 5200) continue;
      if (bw < 20 || bh < 20 || bw > 300 || bh > 300) continue;
      var ar = bw / bh;
      if (ar < 0.4 || ar > 2.5) continue;
      var fill = pts.length / (bw * bh);
      if (fill < 0.04 || fill > 0.5) continue;
      comps.push({ pts: pts, x: minX, y: minY, w: bw, h: bh, fill: fill });
    }
    var best = null;
    for (var ci = 0; ci < comps.length; ci++) {
      var r = checkHash(comps[ci]);
      if (r && (!best || r.spread > best.spread)) { best = r; best.box = comps[ci]; }
    }
    if (!best) return { found: false };
    return { found: true, x: best.box.x, y: best.box.y, w: best.box.w, h: best.box.h, spread: best.spread, pageW: w, pageH: h };
  }

  function houghPeaks(pts, bw, bh) {
    var nTheta = 45, peaks = [], acc = [];
    var diag = Math.ceil(Math.sqrt(bw * bw + bh * bh)) + 2;
    var buckets = {};
    for (var t = 0; t < nTheta; t++) {
      var th = (180 / nTheta) * t, rad = th * Math.PI / 180;
      var co = Math.cos(rad), si = Math.sin(rad);
      var row = {};
      for (var i = 0; i < pts.length; i++) {
        var x = pts[i][0], y = pts[i][1];
        var rho = Math.round(x * co + y * si);
        row[rho] = (row[rho] || 0) + 1;
      }
      buckets[th] = row;
    }
    var thresh = Math.max(10, Math.round(0.26 * Math.max(bw, bh)));
    Object.keys(buckets).forEach(function (k) {
      var th = Number(k), row = buckets[k];
      Object.keys(row).forEach(function (rk) {
        var v = row[rk];
        if (v >= thresh) peaks.push({ v: v, th: th, rho: Number(rk) });
      });
    });
    peaks.sort(function (a, b) { return b.v - a.v; });
    var kept = [];
    for (var p = 0; p < peaks.length && kept.length < 18; p++) {
      var pk = peaks[p], dup = false;
      for (var j = 0; j < kept.length; j++) {
        var dth = Math.abs(pk.th - kept[j].th); dth = Math.min(dth, 180 - dth);
        if (dth <= 8 && Math.abs(pk.rho - kept[j].rho) <= 5) { dup = true; break; }
      }
      if (!dup) kept.push(pk);
    }
    return kept;
  }

  function checkHash(c) {
    var xy = c.pts.map(function (p) { return [p[0] - c.x, p[1] - c.y]; });
    var peaks = houghPeaks(xy, c.w, c.h);
    if (peaks.length < 3) return null;
    var groups = [];
    peaks.forEach(function (pk) {
      var placed = false;
      for (var g = 0; g < groups.length; g++) {
        var d = Math.abs(pk.th - groups[g].th); d = Math.min(d, 180 - d);
        if (d <= 22) { groups[g].items.push(pk); placed = true; break; }
      }
      if (!placed) groups.push({ th: pk.th, items: [pk] });
    });
    groups.sort(function (a, b) { return b.items.length - a.items.length; });
    if (groups.length < 2) return null;
    var d2 = Math.abs(groups[0].th - groups[1].th); d2 = Math.min(d2, 180 - d2);
    if (d2 < 25 || d2 > 100) return null;
    function distinct(items) {
      var out = [];
      items.slice().sort(function (a, b) { return b.v - a.v; }).forEach(function (it) {
        if (out.length < 3 && out.every(function (o) { return Math.abs(o.rho - it.rho) >= 5; })) out.push(it);
      });
      return out;
    }
    var L1 = distinct(groups[0].items), L2 = distinct(groups[1].items);
    if (L1.length < 2 || L2.length < 2) return null;
    var inside = 0, xs = [], ys = [];
    for (var a = 0; a < 2; a++) {
      for (var b = 0; b < 2; b++) {
        var p1 = L1[a], p2 = L2[b];
        var t1 = p1.th * Math.PI / 180, t2 = p2.th * Math.PI / 180;
        var det = Math.cos(t1) * Math.sin(t2) - Math.cos(t2) * Math.sin(t1);
        if (Math.abs(det) < 0.12) continue;
        var X = (p1.rho * Math.sin(t2) - p2.rho * Math.sin(t1)) / det;
        var Y = (Math.cos(t1) * p2.rho - Math.cos(t2) * p1.rho) / det;
        if (X >= 0.1 * c.w && X <= 0.9 * c.w && Y >= 0.1 * c.h && Y <= 0.9 * c.h) { inside++; xs.push(X); ys.push(Y); }
      }
    }
    if (inside < 4) return null;
    var spread = Math.max((Math.max.apply(null, xs) - Math.min.apply(null, xs)) / c.w,
                          (Math.max.apply(null, ys) - Math.min.apply(null, ys)) / c.h);
    if (spread < 0.28) return null;
    return { inside: inside, spread: spread };
  }


  /* ---------- كشف حدود الورقة: Canny + Hough + فلترة مستطيل + أكبر مساحة ورقية ---------- */
  function histPercentile(hist, total, p) {
    var target = total * p, acc = 0;
    for (var i = 0; i < hist.length; i++) { acc += hist[i]; if (acc >= target) return i; }
    return hist.length - 1;
  }

  /* حواف Canny بعتبة نسبية للمكان: بتشتغل مع الظل والإضاءة غير المستوية */
  function cannyEdges(g8, w, h) {
    var n = w * h, i, x, y, k;
    var a = new Float32Array(n), b = new Float32Array(n);
    for (i = 0; i < n; i++) a[i] = g8[i];
    for (k = 0; k < 2; k++) {
      for (y = 0; y < h; y++) {
        var row = y * w;
        for (x = 0; x < w; x++) {
          var xm = x > 0 ? x - 1 : 0, xp = x < w - 1 ? x + 1 : w - 1;
          b[row + x] = (a[row + xm] + a[row + x] + a[row + xp]) / 3;
        }
      }
      for (x = 0; x < w; x++) {
        for (y = 0; y < h; y++) {
          var ym = y > 0 ? y - 1 : 0, yp = y < h - 1 ? y + 1 : h - 1;
          a[y * w + x] = (b[ym * w + x] + b[y * w + x] + b[yp * w + x]) / 3;
        }
      }
    }
    var gx = new Float32Array(n), gy = new Float32Array(n), mag = new Float32Array(n);
    var hist = new Float32Array(600);
    for (y = 1; y < h - 1; y++) {
      for (x = 1; x < w - 1; x++) {
        i = y * w + x;
        var dx = a[i + 1] - a[i - 1], dy = a[i + w] - a[i - w];
        gx[i] = dx; gy[i] = dy;
        var m = Math.sqrt(dx * dx + dy * dy);
        mag[i] = m;
        hist[m > 599 ? 599 : (m | 0)]++;
      }
    }
    /* متوسط محلي ٣١×٣١ بمجاميع تراكمية */
    var W1 = w + 1;
    var sum = new Float64Array(W1 * (h + 1));
    for (y = 0; y < h; y++) {
      var rsum = 0, base = y * w;
      for (x = 0; x < w; x++) {
        rsum += mag[base + x];
        sum[(y + 1) * W1 + (x + 1)] = sum[y * W1 + (x + 1)] + rsum;
      }
    }
    function boxSum(x0, y0, x1, y1) {
      if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0;
      if (x1 > w) x1 = w; if (y1 > h) y1 = h;
      return sum[y1 * W1 + x1] - sum[y0 * W1 + x1] - sum[y1 * W1 + x0] + sum[y0 * W1 + x0];
    }
    var hi = histPercentile(hist, n, 0.92);
    if (hi < 6) hi = 6;
    var lo = hi * 0.45;
    var strong = new Uint8Array(n), weak = new Uint8Array(n);
    var ang = new Float32Array(1);
    for (y = 1; y < h - 1; y++) {
      for (x = 1; x < w - 1; x++) {
        i = y * w + x;
        var mg = mag[i];
        if (mg < lo) continue;
        var ax = Math.abs(gx[i]), ay = Math.abs(gy[i]);
        var q, r;
        if (ax > ay * 2.414) { q = mag[i - 1]; r = mag[i + 1]; }
        else if (ay > ax * 2.414) { q = mag[i - w]; r = mag[i + w]; }
        else if ((gx[i] > 0) === (gy[i] > 0)) { q = mag[i - w - 1]; r = mag[i + w + 1]; }
        else { q = mag[i - w + 1]; r = mag[i + w - 1]; }
        if (mg < q || mg < r) continue;
        if (mg > hi) { strong[i] = 1; }
        else {
          var area = boxSum(x - 15, y - 15, x + 16, y + 16);
          var cnt = (Math.min(w, x + 16) - Math.max(0, x - 15)) * (Math.min(h, y + 16) - Math.max(0, y - 15));
          if (mg > 1.6 * (area / cnt)) weak[i] = 1;
        }
      }
    }
    var out = new Uint8Array(strong), stack = new Int32Array(n), top = 0;
    for (i = 0; i < n; i++) if (strong[i]) stack[top++] = i;
    while (top) {
      var p = stack[--top];
      var px = p % w, py = (p - px) / w;
      for (var dyy = -1; dyy <= 1; dyy++) {
        var ny = py + dyy; if (ny < 1 || ny >= h - 1) continue;
        for (var dxx = -1; dxx <= 1; dxx++) {
          var nx = px + dxx; if (nx < 1 || nx >= w - 1) continue;
          var q2 = ny * w + nx;
          if (weak[q2] && !out[q2]) { out[q2] = 1; stack[top++] = q2; }
        }
      }
    }
    return out;
  }

  /* Hough: تجميع ناعم على rho + تصحيح كل خط بالمربعات الصغرى + أطول مقطع متصل */
  function houghLines(edges, w, h) {
    var n = w * h, i, x, y, k;
    var xs = new Int16Array(16000), ys = new Int16Array(16000), np = 0, total = 0;
    for (i = 0; i < n; i++) if (edges[i]) total++;
    if (total < 60) return [];
    var step = total > 14000 ? Math.ceil(total / 14000) : 1, seen = 0;
    for (i = 0; i < n; i++) {
      if (!edges[i]) continue;
      if (seen++ % step) continue;
      xs[np] = i % w; ys[np] = (i - xs[np]) / w; np++;
      if (np >= 16000) break;
    }
    var NT = 180;
    var diag = Math.ceil(Math.sqrt(w * w + h * h)) + 2, off = diag, W2 = 2 * diag + 1;
    var ct = new Float32Array(NT), st = new Float32Array(NT);
    for (i = 0; i < NT; i++) { ct[i] = Math.cos(i * Math.PI / NT); st[i] = Math.sin(i * Math.PI / NT); }
    var acc = new Float32Array(NT * W2);
    for (var ti = 0; ti < NT; ti++) {
      var b0 = ti * W2, c = ct[ti], s = st[ti];
      for (i = 0; i < np; i++) {
        var rho = Math.round(xs[i] * c + ys[i] * s) + off;
        if (rho >= 0 && rho < W2) acc[b0 + rho]++;
      }
    }
    /* تنعيم على rho عشان الحواف الحقيقية مش مثالية */
    var sm = new Float32Array(NT * W2), ker = [1, 2, 3, 2, 1];
    for (ti = 0; ti < NT; ti++) {
      var bb = ti * W2;
      for (i = 0; i < W2; i++) {
        var v = 0, wsum = 0;
        for (k = 0; k < 5; k++) {
          var j = i + k - 2;
          if (j >= 0 && j < W2) { v += acc[bb + j] * ker[k]; wsum += ker[k]; }
        }
        sm[bb + i] = v / 3;
      }
    }
    var maxv = 0;
    for (i = 0; i < sm.length; i++) if (sm[i] > maxv) maxv = sm[i];
    var thr = Math.max(18, maxv * 0.10);
    var cand = [], k2;
    for (i = 0; i < sm.length; i++) if (sm[i] >= thr) cand.push(i);
    if (!cand.length) return [];
    cand.sort(function (a, b) { return sm[b] - sm[a]; });
    if (cand.length > 2500) cand.length = 2500;
    var used = new Uint8Array(NT * W2), peaks = [];
    for (k2 = 0; k2 < cand.length && peaks.length < 70; k2++) {
      i = cand[k2];
      if (used[i]) continue;
      var ti2 = (i / W2) | 0, ri = i - ti2 * W2;
      peaks.push([ti2, ri - off]);
      for (var a2 = Math.max(0, ti2 - 4); a2 <= Math.min(NT - 1, ti2 + 4); a2++) {
        for (var b2 = Math.max(0, ri - 10); b2 <= Math.min(W2 - 1, ri + 10); b2++) used[a2 * W2 + b2] = 1;
      }
    }
    var lines = [], kk;
    for (kk = 0; kk < peaks.length; kk++) {
      var th = peaks[kk][0] * Math.PI / NT, rh = peaks[kk][1];
      var nx = Math.cos(th), ny = Math.sin(th), it, ix, iy;
      for (it = 0; it < 2; it++) {
        var mxx = 0, myy = 0, cnt = 0;
        for (i = 0; i < np; i++) {
          if (Math.abs(xs[i] * nx + ys[i] * ny - rh) < 2.2) { mxx += xs[i]; myy += ys[i]; cnt++; }
        }
        if (cnt < 25) break;
        mxx /= cnt; myy /= cnt;
        var suu = 0, svv = 0, suv = 0;
        for (i = 0; i < np; i++) {
          if (Math.abs(xs[i] * nx + ys[i] * ny - rh) < 2.2) {
            var ux = xs[i] - mxx, vy = ys[i] - myy;
            suu += ux * ux; svv += vy * vy; suv += ux * vy;
          }
        }
        var ang2 = 0.5 * Math.atan2(2 * suv, suu - svv);
        var dvx = Math.cos(ang2), dvy = Math.sin(ang2);
        if (dvx < 0) { dvx = -dvx; dvy = -dvy; }
        th = Math.atan2(-dvx, dvy); th = ((th + Math.PI / 2) % Math.PI + Math.PI) % Math.PI - Math.PI / 2;
        nx = Math.cos(th); ny = Math.sin(th); rh = mxx * nx + myy * ny;
      }
      var tx = -Math.sin(th), ty = Math.cos(th), ts = [], pxs = [], pys = [];
      for (i = 0; i < np; i++) {
        if (Math.abs(xs[i] * nx + ys[i] * ny - rh) < 2.2) {
          ts.push(xs[i] * tx + ys[i] * ty); pxs.push(xs[i]); pys.push(ys[i]);
        }
      }
      if (ts.length < 25) continue;
      var idx = ts.map(function (v, j) { return j; });
      idx.sort(function (a, b) { return ts[a] - ts[b]; });
      var bi = 0, bj = idx.length - 1, best = -1, i0 = 0;
      while (i0 < idx.length) {
        var j0 = i0;
        while (j0 + 1 < idx.length && ts[idx[j0 + 1]] - ts[idx[j0]] <= 14) j0++;
        if (ts[idx[j0]] - ts[idx[i0]] > best) { best = ts[idx[j0]] - ts[idx[i0]]; bi = i0; bj = j0; }
        i0 = j0 + 1;
      }
      if (best < 12) continue;
      lines.push({ th: th, rho: rh, votes: bj - bi + 1,
        p0: [pxs[idx[bi]], pys[idx[bi]]], p1: [pxs[idx[bj]], pys[idx[bj]]], len: best });
    }
    lines.sort(function (a, b) { return b.votes - a.votes; });
    var kept = [];
    for (i = 0; i < lines.length; i++) {
      var dup = false;
      for (var j3 = 0; j3 < kept.length; j3++) {
        var dt = Math.abs((lines[i].th - kept[j3].th + Math.PI / 2) % Math.PI - Math.PI / 2);
        if (dt < 4 * Math.PI / 180 && Math.abs(lines[i].rho - kept[j3].rho) < 8) { dup = true; break; }
      }
      if (!dup) kept.push(lines[i]);
    }
    return kept;
  }

  function isFrameLine(l, w, h) {
    function on(side) {
      var f = { l: function (p) { return p[0] <= 3; }, r: function (p) { return p[0] >= w - 4; },
                t: function (p) { return p[1] <= 3; }, b: function (p) { return p[1] >= h - 4; } }[side];
      return f(l.p0) && f(l.p1);
    }
    return on("l") || on("r") || on("t") || on("b");
  }

  function isect(L1, L2) {
    var a1 = Math.cos(L1.th), b1 = Math.sin(L1.th), a2 = Math.cos(L2.th), b2 = Math.sin(L2.th);
    var det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1e-6) return null;
    return { x: (L1.rho * b2 - L2.rho * b1) / det, y: (a1 * L2.rho - a2 * L1.rho) / det };
  }

  function orderQuad(pts) {
    var cx = 0, cy = 0, i;
    for (i = 0; i < 4; i++) { cx += pts[i].x / 4; cy += pts[i].y / 4; }
    var q = pts.slice().sort(function (a, b) {
      return Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx);
    });
    var start = 0, bestSum = Infinity;
    for (i = 0; i < 4; i++) { var s = q[i].x + q[i].y; if (s < bestSum) { bestSum = s; start = i; } }
    var out = [];
    for (i = 0; i < 4; i++) out.push(q[(start + i) % 4]);
    function cross(a, b, c) { return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x); }
    if (cross(out[0], out[1], out[2]) < 0) out = [out[0], out[3], out[2], out[1]];
    return out;
  }

  function quadArea(q) {
    var s = 0;
    for (var i = 0; i < 4; i++) {
      var a = q[i], b = q[(i + 1) % 4];
      s += a.x * b.y - b.x * a.y;
    }
    return Math.abs(s) / 2;
  }

  function quadOk(q, w, h) {
    var i, a, b, c;
    for (i = 0; i < 4; i++) {
      if (q[i].x < 1 || q[i].y < 1 || q[i].x > w - 2 || q[i].y > h - 2) return false;
    }
    var area = quadArea(q);
    if (area < 0.15 * w * h || area > 0.995 * w * h) return false;
    for (i = 0; i < 4; i++) {
      a = q[(i + 3) % 4]; b = q[i]; c = q[(i + 1) % 4];
      var v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y;
      var angd = Math.atan2(Math.abs(v1x * v2y - v1y * v2x), v1x * v2x + v1y * v2y) * 180 / Math.PI;
      if (angd < 58 || angd > 122) return false;
      if (Math.hypot(c.x - b.x, c.y - b.y) < 0.10 * Math.min(w, h)) return false;
    }
    return true;
  }

  function quadSamples(q, n, inset) {
    var out = [];
    for (var iv = 0; iv < n; iv++) {
      var v = inset + (1 - 2 * inset) * (iv + 0.5) / n;
      for (var iu = 0; iu < n; iu++) {
        var u = inset + (1 - 2 * inset) * (iu + 0.5) / n;
        var tx = q[0].x + (q[1].x - q[0].x) * u, ty = q[0].y + (q[1].y - q[0].y) * u;
        var bx = q[3].x + (q[2].x - q[3].x) * u, by = q[3].y + (q[2].y - q[3].y) * u;
        out.push([tx + (bx - tx) * v, ty + (by - ty) * v]);
      }
    }
    return out;
  }

  function sideSupport(q, ed, w, h) {
    var tot = 0, wsum = 0, n = 40;
    for (var i = 0; i < 4; i++) {
      var a = q[i], b = q[(i + 1) % 4];
      var L = Math.hypot(b.x - a.x, b.y - a.y), hit = 0;
      for (var j = 0; j < n; j++) {
        var t = (j + 0.5) / n;
        var x = Math.round(a.x + (b.x - a.x) * t), y = Math.round(a.y + (b.y - a.y) * t);
        if (x < 0) x = 0; if (y < 0) y = 0; if (x >= w) x = w - 1; if (y >= h) y = h - 1;
        if (ed[y * w + x]) hit++;
      }
      tot += (hit / n) * L; wsum += L;
    }
    return wsum ? tot / wsum : 0;
  }

  function houghQuad(img, maxW) {
    if (!img || !img.data) return null;
    var small = downscale(img, maxW || 480);
    var w = small.width, h = small.height, i, x, y;
    if (w < 60 || h < 60) return null;
    var g8 = toGray(small);
    var sat = new Float32Array(w * h), d = small.data;
    for (i = 0; i < w * h; i++) {
      var r0 = d[i * 4], g0 = d[i * 4 + 1], b0 = d[i * 4 + 2];
      var mx = Math.max(r0, g0, b0), mn = Math.min(r0, g0, b0);
      sat[i] = mx <= 0 ? 0 : (mx - mn) / mx;
    }
    var edges = cannyEdges(g8, w, h);
    var ed = new Uint8Array(edges), tmp;
    for (var pass = 0; pass < 2; pass++) {
      tmp = new Uint8Array(ed);
      for (y = 0; y < h; y++) {
        for (x = 0; x < w; x++) {
          i = y * w + x;
          if (!ed[i]) continue;
          if (x > 0) tmp[i - 1] = 1; if (x < w - 1) tmp[i + 1] = 1;
          if (y > 0) tmp[i - w] = 1; if (y < h - 1) tmp[i + w] = 1;
        }
      }
      ed = tmp;
    }
    var ot = otsu(g8), pt = Math.max(ot * 0.82, 40);
    var paper = new Uint8Array(w * h);
    for (i = 0; i < w * h; i++) paper[i] = (g8[i] > pt && sat[i] < 0.42) ? 1 : 0;
    var lines = houghLines(edges, w, h);
    var vert = [], horiz = [], minLen = 0.20 * Math.min(w, h);
    for (i = 0; i < lines.length; i++) {
      var l = lines[i];
      if (l.len < minLen || isFrameLine(l, w, h)) continue;
      var thd = ((l.th * 180 / Math.PI) % 180 + 180) % 180;
      if (thd < 34 || thd > 146) vert.push(l);
      else if (thd > 56 && thd < 124) horiz.push(l);
    }
    function rank(a, b) { return (b.len * 0.5 + b.votes) - (a.len * 0.5 + a.votes); }
    vert.sort(rank); horiz.sort(rank);
    vert = vert.slice(0, 10); horiz = horiz.slice(0, 10);
    if (vert.length < 2 || horiz.length < 2) return null;
    var quads = [], a, b, c2, d2;
    for (a = 0; a < vert.length; a++) {
      for (b = a + 1; b < vert.length; b++) {
        for (c2 = 0; c2 < horiz.length; c2++) {
          for (d2 = c2 + 1; d2 < horiz.length; d2++) {
            var p1 = isect(vert[a], horiz[c2]), p2 = isect(vert[b], horiz[c2]);
            var p3 = isect(vert[b], horiz[d2]), p4 = isect(vert[a], horiz[d2]);
            if (!p1 || !p2 || !p3 || !p4) continue;
            var q = orderQuad([p1, p2, p3, p4]);
            if (!quadOk(q, w, h)) continue;
            var area = quadArea(q) / (w * h);
            var pts = quadSamples(q, 5, 0.06), pf = 0, j;
            for (j = 0; j < pts.length; j++) {
              var sx = Math.min(w - 1, Math.max(0, Math.round(pts[j][0])));
              var sy = Math.min(h - 1, Math.max(0, Math.round(pts[j][1])));
              pf += paper[sy * w + sx];
            }
            pf /= pts.length;
            quads.push([pf, area, q]);
          }
        }
      }
    }
    if (!quads.length) return null;
    quads.sort(function (m, n2) {
      var sa = Math.pow(m[0], 3) * Math.min(1, m[1] / 0.45);
      var sb = Math.pow(n2[0], 3) * Math.min(1, n2[1] / 0.45);
      return sb - sa;
    });
    var top = quads.slice(0, 90), scored = [];
    for (i = 0; i < top.length; i++) {
      var qq = top[i][2], pts7 = quadSamples(qq, 7, 0.06), pf7 = 0;
      for (var j2 = 0; j2 < pts7.length; j2++) {
        var sx2 = Math.min(w - 1, Math.max(0, Math.round(pts7[j2][0])));
        var sy2 = Math.min(h - 1, Math.max(0, Math.round(pts7[j2][1])));
        pf7 += paper[sy2 * w + sx2];
      }
      pf7 /= pts7.length;
      scored.push([pf7, top[i][1], sideSupport(qq, ed, w, h), qq]);
    }
    var ok = scored.filter(function (s) { return s[0] >= 0.88 && s[2] >= 0.50; });
    var pick;
    if (ok.length) {
      ok.sort(function (m, n2) { return (n2[1] + 0.05 * n2[0] + 0.05 * n2[2]) - (m[1] + 0.05 * m[0] + 0.05 * m[2]); });
      pick = ok[0];
    } else {
      scored.sort(function (m, n2) { return (2.4 * n2[0] + 2.0 * n2[1] + 0.35 * n2[2]) - (2.4 * m[0] + 2.0 * m[1] + 0.35 * m[2]); });
      pick = scored[0];
    }
    var sx3 = img.width / w, sy3 = img.height / h, res = [];
    for (i = 0; i < 4; i++) {
      res.push({
        x: Math.min(img.width - 1, Math.max(0, pick[3][i].x * sx3)),
        y: Math.min(img.height - 1, Math.max(0, pick[3][i].y * sy3))
      });
    }
    return res;
  }

  var api = {
    toGray: toGray, otsu: otsu, largestBrightQuad: largestBrightQuad,
    solveH: solveH, warp: warp, enhance: enhance, hashSignal: hashSignal, edgeQuad: edgeQuad, houghQuad: houghQuad
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqScanCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
