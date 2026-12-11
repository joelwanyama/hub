package com.hub.staging;
public final class DeferredLaunchErrorTest {
  private static void check(boolean value, String message) {if (!value) throw new AssertionError(message);}
  public static void main(String[] args) {
    DeferredLaunchError gate = new DeferredLaunchError();
    check("Error".equals(gate.report(false, "Error")), "foreground error visible immediately");
    check(gate.take() == null, "foreground error not left pending");
    check(gate.report(true, "Timeout") == null, "background error deferred");
    check("Timeout".equals(gate.take()), "pending error delivered on resume");
    check(gate.take() == null, "pending error delivered only once");
    gate.report(true, "Timeout"); gate.clear();
    check(gate.take() == null, "successful reconnection clears stale error");
    System.out.println("DeferredLaunchError tests passed");
  }
}
