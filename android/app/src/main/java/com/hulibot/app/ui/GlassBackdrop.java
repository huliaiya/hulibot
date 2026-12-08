package com.hulibot.app.ui;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RadialGradient;
import android.graphics.Shader;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.view.Gravity;

/**
 * 全局毛玻璃底图。
 *
 * 先在很小的位图上画一层浅色渐变和几团柔光色块，再放大铺满窗口：放大过程本身
 * 就是一次双线性模糊，边缘自然柔和，效果接近磨砂玻璃背后的虚化壁纸，
 * 同时只占用一张 180x320 的缓存位图，滚动时几乎零开销。
 */
public final class GlassBackdrop {

    private static final int SOURCE_WIDTH = 180;
    private static final int SOURCE_HEIGHT = 320;

    private static Bitmap cached;

    private GlassBackdrop() {
    }

    public static synchronized Drawable drawable(Context context) {
        BitmapDrawable drawable = new BitmapDrawable(context.getResources(), render());
        drawable.setGravity(Gravity.FILL);
        drawable.setFilterBitmap(true);
        drawable.setDither(true);
        return drawable;
    }

    private static Bitmap render() {
        if (cached != null && !cached.isRecycled()) {
            return cached;
        }
        int width = SOURCE_WIDTH;
        int height = SOURCE_HEIGHT;
        Bitmap bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(bitmap);

        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setShader(new LinearGradient(0f, 0f, width, height,
                new int[]{0xFFF1F6FF, 0xFFF7F1FF, 0xFFEDF8F4},
                null, Shader.TileMode.CLAMP));
        canvas.drawRect(0f, 0f, width, height, paint);

        blob(canvas, width * 0.10f, height * 0.10f, width * 0.72f, 0x8A7EA8FF);
        blob(canvas, width * 0.96f, height * 0.16f, width * 0.66f, 0x7CC08CFF);
        blob(canvas, width * 0.04f, height * 0.58f, width * 0.62f, 0x6C6FE0D0);
        blob(canvas, width * 0.92f, height * 0.76f, width * 0.66f, 0x6CFFB0C8);
        blob(canvas, width * 0.52f, height * 0.42f, width * 0.54f, 0x52FFD48A);
        blob(canvas, width * 0.30f, height * 0.92f, width * 0.56f, 0x4088B4FF);

        // 顶部再叠一层极淡的白纱，压低饱和度，保证深色文字在彩色区域仍然清晰。
        paint.setShader(null);
        paint.setColor(0x2EFFFFFF);
        canvas.drawRect(0f, 0f, width, height, paint);

        cached = bitmap;
        return bitmap;
    }

    private static void blob(Canvas canvas, float centerX, float centerY, float radius, int color) {
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setShader(new RadialGradient(centerX, centerY, radius,
                color, color & 0x00FFFFFF, Shader.TileMode.CLAMP));
        canvas.drawCircle(centerX, centerY, radius, paint);
    }
}
