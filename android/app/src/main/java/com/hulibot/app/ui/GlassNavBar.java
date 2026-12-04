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
 * HyperOS 风格底部导航栏：柔光玻璃浮层 + 顶部高光 + 浮起阴影，
 * 选中项在图标后绘制一枚会滑动回弹的胶囊。
 *
 * 刻意不依赖对页面内容做截图模糊：内容多为白色卡片，模糊后会在玻璃内形成
 * 明显的白色色带。这里改用确定性的半透明渐变玻璃，观感稳定且不随页面变化。
 */
public class GlassNavBar extends LinearLayout {

    public interface OnTabSelectedListener {
        void onTabSelected(int index);
    }

    private static final int TAB_COUNT = 3;
    private static final String[] LABELS = {"主页", "WebUI", "设置"};
    private static final int[] ICONS = {
            com.hulibot.app.R.drawable.ic_tab_home,
            com.hulibot.app.R.drawable.ic_tab_chat,
            com.hulibot.app.R.drawable.ic_tab_settings
    };

    private final Paint glassPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint highlightPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint indicatorPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rect = new RectF();
    private final float radius;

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
        radius = Miui.dp(context, 28);
        setPadding(Miui.dp(context, 8), Miui.dp(context, 8), Miui.dp(context, 8), Miui.dp(context, 8));
        setElevation(Miui.dp(context, 16));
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
            item.setPadding(0, Miui.dp(getContext(), 6), 0, Miui.dp(getContext(), 6));

            ImageView icon = new ImageView(getContext());
            icon.setImageResource(ICONS[i]);
            icon.setColorFilter(Miui.TEXT_SECONDARY);
            item.addView(icon, new LinearLayout.LayoutParams(
                    Miui.dp(getContext(), 24), Miui.dp(getContext(), 24)));

            TextView label = Miui.text(getContext(), LABELS[i], 11, Miui.TEXT_SECONDARY, false);
            label.setSingleLine(true);
            label.setEllipsize(TextUtils.TruncateAt.END);
            label.setGravity(Gravity.CENTER);
            LinearLayout.LayoutParams labelParams = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            labelParams.topMargin = Miui.dp(getContext(), 3);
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

    /** 兼容旧接口：不再使用内容截图作为背景，忽略传入值。 */
    public void setBackdrop(android.graphics.Bitmap bitmap) {
        // no-op：背景改为确定性渐变玻璃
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
        for (int i = 0; i < TAB_COUNT; i++) {
            int color = i == selected ? Miui.ACCENT : Miui.TEXT_SECONDARY;
            iconViews[i].setColorFilter(color);
            labelViews[i].setTextColor(color);
            labelViews[i].setTypeface(i == selected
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

        // 柔光玻璃主体：自上而下由略亮的白过渡到略透的白，保证前景可读。
        glassPaint.setShader(new LinearGradient(0, 0, 0, h,
                new int[]{0xF7FFFFFF, 0xF0F4F6F9}, null, Shader.TileMode.CLAMP));
        canvas.drawRoundRect(rect, radius, radius, glassPaint);
        glassPaint.setShader(null);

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

        // 选中胶囊：仅包裹图标，按图标实际位置确定，避免错位
        if (indicatorCenter >= 0 && getChildCount() > selected) {
            View item = getChildAt(selected);
            ImageView icon = iconViews[selected];
            float iconCenterY = item.getTop() + icon.getTop() + icon.getHeight() / 2f;
            float pillW = Miui.dp(getContext(), 56);
            float pillH = Math.max(Miui.dp(getContext(), 34), icon.getHeight() + Miui.dp(getContext(), 12));
            RectF pill = new RectF(indicatorCenter - pillW / 2f, iconCenterY - pillH / 2f,
                    indicatorCenter + pillW / 2f, iconCenterY + pillH / 2f);
            indicatorPaint.setStyle(Paint.Style.FILL);
            indicatorPaint.setColor(0x1F3482FF);
            canvas.drawRoundRect(pill, pillH / 2f, pillH / 2f, indicatorPaint);
        }
    }
}
