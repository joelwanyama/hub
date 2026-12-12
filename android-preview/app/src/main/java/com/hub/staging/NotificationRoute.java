package com.hub.staging;
/** Only allow local Hub destinations from notification data. */
final class NotificationRoute {
 private NotificationRoute(){}
 static String safe(String path){return "/matches".equals(path)||"/my-list".equals(path)||"/settings".equals(path)?path:null;}
}
