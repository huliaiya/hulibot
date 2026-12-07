package com.hulibot.app;

/**
 * 把 PTY 输出转换成 TextView 可显示的纯文本：
 * 去掉 ANSI 转义序列，处理回车/退格，并把历史输出限制在合理大小。
 */
final class TerminalSanitizer {

    private static final int MAX_CHARS = 120000;

    private static final int STATE_NORMAL = 0;
    private static final int STATE_ESC = 1;
    private static final int STATE_CSI = 2;
    private static final int STATE_OSC = 3;
    private static final int STATE_OSC_ESC = 4;

    private final StringBuilder text = new StringBuilder();
    private int state = STATE_NORMAL;

    synchronized String append(String chunk) {
        if (chunk == null || chunk.isEmpty()) {
            return text.toString();
        }
        for (int i = 0; i < chunk.length(); i++) {
            char c = chunk.charAt(i);
            switch (state) {
                case STATE_ESC:
                    if (c == '[') {
                        state = STATE_CSI;
                    } else if (c == ']') {
                        state = STATE_OSC;
                    } else {
                        state = STATE_NORMAL;
                    }
                    break;
                case STATE_CSI:
                    if (c >= '@' && c <= '~') {
                        state = STATE_NORMAL;
                    }
                    break;
                case STATE_OSC:
                    if (c == '\u0007') {
                        state = STATE_NORMAL;
                    } else if (c == '\u001b') {
                        state = STATE_OSC_ESC;
                    }
                    break;
                case STATE_OSC_ESC:
                    state = c == '\\' ? STATE_NORMAL : STATE_OSC;
                    break;
                default:
                    handleNormal(c);
                    break;
            }
        }
        trim();
        return text.toString();
    }

    private void handleNormal(char c) {
        if (c == '\u001b') {
            state = STATE_ESC;
        } else if (c == 0x07) {
            // bell
        } else if (c == '\r') {
            // 忽略回车，保留 PTY 回显的命令行；\r\n 由紧随的 \n 换行。
        } else if (c == '\b') {
            if (text.length() > 0 && text.charAt(text.length() - 1) != '\n') {
                text.deleteCharAt(text.length() - 1);
            }
        } else if (c == '\n') {
            text.append('\n');
        } else if (c == '\t') {
            text.append("    ");
        } else if (c >= 0x20) {
            text.append(c);
        }
    }

    private void trim() {
        if (text.length() <= MAX_CHARS) {
            return;
        }
        int keepFrom = text.length() - MAX_CHARS;
        int newline = text.indexOf("\n", keepFrom);
        if (newline >= 0 && newline + 1 < text.length()) {
            keepFrom = newline + 1;
        }
        text.delete(0, Math.min(keepFrom, text.length()));
    }

    synchronized String snapshot() {
        return text.toString();
    }

    synchronized void clear() {
        text.setLength(0);
        state = STATE_NORMAL;
    }
}
