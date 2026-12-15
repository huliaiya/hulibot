package com.hulibot.app.panel;

import android.content.Context;
import android.graphics.Typeface;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.hulibot.app.ui.Miui;
import com.hulibot.app.ui.MiuiSwitch;

/**
 * 面板页面共用的卡片与行构造器。
 *
 * 全部基于 {@link Miui} 的既有组件，保证新增页面和原有四个分段视觉一致。
 */
public final class PanelUi {

    private PanelUi() {
    }

    public static LinearLayout card(Context context) {
        return Miui.card(context);
    }

    public static TextView sectionTitle(Context context, String value) {
        return Miui.sectionTitle(context, value);
    }

    public static View divider(Context context) {
        return Miui.divider(context);
    }

    public static LinearLayout valueRow(Context context, String label, String value) {
        return valueRow(context, label, value, Miui.TEXT_SECONDARY);
    }

    public static LinearLayout valueRow(Context context, String label, String value, int color) {
        String text = value == null || value.isEmpty() ? "—" : value;
        return Miui.valueRow(context, label, Miui.text(context, text, 14, color, false));
    }

    public static LinearLayout actionRow(Context context, String title, String subtitle,
                                         View.OnClickListener listener) {
        return Miui.actionRow(context, 0, Miui.ACCENT, title, subtitle, true, listener);
    }

    /** 不带箭头的可点击行，用于「执行一次」类操作。 */
    public static LinearLayout tapRow(Context context, String title, String subtitle,
                                      View.OnClickListener listener) {
        return Miui.actionRow(context, 0, Miui.ACCENT, title, subtitle, false, listener);
    }

    /**
     * 标题 + 开关行。enabled 为 false 时置灰且不可点。
     */
    public static LinearLayout switchRow(Context context, String label, boolean checked,
                                         boolean enabled,
                                         MiuiSwitch.OnCheckedChangeListener listener) {
        LinearLayout row = new LinearLayout(context);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(Miui.dp(context, 18), Miui.dp(context, 14),
                Miui.dp(context, 18), Miui.dp(context, 14));
        row.addView(Miui.text(context, label, 15, Miui.TEXT_PRIMARY, false),
                new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        MiuiSwitch toggle = new MiuiSwitch(context);
        toggle.setChecked(checked, false);
        toggle.setEnabled(enabled);
        if (!enabled) {
            toggle.setAlpha(0.4f);
        }
        toggle.setOnCheckedChangeListener(listener);
        row.addView(toggle);
        return row;
    }

    /** 多行说明文字行。 */
    public static TextView noteRow(Context context, String value) {
        TextView view = Miui.text(context, value, 13, Miui.TEXT_SECONDARY, false);
        view.setPadding(Miui.dp(context, 18), Miui.dp(context, 12),
                Miui.dp(context, 18), Miui.dp(context, 12));
        return view;
    }

    /** 等宽文本，用于日志与 JSON 预览。 */
    public static TextView mono(Context context, String value, float sizeSp) {
        TextView view = Miui.text(context, value, sizeSp, Miui.TEXT_PRIMARY, false);
        view.setTypeface(Typeface.MONOSPACE);
        view.setTextIsSelectable(true);
        return view;
    }

    public static EditText input(Context context, String hint) {
        return Miui.input(context, hint);
    }

    public static EditText multilineInput(Context context, String hint) {
        EditText input = Miui.input(context, hint);
        input.setSingleLine(false);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
        input.setGravity(Gravity.TOP | Gravity.START);
        input.setMinLines(4);
        return input;
    }

    public static TextView pillButton(Context context, String label, boolean primary,
                                       View.OnClickListener listener) {
        return Miui.pillButton(context, label, primary, listener);
    }

    /** 横向等分按钮行。 */
    public static LinearLayout buttonRow(Context context, TextView... buttons) {
        LinearLayout row = new LinearLayout(context);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(0, Miui.dp(context, 4), 0, 0);
        for (int i = 0; i < buttons.length; i++) {
            TextView button = buttons[i];
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                    0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            params.leftMargin = i == 0 ? 0 : Miui.dp(context, 5);
            params.rightMargin = i == buttons.length - 1 ? 0 : Miui.dp(context, 5);
            row.addView(button, params);
        }
        return row;
    }

    /** 状态徽标。 */
    public static TextView badge(Context context, String value, int color, int background) {
        TextView view = Miui.text(context, value, 12, color, false);
        view.setPadding(Miui.dp(context, 10), Miui.dp(context, 4),
                Miui.dp(context, 10), Miui.dp(context, 4));
        view.setBackground(Miui.rounded(background, Miui.dp(context, 999)));
        return view;
    }

    public static LinearLayout loadingCard(Context context, String message) {
        LinearLayout card = Miui.card(context);
        card.addView(noteRow(context, message));
        return card;
    }

    public static LinearLayout emptyCard(Context context, String message) {
        LinearLayout card = Miui.card(context);
        TextView view = Miui.text(context, message, 14, Miui.TEXT_SECONDARY, false);
        view.setGravity(Gravity.CENTER);
        view.setPadding(Miui.dp(context, 18), Miui.dp(context, 28),
                Miui.dp(context, 18), Miui.dp(context, 28));
        card.addView(view);
        return card;
    }

    public static LinearLayout errorCard(Context context, String message) {
        LinearLayout card = Miui.card(context);
        TextView view = Miui.text(context, message, 14, Miui.DANGER, false);
        view.setPadding(Miui.dp(context, 18), Miui.dp(context, 20),
                Miui.dp(context, 18), Miui.dp(context, 20));
        card.addView(view);
        return card;
    }

    /**
     * 卡片内的表单容器：给输入框统一的左右内边距与间距。
     */
    public static LinearLayout form(Context context) {
        LinearLayout form = new LinearLayout(context);
        form.setOrientation(LinearLayout.VERTICAL);
        form.setPadding(Miui.dp(context, 18), Miui.dp(context, 14),
                Miui.dp(context, 18), Miui.dp(context, 14));
        return form;
    }

    public static LinearLayout.LayoutParams topMargin(Context context, int dp) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.topMargin = Miui.dp(context, dp);
        return params;
    }

    /** 把一个 JSON 值转成可展示的文本，避免直接把 JSONObject 打印给用户。 */
    public static String describe(Object value) {
        if (value == null || org.json.JSONObject.NULL.equals(value)) {
            return "";
        }
        if (value instanceof org.json.JSONObject || value instanceof org.json.JSONArray) {
            return value.toString();
        }
        return String.valueOf(value);
    }

    /**
     * 写入 JSON 字段。org.json 的 JSONException 是受检异常，
     * 而界面回调都不允许抛异常，这里统一吞掉并返回是否成功。
     */
    public static boolean put(org.json.JSONObject target, String key, Object value) {
        if (target == null) {
            return false;
        }
        try {
            target.put(key, value);
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
