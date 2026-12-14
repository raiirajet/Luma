package ch.luma.auto

/** Bounds for one account export, independent of Android and Firebase. */
internal class LimbaExportPolicy(
    private val maxBytes: Int = 25 * 1024 * 1024,
    private val maxRequests: Int = 10000,
    private val maxCursors: Int = 1000
) {
    private var requests = 0
    private var bytes = 0L
    fun request() { check(++requests <= maxRequests) { "Export request limit reached" } }
    fun page(size: Int) { check(size >= 0); bytes += size; check(bytes <= maxBytes) { "Export exceeds memory limit" } }
    fun cursor(value: Any?, seen: MutableSet<String>): String? {
        if (value == null) return null
        check(value is String && value.isNotBlank() && value.length <= 512 && seen.size < maxCursors && seen.add(value)) { "Invalid export cursor" }
        return value
    }
    fun finalSize(size: Int) { check(size in 0..maxBytes) { "Export exceeds memory limit" } }
}
