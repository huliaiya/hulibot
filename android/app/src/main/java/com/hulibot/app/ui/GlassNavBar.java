package com.hulibot.app.ui;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Outline;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Shader;
import android.text.TextUtils;
import android.view.Gravity;
import android.view.View;
import android.view.ViewOutlineProvider;
import android.view.animation.DecelerateInterpolator;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * 液态玻璃底部导航栏：半透明磨砂玻璃底、顶部高光、浮起阴影，
 * 选中项用一枚会滑动回弹的胶囊指示器标记。
 */
public class GlassNavBar extends LinearLayout {

    public interface OnTabSelectedListener {
        void onTabSelected(int index);
    }

    private static final int TAB_COUNT = 3;
    private static final String[] LABELS = {"主页", "浏览器", "设置"};
    private static final int[] ICONS = {
            android.R.drawable.ic_menu_view,
            android.R.drawable.ic_menu_compass,
            android.R.drawable.ic_menu_preferences
    };

    private final Paint glassPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint highlightPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint indicatorPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint backdropPaint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final RectF rect = new RectF();
    private final Path clipPath = new Path();
    private final float radius;

    private final ImageView[] iconViews = new ImageView[TAB_COUNT];
    private final TextView[] labelViews = new TextView[TAB_COUNT];

    private Bitmap backdrop;
    private int selected = 0;
    private float indicatorCenter = -1f;
    private ValueAnimator indicatorAnimator;
    private OnTabSelectedListener listener;

    public GlassNavBar(Context context) {
        super(context);
        setWillNotDraw(false);
        setOrientation(HORIZONTAL);
        setGravity(Gravity.CENTER_VERTICAL);
        radius = Miui.dp(context, 26);
        setPadding(Miui.dp(context, 6), Miui.dp(context, 6), Miui.dp(context, 6), Miui.dp(context, 6));
        setMinimumHeight(Miui.dp(context, 72));
        setElevation(Miui.dp(context, 14));
        setClipToOutline(false);
        setOutlineProvider(new ViewOutlineProvider() {
            @Override
            public void getOutline(View view, Outline outline) {
                outline.setRoundRect(0, 0, view.getWidth(), view.getHeight(), radius);
            }
        });
        buildItems();
    }

    private void buildItems() {
        for (int i = 0; i < TAB_COUNT; i++) {
            LinearLayout item = new LinearLayout(getContext());
            item.setOrientation(VERTICAL);
            item.setGravity(Gravity.CENTER);
            item.setClickable(true);
            item.setFocusable(true);
            item.setPadding(0, Miui.dp(getContext(), 4), 0, Miui.dp(getContext(), 4));

            ImageView icon = new ImageView(getContext());
            icon.setImageResource(ICONS[i]);
            icon.setColorFilter(Miui.TEXT_SECONDARY);
            item.addView(icon, new LinearLayout.LayoutParams(
                    Miui.dp(getContext(), 22), Miui.dp(getContext(), 22)));

            TextView label = Miui.text(getContext(), LABELS[i], 11, Miui.TEXT_SECONDARY, false);
            label.setSingleLine(true);
            label.setEllipsize(TextUtils.TruncateAt.END);
            label.setGravity(Gravity.CENTER);
            LinearLayout.LayoutParams labelParams = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            labelParams.topMargin = Miui.dp(getContext(), 6);
            item.addView(label, labelParams);

            final int index = i;
            item.setOnClickListener(v -> select(index, true));
            addView(item, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

            iconViews[i] = icon;
            labelViews[i] = label;
        }
        applyColors(false);
    }

    public void setOnTabSelectedListener(OnTabSelectedListener listener) {
        this.listener = listener;
    }

    /** 设置底图（来自页面内容模糊），传 null 回退到纯渐变玻璃。 */
    public void setBackdrop(Bitmap bitmap) {
        Bitmap old = backdrop;
        backdrop = bitmap;
        if (old != null && old != bitmap && !old.isRecycled()) {
            old.recycle();
        }
        invalidate();
    }

    public int getSelectedIndex() {
        return selected;
    }

    public void select(int index, boolean animate) {
        if (index < 0 || index >= TAB_COUNT) {
            return;
        }
        boolean changed = index != selected;
        selected = index;
        applyColors(true);
        animateIndicatorTo(centerOf(index), animate);
        if (changed && listener != null) {
            listener.onTabSelected(index);
        }
    }

    private void applyColors(boolean animate) {
        for (int i = 0; i < TAB_COUNT; i++) {
            int color = i == selected ? Miui.ACCENT : Miui.TEXT_SECONDARY;
            iconViews[i].setColorFilter(color);
            labelViews[i].setTextColor(color);
            labelViews[i].setTypeface(android.graphics.Typeface.create(
                    "sans-serif-medium",
                    i == selected ? android.graphics.Typeface.BOLD : android.graphics.Typeface.NORMAL));
        }
    }

    private float centerOf(int index) {
        int width = getWidth() - getPaddingLeft() - getPaddingRight();
        if (width <= 0) {
            return -1f;
        }
        float itemWidth = width / (float) TAB_COUNT;
        return getPaddingLeft() + itemWidth * index + itemWidth / 2f;
    }

    private void animateIndicatorTo(float target, boolean animate) {
        if (target < 0) {
            indicatorCenter = target;
            invalidate();
            return;
        }
        if (indicatorCenter < 0 || !animate) {
            indicatorCenter = target;
            invalidate();
            return;
        }
        if (indicatorAnimator != null) {
            indicatorAnimator.cancel();
        }
        indicatorAnimator = ValueAnimator.ofFloat(indicatorCenter, target);
        indicatorAnimator.setDuration(320);
        indicatorAnimator.setInterpolator(new DecelerateInterpolator(1.6f));
        indicatorAnimator.addUpdateListener(a -> {
            indicatorCenter = (float) a.getAnimatedValue();
            invalidate();
        });
        indicatorAnimator.start();
    }

    @Override
    protected void onSizeChanged(int w, int h, int oldw, int oldh) {
        super.onSizeChanged(w, h, oldw, oldh);
        float target = centerOf(selected);
        if (target >= 0) {
            indicatorCenter = target;
        }
    }

    @Override
    protected void onDetachedFromWindow() {
        super.onDetachedFromWindow();
        if (indicatorAnimator != null) {
            indicatorAnimator.cancel();
            indicatorAnimator = null;
        }
        if (backdrop != null && !backdrop.isRecycled()) {
            backdrop.recycle();
        }
        backdrop = null;
    }

    @Override
    protected void onDraw(Canvas canvas) {
        int w = getWidth();
        int h = getHeight();
        rect.set(0, 0, w, h);

        // 真实背景模糊（若已接入），裁剪成圆角后铺底
        if (backdrop != null && !backdrop.isRecycled()) {
            clipPath.reset();
            clipPath.addRoundRect(rect, radius, radius, Path.Direction.CW);
            canvas.save();
            canvas.clipPath(clipPath);
            canvas.drawBitmap(backdrop, null,
                    new RectF(0, 0, w, h), backdropPaint);
            canvas.restore();
            // 叠一层半透明白，保证前景文字与图标可读
            glassPaint.setShader(new LinearGradient(0, 0, 0, h,
                    new int[]{0xB8FFFFFF, 0x9EF7F9FC}, null, Shader.TileMode.CLAMP));
            canvas.drawRoundRect(rect, radius, radius, glassPaint);
            glassPaint.setShader(null);
        } else {
            // 磨砂玻璃主体：自上而下由更亮的白过渡到略透的白
            glassPaint.setShader(new LinearGradient(0, 0, 0, h,
                    new int[]{0xF2FFFFFF, 0xE8F7F9FC}, null, Shader.TileMode.CLAMP));
            canvas.drawRoundRect(rect, radius, radius, glassPaint);
            glassPaint.setShader(null);
        }

        // 顶部内高光
        highlightPaint.setStyle(Paint.Style.STROKE);
        highlightPaint.setStrokeWidth(Miui.dp(getContext(), 1));
        highlightPaint.setColor(0xCCFFFFFF);
        float inset = Miui.dp(getContext(), 1);
        rect.set(inset, inset, w - inset, h - inset);
        canvas.drawRoundRect(rect, radius, radius, highlightPaint);

        // 细边框
        borderPaint.setStyle(Paint.Style.STROKE);
        borderPaint.setStrokeWidth(Miui.dp(getContext(), 1));
        borderPaint.setColor(0x14000000);
        rect.set(0.5f, 0.5f, w - 0.5f, h - 0.5f);
        canvas.drawRoundRect(rect, radius, radius, borderPaint);

        // 选中胶囊指示器（位于图标下方，故先于子 View 绘制）
        if (indicatorCenter >= 0) {
            float itemWidth = (w - getPaddingLeft() - getPaddingRight()) / (float) TAB_COUNT;
            float pillWidth = Math.min(itemWidth, Miui.dp(getContext(), 52));
            View item = getChildAt(selected);
            ImageView icon = iconViews[selected];
            float padding = Miui.dp(getContext(), 3);
            float pillHeight = icon.getHeight() + 2 * padding;
            float top = item.getTop() + icon.getTop() - padding;
            RectF pill = new RectF(indicatorCenter - pillWidth / 2f, top,
                    indicatorCenter + pillWidth / 2f, top + pillHeight);
            indicatorPaint.setStyle(Paint.Style.FILL);
            indicatorPaint.setColor(0x263482FF);
            canvas.drawRoundRect(pill, pillHeight / 2f, pillHeight / 2f, indicatorPaint);
        }
    }
}
