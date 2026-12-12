package com.hub.staging;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.drawable.Icon;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;

/** Media controls reflect actual Hub player state; they never manufacture playback. */
final class HubMedia {
 private static final int ID=10408;
 private static final String CHANNEL="hub_media";
 private final HubMediaService service;
 private final MediaSession session;
 private final NotificationManager manager;
 private boolean visible;
 HubMedia(HubMediaService service){this.service=service;manager=(NotificationManager)service.getSystemService(Context.NOTIFICATION_SERVICE);manager.createNotificationChannel(new NotificationChannel(CHANNEL,"Hub media",NotificationManager.IMPORTANCE_LOW));session=new MediaSession(service,"Hub");session.setCallback(new MediaSession.Callback(){@Override public void onPlay(){command("play");}@Override public void onPause(){command("pause");}});}
 private void command(String action){MainActivity.deliverMediaCommand(action);}
 void action(String action){if("play".equals(action))session.getController().getTransportControls().play();else if("pause".equals(action))session.getController().getTransportControls().pause();}
 private PendingIntent actionIntent(String action,int request){Intent i=new Intent(service,HubMediaReceiver.class).setAction("com.hub.preview.MEDIA_"+action.toUpperCase(java.util.Locale.ROOT));return PendingIntent.getBroadcast(service,request,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);}
 void update(String state,String title,String artist){
  if("stop".equals(state)){clear();return;}if(!"playing".equals(state)&&!"paused".equals(state))return;
  if(!visible&&"paused".equals(state))return;
  boolean playing="playing".equals(state);title=title==null?"Hub":title.substring(0,Math.min(120,title.length()));artist=artist==null?"":artist.substring(0,Math.min(120,artist.length()));
  session.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE,title).putString(MediaMetadata.METADATA_KEY_ARTIST,artist).build());
  session.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY|PlaybackState.ACTION_PAUSE|PlaybackState.ACTION_PLAY_PAUSE).setState(playing?PlaybackState.STATE_PLAYING:PlaybackState.STATE_PAUSED,PlaybackState.PLAYBACK_POSITION_UNKNOWN,playing?1f:0f).build());session.setActive(true);
  Intent open=new Intent(service,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);PendingIntent content=PendingIntent.getActivity(service,302,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  String label=playing?"Pause":"Play";int icon=playing?android.R.drawable.ic_media_pause:android.R.drawable.ic_media_play;
  Notification.Action button=new Notification.Action.Builder(Icon.createWithResource(service,icon),label,actionIntent(playing?"pause":"play",playing?301:300)).build();
  Notification n=new Notification.Builder(service,CHANNEL).setSmallIcon(android.R.drawable.ic_media_play).setContentTitle(title).setContentText(artist).setContentIntent(content).setOnlyAlertOnce(true).setOngoing(playing).setVisibility(Notification.VISIBILITY_PUBLIC).addAction(button).setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0)).build();
  service.startForeground(ID,n);visible=true;
 }
 void clear(){manager.cancel(ID);session.setActive(false);visible=false;}
 void release(){clear();session.release();}
}
