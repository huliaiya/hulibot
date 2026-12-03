package com.hulibot.app.ui;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.util.AttributeSet;
import android.view.MotionEvent;
import android.view.View;

/**
 * MIUI 风格开关：胶囊轨道 + 白色圆形滑块，开启时轨道为 MIUI 蓝。
 */
public class MiuiSwitch extends View {

    private static final int TRACK_OFF = 0xFFE3E3E3;

    private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint thumbPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF track = new RectF();

    private boolean checked;
    private float progress;
    private ValueAnimator animator;

    private OnCheckedChangeListener listener;

    public interface OnCheckedChangeListener {
        void onCheckedChanged(MiuiSwitch view, boolean checked);
    }

    public MiuiSwitch(Context context) {
        this(context, null);
    }

    public MiuiSwitch(Context context, AttributeSet attrs) {
        super(context, attrs);
        setClickable(true);
        setLayerType(LAYER_TYPE_SOFTWARE, null);
        thumbPaint.setColor(Color.WHITE);
        thumbPaint.setShadowLayer(Miui.dp(context, 2), 0, Miui.dp(context, 1), 0x33000000);
    }

    public void setOnCheckedChangeListener(OnCheckedChangeListener listener) {
        this.listener = listener;
    }

    public boolean isChecked() {
        return checked;
    }

    public void setChecked(boolean checked, boolean animate) {
        this.checked = checked;
        if (animate) {
            if (animator != null) {
                animator.cancel();
            }
            animator = ValueAnimator.ofFloat(progress, checked ? 1f : 0f);
            animator.setDuration(180);
            animator.addUpdateListener(animation -> {
                progress = (float) animation.getAnimatedValue();
                invalidate();
            });
            animator.start();
        } else {
            progress = checked ? 1f : 0f;
            invalidate();
        }
    }

    @Override
    protected void onMeasure(int widthMeasureSpec, int heightMeasureSpec) {
        int width = Miui.dp(getContext(), 52);
        int height = Miui.dp(getContext(), 32);
        setMeasuredDimension(resolveSize(width, widthMeasureSpec), resolveSize(height, heightMeasureSpec));
    }

    @Override
    protected void onDraw(Canvas canvas) {
        int width = getWidth();
        int height = getHeight();
        float radius = height / 2f;

        track.set(0, 0, width, height);
        trackPaint.setColor(blend(TRACK_OFF, Miui.ACCENT, progress));
        canvas.drawRoundRect(track, radius, radius, trackPaint);

        float margin = Miui.dp(getContext(), 2);
        float thumbRadius = (height - margin * 2) / 2f;
        float minCenter = margin + thumbRadius;
        float maxCenter = width - margin - thumbRadius;
        float centerX = minCenter + (maxCenter - minCenter) * progress;
        canvas.drawCircle(centerX, height / 2f, thumbRadius, thumbPaint);
    }

    @Override
    public boolean onTouchEvent(MotionEvent event) {
        if (event.getAction() == MotionEvent.ACTION_UP) {
            setChecked(!checked, true);
            if (listener != null) {
                listener.onCheckedChanged(this, checked);
            }
            performClick();
        }
        return true;
    }

    @Override
    public boolean performClick() {
        return super.performClick();
    }

    private static int blend(int from, int to, float ratio) {
        int r = (int) (((to >> 16) & 0xFF) * ratio + ((from >> 16) & 0xFF) * (1 - ratio));
        int g = (int) (((to >> 8) & 0xFF) * ratio + ((from >> 8) & 0xFF) * (1 - ratio));
        int b = (int) ((to & 0xFF) * ratio + (from & 0xFF) * (1 - ratio));
        return Color.rgb(r, g, b);
    }
}
