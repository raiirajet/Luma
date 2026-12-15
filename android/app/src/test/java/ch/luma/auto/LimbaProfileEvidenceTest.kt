package ch.luma.auto

import org.junit.Assert.*
import org.junit.Test

class LimbaProfileEvidenceTest {
    @Test fun rolesRequireExplicitServerBoolean() {
        assertTrue(profileRoleAllowed(true,false,false))
        assertTrue(profileRoleAllowed(false,true,false))
        assertTrue(profileRoleAllowed(false,false,true))
        assertFalse(profileRoleAllowed(null,false,null))
        assertFalse(profileRoleAllowed("true",1,false))
    }
    @Test fun guestAndEmptyCountsAreNotDisplayed() {
        assertNull(profileLoadedCount(false,5))
        assertNull(profileLoadedCount(true,0))
        assertNull(profileLoadedCount(true,-1))
        assertEquals(5,profileLoadedCount(true,5))
    }
}
