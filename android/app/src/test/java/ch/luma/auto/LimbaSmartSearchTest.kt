package ch.luma.auto
import org.junit.Assert.*
import org.junit.Test
class LimbaSmartSearchTest {
    @Test fun aliasesAndTypos() {
        assertTrue(smartTextMatch("VW Glof Automatik", "Volkswagen Golf automatic"))
        assertTrue(smartTextMatch("Citroen","Citroën"))
        assertFalse(smartTextMatch("A4","A5"))
        assertFalse(smartTextMatch("320","330"))
        assertFalse(smartTextMatch("Golf diesel","Golf petrol"))
        assertEquals(smartTokens("GT-R"),smartTokens("GTR"))
    }
    @Test fun technicalNumbersRejectMissingAndInvalid() {
        assertEquals(17.5,smartSpecNumber("17,5",0.1,200.0)!!,0.001)
        assertNull(smartSpecNumber("",0.1,200.0))
        assertNull(smartSpecNumber("NaN",0.1,200.0))
        assertNull(smartSpecNumber("201",0.1,200.0))
        assertNull(smartSpecNumber("1e1",0.1,200.0))
    }
    @Test fun filterRangesRejectReversedAndUnknownNumbers() {
        assertTrue(validSearchFilterRanges(mapOf("priceFrom" to "1000","priceTo" to "2000","mileageFrom" to "0")))
        assertFalse(validSearchFilterRanges(mapOf("priceFrom" to "2000","priceTo" to "1000")))
        assertFalse(validSearchFilterRanges(mapOf("yearFrom" to "1949")))
        assertFalse(validSearchFilterRanges(mapOf("powerTo" to "2001")))
        assertFalse(validSearchFilterRanges(mapOf("rangeFrom" to "NaN")))
    }
    @Test fun smartSuggestionsHandleTyposAndAliases() {
        assertEquals(listOf("Golf"),smartCatalogSuggestions("Glof",listOf("Golf","Polo","Passat")))
        assertEquals(listOf("Volkswagen"),smartCatalogSuggestions("VW",listOf("Audi","Volkswagen")))
        assertEquals(emptyList<String>(),smartCatalogSuggestions("A4",listOf("A5","A6")))
    }
    @Test fun historyIsBoundedAndDeduplicated() {
        assertEquals(listOf("Golf","Audi"),smartSearchHistory(listOf("Audi","Golf")," Golf "))
        assertEquals(12,smartSearchHistory((1..20).map{ "car $it" },"new").size)
    }
}
