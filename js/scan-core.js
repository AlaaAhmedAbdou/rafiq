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

  var api = {
    toGray: toGray, otsu: otsu, largestBrightQuad: largestBrightQuad,
    solveH: solveH, warp: warp, enhance: enhance, hashSignal: hashSignal, edgeQuad: edgeQuad
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.RafiqScanCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
