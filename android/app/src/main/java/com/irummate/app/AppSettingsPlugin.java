package com.irummate.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** 기기 설정에서 이 앱의 알림 화면을 연다(이슈 #161). 열었는지를 opened로 돌려준다. */
@CapacitorPlugin(name = "AppSettings")
public class AppSettingsPlugin extends Plugin {

    @PluginMethod
    public void openNotifications(PluginCall call) {
        String packageName = getContext().getPackageName();
        Intent intent;
        // 앱별 알림 화면은 Android 8부터 있다. 그 전에는 앱 정보 화면을 연다.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, packageName);
        } else {
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null));
        }
        boolean opened = true;
        try {
            getActivity().startActivity(intent);
        } catch (ActivityNotFoundException e) {
            opened = false;
        }
        call.resolve(new JSObject().put("opened", opened));
    }
}
