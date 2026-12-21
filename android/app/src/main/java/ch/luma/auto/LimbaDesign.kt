package ch.luma.auto

/** Shared semantic palette (mirrored in the Limba Air block in styles.css). */
internal object LimbaDesign {
    val Accent = 0xffb74410.toInt()
    const val White = -1
    const val Radius = 24
    const val Touch = 48
    const val ControlRadius = 16
    const val Spacing = 8
    const val Padding = 16
    const val BodyText = 14f
    const val LabelText = 12f
    const val InputText = 15f
    fun inputSurface(dark: Boolean) = if (dark) surface(true) else background(false)
    fun controlBorder(dark: Boolean) = if (dark) 0xff8297a9.toInt() else 0xff78879b.toInt()
    fun ink(dark: Boolean) = if (dark) 0xffeff5fa.toInt() else 0xff17263e.toInt()
    fun surface(dark: Boolean) = if (dark) 0xff182632.toInt() else White
    fun background(dark: Boolean) = if (dark) 0xff0f1a24.toInt() else 0xfff5f6fb.toInt()
    fun muted(dark: Boolean) = if (dark) 0xffb1c2d0.toInt() else 0xff52617a.toInt()
    fun border(dark: Boolean) = if (dark) 0xff425668.toInt() else 0xffdfe4ef.toInt()
    fun navy(dark: Boolean) = if (dark) 0xff08151f.toInt() else 0xff0c2838.toInt()
    fun accentText(dark: Boolean) = if (dark) 0xff7ab9ff.toInt() else Accent
    val DarkAccent = 0xff0965d5.toInt()
    fun buttonFill(dark: Boolean) = if (dark) DarkAccent else Accent
    fun selection(dark: Boolean) = if (dark) 0xff233b50.toInt() else 0xffffe5d7.toInt()
    fun pastel(dark: Boolean, index: Int): Int = if (dark) surface(dark) else
        intArrayOf(0xffffe5d7.toInt(), 0xffe5efff.toInt(), 0xffe7f4ec.toInt(), 0xffeee8ff.toInt())[index.coerceIn(0, 3)]
    // Premium presentation tokens; semantic palette and touch sizes stay unchanged.
    const val PremiumCardRadius = 28
    const val PremiumNavRadius = 30
    const val PremiumMotionMs = 160L
    fun premiumSurfaceEnd(dark: Boolean) = if (dark) 0xff1d2c39.toInt() else 0xffedf2f7.toInt()
    fun premiumEdge(dark: Boolean) = if (dark) border(true) else 0xffd4dde7.toInt()
    fun premiumAccentEnd(dark: Boolean) = if (dark) 0xff0753b3.toInt() else 0xff94350c.toInt()
    fun premiumElevation(dark: Boolean) = if (dark) 2 else 5
    fun twoColumns(widthDp: Int, fontScale: Float) = widthDp >= 700 && fontScale <= 1.25f
    // Premium Showroom + App-First layer (2026-12-21), mirrored in styles.css.
    const val ShowroomRadius = 24
    const val ShowroomCardPadding = 18
    const val ShowroomBodyText = 15f
    const val ShowroomPriceText = 28f
    const val ShowroomDenseIcon = 24
    const val ShowroomDashboardIcon = 64
    fun showroomNavy(dark: Boolean) = if (dark) 0xff04121d.toInt() else 0xff061c2b.toInt()
    fun showroomNavyEnd(dark: Boolean) = if (dark) 0xff0a2c42.toInt() else 0xff0c3a55.toInt()
    fun showroomGlass(dark: Boolean) = if (dark) 0xe6182632.toInt() else 0xebffffff.toInt()
}
