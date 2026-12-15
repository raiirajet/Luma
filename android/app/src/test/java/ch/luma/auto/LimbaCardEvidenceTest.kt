package ch.luma.auto

import org.junit.Assert.*
import org.junit.Test

class LimbaCardEvidenceTest {
    @Test fun newBadgeUsesActualTimestamp() {
        val now = 1700000000000L
        assertTrue(isNewCard(now - 86400000L, now, true))
        assertFalse(isNewCard(now + 1, now, true))
        assertFalse(isNewCard(0, now, true))
        assertFalse(isNewCard(now - 8L * 86400000L, now, true))
        assertFalse(isNewCard(now, now, false))
    }
    @Test fun priceDropNeedsMatchingEvidence() {
        assertTrue(cardPriceDrop(true, 10000.0, 12000.0, 10000.0, true))
        assertFalse(cardPriceDrop(true, 10000.0, 12000.0, 9999.0, true))
        assertFalse(cardPriceDrop(true, 10000.0, 9999.0, 10000.0, true))
        assertFalse(cardPriceDrop(true, 10000.0, Double.POSITIVE_INFINITY, 10000.0, true))
        assertFalse(cardPriceDrop(true, 10000.0, 12000.0, 10000.0, false))
        assertFalse(cardPriceDrop(false, 10000.0, 12000.0, 10000.0, true))
    }
}
