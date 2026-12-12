package com.hub.staging;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
/** Android may defer background launches, so keep an open action available too. */
public final class PackageReplacedReceiver extends BroadcastReceiver {
 @Override public void onReceive(Context c,Intent i){
  if(!Intent.ACTION_MY_PACKAGE_REPLACED.equals(i.getAction()))return;
  Intent open=new Intent(c,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
  NotificationManager nm=(NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE);
  nm.createNotificationChannel(new NotificationChannel("hub_updates","Hub updates",NotificationManager.IMPORTANCE_DEFAULT));
  PendingIntent tap=PendingIntent.getActivity(c,404,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  try{nm.notify(10409,new Notification.Builder(c,"hub_updates").setSmallIcon(R.drawable.hub_media_icon).setContentTitle("Hub is updated").setContentText("Tap to open Hub").setContentIntent(tap).setAutoCancel(true).build());}catch(SecurityException ignored){}
  try{c.startActivity(open);}catch(RuntimeException ignored){}
 }
}
