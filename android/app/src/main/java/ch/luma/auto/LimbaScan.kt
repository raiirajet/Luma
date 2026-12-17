package ch.luma.auto

import kotlin.math.abs
import kotlin.math.ln
import kotlin.math.sqrt

// Pure advisory heuristics; not a classifier or a vehicle diagnosis.
internal object LimbaScan {
    const val size=64
    private const val count=size*size
    data class Sample(val gray:DoubleArray,val contrast:Double,val aspect:Double,val colors:DoubleArray,val issues:List<String>,val digest:String?)
    val views=listOf("scanFront","scanRear","scanLeft","scanRight","scanInterior")
    fun missing(selected:Collection<String>)=views.filterNot{it in selected}
    fun pixels(argb:IntArray,width:Int,height:Int,digest:String?=null):Sample{
        require(argb.size==count&&width>0&&height>0)
        val gray=DoubleArray(count);val colors=DoubleArray(3)
        var sum=0.0;var dark=0;var light=0
        for(i in argb.indices){
            val p=argb[i];val a=(p ushr 24)/255.0
            val r=((p ushr 16) and 255)*a+255*(1-a)
            val g=((p ushr 8) and 255)*a+255*(1-a)
            val b=(p and 255)*a+255*(1-a)
            val y=.299*r+.587*g+.114*b;gray[i]=y;sum+=y;colors[0]+=r;colors[1]+=g;colors[2]+=b
            if(y<45)dark++;if(y>240)light++
        }
        for(i in colors.indices)colors[i]/=count
        val mean=sum/count;val contrast=sqrt(gray.sumOf{(it-mean)*(it-mean)}/count)
        var lap=0.0;var lapSq=0.0;var n=0
        for(y in 1..62)for(x in 1..62){val i=y*64+x;val v=4*gray[i]-gray[i-1]-gray[i+1]-gray[i-64]-gray[i+64];lap+=v;lapSq+=v*v;n++}
        val detail=lapSq/n-(lap/n)*(lap/n)
        val issues=mutableListOf<String>()
        if(minOf(width,height)<480||maxOf(width,height)<640)issues.add("scanResolution")
        if(mean<65||dark.toDouble()/count>.65)issues.add("scanDark")
        if(mean>205||light.toDouble()/count>.65)issues.add("scanBright")
        if(detail<35||contrast<10)issues.add("scanBlur")
        return Sample(gray,contrast,width.toDouble()/height,colors,issues,digest)
    }
    fun similar(a:Sample,b:Sample):Boolean {
        if(a.digest!=null&&a.digest==b.digest)return true
        if(a.contrast<12||b.contrast<12)return false
        val shifts=DoubleArray(3){a.colors[it]-b.colors[it]}
        val offset=.299*shifts[0]+.587*shifts[1]+.114*shifts[2]
        val direct=shifts.all{abs(it)<=8}
        val exposure=abs(offset)<=18&&shifts.all{abs(it-offset)<=4}
        if(!direct&&!exposure)return false
        for(turn in 0..3){
            if(abs(ln(if(turn%2==1)a.aspect*b.aspect else a.aspect/b.aspect))>.08)continue
            var delta=0.0;var adjusted=0.0
            for(y in 0 until size)for(x in 0 until size){
                val j=when(turn){0->y*size+x;1->x*size+63-y;2->(63-y)*size+63-x;else->(63-x)*size+y}
                val diff=a.gray[y*size+x]-b.gray[j];delta+=abs(diff);adjusted+=abs(diff-offset)
            }
            if(direct&&delta/count<=5||exposure&&adjusted/count<=4)return true
        }
        return false
    }
}
