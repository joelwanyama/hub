package com.hub.staging;

import android.app.Activity;
import android.content.Context;
import android.media.AudioManager;
import android.provider.Settings;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.TextView;

/** Edge swipes only while the WebView's own fullscreen player is shown. */
final class FullscreenControls extends FrameLayout {
 private final Activity activity;
 private final AudioManager audio;
 private final TextView indicator;
 private final float oldBrightness;
 private float downX,downY,startValue;
 private int side;
 private boolean tracking;
 FullscreenControls(Activity activity,View player){
  super(activity);this.activity=activity;audio=(AudioManager)activity.getSystemService(Context.AUDIO_SERVICE);
  oldBrightness=activity.getWindow().getAttributes().screenBrightness;
  addView(player,new LayoutParams(-1,-1));
  indicator=new TextView(activity);indicator.setTextColor(0xffffffff);indicator.setTextSize(18);indicator.setPadding(24,14,24,14);indicator.setBackgroundColor(0xaa000000);indicator.setVisibility(View.GONE);
  LayoutParams p=new LayoutParams(-2,-2,Gravity.CENTER);addView(indicator,p);
 }
 @Override public boolean onInterceptTouchEvent(MotionEvent e){
  if(e.getActionMasked()==MotionEvent.ACTION_DOWN){downX=e.getX();downY=e.getY();side=downX<getWidth()*.2f?-1:downX>getWidth()*.8f?1:0;tracking=false;return false;}
  if(e.getActionMasked()==MotionEvent.ACTION_MOVE&&side!=0&&Math.abs(e.getY()-downY)>getResources().getDisplayMetrics().density*20&&Math.abs(e.getY()-downY)>Math.abs(e.getX()-downX)*1.3f){
   tracking=true;if(side<0){startValue=activity.getWindow().getAttributes().screenBrightness;if(startValue<0)try{startValue=Settings.System.getInt(activity.getContentResolver(),Settings.System.SCREEN_BRIGHTNESS)/255f;}catch(Exception ignored){startValue=.5f;}}
   else {int max=audio==null?0:audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC);startValue=max>0?(float)audio.getStreamVolume(AudioManager.STREAM_MUSIC)/max:0;}
   indicator.setVisibility(View.VISIBLE);return true;
  }return false;
 }
 @Override public boolean onTouchEvent(MotionEvent e){
  if(!tracking)return false;
  if(e.getActionMasked()==MotionEvent.ACTION_MOVE){float value=Math.max(0f,Math.min(1f,startValue+(downY-e.getY())/Math.max(1,getHeight())));
   if(side<0){value=Math.max(.02f,value);WindowManager.LayoutParams p=activity.getWindow().getAttributes();p.screenBrightness=value;activity.getWindow().setAttributes(p);indicator.setText("Brightness "+Math.round(value*100)+"%");}
   else if(audio!=null){int max=audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC);audio.setStreamVolume(AudioManager.STREAM_MUSIC,Math.round(value*max),0);indicator.setText("Volume "+Math.round(value*100)+"%");}return true;}
  if(e.getActionMasked()==MotionEvent.ACTION_UP||e.getActionMasked()==MotionEvent.ACTION_CANCEL){tracking=false;indicator.setVisibility(View.GONE);return true;}return true;
 }
 void restore(){WindowManager.LayoutParams p=activity.getWindow().getAttributes();p.screenBrightness=oldBrightness;activity.getWindow().setAttributes(p);}
}
