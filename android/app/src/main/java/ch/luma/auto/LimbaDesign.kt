package ch.luma.auto

/** Shared semantic palette (mirrored in the Phase 4 block in styles.css). */
internal object LimbaDesign {
    val Accent = 0xff0965d5.toInt()
    const val White = -1
    const val Radius = 18
    const val Touch = 48
    fun ink(dark: Boolean) = if (dark) 0xffeff5fa.toInt() else 0xff102b3a.toInt()
    fun surface(dark: Boolean) = if (dark) 0xff182632.toInt() else White
    fun background(dark: Boolean) = if (dark) 0xff0f1a24.toInt() else 0xfff3f7f8.toInt()
    fun muted(dark: Boolean) = if (dark) 0xffb1c2d0.toInt() else 0xff526976.toInt()
    fun border(dark: Boolean) = if (dark) 0xff425668.toInt() else 0xffdae6ea.toInt()
    fun navy(dark: Boolean) = if (dark) 0xff08151f.toInt() else 0xff0c2838.toInt()
    fun accentText(dark: Boolean) = if (dark) 0xff7ab9ff.toInt() else Accent
    fun twoColumns(widthDp: Int, fontScale: Float) = widthDp >= 700 && fontScale <= 1.25f
}
