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

/**
 * MIUI 风格界面基础件：圆角卡片、分组列表、胶囊按钮、状态胶囊、图标磁贴。
 * 全部用原生 View 实现，不引入额外依赖。
 */
public final class Miui {

    public static final int ACCENT = 0xFF3482FF;
    public static final int ACCENT_LIGHT = 0xFFEAF2FF;
    public static final int BACKGROUND = 0xFFF6F6F6;
    public static final int SURFACE = 0xFFFFFFFF;
    public static final int TEXT_PRIMARY = 0xFF1A1A1A;
    public static final int TEXT_SECONDARY = 0xFF8C8C8C;
    public static final int TEXT_TERTIARY = 0xFFB6B6B6;
    public static final int DIVIDER = 0xFFEDEDED;
    public static final int TERMINAL_BG = 0xFF17181C;
    public static final int TERMINAL_TEXT = 0xFFD6E2EA;
    public static final int SUCCESS = 0xFF00A24A;
    public static final int SUCCESS_LIGHT = 0xFFE8F7EE;
    public static final int DANGER = 0xFFF5222D;
    public static final int DANGER_LIGHT = 0xFFFDEBED;

    public static final float CARD_RADIUS = 18f;
    public static final float TILE_RADIUS = 10f;

    private Miui() {
    }

    public static int dp(Context context, float value) {
        return Math.round(value * context.getResources().getDisplayMetrics().density);
    }

    public static GradientDrawable rounded(int color, float radius) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(color);
        drawable.setCornerRadius(radius);
        return drawable;
    }

    public static RippleDrawable ripple(GradientDrawable content, int rippleColor, float radius) {
        return new RippleDrawable(ColorStateList.valueOf(rippleColor), content, rounded(Color.WHITE, radius));
    }

    public static RippleDrawable unboundedRipple(int rippleColor) {
        return new RippleDrawable(ColorStateList.valueOf(rippleColor), null, null);
    }

    public static TextView text(Context context, String value, float sizeSp, int color, boolean bold) {
        TextView view = new TextView(context);
        view.setText(value);
        view.setTextSize(sizeSp);
        view.setTextColor(color);
        view.setTypeface(Typeface.create(bold ? "sans-serif" : "sans-serif-medium",
                bold ? Typeface.BOLD : Typeface.NORMAL));
        return view;
    }

    public static TextView sectionTitle(Context context, String value) {
        TextView view = text(context, value, 13, TEXT_SECONDARY, false);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.topMargin = dp(context, 18);
        params.bottomMargin = dp(context, 8);
        view.setLayoutParams(params);
        return view;
    }

    public static LinearLayout card(Context context) {
        LinearLayout card = new LinearLayout(context);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setBackground(rounded(SURFACE, dp(context, CARD_RADIUS)));
        card.setClipToOutline(true);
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
     * 「标题 - 取值」形式的行，取值右对齐。
     */
    public static LinearLayout valueRow(Context context, String label, TextView value) {
        LinearLayout row = new LinearLayout(context);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(context, 16), dp(context, 13), dp(context, 16), dp(context, 13));

        TextView labelView = text(context, label, 15, TEXT_PRIMARY, false);
        row.addView(labelView);

        value.setTextSize(14);
        value.setTextColor(TEXT_SECONDARY);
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
        row.setPadding(dp(context, 16), dp(context, 12), dp(context, 16), dp(context, 12));

        if (iconRes != 0) {
            FrameLayout tile = new FrameLayout(context);
            tile.setBackground(rounded(iconColor, dp(context, TILE_RADIUS)));
            ImageView icon = new ImageView(context);
            icon.setImageResource(iconRes);
            icon.setColorFilter(Color.WHITE);
            tile.addView(icon, new FrameLayout.LayoutParams(
                    dp(context, 20), dp(context, 20), Gravity.CENTER));
            LinearLayout.LayoutParams tileParams = new LinearLayout.LayoutParams(
                    dp(context, 36), dp(context, 36));
            tileParams.rightMargin = dp(context, 12);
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
            row.addView(arrow, new LinearLayout.LayoutParams(dp(context, 16), dp(context, 24)));
        }

        if (listener != null) {
            row.setClickable(true);
            row.setOnClickListener(listener);
        }
        return row;
    }

    /**
     * 胶囊按钮：primary 为 MIUI 蓝底白字，次级为浅灰底深字。
     */
    public static TextView pillButton(Context context, String label, boolean primary,
                                      View.OnClickListener listener) {
        TextView button = text(context, label, 16, primary ? Color.WHITE : TEXT_PRIMARY, false);
        button.setGravity(Gravity.CENTER);
        float radius = dp(context, 999);
        GradientDrawable background = rounded(primary ? ACCENT : 0xFFF0F0F0, radius);
        button.setBackground(ripple(background, primary ? 0x40FFFFFF : 0x1F000000, radius));
        button.setPadding(dp(context, 16), dp(context, 12), dp(context, 16), dp(context, 12));
        button.setOnClickListener(listener);
        return button;
    }
}
