package ch.luma.auto

import org.junit.Assert.*
import org.junit.Test

class LimbaWizardTest {
    @Test fun resumeRequiresPhotoSelection() {
        assertEquals(5,wizardResumeStep(9))
        assertEquals(2,wizardResumeStep(2))
        assertEquals(0,wizardResumeStep(-1))
    }
    @Test fun requiredNumbersUseExactIntegerLimits() {
        assertTrue(wizardValidInteger("0",0,1500000))
        assertTrue(wizardValidInteger(" 100 ",1,2000))
        for(value in listOf("","1.5","1e3","-1","2001","999999999999999999")) assertFalse(wizardValidInteger(value,1,2000))
    }
}
