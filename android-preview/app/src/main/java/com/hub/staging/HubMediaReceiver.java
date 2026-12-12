package com.hub.staging;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
public final class HubMediaReceiver extends BroadcastReceiver {
 @Override public void onReceive(Context context,Intent intent){if(intent==null)return;String a=intent.getAction();if("com.hub.preview.MEDIA_PLAY".equals(a))HubMediaService.mediaAction("play");else if("com.hub.preview.MEDIA_PAUSE".equals(a))HubMediaService.mediaAction("pause");}
}
