package com.hub.staging;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.widget.Toast;
import android.widget.ProgressBar;
import android.widget.LinearLayout;
import android.widget.TextView;
import org.json.JSONObject;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Sideload update channel: fixed HTTPS origin, bounded download, hash and signer checks. */
final class HubUpdater {
  private static final String BASE="https://hub-cloudflare.hub-2d4.workers.dev/android/";
  private static final long MAX_APK=80L*1024L*1024L;
  private final Activity activity;
  private final ExecutorService executor=Executors.newSingleThreadExecutor();
  private boolean busy,shown,destroyed;
  HubUpdater(Activity activity){this.activity=activity;}
  void close(){destroyed=true;executor.shutdownNow();}
  private void ui(Runnable action){activity.runOnUiThread(()->{if(!destroyed&&!activity.isFinishing()&&!activity.isDestroyed())action.run();});}
  private static HttpURLConnection connect(String path) throws Exception {
    HttpURLConnection c=(HttpURLConnection)new URL(BASE+path).openConnection();
    c.setConnectTimeout(12000);c.setReadTimeout(20000);c.setInstanceFollowRedirects(false);c.setUseCaches(false);
    if(c.getResponseCode()!=200){c.disconnect();throw new Exception("Download unavailable");}return c;
  }
  private long version(PackageInfo info){return Build.VERSION.SDK_INT>=28?info.getLongVersionCode():info.versionCode;}
  private long installedVersion() throws Exception {return version(activity.getPackageManager().getPackageInfo(activity.getPackageName(),0));}
  void check(){
    if(busy||shown||destroyed)return;busy=true;
    executor.execute(()->{try{
      HttpURLConnection c=connect("update-current.json");byte[] bytes;
      try(InputStream in=c.getInputStream()){java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream();byte[] buf=new byte[1024];int n,total=0;while((n=in.read(buf))!=-1){total+=n;if(total>8192)throw new Exception("Manifest too large");out.write(buf,0,n);}bytes=out.toByteArray();}finally{c.disconnect();}
      JSONObject json=new JSONObject(new String(bytes,java.nio.charset.StandardCharsets.UTF_8));long code=json.getLong("versionCode");String digest=json.getString("sha256");
      if(!UpdatePolicy.validOffer(installedVersion(),code,digest))return;
      ui(()->{shown=true;new AlertDialog.Builder(activity).setTitle("Hub update available").setMessage("Download and install the latest Hub update?").setNegativeButton("Later",null).setPositiveButton("Update",(dialog,which)->begin(code,digest)).show();});
    }catch(Exception ignored){}finally{ui(()->busy=false);}});
  }
  private void begin(long code,String digest){
    if(!activity.getPackageManager().canRequestPackageInstalls()){
      new AlertDialog.Builder(activity).setTitle("Allow updates").setMessage("Android needs your permission for Hub to install its own updates. Return to Hub after allowing it.").setNegativeButton("Cancel",null).setPositiveButton("Open settings",(d,w)->{try{activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+activity.getPackageName())));}catch(RuntimeException e){Toast.makeText(activity,"Open Android settings to allow Hub to install updates.",Toast.LENGTH_LONG).show();}}).show();shown=false;return;
    }
    LinearLayout box=new LinearLayout(activity);box.setOrientation(LinearLayout.VERTICAL);int pad=(int)(24*activity.getResources().getDisplayMetrics().density);box.setPadding(pad,pad,pad,pad);
    TextView label=new TextView(activity);label.setText("Downloading update…");box.addView(label);
    ProgressBar bar=new ProgressBar(activity,null,android.R.attr.progressBarStyleHorizontal);bar.setMax(100);bar.setIndeterminate(true);box.addView(bar,new LinearLayout.LayoutParams(-1,-2));
    AlertDialog progress=new AlertDialog.Builder(activity).setTitle("Updating Hub").setView(box).setCancelable(false).create();progress.show();
    executor.execute(()->{File apk=new File(activity.getCacheDir(),"hub-update.apk");int sessionId=-1;PackageInstaller installer=activity.getPackageManager().getPackageInstaller();
      try{
        MessageDigest sha=MessageDigest.getInstance("SHA-256");HttpURLConnection c=connect("Hub.apk");long total=0;long expected=c.getContentLengthLong();final long[] lastUpdate={0};
        try(InputStream in=c.getInputStream();FileOutputStream out=new FileOutputStream(apk)){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1){total+=n;if(total>MAX_APK||Thread.currentThread().isInterrupted())throw new Exception("Download stopped");sha.update(b,0,n);out.write(b,0,n);if(expected>0&&System.currentTimeMillis()-lastUpdate[0]>150){lastUpdate[0]=System.currentTimeMillis();int pct=(int)Math.min(100,total*100/expected);ui(()->{bar.setIndeterminate(false);bar.setProgress(pct);label.setText("Downloading update… "+pct+"%");});}}out.getFD().sync();}finally{c.disconnect();}
        StringBuilder hex=new StringBuilder();for(byte b:sha.digest())hex.append(String.format(java.util.Locale.US,"%02x",b&255));
        if(total==0||!MessageDigest.isEqual(hex.toString().getBytes(java.nio.charset.StandardCharsets.US_ASCII),digest.getBytes(java.nio.charset.StandardCharsets.US_ASCII)))throw new Exception("Checksum mismatch");
        PackageManager pm=activity.getPackageManager();int flags=Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;
        PackageInfo installed=pm.getPackageInfo(activity.getPackageName(),flags),candidate=pm.getPackageArchiveInfo(apk.getAbsolutePath(),flags);
        if(candidate==null||!activity.getPackageName().equals(candidate.packageName)||version(candidate)!=code||code<=version(installed))throw new Exception("Invalid update package");
        Signature[] own=Build.VERSION.SDK_INT>=28?installed.signingInfo.getApkContentsSigners():installed.signatures;
        Signature[] other=Build.VERSION.SDK_INT>=28?candidate.signingInfo.getApkContentsSigners():candidate.signatures;
        if(own==null||other==null||own.length!=1||other.length!=1||!Arrays.equals(own[0].toByteArray(),other[0].toByteArray()))throw new Exception("Update signer mismatch");
        PackageInstaller.SessionParams params=new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);params.setAppPackageName(activity.getPackageName());params.setSize(total);
        sessionId=installer.createSession(params);
        try(PackageInstaller.Session session=installer.openSession(sessionId)){
          try(InputStream in=new FileInputStream(apk);OutputStream out=session.openWrite("hub.apk",0,total)){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)out.write(b,0,n);session.fsync(out);}
          Intent result=new Intent(activity,UpdateReceiver.class).setAction("com.hub.preview.UPDATE_RESULT");
          int pendingFlags=PendingIntent.FLAG_UPDATE_CURRENT|(Build.VERSION.SDK_INT>=31?PendingIntent.FLAG_MUTABLE:0);
          PendingIntent pending=PendingIntent.getBroadcast(activity,sessionId,result,pendingFlags);session.commit(pending.getIntentSender());}
        ui(progress::dismiss);
      }catch(Exception e){if(sessionId!=-1)try{installer.abandonSession(sessionId);}catch(Exception ignored){}ui(()->{progress.dismiss();shown=false;Toast.makeText(activity,"Could not install the update. Please try again later.",Toast.LENGTH_LONG).show();});}
      finally{apk.delete();}
    });
  }
}
