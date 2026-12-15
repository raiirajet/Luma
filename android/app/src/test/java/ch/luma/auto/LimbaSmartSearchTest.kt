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
    @Test fun historyIsBoundedAndDeduplicated() {
        assertEquals(listOf("Golf","Audi"),smartSearchHistory(listOf("Audi","Golf")," Golf "))
        assertEquals(12,smartSearchHistory((1..20).map{ "car $it" },"new").size)
    }
}
