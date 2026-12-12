package com.hub.staging;

import android.app.Activity;
import android.animation.ValueAnimator;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceError;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

/** App shell: the site runs in Android System WebView, not a separate browser. */
public final class MainActivity extends Activity {
  private static final String HOME = "https://hub-cloudflare.hub-2d4.workers.dev/";
  private WebView web;
  private HubUpdater updater;
  private FrameLayout root;
  private View fullScreenView;
  private WebChromeClient.CustomViewCallback fullScreenCallback;
  private final Handler handler = new Handler(Looper.getMainLooper());

  @Override public void onCreate(Bundle state) {
    super.onCreate(state);
    updater=new HubUpdater(this);
    getWindow().setStatusBarColor(Color.rgb(5,5,9));
    getWindow().setNavigationBarColor(Color.rgb(5,5,9));
    root = new FrameLayout(this);
    root.setBackgroundColor(Color.BLACK);
    setContentView(root);
    if (state != null) { initializeWeb(state); return; }
    // Show the staging intro immediately rather than waiting for WebView startup.
    IntroView intro = new IntroView(this);
    root.addView(intro, new FrameLayout.LayoutParams(-1,-1));
    long delay = ValueAnimator.areAnimatorsEnabled() ? LaunchTimeline.DURATION_MS : 0;
    handler.postDelayed(() -> {
      if (isFinishing() || isDestroyed()) return;
      initializeWeb(null);
      root.removeView(intro);
    }, delay);
  }
  private void initializeWeb(Bundle state) {
    web = new WebView(this);
    web.setBackgroundColor(Color.BLACK);
    WebSettings settings = web.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setMediaPlaybackRequiresUserGesture(true);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    settings.setJavaScriptCanOpenWindowsAutomatically(false);
    settings.setSupportMultipleWindows(true);
    settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    CookieManager.getInstance().setAcceptCookie(true);
    CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
    WebView.setWebContentsDebuggingEnabled(false);
    web.setWebViewClient(new HubClient());
    web.setWebChromeClient(new HubChrome());
    root.addView(web, 0, new FrameLayout.LayoutParams(-1,-1));
    if (state == null || web.restoreState(state) == null) web.loadUrl(HOME);
  }
  @Override protected void onResume(){super.onResume();if(updater!=null)updater.check();}
  private boolean handleUri(Uri uri) {
    if (uri == null) return true;
    String scheme = uri.getScheme();
    return !("https".equalsIgnoreCase(scheme) && uri.getHost() != null && uri.getUserInfo() == null);
  }
  private final class HubClient extends WebViewClient {
    @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
      return handleUri(request.getUrl());
    }
    @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
      if (request.isForMainFrame()) Toast.makeText(MainActivity.this, "Could not load this page. Check your connection and try again.", Toast.LENGTH_LONG).show();
    }
  }
  private final class HubChrome extends WebChromeClient {
    @Override public boolean onCreateWindow(WebView source, boolean isDialog, boolean isUserGesture, android.os.Message resultMsg) {
      if (!isUserGesture) return false;
      WebView popup = new WebView(MainActivity.this);
      popup.getSettings().setJavaScriptEnabled(false);
      popup.setWebViewClient(new WebViewClient() {
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
          Uri uri=request.getUrl();
          if (!handleUri(uri)) web.loadUrl(uri.toString());
          v.post(v::destroy);
          return true;
        }
      });
      WebView.WebViewTransport transport=(WebView.WebViewTransport)resultMsg.obj;
      transport.setWebView(popup);
      resultMsg.sendToTarget();
      return true;
    }
    @Override public void onShowCustomView(View view, CustomViewCallback callback) {
      if (fullScreenView != null) { callback.onCustomViewHidden(); return; }
      fullScreenView=view; fullScreenCallback=callback; web.setVisibility(View.GONE);
      root.addView(view,new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.MATCH_PARENT));
    }
    @Override public void onHideCustomView() { closeFullScreen(); }
  }
  private void closeFullScreen() {
    if(fullScreenView==null)return;
    root.removeView(fullScreenView); fullScreenView=null; web.setVisibility(View.VISIBLE);
    if(fullScreenCallback!=null){ WebChromeClient.CustomViewCallback cb=fullScreenCallback;fullScreenCallback=null;cb.onCustomViewHidden(); }
  }
  @Override public void onBackPressed() {
    if(fullScreenView!=null){closeFullScreen();return;}
    if(web!=null && web.canGoBack()){web.goBack();return;}
    super.onBackPressed();
  }
  @Override protected void onSaveInstanceState(Bundle state){super.onSaveInstanceState(state);if(web!=null)web.saveState(state);}
  @Override protected void onDestroy(){if(updater!=null)updater.close();handler.removeCallbacksAndMessages(null);closeFullScreen();if(web!=null){root.removeView(web);web.destroy();web=null;}super.onDestroy();}
}
