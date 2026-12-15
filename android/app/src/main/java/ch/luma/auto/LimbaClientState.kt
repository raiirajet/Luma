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
    "engineTerm" to 80, "capacityFrom" to 10, "capacityTo" to 10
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

/** Center crop without stretching. Called only after bounded decoding. */
internal data class PhotoCropBounds(val x: Int, val y: Int, val width: Int, val height: Int)
internal fun listingPhotoCropBounds(width: Int, height: Int): PhotoCropBounds {
    require(width in 1..1600 && height in 1..1600)
    val w = minOf(width, (height * 4 / 3).coerceAtLeast(1))
    val h = minOf(height, (width * 3 / 4).coerceAtLeast(1))
    return PhotoCropBounds((width-w)/2, (height-h)/2, w, h)
}
