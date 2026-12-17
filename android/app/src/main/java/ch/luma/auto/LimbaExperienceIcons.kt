package ch.luma.auto

import android.graphics.Canvas
import android.graphics.ColorFilter
import android.graphics.LinearGradient
import android.graphics.Shader
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.drawable.Drawable

/** Premium layered vectors. Original PNGs remain untouched. Coordinates mirror icons.js. */
internal object LimbaExperienceIcons {
    internal val paths = mapOf(
        "showroom" to listOf(intArrayOf(7, 14, 16, 8, 25, 14), intArrayOf(9, 14, 9, 23, 23, 23, 23, 14), intArrayOf(12, 23, 12, 18, 20, 18, 20, 23), intArrayOf(12, 15, 20, 15)),
        "drive" to listOf(intArrayOf(7, 17, 10, 12, 12, 11, 20, 11, 22, 12, 25, 17, 25, 22, 7, 22, 7, 17, 25, 17), intArrayOf(10, 22, 10, 24), intArrayOf(22, 22, 22, 24), intArrayOf(10, 19, 13, 19), intArrayOf(19, 19, 22, 19)),
        "performance" to listOf(intArrayOf(7, 21, 7, 17, 9, 13, 12, 10, 16, 9, 20, 10, 23, 13, 25, 17, 25, 21), intArrayOf(10, 16, 12, 17), intArrayOf(16, 12, 16, 14), intArrayOf(22, 16, 20, 17), intArrayOf(16, 20, 21, 14)),
        "garage" to listOf(intArrayOf(7, 14, 16, 8, 25, 14), intArrayOf(9, 14, 9, 24, 23, 24, 23, 14), intArrayOf(12, 24, 12, 16, 20, 16, 20, 24), intArrayOf(12, 19, 20, 19), intArrayOf(12, 22, 20, 22)),
        "borderless" to listOf(intArrayOf(16, 7, 22, 9, 25, 14, 25, 20, 21, 24, 16, 26, 11, 24, 7, 20, 7, 14, 11, 9, 16, 7), intArrayOf(7, 16, 25, 16), intArrayOf(16, 7, 12, 12, 12, 20, 16, 26), intArrayOf(16, 7, 20, 12, 20, 20, 16, 26)),
        "dealer" to listOf(intArrayOf(7, 14, 10, 8, 22, 8, 25, 14, 7, 14), intArrayOf(8, 15, 8, 24, 24, 24, 24, 15), intArrayOf(12, 24, 12, 18, 17, 18, 17, 24), intArrayOf(20, 18, 22, 18, 22, 21, 20, 21, 20, 18)),
        "admin" to listOf(intArrayOf(16, 8, 23, 11, 23, 17, 21, 21, 16, 24, 11, 21, 9, 17, 9, 11, 16, 8), intArrayOf(13, 17, 13, 15, 19, 15, 19, 19, 13, 19, 13, 17), intArrayOf(14, 15, 14, 13, 15, 12, 17, 12, 18, 13, 18, 15)),
        "vehicle_pass" to listOf(intArrayOf(10, 8, 20, 8, 23, 11, 23, 24, 10, 24, 10, 8), intArrayOf(20, 8, 20, 11, 23, 11), intArrayOf(13, 14, 20, 14), intArrayOf(13, 18, 15, 20, 19, 16)),
        "comparison" to listOf(intArrayOf(7, 10, 14, 10, 14, 23, 7, 23, 7, 10), intArrayOf(18, 13, 25, 13, 25, 23, 18, 23, 18, 13), intArrayOf(9, 13, 12, 13), intArrayOf(20, 16, 23, 16), intArrayOf(9, 19, 12, 19), intArrayOf(20, 20, 23, 20)),
        "radar" to listOf(intArrayOf(16, 8, 21, 9, 24, 13, 25, 17, 23, 21, 20, 24, 16, 25, 12, 24, 9, 21, 7, 17, 8, 13, 11, 9, 16, 8), intArrayOf(16, 13, 19, 14, 20, 17, 19, 20, 16, 21, 13, 20, 12, 17, 13, 14, 16, 13), intArrayOf(16, 17, 22, 11)),
        "value" to listOf(intArrayOf(8, 9, 8, 24, 25, 24), intArrayOf(11, 20, 15, 16, 19, 18, 25, 11), intArrayOf(21, 11, 25, 11, 25, 15)),
        "scan" to listOf(intArrayOf(7, 13, 7, 8, 13, 8), intArrayOf(19, 8, 25, 8, 25, 13), intArrayOf(25, 19, 25, 24, 19, 24), intArrayOf(13, 24, 7, 24, 7, 19), intArrayOf(9, 16, 23, 16), intArrayOf(13, 12, 19, 12), intArrayOf(13, 20, 19, 20)),
        "trust" to listOf(intArrayOf(16, 8, 23, 11, 23, 17, 21, 21, 16, 24, 11, 21, 9, 17, 9, 11, 16, 8), intArrayOf(12, 16, 15, 19, 20, 13)),
        "connect" to listOf(intArrayOf(7, 10, 20, 10, 20, 18, 12, 18, 9, 21, 9, 18, 7, 18, 7, 10), intArrayOf(22, 14, 25, 14, 25, 22, 23, 22, 23, 25, 20, 22, 16, 22, 16, 20), intArrayOf(10, 13, 17, 13), intArrayOf(10, 15, 15, 15)),
        "mycar" to listOf(intArrayOf(8, 16, 11, 11, 21, 11, 24, 16, 25, 21, 7, 21, 8, 16, 24, 16), intArrayOf(10, 21, 10, 24), intArrayOf(22, 21, 22, 24), intArrayOf(12, 8, 16, 5, 20, 8), intArrayOf(11, 19, 13, 19), intArrayOf(19, 19, 21, 19)),
        "ai_assistant" to listOf(intArrayOf(16, 7, 18, 13, 24, 16, 18, 19, 16, 25, 14, 19, 8, 16, 14, 13, 16, 7), intArrayOf(23, 7, 24, 10, 27, 11, 24, 12, 23, 15, 22, 12, 19, 11, 22, 10, 23, 7))
    )
    private val branded = mapOf(
        "showroom" to R.drawable.limba_premium_showroom,
        "drive" to R.drawable.limba_premium_drive,
        "garage" to R.drawable.limba_premium_garage,
        "performance" to R.drawable.limba_premium_performance,
        "borderless" to R.drawable.limba_premium_borderless,
        "radar" to R.drawable.limba_premium_radar,
        "value" to R.drawable.limba_premium_value,
        "scan" to R.drawable.limba_premium_scan,
        "trust" to R.drawable.limba_premium_trust,
        "dealer" to R.drawable.limba_premium_dealer,
        "admin" to R.drawable.limba_premium_admin,
        "vehicle_pass" to R.drawable.limba_premium_vehicle_pass,
        "comparison" to R.drawable.limba_premium_comparison,
        "connect" to R.drawable.limba_premium_connect,
        "mycar" to R.drawable.limba_premium_mycar,
        "ai_assistant" to R.drawable.limba_premium_ai_assistant,
        "language" to R.drawable.limba_premium_language,
        "export" to R.drawable.limba_premium_export,
        "delete" to R.drawable.limba_premium_delete,
        "edit" to R.drawable.limba_premium_edit,
        "share" to R.drawable.limba_premium_share,
        "check" to R.drawable.limba_premium_check,
        "undo" to R.drawable.limba_premium_undo
    )
    fun brandedResource(name: String): Int? = branded[name]
    fun drawable(name: String): Drawable? {
        val lines = paths[name] ?: return null
        return object : Drawable() {
            private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
            private var opacity = 255
            private var tintFilter: ColorFilter? = null
            private fun paintColor(color: Int, style: Paint.Style, width: Float = 1.8f) {
                paint.shader = null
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
                paintColor(0xff8f9eb0.toInt(), Paint.Style.FILL)
                canvas.drawRoundRect(RectF(3f, 5f, 29f, 30f), 8f, 8f, paint)
                paintColor(0xffffffff.toInt(), Paint.Style.FILL)
                paint.shader = LinearGradient(0f, 3f, 0f, 28f, 0xffffffff.toInt(), 0xffe1e8f0.toInt(), Shader.TileMode.CLAMP)
                canvas.drawRoundRect(RectF(3f, 2f, 29f, 28f), 8f, 8f, paint)
                paintColor(0xffa9b7c7.toInt(), Paint.Style.STROKE, .8f)
                canvas.drawRoundRect(RectF(3f, 2f, 29f, 28f), 8f, 8f, paint)
                paintColor(0xffffffff.toInt(), Paint.Style.STROKE, 1.1f)
                canvas.drawLine(8f, 5.5f, 20f, 5.5f, paint)
                paintColor(0xff24364d.toInt(), Paint.Style.STROKE)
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
