package com.hub.staging;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.widget.Toast;

/** Receives only our package installer session result. Android owns the confirmation UI. */
public final class UpdateReceiver extends BroadcastReceiver {
  @Override public void onReceive(Context context, Intent intent) {
    int status=intent.getIntExtra(PackageInstaller.EXTRA_STATUS,PackageInstaller.STATUS_FAILURE);
    if(status==PackageInstaller.STATUS_PENDING_USER_ACTION){
      Intent confirm=Build.VERSION.SDK_INT>=33 ? intent.getParcelableExtra(Intent.EXTRA_INTENT,Intent.class) : intent.getParcelableExtra(Intent.EXTRA_INTENT);
      if(confirm!=null){confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);try{context.startActivity(confirm);}catch(RuntimeException e){Toast.makeText(context,"Open Hub and try the update again.",Toast.LENGTH_LONG).show();}}
    } else if(status!=PackageInstaller.STATUS_SUCCESS) Toast.makeText(context,"Update was not installed. Please try again.",Toast.LENGTH_LONG).show();
  }
}
