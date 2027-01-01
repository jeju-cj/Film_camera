package kr.jejucj.filmcamera;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.ExifInterface;
import android.media.MediaActionSound;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.SoundPool;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.HapticFeedbackConstants;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

/** 그해, 제주 웹앱 주소를 여는 앱. 기능은 웹 주소에서 받아 오므로 웹이 바뀌면 자동으로 바뀐다. */
public class MainActivity extends Activity {
    static final String ALBUM = "from제주";
    private static final String APP_URL = "https://jeju-cj.github.io/Film_camera/";
    private static final String APP_ORIGIN = "https://jeju-cj.github.io";
    private static final int PICK = 41, CAM = 42, LOC = 43, MLOC = 44;
    private Intent waitChooser, waitFiles;
    private GeolocationPermissions.Callback geoCb;
    private String geoOrigin;
    private WebView web;
    private ValueCallback<Uri[]> pending;
    private PermissionRequest camReq;
    private NativeCam ncam;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setGeolocationEnabled(true);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        loadClick();
        ncam = new NativeCam(this);
        web.addJavascriptInterface(new Bridge(), "JejuFilm");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (u.toString().startsWith(APP_URL)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest req) {
                runOnUiThread(() -> {
                    boolean ours = req.getOrigin() != null && req.getOrigin().toString().startsWith(APP_ORIGIN);
                    boolean wantsCam = false;
                    for (String r : req.getResources()) if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) wantsCam = true;
                    if (!ours || !wantsCam) { req.deny(); return; }
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        req.grant(new String[]{ PermissionRequest.RESOURCE_VIDEO_CAPTURE });
                    } else {
                        if (camReq != null) camReq.deny();
                        camReq = req;
                        requestPermissions(new String[]{ Manifest.permission.CAMERA }, CAM);
                    }
                });
            }

            // 마이로그: 지금 위치 (우리 웹 주소에서만)
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                boolean ours = origin != null && origin.startsWith(APP_ORIGIN);
                if (!ours) { cb.invoke(origin, false, false); return; }
                if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                        || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    cb.invoke(origin, true, false); return;
                }
                if (geoCb != null) geoCb.invoke(geoOrigin, false, false);
                geoCb = cb; geoOrigin = origin;
                requestPermissions(new String[]{ Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }, LOC);
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (pending != null) pending.onReceiveValue(null);
                pending = cb;
                boolean multi = p != null && p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE;
                // 갤러리 앱(삼성 갤러리, 구글 포토 등)을 고를 수 있게 ACTION_PICK 으로 연다
                Intent pick = new Intent(Intent.ACTION_PICK);
                pick.setDataAndType(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, "image/*");
                if (multi) pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                // 파일 앱 / 시스템 사진 선택기도 함께 보여준다
                Intent files = new Intent(Intent.ACTION_GET_CONTENT);
                files.addCategory(Intent.CATEGORY_OPENABLE);
                files.setType("image/*");
                if (multi) files.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                Intent chooser = Intent.createChooser(pick, "사진 가져올 앱");
                chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{ files });
                // 사진의 찍은 위치를 읽으려면 '사진 위치' 권한이 필요해요 (처음 한 번 물어봐요)
                if (Build.VERSION.SDK_INT >= 29 && checkSelfPermission(Manifest.permission.ACCESS_MEDIA_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    waitChooser = chooser; waitFiles = files;
                    requestPermissions(new String[]{ Manifest.permission.ACCESS_MEDIA_LOCATION }, MLOC);
                    return true;
                }
                return openChooser(chooser, files);
            }
        });
        String auth = authUrl(getIntent());
        if (auth != null) web.loadUrl(auth); else if (state != null) web.restoreState(state); else web.loadUrl(APP_URL);
    }

    /* 메일의 로그인 링크(jejufilm://auth#...)로 열리면 로그인 정보를 붙여 앱 페이지를 열어요 */
    private String authUrl(Intent i) {
        Uri d = i == null ? null : i.getData();
        if (d == null || !"jejufilm".equals(d.getScheme()) || !"auth".equals(d.getHost())) return null;
        String f = d.getEncodedFragment();
        return (f == null || f.isEmpty()) ? APP_URL : APP_URL + "#" + f;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        String auth = authUrl(i);
        if (auth != null && web != null) web.loadUrl(auth);
    }

    private boolean openChooser(Intent chooser, Intent files) {
        try { startActivityForResult(chooser, PICK); return true; }
        catch (Exception e) {
            try { startActivityForResult(Intent.createChooser(files, "사진 가져올 앱"), PICK); return true; }
            catch (Exception e2) { if (pending != null) pending.onReceiveValue(null); pending = null; return false; }
        }
    }

    /* 고른 사진의 찍은 위치(GPS)를 원본에서 읽어요. 없으면 null */
    private String readGeo(Uri u) {
        Uri o = u;
        try {
            if (Build.VERSION.SDK_INT >= 29 && "media".equals(u.getAuthority())
                    && checkSelfPermission(Manifest.permission.ACCESS_MEDIA_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                try { o = MediaStore.setRequireOriginal(u); } catch (Exception e) { o = u; }
            }
            InputStream in = getContentResolver().openInputStream(o);
            if (in == null) return "null";
            try {
                ExifInterface ex = new ExifInterface(in);
                float[] ll = new float[2];
                if (ex.getLatLong(ll) && !(ll[0] == 0f && ll[1] == 0f)) return "[" + ll[0] + "," + ll[1] + "]";
            } finally { in.close(); }
        } catch (Exception e) { }
        return "null";
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        if (code == MLOC && waitChooser != null) {
            Intent c = waitChooser, f = waitFiles; waitChooser = null; waitFiles = null;
            openChooser(c, f);
        }
        if (code == CAM && camReq != null) {
            if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) camReq.grant(new String[]{ PermissionRequest.RESOURCE_VIDEO_CAPTURE });
            else camReq.deny();
            camReq = null;
        }
        if (code == LOC && geoCb != null) {
            boolean ok = false;
            for (int r : res) if (r == PackageManager.PERMISSION_GRANTED) ok = true;
            geoCb.invoke(geoOrigin, ok, false);
            geoCb = null; geoOrigin = null;
        }
        super.onRequestPermissionsResult(code, perms, res);
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == PICK && pending != null) {
            Uri[] r = null;
            if (res == RESULT_OK && data != null) {
                if (data.getClipData() != null && data.getClipData().getItemCount() > 0) {
                    int n = data.getClipData().getItemCount(); r = new Uri[n];
                    for (int k = 0; k < n; k++) r[k] = data.getClipData().getItemAt(k).getUri();
                } else if (data.getData() != null) r = new Uri[]{ data.getData() };
            }
            final ValueCallback<Uri[]> cb = pending; pending = null;
            final Uri[] got = r;
            if (got == null) { cb.onReceiveValue(null); }
            else {
                // 사진 위치를 먼저 웹앱에 알려 주고 사진을 넘겨요
                new Thread(() -> {
                    StringBuilder js = new StringBuilder("window.__pickGeo=[");
                    for (int k = 0; k < got.length; k++) { if (k > 0) js.append(','); js.append(readGeo(got[k])); }
                    js.append("];");
                    runOnUiThread(() -> web.evaluateJavascript(js.toString(), v -> cb.onReceiveValue(got)));
                }).start();
            }
        }
        super.onActivityResult(req, res, data);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.__appBack ? window.__appBack() : false", v -> {
            if (!"true".equals(v)) { if (web.canGoBack()) web.goBack(); else finish(); }
        });
    }

    /** 웹앱에서 부르는 기능: 사진·동영상을 사진첩에 저장 */
    private MediaActionSound shutterSnd;
    private SoundPool clickPool;
    private int clickId = 0;
    private volatile boolean clickReady = false;

    /** 폰 기본 카메라의 '찰칵' 소리 파일을 미디어 소리로 불러 둠 (볼륨 버튼으로 크기 조절) */
    private void loadClick() {
        String[] paths = {"/product/media/audio/ui/camera_click.ogg", "/system/product/media/audio/ui/camera_click.ogg",
            "/system/media/audio/ui/camera_click.ogg", "/vendor/media/audio/ui/camera_click.ogg"};
        try {
            for (String p : paths) {
                File f = new File(p);
                if (!f.canRead()) continue;
                clickPool = new SoundPool.Builder().setMaxStreams(2).setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()).build();
                clickPool.setOnLoadCompleteListener((sp, id, status) -> { if (status == 0) clickReady = true; });
                clickId = clickPool.load(p, 1);
                return;
            }
        } catch (Exception e) { clickPool = null; }
        try { shutterSnd = new MediaActionSound(); shutterSnd.load(MediaActionSound.SHUTTER_CLICK); } catch (Exception e) { shutterSnd = null; }
    }

    /** 무음·진동 모드인지 */
    private boolean quietMode() {
        try { AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
            return am != null && am.getRingerMode() != AudioManager.RINGER_MODE_NORMAL; } catch (Exception e) { return false; }
    }

    private void toWeb(String json) {
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript("window.__nat&&window.__nat(" + json + ")", null); });
    }

    class Bridge {
        // 폰 카메라가 허락하는 값 (별 모드·프로 모드용)
        @JavascriptInterface
        public String camInfo() {
            if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) return "{\"ok\":false,\"perm\":false}";
            return ncam.info();
        }

        // 폰 카메라로 직접 찍기 (웹 카메라를 먼저 끈 뒤에 불러요)
        @JavascriptInterface
        public boolean nativeShot(String json) {
            if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) return false;
            try {
                org.json.JSONObject p = new org.json.JSONObject(json);
                return ncam.shoot(p, new NativeCam.Out() {
                    public void progress(String j) { toWeb(j); }
                    public void done(String j) { toWeb(j.substring(0, j.length() - 1) + ",\"end\":true}"); }
                });
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public void nativeCancel() { ncam.cancel(); }

        // 찍은 사진을 웹으로 (한 번만 가져갈 수 있어요)
        @JavascriptInterface
        public String takeShot(String id) {
            byte[] b = ncam.take(id);
            return b == null ? "" : Base64.encodeToString(b, Base64.NO_WRAP);
        }

        // 폰 기본 카메라와 같은 '찰칵' 소리
        @JavascriptInterface
        public boolean shutter() {
            // 무음·진동이면 소리 없이 끝냄
            if (quietMode()) return true;
            // 일반 모드: 같은 찰칵 소리를 미디어 볼륨으로 (볼륨 버튼으로 크기 조절)
            try { if (clickPool != null && clickReady) { clickPool.play(clickId, 1f, 1f, 1, 0, 1f); return true; } } catch (Exception e) { }
            // 소리 파일을 못 찾은 폰은 예전처럼 폰 기본 셔터 소리
            try { if (shutterSnd == null) { shutterSnd = new MediaActionSound(); shutterSnd.load(MediaActionSound.SHUTTER_CLICK); }
                shutterSnd.play(MediaActionSound.SHUTTER_CLICK); return true; } catch (Exception e) { return false; }
        }

        // 무음·진동 모드면 true (타이머 삑 소리 등도 끔)
        @JavascriptInterface
        public boolean silent() { return quietMode();
        }

        // 마이로그 초대 글을 카톡 등으로 보내기
        @JavascriptInterface
        public void share(String text) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_TEXT, text);
                try { startActivity(Intent.createChooser(i, "보낼 앱")); } catch (Exception e) { }
            });
        }

        @JavascriptInterface
        public void copy(String text) {
            runOnUiThread(() -> {
                ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("그해, 제주", text));
            });
        }

        // 구글 지도 앱처럼 앱 밖 주소 열기 (https 주소만)
        @JavascriptInterface
        public void openUrl(String url) {
            if (url == null || !url.startsWith("https://")) return;
            runOnUiThread(() -> { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) { } });
        }

        @JavascriptInterface
        public void haptic(String kind) {
            runOnUiThread(() -> {
                int k = HapticFeedbackConstants.KEYBOARD_TAP;
                if ("tick".equals(kind)) k = HapticFeedbackConstants.CLOCK_TICK;
                else if ("confirm".equals(kind)) k = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.LONG_PRESS;
                web.performHapticFeedback(k);
            });
        }

        @JavascriptInterface
        public void saveFile(String dataUrl, String name, String mime, boolean quiet) {
            try {
                byte[] bytes = Base64.decode(dataUrl.substring(dataUrl.indexOf(',') + 1), Base64.DEFAULT);
                boolean video = mime != null && mime.startsWith("video/");
                OutputStream os;
                // 사진·동영상 모두 사진첩의 "from제주" 앨범 하나로 모아요 (Pictures/from제주)
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    long now = System.currentTimeMillis();
                    cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    cv.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/" + ALBUM);
                    cv.put(MediaStore.MediaColumns.DATE_TAKEN, now);
                    cv.put(MediaStore.MediaColumns.IS_PENDING, 1);
                    Uri base = video ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
                    Uri u = getContentResolver().insert(base, cv);
                    os = getContentResolver().openOutputStream(u);
                    os.write(bytes); os.close();
                    ContentValues done = new ContentValues();
                    done.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    getContentResolver().update(u, done, null, null);
                    if (!quiet) runOnUiThread(() -> Toast.makeText(MainActivity.this, "from제주 앨범에 저장했어요", Toast.LENGTH_SHORT).show());
                    return;
                } else {
                    File d = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES), ALBUM);
                    d.mkdirs();
                    File f = new File(d, name);
                    os = new FileOutputStream(f);
                    os.write(bytes); os.close();
                    android.media.MediaScannerConnection.scanFile(MainActivity.this, new String[]{f.getAbsolutePath()}, new String[]{mime}, null);
                    if (!quiet) runOnUiThread(() -> Toast.makeText(MainActivity.this, "from제주 앨범에 저장했어요", Toast.LENGTH_SHORT).show());
                    return;
                }
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(MainActivity.this, "저장하지 못했어요", Toast.LENGTH_SHORT).show());
            }
        }
    }
}
