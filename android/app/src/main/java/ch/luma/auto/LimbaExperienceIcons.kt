package ch.luma.auto

import android.graphics.Canvas
import android.graphics.ColorFilter
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.drawable.Drawable

/** Layered vector additions. Original PNGs remain untouched. Coordinates mirror icons.js. */
internal object LimbaExperienceIcons {
    internal val paths = mapOf(
        "showroom" to listOf(intArrayOf(8, 20, 8, 12, 16, 8, 24, 12, 24, 20), intArrayOf(10, 19, 10, 14, 22, 14, 22, 19), intArrayOf(8, 22, 24, 22)),
        "drive" to listOf(intArrayOf(8, 12, 12, 8, 20, 8, 24, 12), intArrayOf(8, 12, 24, 12, 26, 21, 6, 21, 8, 12), intArrayOf(9, 21, 9, 24), intArrayOf(23, 21, 23, 24), intArrayOf(11, 17, 13, 17), intArrayOf(19, 17, 21, 17)),
        "performance" to listOf(intArrayOf(7, 21, 7, 16, 10, 11, 16, 8, 22, 11, 25, 16, 25, 21), intArrayOf(10, 16, 12, 17), intArrayOf(16, 11, 16, 13), intArrayOf(22, 16, 20, 17), intArrayOf(16, 20, 21, 13)),
        "garage" to listOf(intArrayOf(7, 14, 16, 8, 25, 14), intArrayOf(9, 14, 9, 24, 23, 24, 23, 14), intArrayOf(12, 24, 12, 18, 20, 18, 20, 24), intArrayOf(12, 15, 20, 15)),
        "borderless" to listOf(intArrayOf(16, 7, 22, 9, 25, 14, 25, 20, 21, 24, 16, 26, 11, 24, 7, 20, 7, 14, 11, 9, 16, 7), intArrayOf(7, 16, 25, 16), intArrayOf(16, 7, 12, 12, 12, 20, 16, 26), intArrayOf(16, 7, 20, 12, 20, 20, 16, 26)),
        "dealer" to listOf(intArrayOf(7, 14, 10, 8, 22, 8, 25, 14, 7, 14), intArrayOf(8, 15, 8, 24, 24, 24, 24, 15), intArrayOf(12, 24, 12, 18, 17, 18, 17, 24), intArrayOf(20, 18, 22, 18, 22, 21, 20, 21, 20, 18)),
        "admin" to listOf(intArrayOf(16, 7, 24, 10, 24, 17, 21, 22, 16, 25, 11, 22, 8, 17, 8, 10, 16, 7), intArrayOf(12, 16, 15, 19, 21, 12)),
        "vehicle_pass" to listOf(intArrayOf(10, 7, 20, 7, 24, 11, 24, 25, 10, 25, 10, 7), intArrayOf(20, 7, 20, 11, 24, 11), intArrayOf(13, 15, 21, 15), intArrayOf(13, 19, 16, 22, 21, 17)),
        "comparison" to listOf(intArrayOf(8, 24, 8, 10, 14, 10, 14, 24), intArrayOf(18, 24, 18, 15, 24, 15, 24, 24), intArrayOf(6, 25, 26, 25), intArrayOf(10, 14, 12, 14), intArrayOf(20, 19, 22, 19)),
        "radar" to listOf(intArrayOf(16, 7, 22, 9, 25, 15, 24, 21, 19, 25, 13, 25, 8, 21, 7, 15, 10, 9, 16, 7), intArrayOf(16, 12, 20, 14, 21, 18, 18, 21, 14, 21, 11, 18, 12, 14, 16, 12), intArrayOf(16, 16, 23, 9)),
        "value" to listOf(intArrayOf(7, 24, 7, 9), intArrayOf(7, 24, 25, 24), intArrayOf(10, 20, 15, 15, 19, 17, 25, 10), intArrayOf(21, 10, 25, 10, 25, 14)),
        "scan" to listOf(intArrayOf(7, 13, 7, 8, 13, 8), intArrayOf(19, 8, 25, 8, 25, 13), intArrayOf(25, 19, 25, 24, 19, 24), intArrayOf(13, 24, 7, 24, 7, 19), intArrayOf(9, 16, 23, 16), intArrayOf(13, 12, 19, 12), intArrayOf(13, 20, 19, 20)),
        "trust" to listOf(intArrayOf(16, 7, 24, 10, 24, 17, 21, 22, 16, 25, 11, 22, 8, 17, 8, 10, 16, 7), intArrayOf(11, 16, 15, 20, 21, 12), intArrayOf(14, 11, 18, 11)),
        "connect" to listOf(intArrayOf(7, 9, 20, 9, 20, 18, 13, 18, 9, 22, 9, 18, 7, 18, 7, 9), intArrayOf(21, 13, 25, 13, 25, 23, 23, 23, 23, 26, 19, 23, 15, 23, 15, 19), intArrayOf(10, 13, 17, 13)),
        "mycar" to listOf(intArrayOf(8, 16, 11, 11, 21, 11, 24, 16, 25, 21, 7, 21, 8, 16, 24, 16), intArrayOf(10, 21, 10, 24), intArrayOf(22, 21, 22, 24), intArrayOf(12, 8, 16, 5, 20, 8), intArrayOf(11, 19, 13, 19), intArrayOf(19, 19, 21, 19)),
        "ai_assistant" to listOf(intArrayOf(16, 7, 18, 13, 24, 16, 18, 19, 16, 25, 14, 19, 8, 16, 14, 13, 16, 7), intArrayOf(23, 7, 24, 10, 27, 11, 24, 12, 23, 15, 22, 12, 19, 11, 22, 10, 23, 7))
    )
    fun drawable(name: String): Drawable? {
        val lines = paths[name] ?: return null
        return object : Drawable() {
            private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
            private var opacity = 255
            private var tintFilter: ColorFilter? = null
            private fun paintColor(color: Int, style: Paint.Style, width: Float = 1.7f) {
                paint.color = color
                paint.alpha = opacity
                paint.colorFilter = tintFilter
                paint.style = style
                paint.strokeWidth = width
                paint.strokeCap = Paint.Cap.ROUND
                paint.strokeJoin = Paint.Join.ROUND
            }
            override fun draw(canvas: Canvas) {
                val b = bounds
                val scale = minOf(b.width(), b.height()) / 32f
                if (scale <= 0f) return
                val saved = canvas.save()
                canvas.translate(b.exactCenterX() - 16f * scale, b.exactCenterY() - 16f * scale)
                canvas.scale(scale, scale)
                paintColor(0xffa8b7d0.toInt(), Paint.Style.FILL)
                canvas.drawRoundRect(RectF(3f, 5f, 29f, 30f), 8f, 8f, paint)
                paintColor(0xffe5efff.toInt(), Paint.Style.FILL)
                canvas.drawRoundRect(RectF(3f, 2f, 29f, 27f), 8f, 8f, paint)
                paintColor(0xffb6c8e4.toInt(), Paint.Style.STROKE, 1f)
                canvas.drawRoundRect(RectF(3f, 2f, 29f, 27f), 8f, 8f, paint)
                paintColor(0xffffffff.toInt(), Paint.Style.STROKE, 2f)
                canvas.drawLine(8f, 6f, 20f, 6f, paint)
                paintColor(0xff17263e.toInt(), Paint.Style.STROKE)
                for (line in lines) {
                    val path = Path().apply {
                        moveTo(line[0].toFloat(), line[1].toFloat())
                        for (i in 2 until line.size step 2) lineTo(line[i].toFloat(), line[i + 1].toFloat())
                    }
                    canvas.drawPath(path, paint)
                }
                canvas.restoreToCount(saved)
            }
            override fun setAlpha(alpha: Int) { opacity = alpha; invalidateSelf() }
            override fun setColorFilter(colorFilter: ColorFilter?) { tintFilter = colorFilter; invalidateSelf() }
            @Deprecated("Legacy Drawable opacity contract")
            override fun getOpacity(): Int = PixelFormat.TRANSLUCENT
            override fun getIntrinsicWidth(): Int = 32
            override fun getIntrinsicHeight(): Int = 32
        }
    }
}
