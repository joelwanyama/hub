package com.hub.staging;

import android.content.Context;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Brave adblock-rust network engine; initialized off-thread, safely fails open. */
final class HubAdblock {
 private static native boolean nativeInitialize(String path);
 private static native boolean nativeBlocks(String url,String origin,String method);
 private static final ExecutorService executor=Executors.newSingleThreadExecutor();
 private static volatile boolean ready=false,started=false;
 private static boolean available;
 static {try{System.loadLibrary("hub_adblock");available=true;}catch(LinkageError error){available=false;}}
 private final Context context;
 HubAdblock(Context context){this.context=context.getApplicationContext();}
 synchronized void start(){
  if(started||!available)return;started=true;
  executor.execute(()->{try{
   File file=new File(context.getCacheDir(),"hub-filters-v1.txt");
   try(FileOutputStream out=new FileOutputStream(file)){
    for(String name:new String[]{"filters/easylist.txt","filters/easyprivacy.txt"})try(InputStream in=context.getAssets().open(name)){byte[] b=new byte[32768];int n;while((n=in.read(b))!=-1)out.write(b,0,n);out.write('\n');}
   }
   ready=nativeInitialize(file.getAbsolutePath());
  }catch(Exception|LinkageError ignored){ready=false;}});
 }
 boolean enabled(){return context.getSharedPreferences("hub_adblock",Context.MODE_PRIVATE).getBoolean("enabled",true);}
 void setEnabled(boolean value){context.getSharedPreferences("hub_adblock",Context.MODE_PRIVATE).edit().putBoolean("enabled",value).apply();}
 WebResourceResponse filter(WebResourceRequest request,String page){
  if(!ready||!enabled()||request==null)return null;
  String url=request.getUrl().toString();if(BlockPolicy.bypass(url,page,request.isForMainFrame()))return null;
  try{if(nativeBlocks(url,page,request.getMethod()))return new WebResourceResponse("text/plain","utf-8",new ByteArrayInputStream(new byte[0]));}catch(LinkageError ignored){}
  return null;
 }
}
