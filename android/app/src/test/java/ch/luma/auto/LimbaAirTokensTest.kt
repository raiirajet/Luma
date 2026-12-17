package ch.luma.auto

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.pow

class LimbaAirTokensTest {
    private fun luminance(color: Int): Double {
        fun channel(shift: Int): Double {
            val v = ((color ushr shift) and 255) / 255.0
            return if (v <= 0.04045) v / 12.92 else ((v + 0.055) / 1.055).pow(2.4)
        }
        return 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0)
    }
    private fun contrast(a: Int, b: Int): Double {
        val x = luminance(a)
        val y = luminance(b)
        return (maxOf(x, y) + 0.05) / (minOf(x, y) + 0.05)
    }

    @Test fun textAndControlsAreReadableInBothThemes() {
        for (dark in listOf(false, true)) {
            val surfaces = listOf(LimbaDesign.surface(dark), LimbaDesign.background(dark), LimbaDesign.selection(dark)) +
                (0..3).map { LimbaDesign.pastel(dark, it) }
            for (surface in surfaces) {
                for (fg in listOf(LimbaDesign.ink(dark), LimbaDesign.muted(dark), LimbaDesign.accentText(dark))) {
                    assertTrue(contrast(fg, surface) >= 4.5)
                }
            }
            assertTrue(contrast(LimbaDesign.White, LimbaDesign.buttonFill(dark)) >= 4.5)
            assertTrue(contrast(LimbaDesign.controlBorder(dark), LimbaDesign.inputSurface(dark)) >= 3.0)
        }
    }

    @Test fun premiumGradientEndpointsRemainReadable() {
        for (dark in listOf(false, true)) {
            for (fg in listOf(LimbaDesign.ink(dark), LimbaDesign.muted(dark), LimbaDesign.accentText(dark))) {
                assertTrue(contrast(fg, LimbaDesign.premiumSurfaceEnd(dark)) >= 4.5)
            }
            assertTrue(contrast(LimbaDesign.White, LimbaDesign.premiumAccentEnd(dark)) >= 4.5)
        }
        assertEquals(28, LimbaDesign.PremiumCardRadius)
        assertEquals(30, LimbaDesign.PremiumNavRadius)
        assertEquals(160L, LimbaDesign.PremiumMotionMs)
    }

    @Test fun sharedControlsRetainMinimumTouchSize() {
        assertEquals(48, LimbaDesign.Touch)
        assertEquals(16, LimbaDesign.ControlRadius)
        assertEquals(24, LimbaDesign.Radius)
        assertEquals(LimbaDesign.surface(true), LimbaDesign.inputSurface(true))
        assertEquals(LimbaDesign.background(false), LimbaDesign.inputSurface(false))
    }
}
