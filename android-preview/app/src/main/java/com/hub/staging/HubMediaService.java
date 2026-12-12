package com.hub.staging;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.os.IBinder;

/** Foreground lifetime belongs to actual active playback, not app startup. */
public final class HubMediaService extends Service {
 private static java.lang.ref.WeakReference<HubMediaService> active=new java.lang.ref.WeakReference<>(null);
 private HubMedia media;
 static void update(Context c,String state,String title,String artist){
  if("stop".equals(state)){c.stopService(new Intent(c,HubMediaService.class));return;}
  if(!"playing".equals(state)&&!"paused".equals(state))return;
  if("paused".equals(state)&&active.get()==null)return;
  Intent i=new Intent(c,HubMediaService.class).putExtra("state",state).putExtra("title",title).putExtra("artist",artist);
  try{if("playing".equals(state))c.startForegroundService(i);else c.startService(i);}catch(IllegalStateException|SecurityException ignored){}
 }
 static void mediaAction(String action){HubMediaService s=active.get();if(s!=null&&s.media!=null)s.media.action(action);}
 @Override public void onCreate(){super.onCreate();active=new java.lang.ref.WeakReference<>(this);media=new HubMedia(this);}
 @Override public int onStartCommand(Intent intent,int flags,int id){if(intent==null){stopSelf();return START_NOT_STICKY;}try{media.update(intent.getStringExtra("state"),intent.getStringExtra("title"),intent.getStringExtra("artist"));}catch(RuntimeException ex){stopSelf();}return START_NOT_STICKY;}
 @Override public void onTaskRemoved(Intent root){stopSelf();super.onTaskRemoved(root);}
 @Override public void onDestroy(){if(active.get()==this)active.clear();if(media!=null){media.release();media=null;}super.onDestroy();}
 @Override public IBinder onBind(Intent i){return null;}
}
