package com.hub.staging;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsIntent;

/** Explicit research-only handoff to the installed Brave browser, not an embedded engine. */
public final class CamelActivity extends Activity {
  private static final String BRAVE = "com.brave.browser";
  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    Intent incoming = getIntent();
    Uri data = incoming != null ? incoming.getData() : null;
    if (incoming == null || !Intent.ACTION_VIEW.equals(incoming.getAction()) || data == null ||
        !"hubresearchpreview".equals(data.getScheme()) || !"camel".equals(data.getHost()) ||
        !"/open".equals(data.getPath()) || data.getUserInfo() != null || data.getPort() != -1 ||
        data.getFragment() != null || data.getQueryParameterNames().size() != 1 ||
        !data.getQueryParameterNames().contains("path")) { finish(); return; }
    String destination = CamelDestination.fromPath(data.getQueryParameter("path"));
    if (destination == null) { finish(); return; }
    try {
      CustomTabColorSchemeParams colors = new CustomTabColorSchemeParams.Builder().setToolbarColor(0xff0b0b0f).build();
      CustomTabsIntent tab = new CustomTabsIntent.Builder().setColorScheme(CustomTabsIntent.COLOR_SCHEME_DARK)
          .setDefaultColorSchemeParams(colors).setShowTitle(true).build();
      tab.intent.setPackage(BRAVE);
      tab.launchUrl(this, Uri.parse(destination));
      finish();
    } catch (ActivityNotFoundException | SecurityException | IllegalStateException e) {
      new AlertDialog.Builder(this).setTitle("Open Camel").setMessage("Brave could not open this page. Check that Brave is installed and enabled.")
          .setPositiveButton("Close", (dialog, which) -> finish()).setOnCancelListener(dialog -> finish()).show();
    }
  }
}
