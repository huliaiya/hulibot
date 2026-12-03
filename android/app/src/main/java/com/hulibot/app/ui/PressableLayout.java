package com.hulibot.app.ui;

import android.content.Context;
import android.view.MotionEvent;
import android.view.animation.OvershootInterpolator;
import android.widget.LinearLayout;

/**
 * 可按压的卡片容器：按下时整体轻微缩小（“往后扬”），抬起时带回弹复位。
 * 通过 dispatchTouchEvent 实现，子 View 的点击事件不受影响。
 */
public class PressableLayout extends LinearLayout {

    private static final float PRESS_SCALE = 0.965f;

    public PressableLayout(Context context) {
        super(context);
        setOrientation(VERTICAL);
    }

    @Override
    public boolean dispatchTouchEvent(MotionEvent event) {
        switch (event.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                animate().scaleX(PRESS_SCALE).scaleY(PRESS_SCALE)
                        .setDuration(90).setInterpolator(null).start();
                break;
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL:
                animate().scaleX(1f).scaleY(1f)
                        .setDuration(240)
                        .setInterpolator(new OvershootInterpolator(1.4f))
                        .start();
                break;
            default:
                break;
        }
        return super.dispatchTouchEvent(event);
    }
}
