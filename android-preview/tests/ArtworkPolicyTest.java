package com.hub.staging;
public final class ArtworkPolicyTest {
 public static void main(String[] x){
  if(!ArtworkPolicy.allowed("https://i.ytimg.com/vi/abc/hqdefault.jpg")||!ArtworkPolicy.allowed("https://image.tmdb.org/t/p/w500/x.jpg"))throw new AssertionError("valid artwork");
  for(String s:new String[]{"http://i.ytimg.com/x","https://i.ytimg.com.evil.test/x","https://i.ytimg.com@evil.test/x","https://127.0.0.1/x","https://i.ytimg.com:444/x","invalid"})if(ArtworkPolicy.allowed(s))throw new AssertionError("unsafe artwork");
  System.out.println("PASS: notification artwork host and scheme restrictions");
 }
}
