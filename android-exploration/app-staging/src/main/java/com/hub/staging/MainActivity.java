package com.hub.staging;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ComponentName;
import android.content.ActivityNotFoundException;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.graphics.Color;
import android.graphics.Typeface;
import android.view.Gravity;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;

/** Staging-only: attempt a verified Brave TWA directly; no production state or accounts. */
public final class MainActivity extends Activity {
  private static final String BRAVE = "com.brave.browser";
  private static final Uri STAGING = Uri.parse("https://hub-android-staging.hub-2d4.workers.dev/");
  private boolean bound, finished, inBackground;
  private long introStarted;
  private final Handler handler = new Handler(Looper.getMainLooper());
  private final Runnable timeout = () -> showError("Brave did not respond. Please check Brave is installed and its Custom Tabs setting is enabled.");
  private final CustomTabsServiceConnection connection = new CustomTabsServiceConnection() {
    @Override public void onCustomTabsServiceConnected(ComponentName name, CustomTabsClient client) {
      if (finished || isFinishing()) return;
      handler.removeCallbacks(timeout);
      try {
        client.warmup(0);
        CustomTabsSession session = client.newSession(null);
        if (session == null) { showError("Brave could not start a browser session."); return; }
        long remaining = Math.max(0, 1400 - (android.os.SystemClock.elapsedRealtime() - introStarted));
        handler.postDelayed(() -> {
          if (isFinishing() || isDestroyed() || finished) return;
          try {
            new TrustedWebActivityIntentBuilder(STAGING).build(session).launchTrustedWebActivity(MainActivity.this);
            finished = true;
          } catch (ActivityNotFoundException | SecurityException | IllegalStateException e) {
            showError("Could not open Hub in Brave. Please check Brave is enabled and try again.");
          }
        }, remaining);
      } catch (ActivityNotFoundException | SecurityException | IllegalStateException e) {
        showError("Could not open Hub in Brave. Please check Brave is enabled and try again.");
      }
    }
    @Override public void onServiceDisconnected(ComponentName name) { if (!finished && !inBackground) showError("Brave disconnected. Please reopen Hub Staging."); }
  };
  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    showIntro();
    introStarted = android.os.SystemClock.elapsedRealtime();
    try { bound = CustomTabsClient.bindCustomTabsService(this, BRAVE, connection); }
    catch (SecurityException e) { bound = false; }
    if (!bound) showError("Install Brave and enable Custom Tabs to try Hub Staging.");
    else handler.postDelayed(timeout, 10000);
  }
  @Override protected void onPause(){ super.onPause(); inBackground=true; }
  @Override protected void onResume(){ super.onResume(); if(inBackground && finished) finish(); inBackground=false; }
  @Override protected void onDestroy() { handler.removeCallbacksAndMessages(null); if (bound) { unbindService(connection); bound=false; } super.onDestroy(); }
  private void showIntro() {
    LinearLayout screen = new LinearLayout(this);
    screen.setOrientation(LinearLayout.VERTICAL); screen.setGravity(Gravity.CENTER);
    screen.setBackgroundColor(Color.rgb(11, 11, 15));
    ImageView icon = new ImageView(this); icon.setImageResource(com.hub.staging.R.drawable.hub_icon);
    int side = (int)(112 * getResources().getDisplayMetrics().density + .5f);
    screen.addView(icon, new LinearLayout.LayoutParams(side, side));
    TextView word = new TextView(this); word.setText("HUB"); word.setTextSize(30);
    word.setTextColor(Color.WHITE); word.setLetterSpacing(.18f); word.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
    LinearLayout.LayoutParams label = new LinearLayout.LayoutParams(-2,-2); label.topMargin=(int)(12 * getResources().getDisplayMetrics().density + .5f);
    screen.addView(word,label); setContentView(screen);
    screen.setAlpha(0f); screen.animate().alpha(1f).setDuration(350).start();
  }
  private void showError(String message) {
    if (finished || isFinishing()) return;
    finished = true; handler.removeCallbacks(timeout);
    new AlertDialog.Builder(this).setTitle("Hub Staging").setMessage(message).setPositiveButton("Close", (d,w)->finish()).setOnCancelListener(d->finish()).show();
  }
}
