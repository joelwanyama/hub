package com.hub.staging;
public final class UpdatePolicyTest {
 public static void main(String[] args) {
  String h="a".repeat(64);
  if(!UpdatePolicy.validOffer(4,5,h))throw new AssertionError("upgrade");
  if(UpdatePolicy.validOffer(5,5,h)||UpdatePolicy.validOffer(5,4,h)||UpdatePolicy.validOffer(0,5,h)||UpdatePolicy.validOffer(5,2147483648L,h)||UpdatePolicy.validOffer(4,5,"bad")||UpdatePolicy.validOffer(4,5,null))throw new AssertionError("invalid offer accepted");
  System.out.println("PASS: update version, downgrade, malformed and invalid digest checks");
 }
}
