package com.simplemaths.kids;

import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.WindowManager;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final long KEEP_SCREEN_ON_TIMEOUT_MS = 2 * 60 * 1000L; // 2 minutes

    private final Handler keepScreenOnHandler = new Handler(Looper.getMainLooper());
    private final Runnable clearKeepScreenOnRunnable = () ->
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativeTtsPlugin.class);
        super.onCreate(savedInstanceState);
        resetKeepScreenOnTimer();
    }

    @Override
    public void onResume() {
        super.onResume();
        resetKeepScreenOnTimer();
    }

    @Override
    public void onUserInteraction() {
        super.onUserInteraction();
        resetKeepScreenOnTimer();
    }

    @Override
    public void onPause() {
        keepScreenOnHandler.removeCallbacks(clearKeepScreenOnRunnable);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        super.onPause();
    }

    @Override
    public void onDestroy() {
        keepScreenOnHandler.removeCallbacks(clearKeepScreenOnRunnable);
        super.onDestroy();
    }

    private void resetKeepScreenOnTimer() {
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        keepScreenOnHandler.removeCallbacks(clearKeepScreenOnRunnable);
        keepScreenOnHandler.postDelayed(clearKeepScreenOnRunnable, KEEP_SCREEN_ON_TIMEOUT_MS);
    }
}
