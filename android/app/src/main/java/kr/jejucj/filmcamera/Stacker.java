package kr.jejucj.filmcamera;

/**
 * 여러 장을 맞춰 겹치는 계산 (안드로이드에 기대지 않는 순수 자바).
 * 첫 장을 기준으로 나머지 장이 얼마나 밀렸는지 위상 상관(FFT)으로 찾고,
 * 밀린 만큼 되돌려서 더해요. 별 사진은 별끼리, 밤 사진은 건물끼리 맞춰져요.
 */
final class Stacker {
    final int w, h;             // Y 크기 (짝수)
    final int cw, ch;           // U,V 크기 (절반)
    final int[] ys, us, vs;     // 더한 값
    final short[] yn;           // Y 자리마다 더해진 장 수
    int frames = 0;
    double lastDx, lastDy, lastPeak;

    private static final int N = 512;       // 맞추기에 쓰는 작은 그림 한 변
    private final int scale;                // 작은 그림 1칸 = 원본 몇 칸
    private final int ox, oy;               // 작은 그림이 시작하는 원본 자리
    private double[] refRe, refIm;          // 기준 장의 주파수 (줄인 그림)
    private double[] fineRe, fineIm;        // 기준 장 가운데 원본 크기 조각의 주파수
    private final int fx0, fy0;             // 원본 크기 조각 시작 자리
    private final double[] win = new double[N];

    Stacker(int w, int h) {
        this.w = w & ~1; this.h = h & ~1; cw = this.w / 2; ch = this.h / 2;
        ys = new int[this.w * this.h]; yn = new short[this.w * this.h];
        us = new int[cw * ch]; vs = new int[cw * ch];
        int s = Math.max(1, Math.min(this.w, this.h) / N); if (s > 4) s = 4;
        scale = s;
        ox = Math.max(0, (this.w - N * s) / 2); oy = Math.max(0, (this.h - N * s) / 2);
        fx0 = Math.max(0, (this.w - N) / 2); fy0 = Math.max(0, (this.h - N) / 2);
        for (int i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1));
    }

    /** 한 장을 더해요. y/u/v는 줄 간격(stride)과 칸 간격(pixelStride)을 가진 평면. 반환: 맞춘 정도(0~1) */
    double add(byte[] y, int yRow, byte[] u, byte[] v, int cRow, int cPix) {
        double[] re = small(y, yRow, ox, oy, scale), im = new double[N * N];
        fft2(re, im, false);
        int dx = 0, dy = 0; double peak = 1;
        if (refRe == null) {
            refRe = re; refIm = im;
            fineRe = small(y, yRow, fx0, fy0, 1); fineIm = new double[N * N]; fft2(fineRe, fineIm, false);
        } else {
            double[] sh = shift(re, im, refRe, refIm);
            int cx = (int) Math.round(sh[0] * scale), cy = (int) Math.round(sh[1] * scale); peak = sh[2];
            // 원본 크기로 한 번 더 맞춰서 한 칸보다 작게 어긋난 것까지 바로잡음
            double[] fr = small(y, yRow, fx0 + cx, fy0 + cy, 1), fi = new double[N * N];
            fft2(fr, fi, false);
            double[] f2 = shift(fr, fi, fineRe, fineIm);
            if (f2[2] > 0.03 && Math.abs(f2[0]) < scale + 2 && Math.abs(f2[1]) < scale + 2) { cx += (int) Math.round(f2[0]); cy += (int) Math.round(f2[1]); peak = Math.max(peak, f2[2]); }
            dx = cx; dy = cy;
            if (Math.abs(dx) > w / 6 || Math.abs(dy) > h / 6 || peak < 0.012) { lastDx = dx; lastDy = dy; lastPeak = peak; return peak; }
        }
        lastDx = dx; lastDy = dy; lastPeak = peak;
        // (x,y)에 있는 기준 자리 = 이 장의 (x+dx, y+dy)
        for (int yy = 0; yy < h; yy++) {
            int sy = yy + dy; if (sy < 0 || sy >= h) continue;
            int srow = sy * yRow, drow = yy * w;
            int x0 = Math.max(0, -dx), x1 = Math.min(w, w - dx);
            for (int xx = x0; xx < x1; xx++) { ys[drow + xx] += y[srow + xx + dx] & 255; yn[drow + xx]++; }
        }
        int cdx = dx >> 1, cdy = dy >> 1;
        for (int yy = 0; yy < ch; yy++) {
            int sy = yy + cdy; if (sy < 0 || sy >= ch) continue;
            int srow = sy * cRow, drow = yy * cw;
            int x0 = Math.max(0, -cdx), x1 = Math.min(cw, cw - cdx);
            for (int xx = x0; xx < x1; xx++) { int si = srow + (xx + cdx) * cPix; us[drow + xx] += u[si] & 255; vs[drow + xx] += v[si] & 255; }
        }
        frames++;
        return peak;
    }

    /** (bx0,by0)부터 N×N을 s배로 줄인 밝기. 별처럼 밝은 점을 살리려고 칸 안의 가장 밝은 값을 쓰고,
     *  잡티는 문턱 아래로 지워요. 남는 점이 너무 적으면(밝은 점이 없는 장면) 평균 밝기를 그대로 써요. */
    private double[] small(byte[] y, int row, int bx0, int by0, int s) {
        double[] mx = new double[N * N], av = new double[N * N];
        for (int j = 0; j < N; j++) {
            int by = by0 + j * s;
            for (int i = 0; i < N; i++) {
                int bx = bx0 + i * s; int sum = 0, m = 0;
                for (int q = 0; q < s; q++) { int yy = by + q; if (yy < 0 || yy >= h) continue;
                    for (int p = 0; p < s; p++) { int xx = bx + p; if (xx < 0 || xx >= w) continue; int v = y[yy * row + xx] & 255; sum += v; if (v > m) m = v; } }
                mx[j * N + i] = m; av[j * N + i] = sum / (double) (s * s);
            }
        }
        double mean = 0, sq = 0; for (double d : mx) { mean += d; sq += d * d; }
        mean /= mx.length; double sd = Math.sqrt(Math.max(0, sq / mx.length - mean * mean)), th = mean + 3 * sd;
        int keep = 0; for (int k = 0; k < mx.length; k++) { double v = mx[k] - th; if (v > 0) { mx[k] = v; keep++; } else mx[k] = 0; }
        double[] out = mx;
        if (keep < 40) { out = av; double m2 = 0; for (double d : av) m2 += d; m2 /= av.length; for (int k = 0; k < av.length; k++) av[k] -= m2; }
        for (int j = 0; j < N; j++) for (int i = 0; i < N; i++) out[j * N + i] *= win[i] * win[j];
        return out;
    }

    /** 기준 장과 비교해 밀린 양 (작은 그림 칸 단위, 소수점까지) */
    private double[] shift(double[] re, double[] im, double[] refRe, double[] refIm) {
        int n = N * N; double[] cr = new double[n], ci = new double[n];
        for (int k = 0; k < n; k++) {
            // 이 장 × 기준 장의 켤레
            double a = re[k], b = im[k], c = refRe[k], d = -refIm[k];
            double pr = a * c - b * d, pi = a * d + b * c, m = Math.hypot(pr, pi) + 1e-9;
            cr[k] = pr / m; ci[k] = pi / m;
        }
        fft2(cr, ci, true);
        int best = 0; double bv = -1e30, sum = 0;
        for (int k = 0; k < n; k++) { sum += Math.abs(cr[k]); if (cr[k] > bv) { bv = cr[k]; best = k; } }
        int px = best % N, py = best / N;
        double fx = px + parab(cr[py * N + (px + N - 1) % N], bv, cr[py * N + (px + 1) % N]);
        double fy = py + parab(cr[((py + N - 1) % N) * N + px], bv, cr[((py + 1) % N) * N + px]);
        if (fx > N / 2.0) fx -= N; if (fy > N / 2.0) fy -= N;
        return new double[]{ fx, fy, bv };
    }

    private static double parab(double a, double b, double c) {
        double d = a - 2 * b + c; if (Math.abs(d) < 1e-12) return 0;
        double o = 0.5 * (a - c) / d; return Math.max(-0.5, Math.min(0.5, o));
    }

    /* 2차원 FFT (행 다음 열) */
    private static void fft2(double[] re, double[] im, boolean inv) {
        double[] r = new double[N], i = new double[N];
        for (int y = 0; y < N; y++) {
            System.arraycopy(re, y * N, r, 0, N); System.arraycopy(im, y * N, i, 0, N);
            fft(r, i, inv);
            System.arraycopy(r, 0, re, y * N, N); System.arraycopy(i, 0, im, y * N, N);
        }
        for (int x = 0; x < N; x++) {
            for (int y = 0; y < N; y++) { r[y] = re[y * N + x]; i[y] = im[y * N + x]; }
            fft(r, i, inv);
            for (int y = 0; y < N; y++) { re[y * N + x] = r[y]; im[y * N + x] = i[y]; }
        }
    }

    private static void fft(double[] re, double[] im, boolean inv) {
        int n = re.length;
        for (int i = 1, j = 0; i < n; i++) {
            int bit = n >> 1;
            for (; (j & bit) != 0; bit >>= 1) j ^= bit;
            j ^= bit;
            if (i < j) { double t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
        }
        for (int len = 2; len <= n; len <<= 1) {
            double ang = 2 * Math.PI / len * (inv ? 1 : -1), wr = Math.cos(ang), wi = Math.sin(ang);
            for (int i = 0; i < n; i += len) {
                double cr = 1, ci = 0;
                for (int k = 0; k < len / 2; k++) {
                    int a = i + k, b = a + len / 2;
                    double xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
                    re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
                    double t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
                }
            }
        }
        if (inv) for (int k = 0; k < n; k++) { re[k] /= n; im[k] /= n; }
    }

    /**
     * 겹친 결과를 ARGB로. target = 가운데 밝기(선형, 0~1, 0이면 밝기 그대로),
     * rot = 시계방향 회전(0/90/180/270). 반환 배열의 가로는 rot이 90/270이면 h.
     */
    int[] toArgb(double target, int rot) {
        int n = w * h;
        // 평균 Y와 가운데 밝기
        int[] hist = new int[256];
        for (int k = 0; k < n; k += 7) { int c = yn[k]; if (c > 0) hist[Math.min(255, ys[k] / c)]++; }
        int tot = 0; for (int v : hist) tot += v;
        int bp = pct(hist, tot, 0.02), med = pct(hist, tot, 0.5);
        double g = 1;
        if (target > 0) {
            double lm = Math.pow(Math.max(1, med - bp) / 255.0, 2.2);
            g = Math.max(1, Math.min(24, target / Math.max(1e-6, lm)));
        } else bp = 0;
        int[] lut = new int[256 * 4];   // Y를 4배 촘촘하게
        for (int k = 0; k < lut.length; k++) {
            double yv = k / 4.0;
            double L = Math.pow(Math.max(0, yv - bp) / 255.0, 2.2) * g;
            if (target > 0) L = L / (1 + L * 0.35) * 1.35;   // 밝은 곳은 부드럽게 눌러서 별이 하얗게 날아가지 않게
            lut[k] = (int) Math.round(255 * Math.pow(Math.min(1, L), 1 / 2.2));
        }
        int ow = (rot == 90 || rot == 270) ? h : w;
        int[] out = new int[n];
        for (int yy = 0; yy < h; yy++) {
            for (int xx = 0; xx < w; xx++) {
                int k = yy * w + xx, c = yn[k];
                double yv = c > 0 ? (double) ys[k] / c : 0;
                int ci = (yy >> 1) * cw + (xx >> 1), cc = yn[(yy & ~1) * w + (xx & ~1)];
                if (cc <= 0) cc = Math.max(1, c);
                double uu = (double) us[ci] / cc - 128, vv = (double) vs[ci] / cc - 128;
                int Y2 = lut[Math.min(lut.length - 1, (int) (yv * 4))];
                double cs = yv > 2 ? Math.min(3, Y2 / yv) * 0.85 : 1;
                uu *= cs; vv *= cs;
                int r = clamp(Y2 + 1.402 * vv), gg = clamp(Y2 - 0.344136 * uu - 0.714136 * vv), b = clamp(Y2 + 1.772 * uu);
                int px, py;
                switch (rot) {
                    case 90: px = h - 1 - yy; py = xx; break;
                    case 180: px = w - 1 - xx; py = h - 1 - yy; break;
                    case 270: px = yy; py = w - 1 - xx; break;
                    default: px = xx; py = yy;
                }
                out[py * ow + px] = 0xff000000 | (r << 16) | (gg << 8) | b;
            }
        }
        return out;
    }

    private static int pct(int[] hist, int tot, double p) {
        int want = (int) (tot * p), s = 0;
        for (int i = 0; i < 256; i++) { s += hist[i]; if (s >= want) return i; }
        return 255;
    }

    private static int clamp(double v) { return v < 0 ? 0 : v > 255 ? 255 : (int) v; }
}
