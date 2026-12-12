package com.hub.staging;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

/** Background notification messages are displayed by FCM; this handles foreground. */
public final class HubMessagingService extends FirebaseMessagingService {
 static void ensureChannel(Context c){NotificationManager m=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);if(m!=null)m.createNotificationChannel(new NotificationChannel("hub_alerts","Hub alerts",NotificationManager.IMPORTANCE_DEFAULT));}
 @Override public void onNewToken(String token){
  super.onNewToken(token);
  synchronized(HubPushRefresh.LOCK){if(!getSharedPreferences("hub_push",MODE_PRIVATE).getBoolean("enabled",false))return;getSharedPreferences("hub_push",MODE_PRIVATE).edit().putString("refresh_token",token).apply();}
  HubPushRefresh.schedule(this);
 }
 @Override public void onMessageReceived(RemoteMessage m){
  if(!getSharedPreferences("hub_push",MODE_PRIVATE).getBoolean("enabled",false))return;
  if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return;
  RemoteMessage.Notification n=m.getNotification();if(n==null)return;
  String title=n.getTitle(),body=n.getBody();if(title==null||body==null)return;
  title=title.substring(0,Math.min(100,title.length()));body=body.substring(0,Math.min(300,body.length()));
  ensureChannel(this);
  Intent launch=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
  String destination=NotificationRoute.safe(m.getData().get("path"));if(destination!=null)launch.putExtra("hub_path",destination);
  PendingIntent intent=PendingIntent.getActivity(this,0,launch,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  Notification notification=new Notification.Builder(this,"hub_alerts").setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(title).setContentText(body).setContentIntent(intent).setAutoCancel(true).build();
  NotificationManager manager=(NotificationManager)getSystemService(Context.NOTIFICATION_SERVICE);if(manager!=null)manager.notify((int)(System.currentTimeMillis()&0x7fffffff),notification);
 }
}
