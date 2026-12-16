package com.hub.staging;
public final class PopupPolicyTest {
 public static void main(String[] ignored){
  String[] yes={"https://www.camel1.tv/","https://www.camel1.tv/football/match-a-vs-b/live/abc123","https://www.youtube.com/watch?v=abc"};
  String[] no={"https://www.camel1.tv.evil.example/football/match-a/live/abc","https://www.camel1.tv/other/path","https://www.camel1.tv/football/match-a/live/abc?ad=1","https://www.camel1.tv@evil.example/","http://www.camel1.tv/","https://www.youtube.com/redirect?q=ads","https://ads.example/"};
  for(String s:yes)if(!PopupPolicy.allow(s))throw new AssertionError("Blocked approved link: "+s);
  for(String s:no)if(PopupPolicy.allow(s))throw new AssertionError("Allowed unapproved link: "+s);
  if(!PopupPolicy.isCamel(yes[0])||!PopupPolicy.isCamel(yes[1])||PopupPolicy.isCamel(yes[2]))throw new AssertionError("Camel must be routed separately from YouTube");
  for(String s:no)if(PopupPolicy.isCamel(s))throw new AssertionError("Unsafe Camel destination: "+s);
  System.out.println("PASS: explicit Camel and YouTube links without arbitrary popup destinations");
 }
}
