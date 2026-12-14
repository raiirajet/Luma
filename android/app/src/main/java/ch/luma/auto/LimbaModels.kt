package ch.luma.auto

import org.json.JSONObject

data class LimbaRadius(val placeId: String, val km: Int) {
    fun request() = mapOf("placeId" to placeId, "km" to km)
}

data class LimbaPlace(val id: String, val name: String, val country: String, val region: String)
data class LimbaSearchPage(val items: List<JSONObject>, val nextCursor: String?)
data class LimbaDealerProfile(
    val uid: String, val companyName: String, val country: String, val city: String,
    val website: String, val published: Boolean
)
data class LimbaDealerDay(val date: String, val views: Int, val inquiries: Int)
data class LimbaDealerStatistics(val views: Int, val inquiries: Int, val days: Int, val daily: List<LimbaDealerDay> = emptyList())

