package com.hub.experimental.tv;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsIntent;

/** TV-only research launcher. The web app stays in the browser; this APK has no WebView. */
public final class TvMainActivity extends Activity {
    private static final Uri HUB_URI = Uri.parse("https://hub-cloudflare.hub-2d4.workers.dev/");
    private static final int COLOR_BACKGROUND = Color.rgb(11, 11, 15);
    private static final int COLOR_TEXT = Color.WHITE;
    private static final int COLOR_MUTED = 0xffd6d4da;
    private Button openHubButton;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(COLOR_BACKGROUND);
        getWindow().setNavigationBarColor(COLOR_BACKGROUND);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_VERTICAL);
        root.setPadding(dp(80), dp(44), dp(80), dp(44));
        root.setBackgroundColor(COLOR_BACKGROUND);

        TextView eyebrow = text(getString(R.string.tv_eyebrow), 18, 0xfff0909a);
        eyebrow.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        root.addView(eyebrow, params(0));

        TextView title = text(getString(R.string.tv_title), 54, COLOR_TEXT);
        title.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        root.addView(title, params(10));

        TextView description = text(
                getString(R.string.tv_description),
                26,
                COLOR_MUTED);
        root.addView(description, params(8));

        openHubButton = new Button(this);
        openHubButton.setText(R.string.tv_open_hub);
        openHubButton.setTextSize(24);
        openHubButton.setTextColor(COLOR_TEXT);
        openHubButton.setAllCaps(false);
        openHubButton.setGravity(Gravity.CENTER);
        openHubButton.setMinHeight(dp(76));
        openHubButton.setPadding(dp(36), dp(16), dp(36), dp(16));
        openHubButton.setBackgroundResource(R.drawable.tv_button_background);
        openHubButton.setFocusable(true);
        openHubButton.setFocusableInTouchMode(true);
        openHubButton.setContentDescription(getString(R.string.tv_open_hub_content_description));
        openHubButton.setOnClickListener(view -> openHub());
        LinearLayout.LayoutParams buttonParams = params(30);
        buttonParams.width = dp(380);
        root.addView(openHubButton, buttonParams);

        TextView instructions = text(
                getString(R.string.tv_instructions),
                18,
                0xffaaa8b0);
        root.addView(instructions, params(24));

        TextView privacyNote = text(
                getString(R.string.tv_privacy_note),
                16,
                0xff85838b);
        root.addView(privacyNote, params(12));

        setContentView(root);
        openHubButton.post(() -> openHubButton.requestFocus());
    }

    private void openHub() {
        String provider = null;
        try {
            provider = CustomTabsClient.getPackageName(this, null, false);
        } catch (RuntimeException ignored) {
            // Try the platform's regular HTTPS handler below.
        }

        if (provider != null) {
            try {
                CustomTabsIntent tab = new CustomTabsIntent.Builder()
                        .setShowTitle(true)
                        .build();
                tab.intent.setPackage(provider);
                tab.launchUrl(this, HUB_URI);
                return;
            } catch (ActivityNotFoundException | SecurityException ignored) {
                // Some TV browsers expose a Custom Tabs service but cannot launch it reliably.
            }
        }

        Intent view = new Intent(Intent.ACTION_VIEW, HUB_URI);
        view.addCategory(Intent.CATEGORY_BROWSABLE);
        try {
            if (view.resolveActivity(getPackageManager()) != null) {
                startActivity(view);
                return;
            }
        } catch (ActivityNotFoundException | SecurityException ignored) {
            // Show a clear recovery path instead of crashing.
        }

        new AlertDialog.Builder(this)
                .setTitle(R.string.tv_no_browser_title)
                .setMessage(R.string.tv_no_browser_message)
                .setPositiveButton(R.string.tv_ok, null)
                .show();
    }

    private TextView text(String value, int sizeSp, int color) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(sizeSp);
        view.setTextColor(color);
        view.setLineSpacing(dp(3), 1.0f);
        return view;
    }

    private LinearLayout.LayoutParams params(int topMarginDp) {
        LinearLayout.LayoutParams result = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        result.topMargin = dp(topMarginDp);
        return result;
    }

    private int dp(int value) {
        return (int) (getResources().getDisplayMetrics().density * value + 0.5f);
    }
}
