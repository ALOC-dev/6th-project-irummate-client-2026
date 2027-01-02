package com.irummate.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;

import androidx.activity.result.ActivityResult;
import androidx.browser.auth.AuthTabIntent;
import androidx.browser.customtabs.CustomTabsClient;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 카카오 로그인 인증 주소를 Chrome 인증 탭(Auth Tab)으로 열고 https 콜백 주소를 받는다(ADR 0034).
 * iOS WebAuthPlugin.swift와 이름·결과 코드를 맞춘다: 성공(url) / CANCELLED / UNSUPPORTED / FAILED.
 * Android에만 있는 코드: VERIFICATION_FAILED(콜백 도메인 연결이 맞지 않음) / VERIFICATION_TIMED_OUT(연결 확인 시간 초과).
 * 콜백 주소에는 인가 코드와 state가 있으므로 로그에 남기지 않는다.
 */
@CapacitorPlugin(name = "WebAuth")
public class WebAuthPlugin extends Plugin {

    // 인증 탭이 열려 있는 동안 true. 한 번에 하나만 연다.
    private boolean inProgress = false;
    // 연결 확인 시간 초과 때 같은 인증 탭을 한 번 더 열기 위한 값(ADR 0034 결정 4). 인가 코드가 아니라 인증 시작 주소다.
    private Uri authUri;
    private String redirectHost;
    private String redirectPath;
    private String browserPackage;
    private boolean retriedAfterTimeout = false;

    @PluginMethod
    public void start(PluginCall call) {
        String url = call.getString("url");
        String host = call.getString("callbackHost");
        String path = call.getString("callbackPath");
        Uri uri = url == null ? null : Uri.parse(url);
        if (uri == null || !"https".equals(uri.getScheme()) || isEmpty(host) || isEmpty(path)) {
            call.reject("인증 요청 값이 올바르지 않습니다.", "FAILED");
            return;
        }
        if (inProgress) {
            call.reject("이미 인증이 진행 중입니다.", "FAILED");
            return;
        }

        // 기본 브라우저가 인증 탭을 지원할 때만 쓴다(Chrome 137 이상 등). 아니면 앱 안 브라우저 + App Links로 돌아간다.
        String browser = CustomTabsClient.getPackageName(getContext(), null);
        if (browser == null || !CustomTabsClient.isAuthTabSupported(getContext(), browser)) {
            call.reject("인증 탭을 지원하지 않는 브라우저입니다.", "UNSUPPORTED");
            return;
        }

        authUri = uri;
        redirectHost = host;
        redirectPath = path;
        browserPackage = browser;
        retriedAfterTimeout = false;
        try {
            inProgress = true;
            launchAuthTab(call);
        } catch (ActivityNotFoundException e) {
            inProgress = false;
            call.reject("인증 탭을 열지 못했습니다.", "UNSUPPORTED");
        }
    }

    // AuthTabIntent.launch()가 하는 일(주소·콜백 host·path 넣기)을 그대로 하고,
    // 결과는 Capacitor의 startActivityForResult로 받는다(화면이 다시 만들어져도 호출을 이어 받음).
    private void launchAuthTab(PluginCall call) {
        Intent intent = new AuthTabIntent.Builder().build().intent;
        intent.setPackage(browserPackage);
        intent.setData(authUri);
        intent.putExtra(AuthTabIntent.EXTRA_HTTPS_REDIRECT_HOST, redirectHost);
        intent.putExtra(AuthTabIntent.EXTRA_HTTPS_REDIRECT_PATH, redirectPath);
        startActivityForResult(call, intent, "onAuthTabResult");
    }

    @ActivityCallback
    private void onAuthTabResult(PluginCall call, ActivityResult result) {
        inProgress = false;
        if (call == null) return;
        int code = result.getResultCode();
        if (code == AuthTabIntent.RESULT_OK) {
            Intent data = result.getData();
            Uri callbackUri = data == null ? null : data.getData();
            if (callbackUri == null) {
                call.reject("인증을 마치지 못했습니다.", "FAILED");
                return;
            }
            call.resolve(new JSObject().put("url", callbackUri.toString()));
        } else if (code == AuthTabIntent.RESULT_CANCELED) {
            call.reject("사용자가 인증을 취소했습니다.", "CANCELLED");
        } else if (code == AuthTabIntent.RESULT_VERIFICATION_FAILED) {
            // 브라우저가 콜백 도메인과 앱의 연결(assetlinks.json)이 맞지 않다고 판단했다.
            call.reject("콜백 도메인 연결을 확인하지 못했습니다.", "VERIFICATION_FAILED");
        } else if (code == AuthTabIntent.RESULT_VERIFICATION_TIMED_OUT) {
            // 연결 확인이 제한 시간(약 10초, Chrome이 정함) 안에 끝나지 않았다. 실기기에서 약 7번에 1번 생겼고,
            // 바로 다시 연 시도는 모두 성공했다. 사용자가 다시 누르지 않아도 되게 같은 인증 탭을 한 번만 더 연다.
            // 카카오는 다시 열 때 새 인가 코드를 준다. state는 그대로라 앱의 콜백 대조도 그대로 통과한다.
            if (!retriedAfterTimeout && authUri != null) {
                retriedAfterTimeout = true;
                try {
                    inProgress = true;
                    launchAuthTab(call);
                    return;
                } catch (ActivityNotFoundException e) {
                    inProgress = false;
                }
            }
            // 두 번째도 시간 초과면 로그인 화면에서 안내하고 다시 누르게 한다.
            call.reject("콜백 도메인 연결 확인 시간이 지났습니다.", "VERIFICATION_TIMED_OUT");
        } else {
            call.reject("인증을 마치지 못했습니다.", "FAILED");
        }
    }

    private static boolean isEmpty(String value) {
        return value == null || value.isEmpty();
    }
}
