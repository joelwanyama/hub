package com.hub.staging;
import java.net.URI;
import java.util.Locale;
/** Only explicit user-initiated links to these destinations can leave the app. */
final class PopupPolicy {
 private PopupPolicy(){}
 static boolean isCamelSite(String raw){try{URI u=new URI(raw);String h=u.getHost();return "https".equalsIgnoreCase(u.getScheme())&&u.getUserInfo()==null&&h!=null&&(u.getPort()==-1||u.getPort()==443)&&(h.equalsIgnoreCase("www.camel1.tv")||h.equalsIgnoreCase("camel1.tv"));}catch(Exception e){return false;}}
 static boolean isCamel(String raw){try{URI u=new URI(raw);return allow(raw) && "www.camel1.tv".equalsIgnoreCase(u.getHost());}catch(Exception e){return false;}}
 static boolean allow(String raw){try{URI u=new URI(raw);if(!"https".equalsIgnoreCase(u.getScheme())||u.getUserInfo()!=null||u.getHost()==null||(u.getPort()!=-1&&u.getPort()!=443))return false;String h=u.getHost().toLowerCase(Locale.ROOT),p=u.getPath()==null?"":u.getPath();
  if(h.equals("youtube.com")||h.equals("www.youtube.com"))return p.equals("/watch")||p.equals("/playlist");
  return h.equals("www.camel1.tv")&&u.getRawQuery()==null&&u.getRawFragment()==null&&(p.equals("/")||p.matches("(?i)/football/match-[a-z0-9-]+/(?:live/|animation/)?[a-z0-9]+/?"));
 }catch(Exception e){return false;}}
}
