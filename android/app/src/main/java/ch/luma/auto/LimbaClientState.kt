package ch.luma.auto

import java.text.Normalizer
import java.util.Locale

private val catalogAccents = Regex("[\u0300-\u036f]")
private val catalogSeparators = Regex("[\\s._’'\\-]+")
internal val brandAliases = mapOf(
    "mercedes" to "Mercedes-Benz", "vw" to "Volkswagen", "mini cooper" to "Mini",
    "landrover" to "Land Rover", "gtr" to "Nissan", "ssang yong" to "SsangYong"
)
internal fun normalizeCatalogName(value: String): String = Normalizer.normalize(value.trim(), Normalizer.Form.NFKD)
    .replace(catalogAccents, "").replace(catalogSeparators, " ").lowercase(Locale.ROOT)

internal val searchFilterLengths = mapOf(
    "keyword" to 120, "make" to 35, "model" to 65, "priceTo" to 12, "yearFrom" to 4,
    "mileageTo" to 12, "fuel" to 16, "transmission" to 16, "body" to 16, "sellerType" to 20,
    "priceFrom" to 12, "yearTo" to 4, "mileageFrom" to 12, "powerFrom" to 10, "powerTo" to 10,
    "engineTerm" to 80, "capacityFrom" to 10, "capacityTo" to 10,
    "equipmentTerm" to 120, "consumptionTo" to 10, "electricConsumptionTo" to 10, "batteryCapacityFrom" to 10, "rangeFrom" to 10
)
internal val legacySearchFields = mapOf(
    "priceTo" to "maxPrice", "priceFrom" to "minPrice", "mileageFrom" to "minMileage",
    "mileageTo" to "maxMileage", "powerFrom" to "minPower", "powerTo" to "maxPower",
    "capacityFrom" to "minCapacity", "capacityTo" to "maxCapacity", "engineTerm" to "engineQuery",
    "sellerType" to "sellerFilter"
)

internal val limbaScreens = setOf("home", "swipe", "favorites", "performance", "settings", "searches", "messages", "notifications", "mine", "account", "discover")
internal fun validStoredRadius(id: String, km: Int): Boolean = id.matches(Regex("gn-[0-9]{1,10}")) && km in setOf(25, 50, 100, 250)

/** Listing badges require a current public listing and real, matching evidence. */
internal fun isNewCard(createdAt: Long, now: Long, real: Boolean): Boolean =
    real && createdAt > 0 && createdAt <= now && now - createdAt <= 7L * 86400000L
internal fun cardPriceDrop(real: Boolean, price: Double, previous: Double, observed: Double, matchesId: Boolean): Boolean =
    real && matchesId && price.isFinite() && price > 0 && previous.isFinite() && observed == price && previous > price

/** Presentation must preserve missing values, including unknown mileage vs actual zero. */
internal fun knownDetailNumber(value: Any?, min: Double = 0.0, max: Double = Double.MAX_VALUE): Double? =
    (value as? Number)?.toDouble()?.takeIf { it.isFinite() && it >= min && it <= max }
internal data class DetailActionEligibility(val message: Boolean, val save: Boolean, val compare: Boolean, val share: Boolean, val report: Boolean)
internal fun detailActionEligibility(active: Boolean, live: Boolean, owner: Boolean, backendReady: Boolean, validSeller: Boolean): DetailActionEligibility {
    val publicLive = active && live && backendReady && validSeller
    return DetailActionEligibility(publicLive && !owner, active, publicLive, publicLive, publicLive && !owner)
}

/** The dashboard displays only actual loaded account entries and explicit server roles. */
internal fun profileRoleAllowed(moderator: Any?, privacyAdmin: Any?, dealerAdmin: Any?): Boolean =
    listOf(moderator, privacyAdmin, dealerAdmin).any { it == true }
internal fun profileLoadedCount(signedIn: Boolean, count: Int): Int? = count.takeIf { signedIn && it > 0 }

/** Resume no later than photo selection: selected private files are session-bound. */
internal fun wizardResumeStep(step:Int):Int = step.coerceIn(0,5)
internal fun wizardValidInteger(value:String,min:Int,max:Int):Boolean = value.trim().matches(Regex("[0-9]+")) && value.trim().toIntOrNull()?.let { it in min..max } == true

/** JPEG output is re-encoded, never copied. Reject metadata-bearing APP1/APP13/COM headers.
 * Only inspect the bounded encoder output up to the first scan, not untrusted source files. */
internal fun listingJpegMetadataFree(bytes: ByteArray): Boolean {
    fun u(i: Int) = bytes[i].toInt() and 255
    if (bytes.size < 8 || u(0)!=255 || u(1)!=216 || u(bytes.size-2)!=255 || u(bytes.size-1)!=217) return false
    var pos=2
    while(pos+3<bytes.size) {
        if(u(pos++)!=255) return false
        while(pos<bytes.size && u(pos)==255) pos++
        if(pos+2>=bytes.size) return false
        val marker=u(pos++)
        if(marker==225 || marker==237 || marker==254) return false
        if(marker==0 || marker==216 || marker==217 || marker in 208..215) return false
        val length=u(pos)*256+u(pos+1)
        if(length<2 || pos+length>bytes.size-2) return false
        if(marker==218) return pos+length<bytes.size-2
        pos+=length
    }
    return false
}

/** Percentage margins on the oriented, bounded image; minimum retained span 5%. */
internal fun freeListingPhotoCropBounds(width:Int,height:Int,margins:IntArray):PhotoCropBounds {
    require(width in 1..1600 && height in 1..1600 && margins.size==4 && margins.all{it in 0..95})
    require(margins[0]+margins[2]<=95 && margins[1]+margins[3]<=95)
    val x=width*margins[0]/100;val y=height*margins[1]/100
    return PhotoCropBounds(x,y,(width-width*margins[2]/100-x).coerceAtLeast(1),(height-height*margins[3]/100-y).coerceAtLeast(1))
}

/** Center crop without stretching. Called only after bounded decoding. */
internal data class PhotoCropBounds(val x: Int, val y: Int, val width: Int, val height: Int)
internal fun listingPhotoCropBounds(width: Int, height: Int): PhotoCropBounds {
    require(width in 1..1600 && height in 1..1600)
    val w = minOf(width, (height * 4 / 3).coerceAtLeast(1))
    val h = minOf(height, (width * 3 / 4).coerceAtLeast(1))
    return PhotoCropBounds((width-w)/2, (height-h)/2, w, h)
}


// Mirrors functions/smart-search.mjs. Typos only for non-numeric identity tokens.
private val smartAliases = mapOf(
    "vw" to "volkswagen", "merc" to "mercedes", "mercedesbenz" to "mercedes",
    "landrover" to "land rover", "gtr" to "gt r", "eauto" to "electric", "elektro" to "electric",
    "elektrisch" to "electric", "ev" to "electric", "benzin" to "petrol", "gasoline" to "petrol",
    "automatik" to "automatic", "automat" to "automatic", "schaltgetriebe" to "manual",
    "kombi" to "wagon", "estate" to "wagon", "limousine" to "sedan"
)
internal fun smartTokens(value: String): List<String> =
    Normalizer.normalize(value.take(12000), Normalizer.Form.NFKD).replace(Regex("\\p{M}"), "")
        .lowercase(Locale.ROOT).replace(Regex("[^\\p{L}\\p{N}]+"), " ").trim().split(Regex("\\s+"))
        .filter { it.isNotBlank() }.flatMap { (smartAliases[it] ?: it).split(" ") }

internal fun smartNear(a: String, b: String): Boolean {
    if (a == b) return true
    if (a.length < 4 || b.length < 4 || (a+b).any { it in '0'..'9' } || kotlin.math.abs(a.length-b.length)>1) return false
    var i=0; var j=0; var edits=0
    while (i<a.length && j<b.length) {
        if (a[i]==b[j]) { i++; j++; continue }
        if (++edits>1) return false
        if (a.length==b.length) {
            if (j+1<b.length && i+1<a.length && a[i]==b[j+1] && a[i+1]==b[j]) { i+=2; j+=2 }
            else { i++; j++ }
        } else if (a.length>b.length) i++ else j++
    }
    return edits+a.length-i+b.length-j<=1
}

internal fun smartTextMatch(query: String, value: String, identity: String = value): Boolean {
    val wanted=smartTokens(query)
    if (wanted.isEmpty()) return query.isBlank()
    if (wanted.size>24) return false
    val actual=smartTokens(value); val names=smartTokens(identity)
    return wanted.all { q ->
        actual.any { token -> token==q || (q.length>=3 && q.none { it in '0'..'9' } && token.startsWith(q)) } ||
            names.any { smartNear(q,it) }
    }
}
internal fun smartSearchHistory(previous: List<String>, term: String): List<String> {
    val clean=term.trim().take(120)
    return (listOf(clean)+previous).filter { it.isNotBlank() && it.length<=120 }.distinct().take(12)
}


internal data class SmartSpecRange(val field:String,val min:Double,val max:Double,val minimum:Boolean)
internal val smartSpecRanges=linkedMapOf(
    "consumptionTo" to SmartSpecRange("consumptionL100km",0.1,100.0,false),
    "electricConsumptionTo" to SmartSpecRange("electricConsumptionKwh100km",0.1,200.0,false),
    "batteryCapacityFrom" to SmartSpecRange("batteryCapacityKwh",0.1,500.0,true),
    "rangeFrom" to SmartSpecRange("electricRangeKm",1.0,2000.0,true)
)
internal val smartSpecFilterKeys=setOf("equipmentTerm")+smartSpecRanges.keys
internal fun smartSpecNumber(raw:String,min:Double,max:Double):Double? {
    val text=raw.trim()
    if(!text.matches(Regex("[0-9]+([.,][0-9]{1,3})?")))return null
    return text.replace(',','.').toDoubleOrNull()?.takeIf{it.isFinite()&&it in min..max}
}


internal fun validSearchFilterRanges(filters:Map<String,String>):Boolean {
    for((from,to,max) in listOf(Triple("priceFrom","priceTo",999999999),Triple("yearFrom","yearTo",2100),Triple("mileageFrom","mileageTo",1500000),Triple("powerFrom","powerTo",2000),Triple("capacityFrom","capacityTo",12000))){
        for(key in listOf(from,to)){
            val raw=filters[key].orEmpty().trim()
            if(raw.isBlank())continue
            val value=raw.toIntOrNull() ?: return false
            if(!raw.matches(Regex("[0-9]+"))||value>max||value<(if(key.startsWith("year"))1950 else 0))return false
        }
        val a=filters[from]?.toIntOrNull();val b=filters[to]?.toIntOrNull()
        if(a!=null&&b!=null&&a>b)return false
    }
    return smartSpecRanges.all{(key,range)->filters[key].isNullOrBlank()||smartSpecNumber(filters.getValue(key),range.min,range.max)!=null}
}


internal fun smartCatalogSuggestions(query:String, values:List<String>, limit:Int=60):List<String> {
    val clean=query.trim()
    val unique=values.filter{it.isNotBlank()&&it.length<=120}.distinct()
    if(clean.isEmpty())return unique
    val prefix=smartTokens(clean).joinToString(" ")
    return unique.filter{smartTextMatch(clean,it)}.sortedWith(compareBy<String>{if(smartTokens(it).joinToString(" ").startsWith(prefix))0 else 1}.thenBy{it.lowercase(java.util.Locale.ROOT)}).take(limit)
}


/** Actual price events only; normalized chronological coordinates (0..1). */
internal data class RecordedPricePoint(val x:Float,val y:Float)
internal fun recordedPriceChart(events:List<Pair<Long,Long>>):List<RecordedPricePoint>{
    val rows=events.filter{it.first>0&&it.second in 1..999999999L}.sortedBy{it.first}
    if(rows.size<2||rows.first().first==rows.last().first)return emptyList()
    val low=rows.minOf{it.second};val high=rows.maxOf{it.second}
    return rows.map{(time,value)->RecordedPricePoint(
        ((time-rows.first().first).toDouble()/(rows.last().first-rows.first().first)).toFloat(),
        if(low==high)0.5f else (1-((value-low).toDouble()/(high-low))).toFloat()
    )}
}

internal fun comparisonIds(values: List<Any?>): List<String> = values.filterIsInstance<String>()
    .filter { it.isNotBlank() && it.length <= 1500 && '/' !in it && !it.startsWith("demo-") }.distinct().take(4)
internal fun comparisonDiffers(values: List<Any?>): Boolean = values.filterNotNull().filter { it != "" }.distinct().size > 1
internal fun comparisonAnnualCost(energy: Double?, other: Double?): Double? {
    if (energy == null || other == null || !energy.isFinite() || !other.isFinite() || energy !in 0.0..100000000.0 || other !in 0.0..100000000.0) return null
    return energy + other
}

internal fun comparisonConsumptionCost(consumption: Double?, distance: Double?, rate: Double?, other: Double?): Double? {
    if (consumption == null || distance == null || rate == null || other == null ||
        !consumption.isFinite() || !distance.isFinite() || !rate.isFinite() || !other.isFinite() ||
        consumption !in 0.1..200.0 || distance !in 0.0..1000000.0 || rate !in 0.0..1000.0 || other !in 0.0..100000000.0) return null
    return distance * consumption * rate / 100 + other
}


internal data class DriveCar(val id:String,val make:String="",val model:String="",val body:String="",val fuel:String="",val country:String="",val active:Boolean=true)
internal data class DriveEvent(val id:String,val kind:String,val at:Long)
internal data class DrivePrefs(val favorites:Boolean=false,val searches:Boolean=false,val swipes:Boolean=false,val history:List<DriveEvent> = emptyList())
internal data class DriveSearch(val make:String="",val body:String="",val fuel:String="",val countries:Set<String> = emptySet(),val model:String="")
internal data class DriveRank(val car:DriveCar,val reasons:List<String>,val seen:Boolean,val score:Int,val index:Int)
internal fun driveId(id:String)=id.matches(Regex("[A-Za-z0-9_-]{1,128}"))&&!id.startsWith("demo-")&&!id.startsWith("preview-")
private fun driveNorm(value:String)=value.trim().lowercase(Locale.ROOT).take(80)
internal fun normalizeDrivePrefs(p:DrivePrefs,now:Long):DrivePrefs = p.copy(history=if(!p.swipes)emptyList() else p.history.filter{driveId(it.id)&&it.kind in setOf("view","skip","interest")&&it.at in (now-30L*86400000)..now}.distinctBy{it.id}.take(100))
internal fun driveRecord(raw:DrivePrefs,car:DriveCar,kind:String,now:Long):DrivePrefs{
    val p=normalizeDrivePrefs(raw,now)
    if(!p.swipes||!car.active||!driveId(car.id)||kind !in setOf("view","skip","interest"))return p
    if(kind=="view"&&p.history.any{it.id==car.id&&it.kind!="view"})return p
    return p.copy(history=(listOf(DriveEvent(car.id,kind,now))+p.history.filter{it.id!=car.id}).take(100))
}
internal fun driveSimilarity(a:DriveCar,b:DriveCar):Int{
    if(!a.active||!b.active||!driveId(a.id)||!driveId(b.id)||a.id==b.id)return 0
    fun eq(a:String,b:String)=driveNorm(a).isNotBlank()&&driveNorm(a)==driveNorm(b)
    val make=eq(a.make,b.make)
    return (if(make)3 else 0)+(if(make&&eq(a.model,b.model))4 else 0)+(if(eq(a.body,b.body))2 else 0)+(if(eq(a.fuel,b.fuel))1 else 0)
}
internal fun driveRank(pool:List<DriveCar>,raw:DrivePrefs,favorites:Set<String>,searches:List<DriveSearch>,references:List<DriveCar>,now:Long):List<DriveRank>{
    val p=normalizeDrivePrefs(raw,now)
    val real=pool.filter{it.active&&driveId(it.id)}.distinctBy{it.id}
    val ref=(references.filter{it.active&&driveId(it.id)}+real).associateBy{it.id}
    val fav=if(p.favorites)favorites.mapNotNull(ref::get).take(100)else emptyList()
    val signals=if(p.swipes)p.history.filter{it.kind=="interest"}.mapNotNull{ref[it.id]}else emptyList()
    val history=p.history.associate{it.id to it.kind}
    val rows=real.mapIndexed{index,car->
        val reasons=mutableListOf<String>();var score=0
        if(p.favorites&&(car.id in favorites||fav.any{driveSimilarity(it,car)>=3})){score+=4;reasons.add("driveReasonFavorite")}
        if(p.searches&&searches.take(20).any{s->
            val fields=listOf(s.make to car.make,s.model to car.model,s.body to car.body,s.fuel to car.fuel).filter{driveNorm(it.first).isNotBlank()}
            fields.isNotEmpty()&&fields.all{driveNorm(it.first)==driveNorm(it.second)}&&(s.countries.isEmpty()||car.country in s.countries)
        }){score+=3;reasons.add("driveReasonSearch")}
        if(p.swipes&&signals.any{driveSimilarity(it,car)>=3}){score+=2;reasons.add("driveReasonSwipe")}
        val seen=car.id in history
        if(seen)score-=if(history[car.id]=="skip")8 else 3
        DriveRank(car,reasons,seen,score,index)
    }
    if(!p.favorites&&!p.searches&&!p.swipes)return rows
    val remaining=rows.sortedWith(compareByDescending<DriveRank>{it.score}.thenBy{it.index}).toMutableList()
    val out=mutableListOf<DriveRank>()
    while(remaining.isNotEmpty()){
        var i=0
        if(out.size%3==2&&remaining.size>1){
            val last=driveNorm(out.last().car.make)
            val other=remaining.indexOfFirst{!it.seen&&driveNorm(it.car.make).isNotBlank()&&driveNorm(it.car.make)!=last}
            if(other>=0)i=other
        }
        out.add(remaining.removeAt(i))
    }
    return out
}
internal fun driveDeck(previous:List<String>,ranked:List<String>):List<String>{
    val available=ranked.toHashSet()
    val kept=previous.distinct().filter{it in available}
    val known=kept.toHashSet()
    return kept+ranked.filter{known.add(it)}
}
