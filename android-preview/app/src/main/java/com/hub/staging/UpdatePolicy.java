package com.hub.staging;

/** Independent validation for untrusted release metadata. */
final class UpdatePolicy {
  private UpdatePolicy() {}
  static boolean validOffer(long current,long offered,String digest){
    return current>0 && offered>current && offered<=Integer.MAX_VALUE && digest!=null && digest.matches("[a-f0-9]{64}");
  }
}
