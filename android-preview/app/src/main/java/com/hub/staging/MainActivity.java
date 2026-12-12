package com.hub.staging;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ComponentName;
import android.content.ActivityNotFoundException;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.animation.ValueAnimator;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;

/** Preview launcher: opens the live Hub origin in Brave; web data belongs to that origin. */
public final class MainActivity extends Activity {
  private static final String BRAVE = "com.brave.browser";
  private Uri stagingUrl;
  private boolean bound, finished, inBackground, introElapsed, disconnected;
  private CustomTabsSession readySession;
  private long introStarted;
  private final DeferredLaunchError deferredError = new DeferredLaunchError();
  private final Handler handler = new Handler(Looper.getMainLooper());
  private final Runnable timeout = () -> showError("Brave did not respond. Please check Brave is installed and its Custom Tabs setting is enabled.");
  private final CustomTabsServiceConnection connection = new CustomTabsServiceConnection() {
    @Override public void onCustomTabsServiceConnected(ComponentName name, CustomTabsClient client) {
      if (finished || isFinishing() || isDestroyed()) return;
      handler.removeCallbacks(timeout);
      try {
        client.warmup(0);
        CustomTabsSession session = client.newSession(null);
        if (session == null) { showError("Brave could not start a browser session."); return; }
        deferredError.clear();
        disconnected = false;
        long remaining = Math.max(0, (ValueAnimator.areAnimatorsEnabled() ? IntroView.DURATION : 0) - (android.os.SystemClock.elapsedRealtime() - introStarted));
        readySession = session;
        handler.postDelayed(() -> { introElapsed = true; launchWhenReady(); }, remaining);
      } catch (ActivityNotFoundException | SecurityException | IllegalStateException e) {
        showError("Could not open Hub in Brave. Please check Brave is enabled and try again.");
      }
    }
    @Override public void onServiceDisconnected(ComponentName name) {
      readySession = null;
      if (!finished) {
        disconnected = true;
        if (!inBackground) showError("Brave disconnected. Please reopen Hub.");
      }
    }
  };
  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    stagingUrl = Uri.parse(getString(R.string.launch_url));
    showIntro();
    introStarted = android.os.SystemClock.elapsedRealtime();
    try { bound = CustomTabsClient.bindCustomTabsService(this, BRAVE, connection); }
    catch (SecurityException e) { bound = false; }
    if (!bound) showError("Install Brave and enable Custom Tabs to try Hub.");
    else handler.postDelayed(timeout, 10000);
  }
  @Override protected void onPause(){ super.onPause(); inBackground=true; }
  @Override protected void onResume(){
    super.onResume();
    if (inBackground && finished) { finish(); return; }
    inBackground = false;
    String deferred = deferredError.take();
    if (deferred != null && !finished) { showError(deferred); return; }
    if (disconnected && !finished) { showError("Brave disconnected. Please reopen Hub."); return; }
    launchWhenReady();
  }
  private void launchWhenReady() {
    if (inBackground || !introElapsed || readySession == null || isFinishing() || isDestroyed() || finished) return;
    try {
      new TrustedWebActivityIntentBuilder(stagingUrl).build(readySession).launchTrustedWebActivity(this);
      finished = true;
      readySession = null;
    } catch (ActivityNotFoundException | SecurityException | IllegalStateException e) {
      showError("Could not open Hub in Brave. Please check Brave is enabled and try again.");
    }
  }
  @Override protected void onDestroy() { handler.removeCallbacksAndMessages(null); if (bound) { unbindService(connection); bound=false; } super.onDestroy(); }
  private void showIntro() {
    getWindow().setBackgroundDrawableResource(android.R.color.black);
    setContentView(new IntroView(this));
  }
  private void showError(String message) {
    if (finished || isFinishing()) return;
    handler.removeCallbacks(timeout);
    String visible = deferredError.report(inBackground, message);
    if (visible == null) return;
    finished = true;
    new AlertDialog.Builder(this).setTitle(getApplicationInfo().loadLabel(getPackageManager())).setMessage(visible).setPositiveButton("Close", (d,w)->finish()).setOnCancelListener(d->finish()).show();
  }
}
