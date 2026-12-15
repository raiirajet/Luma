package ch.luma.auto

import org.junit.Assert.*
import org.junit.Test

class LimbaClientStateTest {
    @Test fun catalogNormalization() {
        assertEquals("skoda", normalizeCatalogName(" Škoda "))
        assertEquals("mercedes benz", normalizeCatalogName("Mercedes-Benz"))
        assertEquals("Volkswagen", brandAliases[normalizeCatalogName("VW")])
    }
    @Test fun radiusValidation() {
        for (km in listOf(25, 50, 100, 250)) assertTrue(validStoredRadius("gn-12345", km))
        assertFalse(validStoredRadius("gn-12345678901", 50))
        assertFalse(validStoredRadius("../abc", 50))
        assertFalse(validStoredRadius("gn-123", 0))
    }
    @Test fun sharedFilterContract() {
        assertEquals(23, searchFilterLengths.size)
        assertTrue(smartSpecFilterKeys.all { it in searchFilterLengths })
        assertEquals(120, searchFilterLengths["keyword"])
        assertEquals(80, searchFilterLengths["engineTerm"])
        assertTrue(legacySearchFields.keys.all { it in searchFilterLengths })
        assertFalse("details" in limbaScreens)
    }
    @Test fun comparisonContract() {
        assertEquals(listOf("a","b","c","d"),comparisonIds(listOf("a","b","a","c","d","e","demo-x")))
        assertEquals(listOf("a"),comparisonIds(listOf(null,"","a/b","demo-x","a")))
        assertFalse(comparisonDiffers(listOf(null,10,10)))
        assertTrue(comparisonDiffers(listOf(null,10,20)))
        assertEquals(300.0,comparisonAnnualCost(100.0,200.0)!!,0.0)
        assertNull(comparisonAnnualCost(Double.NaN,200.0))
        assertNull(comparisonAnnualCost(-1.0,200.0))
        assertEquals(3000.0,comparisonConsumptionCost(8.0,15000.0,2.0,600.0)!!,0.0)
        assertNull(comparisonConsumptionCost(null,15000.0,2.0,600.0))
        assertNull(comparisonConsumptionCost(8.0,-1.0,2.0,600.0))
    }
}
