package kr.jejucj.filmcamera;

import android.content.ContentValues;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.ImageFormat;
import android.hardware.camera2.CameraAccessException;
import android.hardware.camera2.CameraCaptureSession;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraDevice;
import android.hardware.camera2.CameraManager;
import android.hardware.camera2.CameraMetadata;
import android.hardware.camera2.CaptureRequest;
import android.hardware.camera2.CaptureResult;
import android.hardware.camera2.DngCreator;
import android.hardware.camera2.TotalCaptureResult;
import android.hardware.camera2.params.StreamConfigurationMap;
import android.media.ExifInterface;
import android.media.Image;
import android.media.ImageReader;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.HandlerThread;
import android.provider.MediaStore;
import android.util.Range;
import android.util.Size;
import android.view.Surface;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * 폰 카메라를 직접 다뤄서 찍는 곳 (별 모드 · 밤 자동 · 프로 모드).
 * 웹 화면 카메라는 빛을 1/30초밖에 못 모아서, 길게 노출하거나 여러 장을 겹칠 때는 여기서 찍어요.
 */
final class NativeCam {
    interface Out { void progress(String json); void done(String json); }

    private final Context ctx;
    private final CameraManager cm;
    private volatile boolean cancel = false, busy = false;
    private final Object shotLock = new Object();
    private byte[] lastJpeg; private String lastId;

    NativeCam(Context c) {
        ctx = c.getApplicationContext();
        cm = (CameraManager) ctx.getSystemService(Context.CAMERA_SERVICE);
    }

    private String backId() throws CameraAccessException {
        for (String id : cm.getCameraIdList()) {
            Integer f = cm.getCameraCharacteristics(id).get(CameraCharacteristics.LENS_FACING);
            if (f != null && f == CameraCharacteristics.LENS_FACING_BACK) return id;
        }
        String[] all = cm.getCameraIdList();
        return all.length > 0 ? all[0] : null;
    }

    private static boolean has(int[] caps, int c) { if (caps == null) return false; for (int x : caps) if (x == c) return true; return false; }

    /** 이 폰 카메라가 허락하는 값 (웹 다이얼 범위에 씀) */
    String info() {
        try {
            String id = backId(); if (id == null) return "{\"ok\":false}";
            CameraCharacteristics ch = cm.getCameraCharacteristics(id);
            int[] caps = ch.get(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES);
            Range<Long> et = ch.get(CameraCharacteristics.SENSOR_INFO_EXPOSURE_TIME_RANGE);
            Range<Integer> iso = ch.get(CameraCharacteristics.SENSOR_INFO_SENSITIVITY_RANGE);
            Float mf = ch.get(CameraCharacteristics.LENS_INFO_MINIMUM_FOCUS_DISTANCE);
            Integer lvl = ch.get(CameraCharacteristics.INFO_SUPPORTED_HARDWARE_LEVEL);
            int[] awb = ch.get(CameraCharacteristics.CONTROL_AWB_AVAILABLE_MODES);
            JSONObject o = new JSONObject();
            o.put("ok", true);
            o.put("manual", has(caps, CameraMetadata.REQUEST_AVAILABLE_CAPABILITIES_MANUAL_SENSOR));
            o.put("raw", has(caps, CameraMetadata.REQUEST_AVAILABLE_CAPABILITIES_RAW));
            o.put("etMin", et == null ? 0.0001 : et.getLower() / 1e9);
            o.put("etMax", et == null ? 0.1 : et.getUpper() / 1e9);
            o.put("isoMin", iso == null ? 100 : iso.getLower());
            o.put("isoMax", iso == null ? 1600 : iso.getUpper());
            o.put("minFocus", mf == null ? 0 : mf);
            o.put("level", lvl == null ? -1 : lvl);
            o.put("awb", new org.json.JSONArray(awb == null ? new int[0] : awb));
            return o.toString();
        } catch (Exception e) { return "{\"ok\":false}"; }
    }

    void cancel() { cancel = true; }

    byte[] take(String id) {
        synchronized (shotLock) {
            if (id == null || !id.equals(lastId)) return null;
            byte[] b = lastJpeg; lastJpeg = null; lastId = null; return b;
        }
    }

    /** 찍기 시작 (바로 돌아오고, 결과는 out.done 으로) */
    boolean shoot(final JSONObject p, final Out out) {
        if (busy) return false;
        busy = true; cancel = false;
        new Thread(() -> {
            String res;
            try { res = run(p, out); }
            catch (Throwable t) { res = "{\"ok\":false,\"err\":\"" + String.valueOf(t.getClass().getSimpleName()).replace("\"", "") + "\"}"; }
            busy = false;
            out.done(res);
        }, "nativecam").start();
        return true;
    }

    /* ── 실제로 찍는 과정 ── */
    private String run(JSONObject p, Out out) throws Exception {
        final String mode = p.optString("mode", "night");
        final String id = backId(); if (id == null) return "{\"ok\":false,\"err\":\"nocam\"}";
        final CameraCharacteristics ch = cm.getCameraCharacteristics(id);
        int[] caps = ch.get(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES);
        final boolean manual = has(caps, CameraMetadata.REQUEST_AVAILABLE_CAPABILITIES_MANUAL_SENSOR);
        final boolean rawOk = has(caps, CameraMetadata.REQUEST_AVAILABLE_CAPABILITIES_RAW);
        Range<Long> etR = ch.get(CameraCharacteristics.SENSOR_INFO_EXPOSURE_TIME_RANGE);
        Range<Integer> isoR = ch.get(CameraCharacteristics.SENSOR_INFO_SENSITIVITY_RANGE);
        long etMin = etR == null ? 100_000L : etR.getLower(), etMax = etR == null ? 100_000_000L : etR.getUpper();
        int isoMin = isoR == null ? 100 : isoR.getLower(), isoMax = isoR == null ? 1600 : isoR.getUpper();
        Float mfObj = ch.get(CameraCharacteristics.LENS_INFO_MINIMUM_FOCUS_DISTANCE);
        float minFocus = mfObj == null ? 0 : mfObj;
        Integer so = ch.get(CameraCharacteristics.SENSOR_ORIENTATION);
        final int rot = so == null ? 90 : so;

        StreamConfigurationMap map = ch.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP);
        Size ysz = pickYuv(map.getOutputSizes(ImageFormat.YUV_420_888));
        final boolean wantRaw = "pro".equals(mode) && p.optBoolean("raw", false) && rawOk;
        Size rsz = null;
        if (wantRaw) { Size[] rs = map.getOutputSizes(ImageFormat.RAW_SENSOR); if (rs != null && rs.length > 0) rsz = biggest(rs); }

        HandlerThread cbT = new HandlerThread("camcb"); cbT.start(); final Handler cb = new Handler(cbT.getLooper());
        HandlerThread imT = new HandlerThread("camimg"); imT.start(); final Handler ih = new Handler(imT.getLooper());
        final ImageReader yr = ImageReader.newInstance(ysz.getWidth(), ysz.getHeight(), ImageFormat.YUV_420_888, 4);
        final ImageReader rr = rsz == null ? null : ImageReader.newInstance(rsz.getWidth(), rsz.getHeight(), ImageFormat.RAW_SENSOR, 2);
        CameraDevice dev = null; CameraCaptureSession ses = null;
        try {
            dev = open(id, cb);
            if (dev == null) return "{\"ok\":false,\"err\":\"busy\"}";
            List<Surface> outs = new ArrayList<>(); outs.add(yr.getSurface()); if (rr != null) outs.add(rr.getSurface());
            ses = session(dev, outs, cb);
            if (ses == null) return "{\"ok\":false,\"err\":\"session\"}";

            // 1) 재기: 자동 노출로 잠깐 돌려서 지금 밝기를 읽어요
            final double[] meanY = {60};
            final TotalCaptureResult[] last = {null};
            yr.setOnImageAvailableListener(r -> {
                Image im = r.acquireLatestImage(); if (im == null) return;
                try { meanY[0] = meanOf(im); } finally { im.close(); }
            }, ih);
            CaptureRequest.Builder mb = dev.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW);
            mb.addTarget(yr.getSurface());
            mb.set(CaptureRequest.CONTROL_MODE, CameraMetadata.CONTROL_MODE_AUTO);
            mb.set(CaptureRequest.CONTROL_AE_MODE, CameraMetadata.CONTROL_AE_MODE_ON);
            boolean star = "star".equals(mode);
            String fs = p.optString("focus", star ? "inf" : "af");
            boolean af = "af".equals(fs) && minFocus > 0;
            if (af) mb.set(CaptureRequest.CONTROL_AF_MODE, CameraMetadata.CONTROL_AF_MODE_CONTINUOUS_PICTURE);
            else if (minFocus > 0) { mb.set(CaptureRequest.CONTROL_AF_MODE, CameraMetadata.CONTROL_AF_MODE_OFF); mb.set(CaptureRequest.LENS_FOCUS_DISTANCE, focusOf(fs, minFocus)); }
            int awb = awbOf(p.optString("wb", star ? "4000" : "auto"), ch);
            mb.set(CaptureRequest.CONTROL_AWB_MODE, awb);
            Range<Integer> low = lowFps(ch); if (low != null) mb.set(CaptureRequest.CONTROL_AE_TARGET_FPS_RANGE, low);
            ses.setRepeatingRequest(mb.build(), new CameraCaptureSession.CaptureCallback() {
                @Override public void onCaptureCompleted(CameraCaptureSession s, CaptureRequest q, TotalCaptureResult r) { last[0] = r; }
            }, cb);
            out.progress("{\"stage\":\"meter\"}");
            long t0 = System.currentTimeMillis();
            while (System.currentTimeMillis() - t0 < (star ? 700 : 1300) && !cancel) Thread.sleep(50);
            ses.stopRepeating();
            Thread.sleep(300);
            yr.setOnImageAvailableListener(null, null);
            for (int k = 0; k < 6; k++) { Image im0 = yr.acquireLatestImage(); if (im0 == null) break; im0.close(); }
            if (cancel) return "{\"ok\":false,\"err\":\"cancel\"}";
            TotalCaptureResult mr = last[0];
            long etM = 33_000_000L; int isoM = 400; float fdist = 0;
            if (mr != null) {
                Long e = mr.get(CaptureResult.SENSOR_EXPOSURE_TIME); if (e != null) etM = e;
                Integer s = mr.get(CaptureResult.SENSOR_SENSITIVITY); if (s != null) isoM = s;
                Float d = mr.get(CaptureResult.LENS_FOCUS_DISTANCE); if (d != null) fdist = d;
            }
            if (!af && minFocus > 0) fdist = focusOf(fs, minFocus);

            // 2) 계획: 한 장 셔터, ISO, 몇 장
            double eM = (etM / 1e9) * isoM;               // 잰 노출 (초×ISO)
            double ev = p.optDouble("ev", 0);
            long et; int iso; int frames; double target;
            if ("pro".equals(mode)) {
                double pe = p.optDouble("et", 0); int pi = p.optInt("iso", 0);
                double want = eM * Math.pow(2, ev);
                if (pe > 0 && pi > 0) { et = (long) (pe * 1e9); iso = pi; }
                else if (pe > 0) { et = (long) (pe * 1e9); iso = (int) Math.round(want / pe); }
                else if (pi > 0) { iso = pi; et = (long) (want / pi * 1e9); }
                else { et = (long) (etM * Math.pow(2, ev)); iso = isoM; }
                frames = 1; target = 0;
            } else if (star) {
                et = Math.min(etMax, 8_000_000_000L);
                iso = et >= 2_000_000_000L ? 1600 : 3200;
                frames = (int) Math.max(6, Math.min(et < 500_000_000L ? 96 : 48, Math.ceil(24e9 / et)));
                target = 0.015;
            } else {
                // 밤 자동: 가운데 밝기를 90 정도로 올리는 데 필요한 빛을 여러 장으로 나눠 모아요 (손에 들고 찍어도 되게 한 장은 1/5초까지)
                double need = Math.max(1, Math.min(64, Math.pow(90.0 / Math.max(2, meanY[0]), 2.2)));
                double E = eM * need;
                et = Math.min(etMax, 200_000_000L);
                double e1 = et / 1e9;
                frames = (int) Math.max(4, Math.min(8, Math.ceil(E / (e1 * Math.min(isoMax, 1600)))));
                iso = (int) Math.round(E / (e1 * frames));
                if (iso < isoMin) { iso = isoMin; et = (long) (E / (isoMin * frames) * 1e9); }
                target = 0.05;
            }
            et = Math.max(etMin, Math.min(etMax, et));
            iso = Math.max(isoMin, Math.min(isoMax, iso));
            final int N = frames;
            out.progress("{\"stage\":\"shoot\",\"n\":" + N + ",\"k\":0,\"et\":" + (et / 1e9) + ",\"iso\":" + iso + "}");

            // 3) 여러 장 찍으면서 바로바로 겹치기
            final Stacker st = new Stacker(ysz.getWidth(), ysz.getHeight());
            final AtomicInteger got = new AtomicInteger(0);
            final CountDownLatch doneL = new CountDownLatch(1);
            final long etF = et; final int isoF = iso;
            yr.setOnImageAvailableListener(r -> {
                Image im = r.acquireNextImage(); if (im == null) return;
                try {
                    if (got.get() >= N) return;
                    Image.Plane[] pl = im.getPlanes();
                    byte[] y = bytes(pl[0].getBuffer()), u = bytes(pl[1].getBuffer()), v = bytes(pl[2].getBuffer());
                    st.add(y, pl[0].getRowStride(), u, v, pl[1].getRowStride(), pl[1].getPixelStride());
                    int k = got.incrementAndGet();
                    out.progress("{\"stage\":\"shoot\",\"n\":" + N + ",\"k\":" + k + ",\"et\":" + (etF / 1e9) + ",\"iso\":" + isoF + "}");
                    if (k >= N) doneL.countDown();
                } catch (Throwable t) { doneL.countDown(); }
                finally { im.close(); }
            }, ih);
            final TotalCaptureResult[] firstRes = {null};
            final boolean[] rawSaved = {false};
            if (rr != null) {
                rr.setOnImageAvailableListener(r -> {
                    Image im = r.acquireNextImage(); if (im == null) return;
                    try {
                        for (int w = 0; w < 30 && firstRes[0] == null; w++) Thread.sleep(50);
                        if (firstRes[0] != null && !rawSaved[0]) rawSaved[0] = saveDng(ch, firstRes[0], im, rot);
                    } catch (Throwable t) { }
                    finally { im.close(); }
                }, ih);
            }
            List<CaptureRequest> burst = new ArrayList<>();
            for (int k = 0; k < N; k++) {
                CaptureRequest.Builder b = dev.createCaptureRequest(CameraDevice.TEMPLATE_STILL_CAPTURE);
                b.addTarget(yr.getSurface());
                if (k == 0 && rr != null) b.addTarget(rr.getSurface());
                b.set(CaptureRequest.CONTROL_MODE, CameraMetadata.CONTROL_MODE_AUTO);
                if (manual) {
                    b.set(CaptureRequest.CONTROL_AE_MODE, CameraMetadata.CONTROL_AE_MODE_OFF);
                    b.set(CaptureRequest.SENSOR_EXPOSURE_TIME, et);
                    b.set(CaptureRequest.SENSOR_SENSITIVITY, iso);
                    b.set(CaptureRequest.SENSOR_FRAME_DURATION, et);
                } else {
                    b.set(CaptureRequest.CONTROL_AE_MODE, CameraMetadata.CONTROL_AE_MODE_ON);
                    if (low != null) b.set(CaptureRequest.CONTROL_AE_TARGET_FPS_RANGE, low);
                    Range<Integer> cr = ch.get(CameraCharacteristics.CONTROL_AE_COMPENSATION_RANGE);
                    if (cr != null && !"pro".equals(mode)) b.set(CaptureRequest.CONTROL_AE_EXPOSURE_COMPENSATION, cr.getUpper());
                }
                if (minFocus > 0) { b.set(CaptureRequest.CONTROL_AF_MODE, CameraMetadata.CONTROL_AF_MODE_OFF); b.set(CaptureRequest.LENS_FOCUS_DISTANCE, fdist); }
                b.set(CaptureRequest.CONTROL_AWB_MODE, awb);
                if (awb == CameraMetadata.CONTROL_AWB_MODE_AUTO) b.set(CaptureRequest.CONTROL_AWB_LOCK, true);
                b.set(CaptureRequest.NOISE_REDUCTION_MODE, N > 1 ? CameraMetadata.NOISE_REDUCTION_MODE_FAST : CameraMetadata.NOISE_REDUCTION_MODE_HIGH_QUALITY);
                burst.add(b.build());
            }
            ses.captureBurst(burst, new CameraCaptureSession.CaptureCallback() {
                @Override public void onCaptureCompleted(CameraCaptureSession s, CaptureRequest q, TotalCaptureResult r) { if (firstRes[0] == null) firstRes[0] = r; }
            }, cb);
            long wait = (long) (N * (et / 1e6 + 600)) + 12000;
            long tEnd = System.currentTimeMillis() + wait;
            while (!doneL.await(200, TimeUnit.MILLISECONDS)) {
                if (cancel || System.currentTimeMillis() > tEnd) break;
            }
            try { ses.abortCaptures(); } catch (Exception e) { }
            try { Thread.sleep(150); } catch (Exception e) { }
            if (st.frames == 0) return "{\"ok\":false,\"err\":\"" + (cancel ? "cancel" : "noframe") + "\"}";

            // 4) 사진으로 만들기
            out.progress("{\"stage\":\"develop\"}");
            int ow = (rot == 90 || rot == 270) ? st.h : st.w, oh = (rot == 90 || rot == 270) ? st.w : st.h;
            int[] argb = st.toArgb(target, rot);
            Bitmap bm = Bitmap.createBitmap(argb, ow, oh, Bitmap.Config.ARGB_8888);
            argb = null;
            ByteArrayOutputStream bo = new ByteArrayOutputStream(4 << 20);
            bm.compress(Bitmap.CompressFormat.JPEG, 94, bo);
            bm.recycle();
            String sid = Long.toString(System.currentTimeMillis(), 36);
            synchronized (shotLock) { lastJpeg = bo.toByteArray(); lastId = sid; }
            JSONObject o = new JSONObject();
            o.put("ok", true); o.put("id", sid); o.put("w", ow); o.put("h", oh);
            o.put("frames", st.frames); o.put("asked", N); o.put("et", et / 1e9); o.put("iso", iso);
            o.put("raw", rawSaved[0]); o.put("mode", mode); o.put("manual", manual);
            return o.toString();
        } finally {
            try { if (ses != null) ses.close(); } catch (Exception e) { }
            try { if (dev != null) dev.close(); } catch (Exception e) { }
            try { yr.close(); } catch (Exception e) { }
            try { if (rr != null) rr.close(); } catch (Exception e) { }
            cbT.quitSafely(); imT.quitSafely();
        }
    }

    /* 웹 화면 카메라가 막 놓아준 직후라 바로 안 열릴 수 있어서 몇 번 다시 해 봐요 */
    @SuppressWarnings("MissingPermission")
    private CameraDevice open(String id, Handler cb) throws InterruptedException {
        for (int tries = 0; tries < 8 && !cancel; tries++) {
            final CameraDevice[] d = {null};
            final CountDownLatch l = new CountDownLatch(1);
            try {
                cm.openCamera(id, new CameraDevice.StateCallback() {
                    @Override public void onOpened(CameraDevice c) { d[0] = c; l.countDown(); }
                    @Override public void onDisconnected(CameraDevice c) { c.close(); l.countDown(); }
                    @Override public void onError(CameraDevice c, int e) { c.close(); l.countDown(); }
                }, cb);
            } catch (CameraAccessException | SecurityException e) { Thread.sleep(400); continue; }
            l.await(4, TimeUnit.SECONDS);
            if (d[0] != null) return d[0];
            Thread.sleep(400);
        }
        return null;
    }

    @SuppressWarnings("deprecation")
    private CameraCaptureSession session(CameraDevice dev, List<Surface> outs, Handler cb) throws Exception {
        final CameraCaptureSession[] s = {null};
        final CountDownLatch l = new CountDownLatch(1);
        dev.createCaptureSession(outs, new CameraCaptureSession.StateCallback() {
            @Override public void onConfigured(CameraCaptureSession c) { s[0] = c; l.countDown(); }
            @Override public void onConfigureFailed(CameraCaptureSession c) { l.countDown(); }
        }, cb);
        l.await(5, TimeUnit.SECONDS);
        return s[0];
    }

    /** 8백만 화소 이하에서 가장 큰 4:3 크기 (겹치는 계산을 폰 메모리 안에서 하려고) */
    private static Size pickYuv(Size[] all) {
        Size best = null, any = null;
        for (Size s : all) {
            long a = (long) s.getWidth() * s.getHeight(); if (a > 8_500_000L) continue;
            if (any == null || a > (long) any.getWidth() * any.getHeight()) any = s;
            double r = (double) Math.max(s.getWidth(), s.getHeight()) / Math.min(s.getWidth(), s.getHeight());
            if (Math.abs(r - 4.0 / 3) < 0.02 && (best == null || a > (long) best.getWidth() * best.getHeight())) best = s;
        }
        if (best != null) return best;
        if (any != null) return any;
        return all[0];
    }

    private static Size biggest(Size[] all) {
        Size b = all[0];
        for (Size s : all) if ((long) s.getWidth() * s.getHeight() > (long) b.getWidth() * b.getHeight()) b = s;
        return b;
    }

    private static Range<Integer> lowFps(CameraCharacteristics ch) {
        Range<Integer>[] rs = ch.get(CameraCharacteristics.CONTROL_AE_AVAILABLE_TARGET_FPS_RANGES);
        if (rs == null || rs.length == 0) return null;
        Range<Integer> b = rs[0];
        for (Range<Integer> r : rs) if (r.getLower() < b.getLower() || (r.getLower().equals(b.getLower()) && r.getUpper() < b.getUpper())) b = r;
        return b;
    }

    /** 초점 값: inf = 무한대, 숫자 = 거리(m) */
    private static float focusOf(String f, float minFocus) {
        if (f == null || "inf".equals(f) || "af".equals(f)) return 0f;
        try { double m = Double.parseDouble(f); if (m <= 0) return 0f; return (float) Math.min(minFocus, 1.0 / m); }
        catch (Exception e) { return 0f; }
    }

    /** 색온도 → 폰의 화이트밸런스 모드 (지원하지 않으면 자동) */
    private static int awbOf(String wb, CameraCharacteristics ch) {
        int want;
        switch (wb == null ? "auto" : wb) {
            case "3000": want = CameraMetadata.CONTROL_AWB_MODE_INCANDESCENT; break;
            case "4000": want = CameraMetadata.CONTROL_AWB_MODE_FLUORESCENT; break;
            case "5500": want = CameraMetadata.CONTROL_AWB_MODE_DAYLIGHT; break;
            case "6500": want = CameraMetadata.CONTROL_AWB_MODE_CLOUDY_DAYLIGHT; break;
            case "7500": want = CameraMetadata.CONTROL_AWB_MODE_SHADE; break;
            default: want = CameraMetadata.CONTROL_AWB_MODE_AUTO;
        }
        int[] av = ch.get(CameraCharacteristics.CONTROL_AWB_AVAILABLE_MODES);
        if (av != null) for (int a : av) if (a == want) return want;
        return CameraMetadata.CONTROL_AWB_MODE_AUTO;
    }

    private static byte[] bytes(ByteBuffer b) {
        b.rewind(); byte[] a = new byte[b.remaining()]; b.get(a); return a;
    }

    private static double meanOf(Image im) {
        Image.Plane p = im.getPlanes()[0]; ByteBuffer b = p.getBuffer();
        int w = im.getWidth(), h = im.getHeight(), rs = p.getRowStride(); long sum = 0; int n = 0;
        for (int y = h / 8; y < h * 7 / 8; y += 16) for (int x = w / 8; x < w * 7 / 8; x += 16) { sum += b.get(y * rs + x) & 255; n++; }
        return n == 0 ? 60 : (double) sum / n;
    }

    /** RAW(DNG) 원본은 사진첩 from제주 앨범에 따로 저장 */
    private boolean saveDng(CameraCharacteristics ch, TotalCaptureResult res, Image im, int rot) {
        try {
            DngCreator dc = new DngCreator(ch, res);
            int o = rot == 90 ? ExifInterface.ORIENTATION_ROTATE_90 : rot == 180 ? ExifInterface.ORIENTATION_ROTATE_180 : rot == 270 ? ExifInterface.ORIENTATION_ROTATE_270 : ExifInterface.ORIENTATION_NORMAL;
            dc.setOrientation(o);
            String name = "jeju_raw_" + System.currentTimeMillis() + ".dng";
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                cv.put(MediaStore.MediaColumns.MIME_TYPE, "image/x-adobe-dng");
                cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/" + MainActivity.ALBUM);
                Uri u = ctx.getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
                if (u == null) return false;
                try (OutputStream os = ctx.getContentResolver().openOutputStream(u)) { dc.writeImage(os, im); }
            } else {
                java.io.File d = new java.io.File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES), MainActivity.ALBUM);
                d.mkdirs();
                java.io.File f = new java.io.File(d, name);
                try (OutputStream os = new java.io.FileOutputStream(f)) { dc.writeImage(os, im); }
                android.media.MediaScannerConnection.scanFile(ctx, new String[]{ f.getAbsolutePath() }, new String[]{ "image/x-adobe-dng" }, null);
            }
            dc.close();
            return true;
        } catch (Exception e) { return false; }
    }

    @SuppressWarnings("unused")
    private static String arr(int[] a) { return Arrays.toString(a); }
}
