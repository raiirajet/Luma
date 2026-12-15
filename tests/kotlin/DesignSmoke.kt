package ch.luma.auto

import kotlin.math.pow
private fun luminance(color: Int): Double {
    fun linear(n: Int): Double { val v=n/255.0; return if(v<=.04045) v/12.92 else ((v+.055)/1.055).pow(2.4) }
    return .2126*linear((color ushr 16) and 255)+.7152*linear((color ushr 8) and 255)+.0722*linear(color and 255)
}
private fun contrast(a:Int,b:Int): Double { val x=luminance(a);val y=luminance(b);return (maxOf(x,y)+.05)/(minOf(x,y)+.05) }
fun main() {
    for (dark in listOf(false,true)) {
        check(contrast(LimbaDesign.ink(dark),LimbaDesign.surface(dark))>=4.5)
        check(contrast(LimbaDesign.muted(dark),LimbaDesign.surface(dark))>=4.5)
        check(contrast(LimbaDesign.accentText(dark),LimbaDesign.surface(dark))>=4.5)
        check(contrast(LimbaDesign.White,LimbaDesign.buttonFill(dark))>=4.5)
        check(contrast(LimbaDesign.ink(dark),LimbaDesign.selection(dark))>=4.5)
    }
    check(LimbaDesign.twoColumns(700,1f));check(!LimbaDesign.twoColumns(699,1f));check(!LimbaDesign.twoColumns(800,1.5f))
    println("PASS semantic palette contrast and tablet breakpoints")
    val policy = LimbaExportPolicy(maxBytes = 10, maxRequests = 2, maxCursors = 2)
    policy.request(); policy.request(); check(runCatching { policy.request() }.isFailure)
    policy.page(4); policy.page(6); check(runCatching { policy.page(1) }.isFailure)
    policy.finalSize(10); check(runCatching { policy.finalSize(11) }.isFailure)
    val seen = mutableSetOf<String>()
    check(policy.cursor("a", seen)=="a"); check(runCatching { policy.cursor("a",seen) }.isFailure)
    check(runCatching { policy.cursor(3,seen) }.isFailure); check(runCatching { policy.cursor("",seen) }.isFailure)
    check(policy.cursor("b",seen)=="b"); check(runCatching { policy.cursor("c",seen) }.isFailure)
    check(policy.cursor(null,seen)==null)
    println("PASS native export request, cursor and byte limits")
    val estimate = checkNotNull(LimbaBorderless.estimate(10000.0,1000.0,10.0,20.0,300.0))
    check(estimate.customs == 1100.0 && estimate.tax == 2420.0 && estimate.total == 14820.0)
    check(LimbaBorderless.estimate(10000.0,0.0,101.0,0.0,0.0) == null)
    check(LimbaBorderless.estimate(10000.0,Double.NaN,0.0,0.0,0.0) == null)
    println("PASS native Borderless estimate and input bounds")
    check(LimbaMediaPolicy.valid(1,1,"add",true));check(!LimbaMediaPolicy.valid(6,6,"add",true))
    check(!LimbaMediaPolicy.valid(1,0,"remove",false));check(LimbaMediaPolicy.valid(2,0,"remove",false))
    check(!LimbaMediaPolicy.valid(2,2,"replace",true));check(!LimbaMediaPolicy.valid(2,1,"replace",false))
    val mediaUrl="https://firebasestorage.googleapis.com/v0/b/test/o/listings%2Falice%2Fcar%2Fclean-0.jpg?alt=media"
    check(LimbaMediaPolicy.rulePhotoPath(mediaUrl,"test")=="listings/alice/car/clean-0.jpg")
    check(LimbaMediaPolicy.rulePhotoPath(mediaUrl+"&token=secret","test")==null)
    check(LimbaMediaPolicy.rulePhotoPath(mediaUrl,"foreign")==null)
    println("PASS media policy and token-free URL validation")
}
