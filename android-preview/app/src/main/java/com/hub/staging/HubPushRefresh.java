package com.hub.staging;
import android.content.Context;
import android.content.SharedPreferences;
import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import org.json.JSONObject;
import java.net.HttpURLConnection;
import java.net.URL;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Refresh an existing consented subscription even if the app has not been reopened. */
public final class HubPushRefresh extends Worker {
 static final Object LOCK=new Object();
 private static final String NAME="hub-fcm-refresh";
 public HubPushRefresh(@NonNull Context context,@NonNull WorkerParameters params){super(context,params);}
 static void schedule(Context c){try{OneTimeWorkRequest work=new OneTimeWorkRequest.Builder(HubPushRefresh.class).setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build();WorkManager.getInstance(c).enqueueUniqueWork(NAME,ExistingWorkPolicy.REPLACE,work);}catch(RuntimeException ignored){}}
 static void cancel(Context c){try{WorkManager.getInstance(c).cancelUniqueWork(NAME);}catch(RuntimeException ignored){}}
 @NonNull @Override public Result doWork(){
  synchronized(LOCK){
   SharedPreferences p=getApplicationContext().getSharedPreferences("hub_push",Context.MODE_PRIVATE);
   if(!p.getBoolean("enabled",false))return Result.success();
   String cap=p.getString("capability",""),token=p.getString("refresh_token",""),preferences=p.getString("preferences","");
   if(!cap.matches("[A-Za-z0-9_-]{43}")||token.length()<20||token.length()>2048||!token.matches("[A-Za-z0-9_:\\-.]+")||preferences.length()>12000||preferences.isEmpty())return Result.success();
   HttpURLConnection connection=null;
   try{
    byte[] data=new JSONObject().put("token",cap).put("registration",token).put("preferences",new JSONObject(preferences)).toString().getBytes(StandardCharsets.UTF_8);
    connection=(HttpURLConnection)new URL("https://hub-notifications.hub-2d4.workers.dev/subscribe-android").openConnection();connection.setInstanceFollowRedirects(false);connection.setConnectTimeout(10000);connection.setReadTimeout(10000);connection.setRequestMethod("POST");connection.setDoOutput(true);connection.setRequestProperty("Content-Type","application/json");connection.setRequestProperty("Origin","https://hub-cloudflare.hub-2d4.workers.dev");connection.setFixedLengthStreamingMode(data.length);
    try(OutputStream out=connection.getOutputStream()){out.write(data);}int status=connection.getResponseCode();
    if(status>=200&&status<300){p.edit().remove("refresh_token").apply();return Result.success();}
    return status==429||status>=500?Result.retry():Result.failure();
   }catch(Exception ignored){return Result.retry();}finally{if(connection!=null)connection.disconnect();}
  }
 }
}
