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
    @Test fun photoCenterCropKeepsCoordinatesAndBounds() {
        assertEquals(PhotoCropBounds(0,0,800,600), listingPhotoCropBounds(800,600))
        assertEquals(PhotoCropBounds(0,175,600,450), listingPhotoCropBounds(600,800))
        assertEquals(PhotoCropBounds(300,0,800,600), listingPhotoCropBounds(1400,600))
        assertEquals(PhotoCropBounds(0,0,1,1), listingPhotoCropBounds(1,1))
        assertThrows(IllegalArgumentException::class.java) { listingPhotoCropBounds(0,600) }
        assertThrows(IllegalArgumentException::class.java) { listingPhotoCropBounds(1601,600) }
    }
}
