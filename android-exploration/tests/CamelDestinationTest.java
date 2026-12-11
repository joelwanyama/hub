package com.hub.staging;
public final class CamelDestinationTest {
  private static void valid(String path,String expected){if(!expected.equals(CamelDestination.fromPath(path)))throw new AssertionError(path);}
  private static void invalid(String path){if(CamelDestination.fromPath(path)!=null)throw new AssertionError(String.valueOf(path));}
  public static void main(String[] args){
    valid("/","https://www.camel1.tv/");
    valid("/football/match-a-b/live/abc123","https://www.camel1.tv/football/match-a-b/live/abc123");
    valid("/football/match-a-b/animation/abc123/","https://www.camel1.tv/football/match-a-b/animation/abc123/");
    invalid(null);invalid("");invalid("//evil.example/");invalid("/football/match-a-b/live/abc123?x=1");
    invalid("/football/match-a-b/live/../bad");invalid("/football/match-a-b/live/abc123#frag");
    invalid("/football/match-" + "a".repeat(520) + "/live/abc");invalid("https://evil.example/");invalid("/football/match-a-b/live/%2f%2fevil");
    System.out.println("CamelDestination tests passed");
  }
}
