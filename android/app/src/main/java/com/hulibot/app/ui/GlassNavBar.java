package com.hulibot.app.ui;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorMatrix;
import android.graphics.ColorMatrixColorFilter;
import android.graphics.LinearGradient;
import android.graphics.Outline;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.os.Build;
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
 * 选中项在图标后绘制一枚会滑动回弹的圆角方块。
 *
 * 默认使用确定性的半透明渐变玻璃，观感稳定且不随页面变化；设置中开启
 * 「液态玻璃导航栏」后，改为实时截取导航栏背后的内容并做 GPU/降采样模糊。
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
    private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint highlightPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint indicatorPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint backdropPaint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
    private final Paint liquidPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rect = new RectF();
    private final Rect backdropSrc = new Rect();
    private final Rect backdropDst = new Rect();
    private final Path clipPath = new Path();
    private final float radius;

    private Bitmap backdrop;
    private Object backdropNode;
    private boolean liquidGlass;
    private boolean backdropDark;

    private final ImageView[] iconViews = new ImageView[TAB_COUNT];
    private final TextView[] labelViews = new TextView[TAB_COUNT];

    private int selected = 0;
    private float indicatorCenter = -1f;
    private ValueAnimator indicatorAnimator;
    private ValueAnimator liquidAnimator;
    private float liquidPhase;
    private OnTabSelectedListener listener;

    public GlassNavBar(Context context) {
        super(context);
        setWillNotDraw(false);
        setOrientation(HORIZONTAL);
        setGravity(Gravity.CENTER_VERTICAL);
        radius = Miui.dp(context, 26);
        ColorMatrix saturation = new ColorMatrix();
        saturation.setSaturation(1.62f);
        backdropPaint.setColorFilter(new ColorMatrixColorFilter(saturation));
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

    /** 设置导航栏背后的内容快照；传入 null 回退到确定性渐变玻璃。 */
    public void setBackdrop(Bitmap bitmap) {
        Bitmap old = backdrop;
        backdrop = bitmap;
        backdropDark = isDark(bitmap);
        rebuildBackdropNode();
        if (old != null && old != bitmap && !old.isRecycled()) {
            old.recycle();
        }
        applyColors();
        invalidate();
    }

    /** 采样背景亮度，深色页面用浅色文字，避免磨砂玻璃上的深灰字看不清。 */
    private static boolean isDark(Bitmap bitmap) {
        if (bitmap == null || bitmap.isRecycled()) {
            return false;
        }
        try {
            int w = bitmap.getWidth();
            int h = bitmap.getHeight();
            if (w <= 0 || h <= 0) {
                return false;
            }
            long sum = 0;
            int count = 0;
            for (int gy = 0; gy < 4; gy++) {
                for (int gx = 0; gx < 4; gx++) {
                    int x = Math.min(w - 1, (w - 1) * gx / 3);
                    int y = Math.min(h - 1, (h - 1) * gy / 3);
                    int color = bitmap.getPixel(x, y);
                    if (Color.alpha(color) < 32) {
                        continue;
                    }
                    sum += (Color.red(color) * 30 + Color.green(color) * 59
                            + Color.blue(color) * 11) / 100;
                    count++;
                }
            }
            return count > 0 && sum / count < 110;
        } catch (Throwable t) {
            return false;
        }
    }

    /** 开启后使用实时背景模糊（液态玻璃）；关闭时保持原来的柔光渐变玻璃。 */
    public void setLiquidGlassEnabled(boolean enabled) {
        liquidGlass = enabled;
        if (enabled) {
            rebuildBackdropNode();
            startLiquidAnimator();
        } else {
            discardBackdropNode();
            stopLiquidAnimator();
        }
        invalidate();
    }

    private void startLiquidAnimator() {
        if (liquidAnimator != null) {
            return;
        }
        liquidAnimator = ValueAnimator.ofFloat(0f, 1f);
        liquidAnimator.setDuration(5200L);
        liquidAnimator.setRepeatCount(ValueAnimator.INFINITE);
        liquidAnimator.setInterpolator(new android.view.animation.LinearInterpolator());
        liquidAnimator.addUpdateListener(animation -> {
            liquidPhase = (float) animation.getAnimatedValue();
            invalidate();
        });
        liquidAnimator.start();
    }

    private void stopLiquidAnimator() {
        if (liquidAnimator != null) {
            liquidAnimator.cancel();
            liquidAnimator = null;
        }
        liquidPhase = 0f;
    }

    public boolean isLiquidGlassEnabled() {
        return liquidGlass;
    }

    private void discardBackdropNode() {
        if (backdropNode != null) {
            BackdropNode.discard(backdropNode);
            backdropNode = null;
        }
    }

    private void rebuildBackdropNode() {
        discardBackdropNode();
        int w = getWidth();
        int h = getHeight();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S || backdrop == null || w <= 0 || h <= 0) {
            return;
        }
        backdropNode = BackdropNode.create(backdrop, w, h, backdropPaint,
                Miui.dp(getContext(), 26));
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
        boolean dark = liquidGlass && backdropDark;
        int accent = dark ? 0xFF9CC7FF : Miui.ACCENT;
        int normal = dark ? 0xFFE6EDF7 : Miui.TEXT_SECONDARY;
        for (int i = 0; i < TAB_COUNT; i++) {
            int color = i == selected ? accent : normal;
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
        rebuildBackdropNode();
    }

    @Override
    protected void onDetachedFromWindow() {
        super.onDetachedFromWindow();
        if (indicatorAnimator != null) {
            indicatorAnimator.cancel();
            indicatorAnimator = null;
        }
        stopLiquidAnimator();
        discardBackdropNode();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        int w = getWidth();
        int h = getHeight();
        rect.set(0, 0, w, h);

        boolean drewBackdrop = false;
        if (liquidGlass && backdrop != null) {
            canvas.save();
            clipPath.reset();
            clipPath.addRoundRect(rect, radius, radius, Path.Direction.CW);
            canvas.clipPath(clipPath);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && backdropNode != null) {
                BackdropNode.draw(backdropNode, canvas);
                drewBackdrop = true;
            } else {
                backdropSrc.set(0, 0, backdrop.getWidth(), backdrop.getHeight());
                backdropDst.set(0, 0, w, h);
                canvas.drawBitmap(backdrop, backdropSrc, backdropDst, backdropPaint);
                drewBackdrop = true;
            }
            canvas.restore();
        }

        // 液态玻璃：只铺一层很淡的染色，让背后的实时模糊透出来；
        // 普通模式继续使用接近不透明的柔光渐变，保证前景可读。
        if (drewBackdrop) {
            // 在模糊背景上再压一层很薄的染色：浅色背景提亮通透感，
            // 深色背景压暗并保留纹理，同时保证前景文字可读。
            glassPaint.setShader(null);
            glassPaint.setStyle(Paint.Style.FILL);
            glassPaint.setColor(backdropDark ? 0x4A000000 : 0x3DFFFFFF);
            canvas.drawRoundRect(rect, radius, radius, glassPaint);
            glassPaint.setShader(new LinearGradient(0, 0, 0, h,
                    backdropDark
                            ? new int[]{0x1FFFFFFF, 0x12EAF2FF}
                            : new int[]{0x2EFFFFFF, 0x12EAF2FF},
                    null, Shader.TileMode.CLAMP));
        } else if (liquidGlass) {
            // 截图不可用时仍保留一点透光，让页面内容能隐约透出来。
            glassPaint.setShader(new LinearGradient(0, 0, w, h,
                    new int[]{0xE6EDF3FF, 0xE2F1F8F2, 0xE6EDF3FF}, null,
                    Shader.TileMode.CLAMP));
        } else {
            glassPaint.setShader(new LinearGradient(0, 0, 0, h,
                    new int[]{0xF7FFFFFF, 0xF0F4F6F9}, null, Shader.TileMode.CLAMP));
        }
        canvas.drawRoundRect(rect, radius, radius, glassPaint);
        glassPaint.setShader(null);

        // 液态玻璃的流动高光：即使导航栏下方是纯色背景也能看到明显折射。
        if (liquidGlass) {
            float band = Math.max(w * 0.34f, Miui.dp(getContext(), 68));
            float center = -band + (w + band * 2f) * liquidPhase;
            liquidPaint.setShader(new LinearGradient(center - band, 0, center + band, h,
                    new int[]{0x00FFFFFF, 0x8CFFFFFF, 0x00FFFFFF},
                    new float[]{0f, 0.5f, 1f}, Shader.TileMode.CLAMP));
            canvas.drawRoundRect(rect, radius, radius, liquidPaint);

            // 反向的第二道折射光，让液体更“流动”。
            float center2 = w - (w + band * 2f) * liquidPhase;
            liquidPaint.setShader(new LinearGradient(center2 - band, 0, center2 + band, h,
                    new int[]{0x00E6F4FF, 0x45E4F3FF, 0x00E6F4FF},
                    new float[]{0f, 0.5f, 1f}, Shader.TileMode.CLAMP));
            canvas.drawRoundRect(rect, radius, radius, liquidPaint);

            // 左右边缘的色散（青色 / 品红），模拟玻璃折射。
            float fringe = Miui.dp(getContext(), 46);
            liquidPaint.setShader(new LinearGradient(0, 0, fringe, 0,
                    new int[]{0x3837C9FF, 0x00000000}, null, Shader.TileMode.CLAMP));
            canvas.drawRoundRect(rect, radius, radius, liquidPaint);
            liquidPaint.setShader(new LinearGradient(w - fringe, 0, w, 0,
                    new int[]{0x00000000, 0x2CE86BFF}, null, Shader.TileMode.CLAMP));
            canvas.drawRoundRect(rect, radius, radius, liquidPaint);
            liquidPaint.setShader(null);

            // 顶部一层柔光，强化玻璃厚度感。
            glassPaint.setShader(new LinearGradient(0, 0, 0, h * 0.55f,
                    new int[]{0x40FFFFFF, 0x00FFFFFF}, null, Shader.TileMode.CLAMP));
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

        // 选中指示块：紧凑圆角方块，贴合图标，避免大胶囊横跨整个分栏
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
            indicatorPaint.setColor(drewBackdrop && backdropDark
                    ? 0x3DFFFFFF : 0x1F3482FF);
            canvas.drawRoundRect(block, corner, corner, indicatorPaint);
        }
    }

    /**
     * 把 RenderNode / RenderEffect 隔离在独立类里，避免 minSdk 26 的旧设备在类校验阶段
     * 解析 Android 12+ 才有的类型。
     */
    private static final class BackdropNode {
        static Object create(Bitmap bitmap, int width, int height, Paint paint, float blur) {
            android.graphics.RenderNode node = new android.graphics.RenderNode("hulibot-nav-backdrop");
            node.setPosition(0, 0, width, height);
            android.graphics.RecordingCanvas canvas = node.beginRecording(width, height);
            Rect src = new Rect(0, 0, bitmap.getWidth(), bitmap.getHeight());
            Rect dst = new Rect(0, 0, width, height);
            canvas.drawBitmap(bitmap, src, dst, paint);
            node.endRecording();
            node.setRenderEffect(android.graphics.RenderEffect.createBlurEffect(
                    blur, blur, Shader.TileMode.CLAMP));
            return node;
        }

        static void draw(Object node, Canvas canvas) {
            canvas.drawRenderNode((android.graphics.RenderNode) node);
        }

        static void discard(Object node) {
            ((android.graphics.RenderNode) node).discardDisplayList();
        }
    }
}
