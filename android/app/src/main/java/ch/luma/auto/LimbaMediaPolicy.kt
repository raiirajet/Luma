package ch.luma.auto

internal object LimbaMediaPolicy {
    fun rulePhotoPath(value: String, bucket: String): String? = runCatching {
        val uri = java.net.URI(value)
        val prefix = "/v0/b/$bucket/o/"
        if (bucket.isBlank() || uri.scheme != "https" || uri.host != "firebasestorage.googleapis.com" || uri.port != -1 || uri.userInfo != null || uri.fragment != null || uri.rawQuery != "alt=media" || !uri.path.startsWith(prefix)) return null
        val path = uri.path.removePrefix(prefix)
        path.takeIf { Regex("listings/[A-Za-z0-9_-]{1,128}/[A-Za-z0-9_-]{1,128}/(?:(?:clean-)?[0-5]\\.(?:jpg|png|webp)|replace-[a-f0-9-]{36}\\.jpg)").matches(it) }
    }.getOrNull()
    val dealerSlots = listOf("logo", "photo1", "photo2")
    fun valid(count: Int, slot: Int, operation: String, hasFile: Boolean): Boolean {
        if (count !in 1..6) return false
        return when (operation) {
            "add" -> count < 6 && slot == count && hasFile
            "replace" -> slot in 0 until count && hasFile
            "remove" -> count > 1 && slot in 0 until count && !hasFile
            "rotate", "crop", "freeCrop" -> slot in 0 until count && !hasFile
            else -> false
        }
    }
}
