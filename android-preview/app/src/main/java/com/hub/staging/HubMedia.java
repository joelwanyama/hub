package com.hub.staging;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.drawable.Icon;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** System media card reflects real player state, with bounded artwork and transport controls. */
final class HubMedia {
 private static final int ID=10408;
 private static final String CHANNEL="hub_media";
 private final HubMediaService service;
 private final MediaSession session;
 private final NotificationManager manager;
 private final ExecutorService images=Executors.newSingleThreadExecutor();
 private final Handler main=new Handler(Looper.getMainLooper());
 private boolean visible,released,playing;
 private String title="Hub",artist="",artworkUrl="";
 private Bitmap artwork;
 private long position,duration;
 HubMedia(HubMediaService service){this.service=service;manager=(NotificationManager)service.getSystemService(Context.NOTIFICATION_SERVICE);manager.createNotificationChannel(new NotificationChannel(CHANNEL,"Hub media",NotificationManager.IMPORTANCE_LOW));session=new MediaSession(service,"Hub");session.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS|MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);session.setCallback(new MediaSession.Callback(){@Override public void onPlay(){command("play",0);}@Override public void onPause(){command("pause",0);}@Override public void onSeekTo(long ms){command("seek",ms);}});artwork=BitmapFactory.decodeResource(service.getResources(),R.drawable.hub_icon);}
 private void command(String action,long ms){MainActivity.deliverMediaCommand(action,ms);}
 void action(String action){if("play".equals(action))session.getController().getTransportControls().play();else if("pause".equals(action))session.getController().getTransportControls().pause();}
 private PendingIntent actionIntent(String action,int request){Intent i=new Intent(service,HubMediaReceiver.class).setAction("com.hub.preview.MEDIA_"+action.toUpperCase(java.util.Locale.ROOT));return PendingIntent.getBroadcast(service,request,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 void update(String state,String t,String a,String image,double pos,double dur){
  if("stop".equals(state)){clear();return;}if(!"playing".equals(state)&&!"paused".equals(state))return;if(!visible&&"paused".equals(state))return;
  playing="playing".equals(state);title=clip(t,120,"Hub");artist=clip(a,120,"");duration=millis(dur);position=millis(pos);if(duration>0)position=Math.min(position,duration);
  String requested=ArtworkPolicy.allowed(image)?image:"";if(!requested.equals(artworkUrl)){artworkUrl=requested;artwork=BitmapFactory.decodeResource(service.getResources(),R.drawable.hub_icon);if(!requested.isEmpty())loadArtwork(requested);}
  render();
 }
 private static String clip(String s,int n,String fallback){return s==null||s.trim().isEmpty()?fallback:s.substring(0,Math.min(n,s.length()));}
 private static long millis(double n){return Double.isFinite(n)&&n>=0&&n<=604800?(long)(n*1000):0;}
 private void render(){if(released)return;
  MediaMetadata.Builder metadata=new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE,title).putString(MediaMetadata.METADATA_KEY_ARTIST,artist).putString(MediaMetadata.METADATA_KEY_DISPLAY_TITLE,title).putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART,artwork);if(duration>0)metadata.putLong(MediaMetadata.METADATA_KEY_DURATION,duration);session.setMetadata(metadata.build());
  long actions=PlaybackState.ACTION_PLAY|PlaybackState.ACTION_PAUSE|PlaybackState.ACTION_PLAY_PAUSE;if(duration>0)actions|=PlaybackState.ACTION_SEEK_TO;
  session.setPlaybackState(new PlaybackState.Builder().setActions(actions).setState(playing?PlaybackState.STATE_PLAYING:PlaybackState.STATE_PAUSED,position,playing?1f:0f,SystemClock.elapsedRealtime()).build());session.setActive(true);
  Intent open=new Intent(service,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);PendingIntent content=PendingIntent.getActivity(service,302,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  String label=playing?"Pause":"Play";int icon=playing?android.R.drawable.ic_media_pause:android.R.drawable.ic_media_play;
  Notification.Action button=new Notification.Action.Builder(Icon.createWithResource(service,icon),label,actionIntent(playing?"pause":"play",playing?301:300)).build();
  Notification n=new Notification.Builder(service,CHANNEL).setSmallIcon(R.drawable.hub_media_icon).setLargeIcon(artwork).setContentTitle(title).setContentText(artist).setSubText("Hub").setColor(Color.rgb(229,9,40)).setColorized(true).setCategory(Notification.CATEGORY_TRANSPORT).setContentIntent(content).setOnlyAlertOnce(true).setOngoing(playing).setVisibility(Notification.VISIBILITY_PUBLIC).addAction(button).setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0)).build();
  service.startForeground(ID,n);visible=true;
 }
 private void loadArtwork(String url){images.execute(()->{Bitmap result=null;HttpURLConnection c=null;try{c=(HttpURLConnection)new URL(url).openConnection();c.setConnectTimeout(4000);c.setReadTimeout(5000);c.setInstanceFollowRedirects(false);if(c.getResponseCode()!=200)return;String type=c.getContentType();if(type==null||!type.toLowerCase(java.util.Locale.ROOT).startsWith("image/"))return;ByteArrayOutputStream bytes=new ByteArrayOutputStream();try(InputStream in=c.getInputStream()){byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1){if(bytes.size()+n>1024*1024)return;bytes.write(b,0,n);}}byte[] data=bytes.toByteArray();BitmapFactory.Options bounds=new BitmapFactory.Options();bounds.inJustDecodeBounds=true;BitmapFactory.decodeByteArray(data,0,data.length,bounds);if(bounds.outWidth<=0||bounds.outHeight<=0||bounds.outWidth>12000||bounds.outHeight>12000)return;BitmapFactory.Options opts=new BitmapFactory.Options();opts.inSampleSize=1;while(bounds.outWidth/opts.inSampleSize>512||bounds.outHeight/opts.inSampleSize>512)opts.inSampleSize*=2;result=BitmapFactory.decodeByteArray(data,0,data.length,opts);}catch(Exception ignored){}finally{if(c!=null)c.disconnect();}Bitmap loaded=result;if(loaded!=null)main.post(()->{if(!released&&url.equals(artworkUrl)&&visible){artwork=loaded;render();}});});}
 void clear(){manager.cancel(ID);session.setActive(false);visible=false;}
 void release(){released=true;images.shutdownNow();clear();session.release();}
}
