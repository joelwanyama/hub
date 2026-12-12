package com.hub.staging;
public final class NotificationRouteTest{
 public static void main(String[] ignored){
  if(!"/matches".equals(NotificationRoute.safe("/matches")))throw new AssertionError("matches");
  if(!"/my-list".equals(NotificationRoute.safe("/my-list")))throw new AssertionError("list");
  if(!"/settings".equals(NotificationRoute.safe("/settings")))throw new AssertionError("settings");
  for(String url:new String[]{"https://evil.example/","//evil.example", "/matches?x=1", "/../settings", "javascript:alert(1)", ""})if(NotificationRoute.safe(url)!=null)throw new AssertionError("unsafe path");
  if(NotificationRoute.safe(null)!=null)throw new AssertionError("null");System.out.println("PASS: notification destinations restricted to Hub");
 }
}
