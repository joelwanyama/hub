package com.hub.staging;
import java.net.URI;
import java.util.Locale;
/** Restrict notification artwork to trusted image CDNs, never arbitrary hosts. */
final class ArtworkPolicy {
 private ArtworkPolicy(){}
 static boolean allowed(String raw){try{URI u=new URI(raw);String h=u.getHost();return "https".equalsIgnoreCase(u.getScheme())&&h!=null&&u.getUserInfo()==null&&(u.getPort()==-1||u.getPort()==443)&&u.getFragment()==null&&(h.toLowerCase(Locale.ROOT).equals("i.ytimg.com")||h.toLowerCase(Locale.ROOT).equals("image.tmdb.org"));}catch(Exception e){return false;}}
}
