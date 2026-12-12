package com.hub.staging;
/** Host-only check of the real JNI bridge and bundled EasyList snapshot. */
public final class HubAdblock {
 private static native boolean nativeInitialize(String path);
 private static native boolean nativeBlocks(String url,String origin,String method);
 public static void main(String[] args){
  System.load(args[0]);
  if(!nativeInitialize(args[1]))throw new AssertionError("filter initialization failed");
  if(!nativeBlocks("https://000491b06a.com/banner.js","https://example.org/","GET"))throw new AssertionError("EasyList rule did not match");
  if(!nativeBlocks("https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js","https://example.org/","GET"))throw new AssertionError("ad network rule did not match");
  if(!nativeBlocks("https://securepubads.g.doubleclick.net/tag/js/gpt.js","https://example.org/","GET"))throw new AssertionError("doubleclick rule did not match");
  if(nativeBlocks("https://example.org/video.mp4","https://example.org/","GET"))throw new AssertionError("ordinary media falsely blocked");
  System.out.println("PASS: JNI bridge and bundled EasyList match");
 }
}
