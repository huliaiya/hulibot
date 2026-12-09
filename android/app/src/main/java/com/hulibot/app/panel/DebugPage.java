package com.hulibot.app.panel;

import android.app.AlertDialog;
import android.content.Context;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;

import com.hulibot.app.PanelClient;
import com.hulibot.app.ui.Miui;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;

/**
 * 接口调试页。
 *
 * 用原生表单覆盖 WebUI 的 HTTP 调试能力：列出全部 OneBot Action 的 schema，
 * 选一个 Action、填参数、直接调用并展示返回。事件流调试依赖 WebSocket，
 * 这里提供入口跳到内置浏览器。
 */
public final class DebugPage implements PanelPage {

    private String adapterName = "";
    private String adapterToken = "";
    private String selectedAction = "";
    private String paramsText = "";
    private String resultText = "";
    private boolean resultIsError;

    private EditText paramsInput;
    private TextView resultView;

    @Override
    public String title() {
        return "接口调试";
    }

    @Override
    public Object load(PanelHost host) throws Exception {
        return PanelClient.debugSchemas(host.token());
    }

    @Override
    public void render(PanelHost host, LinearLayout body, Object payload) {
        JSONObject schemas = payload instanceof JSONObject ? (JSONObject) payload : new JSONObject();
        Context context = host.context();

        body.addView(PanelUi.sectionTitle(context, "调试会话"));
        LinearLayout session = PanelUi.card(context);
        session.addView(PanelUi.actionRow(context, "调试适配器",
                adapterName.isEmpty() ? "未创建，点击创建"
                        : adapterName + " · 令牌 " + mask(adapterToken),
                v -> createSession(host)));
        if (!adapterName.isEmpty()) {
            session.addView(PanelUi.divider(context));
            session.addView(PanelUi.tapRow(context, "关闭调试会话",
                    "销毁调试适配器并停止转发事件", v -> closeSession(host)));
        }
        session.addView(PanelUi.divider(context));
        session.addView(PanelUi.actionRow(context, "实时调试",
                "事件流调试需要 WebSocket，在内置浏览器中打开",
                v -> host.openWebPanel("/webui/debug/ws")));
        body.addView(session);

        body.addView(PanelUi.sectionTitle(context, "调用接口"));
        LinearLayout call = PanelUi.card(context);
        JSONObject schema = selectedAction.isEmpty() ? null : schemas.optJSONObject(selectedAction);
        call.addView(PanelUi.actionRow(context, "Action",
                selectedAction.isEmpty() ? "点击选择（共 " + schemas.length() + " 个）"
                        : selectedAction, v -> pickAction(host, schemas)));
        if (schema != null) {
            String description = PanelUi.describe(schema.opt("description"));
            if (!description.isEmpty()) {
                call.addView(PanelUi.divider(context));
                call.addView(PanelUi.noteRow(context, description));
            }
        }
        LinearLayout form = PanelUi.form(context);
        paramsInput = PanelUi.multilineInput(context, "参数 JSON，例如 {\"user_id\": 10001}");
        paramsInput.setText(paramsText);
        form.addView(paramsInput);
        final JSONObject currentSchema = schema;
        form.addView(PanelUi.buttonRow(context,
                PanelUi.pillButton(context, "填入示例", false, v -> {
                    if (currentSchema == null) {
                        host.toast("先选择一个 Action");
                        return;
                    }
                    String example = PanelUi.describe(currentSchema.opt("payloadExample"));
                    paramsInput.setText(example.isEmpty() ? "{}" : example);
                }),
                PanelUi.pillButton(context, "调用", true, v -> {
                    paramsText = paramsInput.getText().toString();
                    invoke(host);
                })), PanelUi.topMargin(context, 10));
        call.addView(form);
        body.addView(call);

        body.addView(PanelUi.sectionTitle(context, "返回结果"));
        LinearLayout result = PanelUi.card(context);
        resultView = PanelUi.mono(context, resultText.isEmpty() ? "尚未调用" : resultText, 12);
        resultView.setPadding(Miui.dp(context, 18), Miui.dp(context, 14),
                Miui.dp(context, 18), Miui.dp(context, 14));
        if (resultIsError) {
            resultView.setTextColor(Miui.DANGER);
        }
        result.addView(resultView);
        body.addView(result);
    }

    private void invoke(PanelHost host) {
        if (selectedAction.isEmpty()) {
            host.toast("先选择一个 Action");
            return;
        }
        String text = paramsText == null ? "" : paramsText.trim();
        final JSONObject params;
        try {
            params = text.isEmpty() ? new JSONObject() : new JSONObject(text);
        } catch (Exception e) {
            showResult("参数不是合法 JSON：" + e.getMessage(), true);
            return;
        }
        host.runInBackground(() -> {
            if (adapterName.isEmpty()) {
                JSONObject session = PanelClient.createDebugAdapter(host.token());
                adapterName = session.optString("adapterName", "");
                adapterToken = session.optString("token", "");
            }
            return PanelClient.debugCall(host.token(), adapterName, selectedAction, params);
        }, value -> showResult(PanelUi.describe(value), false),
                error -> showResult(error, true));
    }

    private void createSession(PanelHost host) {
        host.runInBackground(() -> PanelClient.createDebugAdapter(host.token()),
                session -> {
                    adapterName = session.optString("adapterName", "");
                    adapterToken = session.optString("token", "");
                    host.toast("调试适配器已就绪");
                    host.reload();
                },
                error -> host.showError("创建失败：" + error));
    }

    private void closeSession(PanelHost host) {
        final String name = adapterName;
        host.runInBackground(() -> {
            PanelClient.closeDebugAdapter(host.token(), name);
            return Boolean.TRUE;
        }, ok -> {
            adapterName = "";
            adapterToken = "";
            host.toast("调试会话已关闭");
            host.reload();
        }, error -> host.showError("关闭失败：" + error));
    }

    private void showResult(String text, boolean isError) {
        resultText = text;
        resultIsError = isError;
        if (resultView == null) {
            return;
        }
        resultView.setText(text);
        resultView.setTextColor(isError ? Miui.DANGER : Miui.TEXT_PRIMARY);
    }

    private static String mask(String token) {
        if (token == null || token.isEmpty()) {
            return "无";
        }
        if (token.length() <= 8) {
            return "****";
        }
        return token.substring(0, 4) + "…" + token.substring(token.length() - 4);
    }

    private interface OnAction {
        void accept(String action);
    }

    private void pickAction(PanelHost host, JSONObject schemas) {
        final Context context = host.context();
        final List<String> names = new ArrayList<>();
        Iterator<String> keys = schemas.keys();
        while (keys.hasNext()) {
            names.add(keys.next());
        }
        if (names.isEmpty()) {
            host.toast("OneBot 未初始化，拿不到 Action 列表");
            return;
        }
        Collections.sort(names);

        LinearLayout container = new LinearLayout(context);
        container.setOrientation(LinearLayout.VERTICAL);
        int pad = Miui.dp(context, 16);
        container.setPadding(pad, Miui.dp(context, 8), pad, 0);
        EditText filter = PanelUi.input(context, "搜索 Action");
        container.addView(filter);
        ListView list = new ListView(context);
        LinearLayout.LayoutParams listParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, Miui.dp(context, 380));
        container.addView(list, listParams);

        final AlertDialog dialog = new AlertDialog.Builder(context)
                .setTitle("选择 Action")
                .setView(container)
                .setNegativeButton("取消", null)
                .create();

        final ArrayAdapter<String> adapter = new ArrayAdapter<String>(context, 0,
                new ArrayList<>(names)) {
            @Override
            public View getView(int position, View convertView, ViewGroup parent) {
                String value = getItem(position);
                TextView view = Miui.text(context, value == null ? "" : value, 14,
                        Miui.TEXT_PRIMARY, false);
                view.setPadding(Miui.dp(context, 8), Miui.dp(context, 12),
                        Miui.dp(context, 8), Miui.dp(context, 12));
                return view;
            }
        };
        list.setAdapter(adapter);
        list.setOnItemClickListener((parent, view, position, id) -> {
            String value = adapter.getItem(position);
            if (value == null) {
                return;
            }
            dialog.dismiss();
            selectedAction = value;
            paramsText = "";
            host.reload();
        });
        filter.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {
            }

            @Override
            public void onTextChanged(CharSequence s, int start, int before, int count) {
            }

            @Override
            public void afterTextChanged(Editable editable) {
                String keyword = editable == null ? "" : editable.toString().trim()
                        .toLowerCase(Locale.ROOT);
                adapter.clear();
                for (String name : names) {
                    if (keyword.isEmpty() || name.toLowerCase(Locale.ROOT).contains(keyword)) {
                        adapter.add(name);
                    }
                }
                adapter.notifyDataSetChanged();
            }
        });
        dialog.show();
    }
}
