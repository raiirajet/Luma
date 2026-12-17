package ch.luma.auto

import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant

/** One explicit, in-memory export. No partial output, storage or implicit retry. */
internal class LimbaPrivacyExport(
    private val current: () -> Boolean,
    private val call: (Map<String, Any>, (Result<Map<*, *>>) -> Unit) -> Unit,
    private val localComparisonIds: List<String> = emptyList(),
    private val localDrivePreferences: JSONObject = JSONObject(),
    private val localPhotoMetadata: Any = JSONObject.NULL,
    private val done: (Result<ByteArray>) -> Unit
) {
    private val budget = LimbaExportPolicy()
    private val scopes = listOf("account", "preferences", "favorites", "drafts", "alerts", "notifications", "listings", "listingReports", "chatReports", "threads", "photoUploads", "photoReplacementJobs", "trustAudit", "trustReviewerAudit", "vehiclePassEntries", "vehiclePassEvidence", "vehiclePassGrants", "vehiclePassAudit", "vehiclePassReceived", "vehiclePassAccessAudit", "sellerReviewsWritten", "sellerReviewsReceived", "sellerReviewReports")
    private val output = JSONObject()
    private var finished = false
    private fun fail(message: String) {
        if (!finished) { finished = true; if (current()) done(Result.failure(IllegalStateException(message))) }
    }
    private fun active() = !finished && current()

    private fun collect(scope: String, entity: String? = null, complete: (JSONArray) -> Unit) {
        val rows = JSONArray()
        val seen = mutableSetOf<String>()
        fun nextPage(cursor: String?) {
            if (!active()) return
            try { budget.request() } catch (_: IllegalStateException) { fail("Export request limit reached"); return }
            val args = mutableMapOf<String, Any>("scope" to scope)
            if (cursor != null) args["cursor"] = cursor
            if (entity != null) args[if (scope == "listingHistory") "listingId" else "threadId"] = entity
            call(args) callback@{ result ->
                if (!active()) return@callback
                val payload = result.getOrNull() ?: run { fail("Export request failed"); return@callback }
                try {
                    val page = payload["items"] as? List<*> ?: error("Invalid export items")
                    check(payload.containsKey("next"))
                    val json = JSONArray(page)
                    budget.page(json.toString().toByteArray(Charsets.UTF_8).size)
                    for (i in 0 until json.length()) rows.put(json.getJSONObject(i))
                    val next = budget.cursor(payload["next"], seen)
                    if (next == null) complete(rows) else nextPage(next)
                } catch (_: Exception) { fail("Invalid or oversized export") }
            }
        }
        nextPage(null)
    }

    fun start() {
        fun children(parent: String, scope: String, key: String, target: String, complete: () -> Unit) {
            val parents = output.getJSONArray(parent)
            val all = JSONArray()
            fun next(index: Int) {
                if (!active()) return
                if (index == parents.length()) { output.put(target, all); complete(); return }
                val id = parents.getJSONObject(index).getString("id")
                check(id.isNotBlank())
                collect(scope, id) { items -> all.put(JSONObject().put(key, id).put("items", items)); next(index + 1) }
            }
            next(0)
        }
        fun finish() {
            if (!active()) return
            output.put("localComparisonIds", JSONArray(comparisonIds(localComparisonIds)))
            output.put("localDrivePreferences",localDrivePreferences)
            output.put("localDraftPhotoSnapshot",localPhotoMetadata)
            val bytes = JSONObject().put("schemaVersion", 1).put("exportedAt", Instant.now().toString())
                .put("data", output).toString().toByteArray(Charsets.UTF_8)
            try { budget.finalSize(bytes.size) } catch (_: IllegalStateException) { fail("Export exceeds memory limit"); return }
            finished = true
            done(Result.success(bytes))
        }
        fun top(index: Int) {
            if (!active()) return
            if (index == scopes.size) {
                children("listings", "listingHistory", "listingId", "priceHistory") {
                    children("threads", "messages", "threadId", "messages") { finish() }
                }
            } else collect(scopes[index]) { rows -> output.put(scopes[index], rows); top(index + 1) }
        }
        top(0)
    }
}
