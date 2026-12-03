package com.hulibot.app.ui;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.view.View;

/**
 * 截取某个 View 底部一段区域并做降采样模糊，用作底部导航栏的「液态玻璃」背景。
 * 全部带异常保护，失败时返回 null，调用方回退到渐变玻璃。
 */
public final class BlurUtil {

    private BlurUtil() {
    }

    /**
     * @param source      被截取的视图（通常是当前页面的滚动容器）
     * @param stripHeight 需要截取的高度（像素）
     * @param bottomInset 距离视图底部需要留空的像素（如导航栏的下外边距）
     * @param downscale   降采样倍数，越大越糊
     */
    public static Bitmap captureBlurred(View source, int stripHeight, int bottomInset, int downscale) {
        try {
            int width = source.getWidth();
            int height = source.getHeight();
            int strip = Math.min(stripHeight, Math.max(1, height - bottomInset));
            if (width <= 0 || height <= 0 || strip <= 0) {
                return null;
            }
            Bitmap full = Bitmap.createBitmap(width, strip, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(full);
            canvas.translate(0, -(height - bottomInset - strip));
            source.draw(canvas);

            int divisor = Math.max(2, downscale);
            int smallWidth = Math.max(1, width / divisor);
            int smallHeight = Math.max(1, strip / divisor);
            Bitmap small = Bitmap.createScaledBitmap(full, smallWidth, smallHeight, true);
            Bitmap out = Bitmap.createScaledBitmap(small, width, strip, true);

            full.recycle();
            if (small != out) {
                small.recycle();
            }
            return out;
        } catch (Throwable t) {
            return null;
        }
    }
}
