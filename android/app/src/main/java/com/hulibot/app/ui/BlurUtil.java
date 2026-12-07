package com.hulibot.app.ui;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.view.View;

/**
 * 截取某个 View 底部一段区域并做降采样模糊，用作底部导航栏的「液态玻璃」背景。
 * 全部带异常保护，失败时返回 null，调用方回退到渐变玻璃。
 */
public final class BlurUtil {

    private BlurUtil() {
    }

    /**
     * 截取 source 中指定的矩形区域，并按 downscale 降采样。
     * 返回的小图由调用方放大绘制；放大时自带柔化效果，也可再交给 RenderEffect 做 GPU 高斯模糊。
     *
     * @param source    被截取的视图（当前页面的根内容）
     * @param x         区域左上角在 source 内的 x 坐标
     * @param y         区域左上角在 source 内的 y 坐标
     * @param width     区域宽度（source 像素）
     * @param height    区域高度（source 像素）
     * @param downscale 降采样倍数，至少为 1
     */
    public static android.graphics.Bitmap captureRegion(View source, int x, int y,
                                                        int width, int height, int downscale) {
        try {
            if (source == null || width <= 0 || height <= 0) {
                return null;
            }
            int divisor = Math.max(1, downscale);
            int smallWidth = Math.max(1, width / divisor);
            int smallHeight = Math.max(1, height / divisor);
            android.graphics.Bitmap out = android.graphics.Bitmap.createBitmap(
                    smallWidth, smallHeight, android.graphics.Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(out);
            canvas.scale(1f / divisor, 1f / divisor);
            canvas.translate(-x, -y);
            source.draw(canvas);
            return out;
        } catch (Throwable t) {
            return null;
        }
    }

    /**
     * 判断一张图是否近似纯色（或空白）。导航栏背后常常是被留白垫高的页面背景，
     * 对这种区域做模糊看不出任何效果，需要改用导航栏上沿的内容作为采样源。
     */
    public static boolean isMostlyUniform(Bitmap bitmap) {
        try {
            if (bitmap == null || bitmap.isRecycled()) {
                return true;
            }
            int w = bitmap.getWidth();
            int h = bitmap.getHeight();
            if (w <= 0 || h <= 0) {
                return true;
            }
            int minL = 255;
            int maxL = 0;
            for (int gy = 0; gy < 4; gy++) {
                for (int gx = 0; gx < 4; gx++) {
                    int x = Math.min(w - 1, (w - 1) * gx / 3);
                    int y = Math.min(h - 1, (h - 1) * gy / 3);
                    int color = bitmap.getPixel(x, y);
                    int alpha = Color.alpha(color);
                    int luminance = (Color.red(color) * 30 + Color.green(color) * 59
                            + Color.blue(color) * 11) / 100;
                    if (alpha < 12) {
                        luminance = 255;
                    }
                    if (luminance < minL) {
                        minL = luminance;
                    }
                    if (luminance > maxL) {
                        maxL = luminance;
                    }
                }
            }
            return maxL - minL < 10;
        } catch (Throwable t) {
            return true;
        }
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
