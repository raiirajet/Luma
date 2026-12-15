package ch.luma.auto

import org.junit.Assert.*
import org.junit.Test

class LimbaDetailEvidenceTest {
    @Test fun missingIsNotZero() {
        assertNull(knownDetailNumber(null))
        assertNull(knownDetailNumber("0"))
        assertNull(knownDetailNumber(Double.NaN))
        assertNull(knownDetailNumber(Double.POSITIVE_INFINITY))
        assertNull(knownDetailNumber(-1))
        assertEquals(0.0, knownDetailNumber(0)!!, 0.0)
        assertNull(knownDetailNumber(0, 1.0))
        assertNull(knownDetailNumber(101, 0.0, 100.0))
    }
    @Test fun publicActionsRequireActiveRealListing() {
        assertEquals(DetailActionEligibility(true,true,true,true,true), detailActionEligibility(true,true,false,true,true))
        assertEquals(DetailActionEligibility(false,true,true,true,false), detailActionEligibility(true,true,true,true,true))
        assertEquals(DetailActionEligibility(false,false,false,false,false), detailActionEligibility(false,true,false,true,true))
        assertEquals(DetailActionEligibility(false,true,false,false,false), detailActionEligibility(true,false,false,true,true))
        assertEquals(DetailActionEligibility(false,true,false,false,false), detailActionEligibility(true,true,false,false,true))
        assertEquals(DetailActionEligibility(false,true,false,false,false), detailActionEligibility(true,true,false,true,false))
    }
}
