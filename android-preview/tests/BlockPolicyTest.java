package com.hub.staging;
public final class BlockPolicyTest {
 public static void main(String[] ignored){
  String hub="https://hub-cloudflare.hub-2d4.workers.dev/browse/films";
  if(!BlockPolicy.bypass("https://ad.example/ad.js",hub,true))throw new AssertionError("top-level");
  if(!BlockPolicy.bypass("https://x.googlevideo.com/play",hub,false))throw new AssertionError("youtube");
  if(!BlockPolicy.bypass("https://cdn.example/movie.m3u8?token=x",hub,false))throw new AssertionError("media");
  if(!BlockPolicy.bypass("https://ad.example/a.js","https://accounts.google.com/",false))throw new AssertionError("login");
  if(BlockPolicy.bypass("https://securepubads.g.doubleclick.net/tag/js/gpt.js",hub,false))throw new AssertionError("ad network should be filterable");
  if(BlockPolicy.bypass("https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js",hub,false))throw new AssertionError("ad network should be filterable");
  if(BlockPolicy.bypass("https://ad.example/banner.js",hub,false))throw new AssertionError("filterable");
  if(!BlockPolicy.bypass("file:///a",hub,false))throw new AssertionError("local");
  System.out.println("PASS: adblock media, YouTube, Google and navigation exclusions");
 }
}
