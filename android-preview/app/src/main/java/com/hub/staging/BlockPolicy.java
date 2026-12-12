package com.hub.staging;
import java.net.URI;
import java.util.Locale;
/** Conservative exclusions reduce the risk of breaking authentication and media. */
final class BlockPolicy {
 private BlockPolicy(){}
 private static boolean domain(String host,String suffix){return host.equals(suffix)||host.endsWith("."+suffix);}
 static boolean bypass(String raw,String page,boolean main){
  if(main || raw==null || page==null)return true;
  try{
   URI u=new URI(raw),p=new URI(page);if(!"https".equalsIgnoreCase(u.getScheme())||u.getHost()==null||p.getHost()==null)return true;
   String h=u.getHost().toLowerCase(Locale.ROOT), origin=p.getHost().toLowerCase(Locale.ROOT),path=u.getPath()==null?"":u.getPath().toLowerCase(Locale.ROOT);
   for(String d:new String[]{"youtube.com","youtube-nocookie.com","youtu.be","googlevideo.com","ytimg.com","google.com","googleapis.com","gstatic.com","doubleclick.net","googlesyndication.com"})if(domain(h,d)||domain(origin,d))return true;
   return path.matches(".*\\.(m3u8|mpd|m4s|ts|mp4|webm|m4a|mp3|vtt|srt)(?:/.*)?$");
  }catch(Exception e){return true;}
 }
}
