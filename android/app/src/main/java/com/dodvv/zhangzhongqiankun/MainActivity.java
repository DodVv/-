package com.dodvv.zhangzhongqiankun;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

/**
 * 返回键交给前端页面栈处理：
 * 系统返回键先转发给 window.ZQK.Back.press()，由前端按「浮层 → 卷内子页 → 首页」的顺序回退；
 * 前端返回 true 表示已消化本次返回；返回 false 表示已在双掌首页，此时才真正退到桌面。
 *
 * 旧 APK 没有这段逻辑，返回键会直接 finish 掉 Activity —— 所以本改动必须随新 APK 发版，
 * 前端热更新（OTA）无法单独修好返回键。
 */
public class MainActivity extends BridgeActivity {

    private static final String BACK_PRESS_JS =
        "(function(){try{return !!(window.ZQK&&window.ZQK.Back&&window.ZQK.Back.press());}catch(e){return false;}})()";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                forwardBackToWeb();
            }
        });
    }

    private void forwardBackToWeb() {
        WebView webView = getBridge() == null ? null : getBridge().getWebView();
        if (webView == null) {
            finish();
            return;
        }
        webView.evaluateJavascript(BACK_PRESS_JS, value -> {
            // evaluateJavascript 回调在主线程；"true" 之外的任何结果都按「已在首页」处理。
            if (!"true".equals(value)) {
                finish();
            }
        });
    }
}
