package com.eventdz.mobile;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

public class MainActivity extends Activity {
    private static final int FILE_CHOOSER_REQUEST = 1001;
    private static final int CAMERA_PERMISSION_REQUEST = 1002;
    // WhatsApp, Instagram and Facebook links open in their own apps, not inside EventDZ.
    private static final Set<String> EXTERNAL_HOSTS = new HashSet<>(Arrays.asList(
            "wa.me", "api.whatsapp.com", "chat.whatsapp.com",
            "instagram.com", "www.instagram.com",
            "facebook.com", "www.facebook.com", "m.facebook.com", "fb.com", "www.fb.com"));

    private WebView webView;
    private ProgressBar progressBar;
    private TextView errorView;
    private ValueCallback<Uri[]> filePathCallback;
    private PermissionRequest pendingCameraRequest;
    // Android 13+ back: the app takes the back gesture only while the page has history,
    // so the system's predictive back-to-home animation plays on the first page.
    private OnBackInvokedCallback backCallback;
    private boolean backCallbackRegistered;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        buildLayout();
        configureWebView();

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(urlForIntent(getIntent()));
        }
        updateBackHandling();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        webView.loadUrl(urlForIntent(intent));
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    // Android 12 and older. From Android 13 the back gesture goes through updateBackHandling().
    @Override
    @SuppressWarnings("deprecation")
    @SuppressLint("GestureBackNavigation")
    public void onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    private void updateBackHandling() {
        if (Build.VERSION.SDK_INT < 33) return;
        boolean wanted = webView.canGoBack();
        if (wanted == backCallbackRegistered) return;
        if (backCallback == null) {
            backCallback = () -> {
                if (webView.canGoBack()) {
                    webView.goBack();
                } else {
                    moveTaskToBack(true);
                }
                updateBackHandling();
            };
        }
        OnBackInvokedDispatcher dispatcher = getOnBackInvokedDispatcher();
        if (wanted) {
            dispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, backCallback);
        } else {
            dispatcher.unregisterOnBackInvokedCallback(backCallback);
        }
        backCallbackRegistered = wanted;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        if (requestCode == FILE_CHOOSER_REQUEST) {
            if (filePathCallback == null) return;

            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int count = data.getClipData().getItemCount();
                    results = new Uri[count];
                    for (int i = 0; i < count; i++) {
                        results[i] = data.getClipData().getItemAt(i).getUri();
                    }
                } else if (data.getData() != null) {
                    results = new Uri[] { data.getData() };
                }
            }

            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);

        if (requestCode == CAMERA_PERMISSION_REQUEST && pendingCameraRequest != null) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            if (granted) {
                pendingCameraRequest.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE });
            } else {
                pendingCameraRequest.deny();
            }
            pendingCameraRequest = null;
        }
    }

    private void buildLayout() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(0xFFFFFFFF);

        // Full-screen app: the website provides its own header and tab bar.
        // System back navigates history (onBackPressed).

        // The status bar sits on a black band (the site's theme color) with light icons;
        // the page starts below it and ends above the navigation bar and the keyboard.
        View statusBand = new View(this);
        statusBand.setBackgroundColor(0xFF000000);
        root.addView(statusBand, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0));

        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setMax(100);
        progressBar.setVisibility(View.GONE);

        FrameLayout webFrame = new FrameLayout(this);
        webView = new WebView(this);
        errorView = new TextView(this);
        errorView.setText("Connexion impossible. Vérifiez votre réseau puis touchez pour réessayer.");
        errorView.setGravity(Gravity.CENTER);
        errorView.setPadding(dp(24), dp(24), dp(24), dp(24));
        errorView.setTextColor(0xFF111111);
        errorView.setTextSize(16);
        errorView.setBackgroundColor(0xFFFFFFFF);
        errorView.setVisibility(View.GONE);
        errorView.setOnClickListener(view -> {
            hideError();
            webView.reload();
        });

        webFrame.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        webFrame.addView(errorView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        root.addView(progressBar, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(3)
        ));
        root.addView(webFrame, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
        ));

        setContentView(root);
        layOutEdgeToEdge(root, statusBand);
    }

    private void layOutEdgeToEdge(LinearLayout root, View statusBand) {
        // Same layout on every Android version: draw behind the system bars, then pad.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsAppearance(
                        WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS,
                        WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS | WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS);
            }
        } else {
            root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            int top;
            int bottom;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime());
                top = bars.top;
                bottom = bars.bottom;
            } else {
                top = insets.getSystemWindowInsetTop();
                bottom = insets.getSystemWindowInsetBottom();
            }
            ViewGroup.LayoutParams band = statusBand.getLayoutParams();
            if (band.height != top) {
                band.height = top;
                statusBand.setLayoutParams(band);
            }
            view.setPadding(0, 0, 0, bottom);
            return insets;
        });
        root.requestApplyInsets();
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        // The site never asks for the device position, so the app holds no location permission.
        settings.setGeolocationEnabled(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        // An app, not a browser: no pinch zoom and no zoom buttons.
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        // Route target=_blank through shouldOverrideUrlLoading too.
        settings.setSupportMultipleWindows(false);
        settings.setUserAgentString(settings.getUserAgentString() + " EventDZMobile/1.0 Android");

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            settings.setSafeBrowsingEnabled(true);
        }

        webView.setWebViewClient(new EventDZWebViewClient());
        webView.setWebChromeClient(new EventDZChromeClient());
    }

    private String urlForIntent(Intent intent) {
        Uri data = intent.getData();
        if (data == null) {
            return BuildConfig.EVENTDZ_WEB_URL;
        }

        if ("eventdz".equals(data.getScheme())) {
            Uri.Builder builder = Uri.parse(BuildConfig.EVENTDZ_WEB_URL).buildUpon();
            String path = "";
            if (data.getHost() != null) path += "/" + data.getHost();
            path += data.getPath() == null ? "" : data.getPath();
            builder.encodedPath(path);
            builder.encodedQuery(data.getEncodedQuery());
            builder.encodedFragment(data.getEncodedFragment());
            return builder.build().toString();
        }

        return data.toString();
    }

    private boolean openExternal(Uri uri) {
        String scheme = uri.getScheme();
        if (scheme == null) return false;

        if (scheme.equals("http") || scheme.equals("https")) {
            String host = uri.getHost();
            if (host == null) return false;
            host = host.toLowerCase(Locale.ROOT);
            String path = uri.getPath();
            boolean googleMap = host.matches("(.*[.])?google[.][a-z]{2,3}([.][a-z]{2})?")
                    && (host.startsWith("maps.") || (path != null && (path.equals("/maps") || path.startsWith("/maps/"))));
            if (!EXTERNAL_HOSTS.contains(host) && !googleMap
                    && !host.matches("(.*[.])?(goo[.]gl|waze[.]com|openstreetmap[.]org|maps[.]apple[.]com)")) return false;
        } else if (scheme.equals("about")) {
            return false;
        }

        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException ignored) {
            new AlertDialog.Builder(this)
                    .setTitle("Impossible d’ouvrir ce lien")
                    .setMessage(uri.toString())
                    .setPositiveButton("OK", null)
                    .show();
        }
        return true;
    }

    private void updateNavigationState() {
        // No on-screen navigation buttons; kept as a hook for callers.
    }

    private void showError(String message) {
        errorView.setText(message + "\n\nTouchez pour réessayer.");
        errorView.setVisibility(View.VISIBLE);
        updateNavigationState();
    }

    private void hideError() {
        errorView.setVisibility(View.GONE);
    }

    private int dp(int value) {
        return (int) (value * getResources().getDisplayMetrics().density);
    }

    private class EventDZWebViewClient extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return request.isForMainFrame() && openExternal(request.getUrl());
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap favicon) {
            hideError();
            progressBar.setVisibility(View.VISIBLE);
            updateNavigationState();
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            progressBar.setVisibility(View.GONE);
            updateNavigationState();
            updateBackHandling();
        }

        @Override
        public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
            updateBackHandling();
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) {
                String message = error.getDescription().toString();
                try (java.io.InputStream input = getAssets().open("index.html");
                     java.io.ByteArrayOutputStream output = new java.io.ByteArrayOutputStream()) {
                    byte[] buffer = new byte[8192];
                    int length;
                    while ((length = input.read(buffer)) != -1) output.write(buffer, 0, length);
                    String url = BuildConfig.EVENTDZ_WEB_URL + "/trip-kit/index.html";
                    view.loadDataWithBaseURL(url, output.toString("UTF-8"), "text/html", "UTF-8", url);
                } catch (java.io.IOException unavailable) {
                    showError(message);
                }
            }
        }
    }

    private class EventDZChromeClient extends WebChromeClient {
        @Override
        public void onProgressChanged(WebView view, int newProgress) {
            progressBar.setProgress(newProgress);
            progressBar.setVisibility(newProgress >= 100 ? View.GONE : View.VISIBLE);
            updateNavigationState();
        }

        @Override
        public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (filePathCallback != null) {
                filePathCallback.onReceiveValue(null);
            }

            filePathCallback = callback;
            Intent intent = params.createIntent();
            intent.addCategory(Intent.CATEGORY_OPENABLE);

            try {
                startActivityForResult(Intent.createChooser(intent, "Choisir un fichier"), FILE_CHOOSER_REQUEST);
            } catch (ActivityNotFoundException exception) {
                filePathCallback = null;
                return false;
            }

            return true;
        }

        // The ticket scanner opens the camera. Only EventDZ's own pages get it, and only
        // once Android has asked the person (CAMERA runtime permission).
        @Override
        public void onPermissionRequest(PermissionRequest request) {
            runOnUiThread(() -> {
                String ownHost = Uri.parse(BuildConfig.EVENTDZ_WEB_URL).getHost();
                Uri origin = request.getOrigin();
                boolean ownSite = origin != null && "https".equals(origin.getScheme())
                        && ownHost != null && ownHost.equals(origin.getHost());
                if (!ownSite || !Arrays.asList(request.getResources()).contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) {
                    request.deny();
                    return;
                }
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                    request.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE });
                    return;
                }
                if (pendingCameraRequest != null) pendingCameraRequest.deny();
                pendingCameraRequest = request;
                requestPermissions(new String[] { Manifest.permission.CAMERA }, CAMERA_PERMISSION_REQUEST);
            });
        }

        @Override
        public void onPermissionRequestCanceled(PermissionRequest request) {
            if (pendingCameraRequest == request) pendingCameraRequest = null;
        }
    }
}
