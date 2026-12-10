package com.hub.experimental;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import androidx.browser.customtabs.CustomTabsIntent;
/** Experimental launcher: Brave runs in its own process, not embedded in this APK. */
public final class MainActivity extends Activity {
  private static final String BRAVE = "com.brave.browser";
  private static final Uri HUB = Uri.parse("https://hub-cloudflare.hub-2d4.workers.dev/");
  private static final Uri CAMEL = Uri.parse("https://www.camel1.tv/");
  @Override public void onCreate(Bundle state) {
    super.onCreate(state);
    LinearLayout box = new LinearLayout(this); box.setOrientation(LinearLayout.VERTICAL);
    box.setPadding(dp(24),dp(44),dp(24),dp(24)); box.setBackgroundColor(Color.rgb(11,11,15));
    TextView badge = text("HUB", 36, Color.WHITE); badge.setTypeface(null, Typeface.BOLD); box.addView(badge);
    TextView intro = text("Android research preview", 18, 0xfff0909a); box.addView(intro);
    TextView summary = text("Open Hub or visit Camel in Brave. Your browser remains in control of its privacy settings and content blocking.", 16, 0xffdddddf); summary.setPadding(0,dp(22),0,dp(20)); box.addView(summary);
    Button hub = button("Open Hub in Brave"); hub.setOnClickListener(v -> openBrave(HUB)); box.addView(hub);
    Button camel = button("Open Camel in Brave"); camel.setOnClickListener(v -> new AlertDialog.Builder(this).setTitle("Open a third-party website?").setMessage("Camel is independent of Hub. Streams, permissions and ads are controlled by the site and Brave. Blocking may not remove every ad or prevent every popup.").setNegativeButton("Cancel",null).setPositiveButton("Continue",(d,w)->openBrave(CAMEL)).show()); box.addView(camel);
    TextView note = text("Preview only. Requires Brave installed. No in-app ad blocker, native player, or notification integration is included yet.", 14, 0xffaaaaaf); note.setPadding(0,dp(24),0,0); box.addView(note);
    setContentView(box);
  }
  private void openBrave(Uri url) {
    try {
      getPackageManager().getPackageInfo(BRAVE, 0);
      Intent service = new Intent("android.support.customtabs.action.CustomTabsService").setPackage(BRAVE);
      if (getPackageManager().resolveService(service, 0) == null) {
        Toast.makeText(this,"Brave Custom Tabs are unavailable. Enable them in Brave and try again.",Toast.LENGTH_LONG).show(); return;
      }
      CustomTabsIntent tab = new CustomTabsIntent.Builder().setShowTitle(true).build();
      tab.intent.setPackage(BRAVE);
      tab.launchUrl(this, url);
    } catch (PackageManager.NameNotFoundException e) {
      new AlertDialog.Builder(this).setTitle("Brave is required").setMessage("Install Brave and enable Custom Tabs, then try again. This preview does not silently switch browsers.").setPositiveButton("OK",null).show();
    } catch (ActivityNotFoundException | SecurityException e) {
      Toast.makeText(this,"Could not open Brave. Check Brave is enabled and try again.",Toast.LENGTH_LONG).show();
    }
  }
  private TextView text(String s,int size,int color){TextView t=new TextView(this);t.setText(s);t.setTextSize(size);t.setTextColor(color);return t;}
  private Button button(String s){Button b=new Button(this);b.setText(s);b.setAllCaps(false);b.setMinHeight(dp(56));b.setGravity(Gravity.CENTER);return b;}
  private int dp(int n){return (int)(getResources().getDisplayMetrics().density*n+0.5f);}
}
