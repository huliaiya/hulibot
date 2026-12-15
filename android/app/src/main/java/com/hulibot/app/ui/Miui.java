package com.hulibot.app.ui;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.hulibot.app.R;

/**
 * HyperOS（MIUI）风格界面基础件。
 *
 * 设计语言参考 Xiaomi HyperOS：柔光玻璃（soft-light glass）、大圆角卡片、
 * 分组列表、系统字体 MiSans。全部用原生 View 实现，不引入额外依赖。
 *
 * 字体：所有文字统一使用内置 MiSans（{@code res/font/misans_*}），避免落到设备
 * 自带的中文注音字体（部分定制 ROM 的 CJK 字体在每个字上渲染拼音 ruby）。
 */
public final class Miui {

    // HyperOS 品牌蓝与中性色
    public static final int ACCENT = 0xFF3482FF;
    public static final int ACCENT_LIGHT = 0xFFEAF2FF;
    public static final int BACKGROUND = 0xFFF1F2F4;
    public static final int SURFACE = 0xFFFFFFFF;
    public static final int SURFACE_ALT = 0xFFF7F8FA;
    public static final int TEXT_PRIMARY = 0xFF1A1A1A;
    public static final int TEXT_SECONDARY = 0xFF8C8C8C;
    public static final int TEXT_TERTIARY = 0xFFB6B6B6;
    public static final int DIVIDER = 0x1F000000;
    // 毛玻璃表面：半透明白 + 细高光描边，叠在 GlassBackdrop 上呈现磨砂质感。
    public static final int GLASS_TOP = 0xE8FFFFFF;
    public static final int GLASS_BOTTOM = 0xB8FFFFFF;
    public static final int GLASS_STROKE = 0x7AFFFFFF;
    public static final int TERMINAL_BG = 0xFF17181C;
    public static final int TERMINAL_TEXT = 0xFFD6E2EA;
    public static final int SUCCESS = 0xFF00A24A;
    public static final int SUCCESS_LIGHT = 0xFFE8F7EE;
    public static final int DANGER = 0xFFF5222D;
    public static final int DANGER_LIGHT = 0xFFFDEBED;

    // 大圆角卡片，贴合 HyperOS 的圆润观感
    public static final float CARD_RADIUS = 22f;
    public static final float TILE_RADIUS = 12f;

    private Miui() {
    }

    public static int dp(Context context, float value) {
        return Math.round(value * context.getResources().getDisplayMetrics().density);
    }

    // ------------------------------------------------------------------
    // 字体：统一 MiSans
    // ------------------------------------------------------------------

    public static Typeface typeface(Context context, boolean bold) {
        try {
            return context.getResources().getFont(bold ? R.font.misans_bold : R.font.misans_regular);
        } catch (Throwable t) {
            return Typeface.create("sans-serif", bold ? Typeface.BOLD : Typeface.NORMAL);
        }
    }

    public static Typeface typefaceMedium(Context context) {
        try {
            return context.getResources().getFont(R.font.misans_medium);
        } catch (Throwable t) {
            return Typeface.create("sans-serif-medium", Typeface.NORMAL);
        }
    }

    /** 全局统一入口：设置字体并建立 TextView。 */
    public static TextView text(Context context, String value, float sizeSp, int color, boolean bold) {
        TextView view = new TextView(context);
        view.setText(value);
        view.setTextSize(sizeSp);
        view.setTextColor(color);
        view.setTypeface(typeface(context, bold));
        return view;
    }

    public static GradientDrawable rounded(int color, float radius) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(color);
        drawable.setCornerRadius(radius);
        return drawable;
    }

    /** 毛玻璃表面：上亮下暗的半透明白，加一圈极细的白色高光描边。 */
    public static GradientDrawable glassSurface(Context context, float radius) {
        return glassSurface(context, radius, GLASS_TOP, GLASS_BOTTOM);
    }

    public static GradientDrawable glassSurface(Context context, float radius, int top, int bottom) {
        GradientDrawable drawable = new GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM, new int[]{top, bottom});
        drawable.setCornerRadius(radius);
        drawable.setStroke(Math.max(1, dp(context, 1)), GLASS_STROKE);
        return drawable;
    }

    /** 蓝色主按钮的毛玻璃版本：保留蓝色识别度，同时透出背后底色。 */
    public static GradientDrawable glassAccent(Context context, float radius) {
        GradientDrawable drawable = new GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{0xF04F8CFF, 0xE02F6FE8});
        drawable.setCornerRadius(radius);
        drawable.setStroke(Math.max(1, dp(context, 1)), 0x66FFFFFF);
        return drawable;
    }

    public static RippleDrawable ripple(GradientDrawable content, int rippleColor, float radius) {
        return new RippleDrawable(ColorStateList.valueOf(rippleColor), content, rounded(Color.WHITE, radius));
    }

    public static RippleDrawable unboundedRipple(int rippleColor) {
        return new RippleDrawable(ColorStateList.valueOf(rippleColor), null, null);
    }

    public static TextView sectionTitle(Context context, String value) {
        TextView view = text(context, value, 13, TEXT_SECONDARY, false);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.topMargin = dp(context, 20);
        params.bottomMargin = dp(context, 8);
        params.leftMargin = dp(context, 4);
        view.setLayoutParams(params);
        return view;
    }

    public static LinearLayout card(Context context) {
        LinearLayout card = new LinearLayout(context);
        card.setOrientation(LinearLayout.VERTICAL);
        // 毛玻璃卡片：半透明白叠在全局柔光底图上，圆角处保留细高光描边。
        card.setBackground(glassSurface(context, dp(context, CARD_RADIUS)));
        // 卡片之间统一留出呼吸间距，避免多张卡片/操作行紧贴在一起。
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.bottomMargin = dp(context, 12);
        card.setLayoutParams(params);
        return card;
    }

    public static View divider(Context context) {
        View divider = new View(context);
        divider.setBackgroundColor(DIVIDER);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(context, 1));
        params.leftMargin = dp(context, 16);
        params.rightMargin = dp(context, 16);
        divider.setLayoutParams(params);
        return divider;
    }

    /**
     * 「标题 - 取值」形式的行，取值右对齐。数值统一使用 MiSans Medium，数字更清晰。
     */
    public static LinearLayout valueRow(Context context, String label, TextView value) {
        LinearLayout row = new LinearLayout(context);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(context, 18), dp(context, 15), dp(context, 18), dp(context, 15));

        TextView labelView = text(context, label, 15, TEXT_PRIMARY, false);
        row.addView(labelView);

        value.setTextSize(14);
        value.setTextColor(TEXT_SECONDARY);
        value.setTypeface(typefaceMedium(context));
        value.setGravity(Gravity.RIGHT | Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams valueParams = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        valueParams.leftMargin = dp(context, 12);
        row.addView(value, valueParams);
        return row;
    }

    /**
     * 带图标磁贴的分组列表行，可选副标题与右侧箭头。
     * 使用 {@link PressableLayout}：按下时整行轻微回弹，替代蓝色 ripple 覆盖。
     */
    public static LinearLayout actionRow(Context context, int iconRes, int iconColor,
                                         String title, String subtitle, boolean chevron,
                                         View.OnClickListener listener) {
        PressableLayout row = new PressableLayout(context);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(context, 18), dp(context, 14), dp(context, 18), dp(context, 14));

        if (iconRes != 0) {
            FrameLayout tile = new FrameLayout(context);
            tile.setBackground(rounded(iconColor, dp(context, TILE_RADIUS)));
            ImageView icon = new ImageView(context);
            icon.setImageResource(iconRes);
            icon.setColorFilter(Color.WHITE);
            tile.addView(icon, new FrameLayout.LayoutParams(
                    dp(context, 20), dp(context, 20), Gravity.CENTER));
            LinearLayout.LayoutParams tileParams = new LinearLayout.LayoutParams(
                    dp(context, 38), dp(context, 38));
            tileParams.rightMargin = dp(context, 14);
            row.addView(tile, tileParams);
        }

        LinearLayout column = new LinearLayout(context);
        column.setOrientation(LinearLayout.VERTICAL);
        TextView titleView = text(context, title, 16, TEXT_PRIMARY, false);
        column.addView(titleView);
        if (subtitle != null && !subtitle.isEmpty()) {
            TextView subtitleView = text(context, subtitle, 12, TEXT_SECONDARY, false);
            subtitleView.setPadding(0, dp(context, 3), 0, 0);
            column.addView(subtitleView);
        }
        row.addView(column, new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        if (chevron) {
            TextView arrow = new TextView(context);
            arrow.setText("›");
            arrow.setTextSize(22);
            arrow.setTextColor(TEXT_TERTIARY);
            arrow.setGravity(Gravity.CENTER);
            arrow.setTypeface(typeface(context, false));
            row.addView(arrow, new LinearLayout.LayoutParams(dp(context, 16), dp(context, 24)));
        }

        if (listener != null) {
            row.setClickable(true);
            row.setOnClickListener(listener);
        }
        return row;
    }

    /** 单行输入框，沿用卡片内浅灰底与大圆角。 */
    public static android.widget.EditText input(Context context, String hint) {
        android.widget.EditText input = new android.widget.EditText(context);
        input.setTextSize(14);
        input.setTextColor(TEXT_PRIMARY);
        input.setHintTextColor(TEXT_TERTIARY);
        input.setHint(hint);
        input.setSingleLine(true);
        input.setTypeface(typeface(context, false));
        input.setBackground(glassSurface(context, dp(context, TILE_RADIUS),
                0xD9FFFFFF, 0x99FFFFFF));
        input.setPadding(dp(context, 14), dp(context, 10), dp(context, 14), dp(context, 10));
        return input;
    }

    /**
     * 胶囊按钮：primary 为 MIUI 蓝底白字；次级按钮用浅灰蓝底 + 淡蓝描边，
     * 保证在白色卡片上也有清晰的按钮边界，不会看成普通文字。
     */
    public static TextView pillButton(Context context, String label, boolean primary,
                                      View.OnClickListener listener) {
        TextView button = text(context, label, 15, primary ? Color.WHITE : TEXT_PRIMARY, false);
        button.setTypeface(typefaceMedium(context));
        button.setGravity(Gravity.CENTER);
        button.setIncludeFontPadding(false);
        button.setSingleLine(true);
        button.setMinHeight(dp(context, 46));
        float radius = dp(context, 999);
        GradientDrawable background;
        if (primary) {
            background = glassAccent(context, radius);
        } else {
            background = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                    new int[]{0xFFF7F9FC, 0xFFE9EEF5});
            background.setCornerRadius(radius);
            background.setStroke(Math.max(1, dp(context, 1)), 0x243482FF);
        }
        button.setBackground(ripple(background, primary ? 0x40FFFFFF : 0x1F3482FF, radius));
        button.setPadding(dp(context, 16), dp(context, 11), dp(context, 16), dp(context, 11));
        button.setOnClickListener(listener);
        return button;
    }
}
