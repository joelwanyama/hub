package com.hub.staging;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.animation.ValueAnimator;
import android.graphics.Color;
import android.net.Uri;
import android.content.pm.PackageManager;
import android.content.pm.ActivityInfo;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.util.Base64;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.nio.charset.StandardCharsets;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebResourceError;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewFeature;
import androidx.webkit.JavaScriptReplyProxy;
import com.google.firebase.messaging.FirebaseMessaging;
import org.json.JSONObject;
import java.util.Collections;

/** App shell: the site runs in Android System WebView, not a separate browser. */
public final class MainActivity extends Activity {
  private static final String HOME = "https://hub-cloudflare.hub-2d4.workers.dev/";
  private WebView web;
  private WebView camelWeb;
  private volatile String camelPage;
  private static java.lang.ref.WeakReference<MainActivity> activeActivity=new java.lang.ref.WeakReference<>(null);
  static void deliverMediaCommand(String action,long ms){MainActivity a=activeActivity.get();if(a!=null)a.runOnUiThread(()->a.dispatchMediaCommand(action,ms));}
  void dispatchMediaCommand(String action,long ms){if(web==null)return;String value;if("play".equals(action)||"pause".equals(action))value="'"+action+"'";else if("seek".equals(action)&&ms>=0&&ms<=604800000L)value="{seek:"+(ms/1000.0)+"}";else return;web.evaluateJavascript("window.dispatchEvent(new CustomEvent('hub:media-command',{detail:"+value+"}))",null);}
  private HubUpdater updater;
  private HubAdblock adblock;
  private volatile String topPage;
  private WebViewAssetLoader assetLoader;
  private JavaScriptReplyProxy pendingPush;
  private String pendingPushId;
  private static final int PUSH_PERMISSION=452;
  private Uri pendingOAuthReturn;
  private String pendingNotificationPath;
  private FrameLayout root;
  private SwipeRefreshLayout refreshLayout;
  private boolean playerOpen;
  private boolean activityResumed;
  private int uiFlagsBeforeFullScreen;
  private int orientationBeforeFullScreen = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
  private View fullScreenView;
  private FullscreenControls fullScreenControls;
  private WebChromeClient.CustomViewCallback fullScreenCallback;
  private final Handler handler = new Handler(Looper.getMainLooper());

  @Override public void onCreate(Bundle state) {
    super.onCreate(state);
    pendingOAuthReturn=getIntent()!=null?getIntent().getData():null;
    pendingNotificationPath=notificationPath(getIntent());
    activeActivity=new java.lang.ref.WeakReference<>(this);
    updater=new HubUpdater(this);
    adblock=new HubAdblock(this);adblock.start();
    getWindow().setStatusBarColor(Color.rgb(5,5,9));
    getWindow().setNavigationBarColor(Color.rgb(5,5,9));
    root = new FrameLayout(this);
    root.setBackgroundColor(Color.BLACK);
    setContentView(root);
    if (state != null) { initializeWeb(state); return; }
    // Show the staging intro immediately rather than waiting for WebView startup.
    IntroView intro = new IntroView(this);
    root.addView(intro, new FrameLayout.LayoutParams(-1,-1));
    long delay = ValueAnimator.areAnimatorsEnabled() ? IntroView.DURATION : 0;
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
    settings.setUserAgentString(settings.getUserAgentString()+" HubAndroid/2");
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    // Honour the site viewport and fit oversized content back to the device width.
    settings.setUseWideViewPort(true);
    settings.setLoadWithOverviewMode(true);
    settings.setMediaPlaybackRequiresUserGesture(false);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    settings.setJavaScriptCanOpenWindowsAutomatically(false);
    settings.setSupportMultipleWindows(true);
    settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    CookieManager.getInstance().setAcceptCookie(true);
    CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
    WebView.setWebContentsDebuggingEnabled(false);
    assetLoader=new WebViewAssetLoader.Builder().addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
    installPushBridge(web);
    web.setWebViewClient(new HubClient());
    web.setWebChromeClient(new HubChrome());
    refreshLayout=new SwipeRefreshLayout(this);
    refreshLayout.setColorSchemeColors(Color.rgb(229,9,40));
    refreshLayout.setOnChildScrollUpCallback((parent,child)->playerOpen||fullScreenView!=null||web==null||web.canScrollVertically(-1));
    refreshLayout.setOnRefreshListener(()->{if(playerOpen||fullScreenView!=null||web==null){refreshLayout.setRefreshing(false);return;}web.reload();});
    refreshLayout.addView(web,new SwipeRefreshLayout.LayoutParams(-1,-1));
    root.addView(refreshLayout, 0, new FrameLayout.LayoutParams(-1,-1));
    if (state == null || web.restoreState(state) == null) web.loadUrl(HOME);
    finishOAuthReturn();
    openNotificationPath();
  }
  @Override protected void onResume(){super.onResume();activityResumed=true;updateScreenAwake();if(updater!=null)updater.check();}
  @Override protected void onPause(){activityResumed=false;updateScreenAwake();super.onPause();}
  // Keep Hub's visible activity awake, including Camel and non-YouTube players.
  // Reapply the policy for old web bridge messages; a late message cannot wake a paused activity.
  private void updateScreenAwake(){if(activityResumed)getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);}
  private boolean pushPermission(){return Build.VERSION.SDK_INT<33||checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==PackageManager.PERMISSION_GRANTED;}
  private void pushReply(JavaScriptReplyProxy reply,String id,String token,String error){try{JSONObject result=new JSONObject().put("id",id);if(token!=null)result.put("token",token);if(error!=null)result.put("error",error);runOnUiThread(()->{if(isFinishing()||isDestroyed())return;try{reply.postMessage(result.toString());}catch(RuntimeException ignored){}});}catch(Exception ignored){}}
  private void activatePush(JavaScriptReplyProxy reply,String id){
    HubMessagingService.ensureChannel(this);FirebaseMessaging f=FirebaseMessaging.getInstance();f.setAutoInitEnabled(true);
    f.getToken().addOnCompleteListener(task->{if(task.isSuccessful()&&task.getResult()!=null){getSharedPreferences("hub_push",MODE_PRIVATE).edit().putBoolean("enabled",true).apply();pushReply(reply,id,task.getResult(),null);}else{f.setAutoInitEnabled(false);pushReply(reply,id,null,"Could not enable notifications.");}});
  }
  private void installPushBridge(WebView view){
    if(!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))return;
    WebViewCompat.addWebMessageListener(view,"HubNative",Collections.singleton("https://hub-cloudflare.hub-2d4.workers.dev"),(v,message,origin,main,reply)->{
      if(!main||!"https".equals(origin.getScheme())||!"hub-cloudflare.hub-2d4.workers.dev".equals(origin.getHost()))return;
      try{String raw=message.getData();if(raw==null||raw.length()>16000)return;JSONObject j=new JSONObject(raw);String id=j.optString("id"),op=j.optString("op");if(!id.matches("[a-zA-Z0-9_-]{1,64}"))return;
        if("media".equals(op)){String state=j.optString("state"),title=j.optString("title"),artist=j.optString("artist"),artwork=j.optString("artwork");double position=j.optDouble("position",0),duration=j.optDouble("duration",0);runOnUiThread(()->HubMediaService.update(this,state,title,artist,artwork,position,duration));pushReply(reply,id,null,null);
        }else if("screen-awake".equals(op)){runOnUiThread(this::updateScreenAwake);pushReply(reply,id,null,null);
        }else if("player".equals(op)){playerOpen=j.optBoolean("active",false);pushReply(reply,id,null,null);
        }else if("enable".equals(op)){
          if(!pushPermission()){if(pendingPush!=null){pushReply(reply,id,null,"Permission request already open.");return;}pendingPush=reply;pendingPushId=id;requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},PUSH_PERMISSION);}
          else activatePush(reply,id);
        }else if("token".equals(op)){
          if(!pushPermission()||!getSharedPreferences("hub_push",MODE_PRIVATE).getBoolean("enabled",false)){pushReply(reply,id,null,"Notifications are off.");return;}
          FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task->{if(task.isSuccessful()&&task.getResult()!=null)pushReply(reply,id,task.getResult(),null);else pushReply(reply,id,null,"Notifications unavailable.");});
        }else if("configure".equals(op)){
          String cap=j.optString("capability");JSONObject prefs=j.optJSONObject("preferences");
          if(!cap.matches("[A-Za-z0-9_-]{43}")||prefs==null||prefs.toString().length()>12000){pushReply(reply,id,null,"Invalid notification settings.");return;}
          java.util.concurrent.ForkJoinPool.commonPool().execute(()->{
            boolean refresh;
            synchronized(HubPushRefresh.LOCK){if(!getSharedPreferences("hub_push",MODE_PRIVATE).getBoolean("enabled",false)){pushReply(reply,id,null,"Notifications are off.");return;}android.content.SharedPreferences store=getSharedPreferences("hub_push",MODE_PRIVATE);store.edit().putString("capability",cap).putString("preferences",prefs.toString()).apply();refresh=!store.getString("refresh_token","").isEmpty();}
            if(refresh)HubPushRefresh.schedule(MainActivity.this);pushReply(reply,id,null,null);
          });
        }else if("disable".equals(op)){
          java.util.concurrent.ForkJoinPool.commonPool().execute(()->{
            synchronized(HubPushRefresh.LOCK){getSharedPreferences("hub_push",MODE_PRIVATE).edit().clear().apply();}
            HubPushRefresh.cancel(MainActivity.this);FirebaseMessaging f=FirebaseMessaging.getInstance();f.setAutoInitEnabled(false);
            // Stop local refresh first; server unsubscribe must proceed even if token deletion is offline.
            try{f.deleteToken();}catch(RuntimeException ignored){}pushReply(reply,id,null,null);
          });
        }
      }catch(Exception ignored){}
    });
  }
  @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results){
    super.onRequestPermissionsResult(code,permissions,results);
    if(code!=PUSH_PERMISSION||pendingPush==null)return;JavaScriptReplyProxy reply=pendingPush;String id=pendingPushId;pendingPush=null;pendingPushId=null;
    if(results.length>0&&results[0]==PackageManager.PERMISSION_GRANTED)activatePush(reply,id);else pushReply(reply,id,null,"Notification permission denied.");
  }
  private void startAuthorization(Uri source,boolean google){
    String profile=google?"hub-account":source.getQueryParameter("profile");
    if(profile==null||!profile.matches("[a-zA-Z0-9_-]{1,100}")||"prof-kids".equals(profile)){Toast.makeText(this,"Choose a profile first.",Toast.LENGTH_LONG).show();return;}
    try{
      byte[] random=new byte[32];new SecureRandom().nextBytes(random);
      String verifier=Base64.encodeToString(random,Base64.URL_SAFE|Base64.NO_PADDING|Base64.NO_WRAP);
      byte[] digest=MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII));
      String challenge=Base64.encodeToString(digest,Base64.URL_SAFE|Base64.NO_PADDING|Base64.NO_WRAP);
      getSharedPreferences("hub_oauth",MODE_PRIVATE).edit().putString("verifier",verifier).putLong("started",System.currentTimeMillis()).apply();
      Uri auth=Uri.parse(HOME).buildUpon().encodedPath(google?"/api/google/auth":"/api/youtube/auth").appendQueryParameter("profile",profile).appendQueryParameter("android_challenge",challenge).build();
      Intent browser=new Intent(Intent.ACTION_VIEW,auth).addCategory(Intent.CATEGORY_BROWSABLE);startActivity(browser);
    }catch(ActivityNotFoundException ex){Toast.makeText(this,"A browser is needed to connect YouTube.",Toast.LENGTH_LONG).show();}
    catch(Exception ex){Toast.makeText(this,"Could not start YouTube sign-in.",Toast.LENGTH_LONG).show();}
  }
  private static String notificationPath(Intent intent){if(intent==null)return null;String path=intent.getStringExtra("hub_path");if(path==null)path=intent.getStringExtra("path");return NotificationRoute.safe(path);}
  private void openNotificationPath(){if(web==null||pendingNotificationPath==null)return;String path=pendingNotificationPath;pendingNotificationPath=null;if(fullScreenView!=null)closeFullScreen();closeCamel();web.loadUrl(HOME.substring(0,HOME.length()-1)+path);}
  @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);pendingOAuthReturn=intent==null?null:intent.getData();pendingNotificationPath=notificationPath(intent);finishOAuthReturn();openNotificationPath();}
  private void finishOAuthReturn(){
    if(web==null||pendingOAuthReturn==null)return;Uri uri=pendingOAuthReturn;pendingOAuthReturn=null;
    if(!"hub-preview".equals(uri.getScheme())||!("youtube-callback".equals(uri.getHost())||"google-callback".equals(uri.getHost()))||uri.getPath()!=null&&!uri.getPath().isEmpty())return;
    boolean google="google-callback".equals(uri.getHost());
    String ticket=uri.getQueryParameter("ticket");android.content.SharedPreferences prefs=getSharedPreferences("hub_oauth",MODE_PRIVATE);String verifier=prefs.getString("verifier","");long started=prefs.getLong("started",0),age=System.currentTimeMillis()-started;
    if(ticket==null||!ticket.matches("[A-Za-z0-9_-]{1,10000}")||!verifier.matches("[A-Za-z0-9_-]{43}")||age<0||age>600000){Toast.makeText(this,"Sign-in expired. Please try again.",Toast.LENGTH_LONG).show();return;}
    prefs.edit().clear().apply();String body="ticket="+ticket+"&verifier="+verifier;
    web.postUrl(HOME+(google?"api/google/android-complete":"api/youtube/android-complete"),body.getBytes(StandardCharsets.US_ASCII));
  }
  private boolean handleUri(Uri uri) {
    if (uri == null) return true;
    String scheme = uri.getScheme();
    return !("https".equalsIgnoreCase(scheme) && uri.getHost() != null && uri.getUserInfo() == null);
  }
  private void showProtectionSettings(){
    boolean active=adblock.enabled();
    new AlertDialog.Builder(this).setTitle("Content blocking").setMessage("Blocking can affect some players. Turn it off if a video does not work. YouTube and sign-in are excluded.").setNegativeButton("Cancel",null).setPositiveButton(active?"Turn off":"Turn on",(d,w)->adblock.setEnabled(!active)).show();
  }
  private final class HubClient extends WebViewClient {
    @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
      Uri uri=request.getUrl();
      if(request.isForMainFrame() && "https".equals(uri.getScheme()) && "hub-cloudflare.hub-2d4.workers.dev".equals(uri.getHost()) && ("/api/youtube/auth".equals(uri.getPath())||"/api/google/auth".equals(uri.getPath()))){startAuthorization(uri,"/api/google/auth".equals(uri.getPath()));return true;}
      if(request.isForMainFrame() && request.hasGesture() && "https".equals(uri.getScheme()) && "hub-cloudflare.hub-2d4.workers.dev".equals(uri.getHost()) && "/android/licenses".equals(uri.getPath()) && uri.getQuery()==null && uri.getFragment()==null){web.loadUrl("https://appassets.androidplatform.net/assets/licenses/index.html");return true;}
      if(request.isForMainFrame() && request.hasGesture() && "https".equals(uri.getScheme()) && "hub-cloudflare.hub-2d4.workers.dev".equals(uri.getHost()) && "/android/settings".equals(uri.getPath()) && uri.getQuery()==null && uri.getFragment()==null){showProtectionSettings();return true;}
      if(request.isForMainFrame() && "https".equalsIgnoreCase(uri.getScheme()) && !"hub-cloudflare.hub-2d4.workers.dev".equalsIgnoreCase(uri.getHost()) && !"appassets.androidplatform.net".equalsIgnoreCase(uri.getHost())) return true;
      return handleUri(uri);
    }
    @Override public void onPageFinished(WebView view,String url){super.onPageFinished(view,url);if(refreshLayout!=null)refreshLayout.setRefreshing(false);}
    @Override public void onPageStarted(WebView view,String url,android.graphics.Bitmap favicon){updateScreenAwake();topPage=url;super.onPageStarted(view,url,favicon);}
    @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){WebResourceResponse asset=assetLoader.shouldInterceptRequest(request.getUrl());if(asset!=null)return asset;WebResourceResponse blocked=adblock.filter(request,topPage);return blocked!=null?blocked:super.shouldInterceptRequest(view,request);}
    @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
      if(request.isForMainFrame()&&refreshLayout!=null)refreshLayout.setRefreshing(false);
      if (request.isForMainFrame()) Toast.makeText(MainActivity.this, "Could not load this page. Check your connection and try again.", Toast.LENGTH_LONG).show();
    }
  }
  // Keep third-party pages separate from Hub's origin-scoped native bridge.
  private void openCamel(String url) {
    if (!PopupPolicy.isCamel(url)) return;
    closeCamel();
    camelWeb = new WebView(this);
    WebView view=camelWeb;
    view.setBackgroundColor(Color.BLACK);
    WebSettings settings=view.getSettings();
    settings.setJavaScriptEnabled(true); settings.setDomStorageEnabled(true);
    settings.setUseWideViewPort(true); settings.setLoadWithOverviewMode(true);
    settings.setMediaPlaybackRequiresUserGesture(false);
    settings.setAllowFileAccess(false); settings.setAllowContentAccess(false);
    settings.setJavaScriptCanOpenWindowsAutomatically(false); settings.setSupportMultipleWindows(true);
    settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    CookieManager.getInstance().setAcceptThirdPartyCookies(view,true);
    view.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest request){
        Uri uri=request.getUrl();
        // No external intent handoff, non-HTTPS navigation or credential URLs.
        return handleUri(uri);
      }
      @Override public void onPageStarted(WebView v,String url,android.graphics.Bitmap icon){camelPage=url;super.onPageStarted(v,url,icon);}
      @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest request){
        WebResourceResponse blocked=adblock.filter(request,camelPage);
        return blocked!=null?blocked:super.shouldInterceptRequest(v,request);
      }
      @Override public void onReceivedError(WebView v,WebResourceRequest request,WebResourceError error){
        if(request.isForMainFrame())Toast.makeText(MainActivity.this,"Could not load this page. Check your connection and try again.",Toast.LENGTH_LONG).show();
      }
    });
    view.setWebChromeClient(new HubChrome());
    root.addView(view,new FrameLayout.LayoutParams(-1,-1));
    view.loadUrl(url);
  }
  private void closeCamel(){
    if(camelWeb==null)return;
    WebView old=camelWeb;camelWeb=null;camelPage=null;
    root.removeView(old);old.stopLoading();old.loadUrl("about:blank");old.destroy();
  }
  private final class HubChrome extends WebChromeClient {
    @Override public boolean onCreateWindow(WebView source, boolean isDialog, boolean isUserGesture, android.os.Message resultMsg) {
      if (!isUserGesture) return false;
      WebView popup = new WebView(MainActivity.this);
      popup.getSettings().setJavaScriptEnabled(false);
      popup.setWebViewClient(new WebViewClient() {
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
          Uri uri=request.getUrl();
          // Never replace the playing page with a popup destination.
          if(uri!=null && source==web && PopupPolicy.isCamel(uri.toString())) {
            openCamel(uri.toString());
          } else if(uri!=null && source==camelWeb && PopupPolicy.isCamelSite(uri.toString())) {
            // Explicit links to Camel itself stay in the existing protected view.
            camelWeb.loadUrl(uri.toString());
          } else if(uri!=null && source==web && PopupPolicy.allow(uri.toString())) {
            try{startActivity(new Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE));}catch(ActivityNotFoundException ignored){}
          }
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
      orientationBeforeFullScreen=getRequestedOrientation();
      uiFlagsBeforeFullScreen=getWindow().getDecorView().getSystemUiVisibility();
      getWindow().getDecorView().setSystemUiVisibility(uiFlagsBeforeFullScreen|View.SYSTEM_UI_FLAG_LAYOUT_STABLE|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
      fullScreenView=view; fullScreenCallback=callback; (camelWeb!=null?camelWeb:web).setVisibility(View.GONE);
      setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
      fullScreenControls=new FullscreenControls(MainActivity.this,view);
      root.addView(fullScreenControls,new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.MATCH_PARENT));
    }
    @Override public void onHideCustomView() { closeFullScreen(); }
  }
  private void closeFullScreen() {
    if(fullScreenView==null)return;
    if(fullScreenControls!=null){fullScreenControls.restore();fullScreenControls.removeView(fullScreenView);root.removeView(fullScreenControls);fullScreenControls=null;} fullScreenView=null; (camelWeb!=null?camelWeb:web).setVisibility(View.VISIBLE);
    getWindow().getDecorView().setSystemUiVisibility(uiFlagsBeforeFullScreen);
    setRequestedOrientation(orientationBeforeFullScreen);
    if(fullScreenCallback!=null){ WebChromeClient.CustomViewCallback cb=fullScreenCallback;fullScreenCallback=null;cb.onCustomViewHidden(); }
  }
  @Override public void onBackPressed() {
    if(fullScreenView!=null){closeFullScreen();return;}
    if(camelWeb!=null){if(camelWeb.canGoBack())camelWeb.goBack();else closeCamel();return;}
    if(web!=null && web.canGoBack()){web.goBack();return;}
    super.onBackPressed();
  }
  @Override protected void onSaveInstanceState(Bundle state){super.onSaveInstanceState(state);if(web!=null)web.saveState(state);}
  @Override protected void onDestroy(){if(activeActivity.get()==this)activeActivity.clear();stopService(new Intent(this,HubMediaService.class));if(updater!=null)updater.close();handler.removeCallbacksAndMessages(null);closeFullScreen();closeCamel();if(web!=null){if(refreshLayout!=null)refreshLayout.removeView(web);web.destroy();web=null;}super.onDestroy();}
}
