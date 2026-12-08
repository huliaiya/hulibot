package com.hulibot.app.ui;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Outline;
import android.graphics.Paint;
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
 * HyperOS 风格底部导航栏：半透明磨砂浮层 + 顶部柔光 + 细描边，
 * 选中项在图标后绘制一枚会滑动回弹的圆角方块。
 *
 * 外观完全由当前页面的深浅色决定（{@link #setDarkSurface(boolean)}）。
 * 不截取页面像素、不做流动光带，避免切换页面时出现深浅色错乱、
 * 横向白色条纹和彩色折射残影。
 */
public class GlassNavBar extends LinearLayout {

    public interface OnTabSelectedListener {
        void onTabSelected(int index);
    }

    private static final int TAB_COUNT = 4;
    private static final String[] LABELS = {"主页", "WebUI", "终端", "设置"};
    private static final int[] ICONS = {
            com.hulibot.app.R.drawable.ic_tab_home,
            com.hulibot.app.R.drawable.ic_tab_chat,
            com.hulibot.app.R.drawable.ic_tab_terminal,
            com.hulibot.app.R.drawable.ic_tab_settings
    };

    private final Paint glassPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint strokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint sheenPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint indicatorPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rect = new RectF();
    private final float radius;

    private boolean darkSurface;
    private final ImageView[] iconViews = new ImageView[TAB_COUNT];
    private final TextView[] labelViews = new TextView[TAB_COUNT];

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
                    LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            labelParams.topMargin = Miui.dp(getContext(), 8);
            item.addView(label, labelParams);

            final int index = i;
            item.setOnClickListener(v -> select(index, true));
            addView(item, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

            iconViews[i] = icon;
            labelViews[i] = label;
        }
        applyColors();
    }

    public void setOnTabSelectedListener(OnTabSelectedListener listener) {
        this.listener = listener;
    }

    /** 终端等深色页面使用深色玻璃 + 浅色文字，其余页面使用浅色玻璃。 */
    public void setDarkSurface(boolean dark) {
        if (darkSurface == dark) {
            return;
        }
        darkSurface = dark;
        applyColors();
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
        applyColors();
        animateIndicatorTo(centerOf(index), animate);
        if (changed && listener != null) {
            listener.onTabSelected(index);
        }
    }

    private void applyColors() {
        int accent = darkSurface ? 0xFFB9D4FF : Miui.ACCENT;
        int normal = darkSurface ? 0xFFC2CCDA : Miui.TEXT_SECONDARY;
        for (int i = 0; i < TAB_COUNT; i++) {
            boolean active = i == selected;
            iconViews[i].setColorFilter(active ? accent : normal);
            labelViews[i].setTextColor(active ? (darkSurface ? 0xFFFFFFFF : Miui.ACCENT) : normal);
            labelViews[i].setTypeface(active
                    ? Miui.typefaceMedium(getContext())
                    : Miui.typeface(getContext(), false));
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
        indicatorAnimator.setDuration(300);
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
    }

    @Override
    protected void onDraw(Canvas canvas) {
        int w = getWidth();
        int h = getHeight();
        rect.set(0, 0, w, h);

        // 磨砂底色：接近不透明的渐变，页面内容只透出很淡的一层，保证任何背景下都可读。
        glassPaint.setShader(new LinearGradient(0, 0, 0, h,
                darkSurface
                        ? new int[]{0xF21D222A, 0xE2151920}
                        : new int[]{0xF2FFFFFF, 0xE4F2F5FA},
                null, Shader.TileMode.CLAMP));
        canvas.drawRoundRect(rect, radius, radius, glassPaint);
        glassPaint.setShader(null);

        // 顶部柔光，模拟玻璃厚度。
        sheenPaint.setShader(new LinearGradient(0, 0, 0, h * 0.62f,
                darkSurface
                        ? new int[]{0x1FFFFFFF, 0x00FFFFFF}
                        : new int[]{0x40FFFFFF, 0x00FFFFFF},
                null, Shader.TileMode.CLAMP));
        canvas.drawRoundRect(rect, radius, radius, sheenPaint);
        sheenPaint.setShader(null);

        // 细描边：浅色页用深色描边，深色页用浅色描边，保证浮层边界清楚。
        strokePaint.setStyle(Paint.Style.STROKE);
        strokePaint.setStrokeWidth(Miui.dp(getContext(), 1));
        strokePaint.setColor(darkSurface ? 0x2EFFFFFF : 0x1F000000);
        float inset = Miui.dp(getContext(), 0.5f);
        rect.set(inset, inset, w - inset, h - inset);
        canvas.drawRoundRect(rect, radius, radius, strokePaint);
        rect.set(0, 0, w, h);

        // 选中指示块：紧凑圆角方块，贴合图标。
        if (indicatorCenter >= 0 && getChildCount() > selected) {
            View item = getChildAt(selected);
            ImageView icon = iconViews[selected];
            float iconCenterY = item.getTop() + icon.getTop() + icon.getHeight() / 2f;
            float blockW = Miui.dp(getContext(), 34);
            float blockH = blockW;
            float corner = Miui.dp(getContext(), 11);
            RectF block = new RectF(indicatorCenter - blockW / 2f, iconCenterY - blockH / 2f,
                    indicatorCenter + blockW / 2f, iconCenterY + blockH / 2f);
            indicatorPaint.setStyle(Paint.Style.FILL);
            indicatorPaint.setColor(darkSurface ? 0x33FFFFFF : 0x263482FF);
            canvas.drawRoundRect(block, corner, corner, indicatorPaint);
        }
    }
}
