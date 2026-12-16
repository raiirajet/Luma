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
    @Test fun jpegEncoderOutputMustNotContainMetadataHeaders() {
        fun bytes(vararg values:Int) = values.map { it.toByte() }.toByteArray()
        val head=bytes(255,216)
        val scan=bytes(255,218,0,2,42,255,217)
        assertTrue(listingJpegMetadataFree(head+bytes(255,224,0,4,1,2)+scan))
        for(marker in listOf(225,237,254)) assertFalse(listingJpegMetadataFree(head+bytes(255,marker,0,4,1,2)+scan))
        assertFalse(listingJpegMetadataFree(head+bytes(255,224,255,255)+scan))
        assertFalse(listingJpegMetadataFree(head+scan.copyOf(scan.size-1)))
    }
    @Test fun priceChartUsesOnlyRealTimestampedEvents() {
        assertTrue(recordedPriceChart(listOf(1L to 20L)).isEmpty())
        assertTrue(recordedPriceChart(listOf(1L to 20L,1L to 10L)).isEmpty())
        val points=recordedPriceChart(listOf(100L to 10L,10L to 30L,40L to 20L,80L to 0L))
        assertEquals(3,points.size)
        assertEquals(0f,points.first().x,0.001f);assertEquals(0f,points.first().y,0.001f)
        assertEquals(1f/3,points[1].x,0.001f);assertEquals(0.5f,points[1].y,0.001f)
        assertEquals(1f,points.last().x,0.001f);assertEquals(1f,points.last().y,0.001f)
        assertEquals(0.5f,recordedPriceChart(listOf(1L to 20L,2L to 20L)).first().y,0.001f)
    }
    @Test fun freeCropRetainsUserSelectedArea() {
        assertEquals(PhotoCropBounds(100,120,600,360),freeListingPhotoCropBounds(1000,600,intArrayOf(10,20,30,20)))
        assertEquals(PhotoCropBounds(0,0,1,1),freeListingPhotoCropBounds(1,1,intArrayOf(95,95,0,0)))
        assertThrows(IllegalArgumentException::class.java){freeListingPhotoCropBounds(800,600,intArrayOf(50,0,50,0))}
        assertThrows(IllegalArgumentException::class.java){freeListingPhotoCropBounds(800,600,intArrayOf(-1,0,0,0))}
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
