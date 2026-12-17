package ch.luma.auto

import org.junit.Assert.*
import org.junit.Test

class LimbaScanTest {
    private fun grid(fn:(Int,Int)->Int)=IntArray(64*64){i->val v=fn(i%64,i/64);0xff000000.toInt() or (v shl 16) or (v shl 8) or v}
    @Test fun rotatedDuplicatesRespectAspect(){
        fun pattern(x:Int,y:Int)=if(x<20)40 else if(y<15)220 else 120
        val original=LimbaScan.pixels(grid(::pattern),800,600)
        assertTrue(LimbaScan.similar(original,LimbaScan.pixels(grid{x,y->pattern(y,63-x)},600,800)))
        assertTrue(LimbaScan.similar(original,LimbaScan.pixels(grid{x,y->pattern(63-x,63-y)},800,600)))
        assertFalse(LimbaScan.similar(original,LimbaScan.pixels(grid{x,y->pattern(y,63-x)},800,600)))
        assertTrue(LimbaScan.similar(original,LimbaScan.pixels(grid{x,y->pattern(x,y)+15},800,600)))
        assertFalse(LimbaScan.similar(original,LimbaScan.pixels(grid{x,y->pattern(x,y)+25},800,600)))
        val color=IntArray(64*64){i->val v=pattern(i%64,i/64);0xff000000.toInt() or ((v+15) shl 16) or (v shl 8) or v}
        assertFalse(LimbaScan.similar(original,LimbaScan.pixels(color,800,600)))
    }
    @Test fun flagsAndDuplicates(){
        val dark=LimbaScan.pixels(grid{_,_->20},640,480)
        assertTrue("scanDark" in dark.issues);assertTrue("scanBlur" in dark.issues)
        val bright=LimbaScan.pixels(grid{_,_->250},640,480)
        assertTrue("scanBright" in bright.issues);assertFalse(LimbaScan.similar(dark,bright))
        val sharp=LimbaScan.pixels(grid{x,y->if((x/4+y/4)%2==1)220 else 40},800,600)
        assertTrue(sharp.issues.isEmpty());assertTrue(LimbaScan.similar(sharp,sharp))
        val inverse=LimbaScan.pixels(grid{x,y->if((x/4+y/4)%2==1)40 else 220},800,600)
        assertFalse(LimbaScan.similar(sharp,inverse))
        assertTrue("scanResolution" in LimbaScan.pixels(grid{_,_->120},320,240).issues)
        assertFalse(LimbaScan.similar(dark,dark));assertTrue(LimbaScan.similar(dark.copy(digest="same"),dark.copy(digest="same")))
        assertEquals(listOf("scanRear","scanLeft","scanRight"),LimbaScan.missing(listOf("scanFront","scanInterior")))
    }
}
