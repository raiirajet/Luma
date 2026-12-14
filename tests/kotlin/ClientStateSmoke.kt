package ch.luma.auto

fun main() {
    check(normalizeCatalogName(" Škoda ") == "skoda")
    check(normalizeCatalogName("Mercedes-Benz") == "mercedes benz")
    check(brandAliases[normalizeCatalogName("VW")] == "Volkswagen")
    check(listOf(25, 50, 100, 250).all { validStoredRadius("gn-123", it) })
    check(!validStoredRadius("gn-12345678901", 50))
    check(!validStoredRadius("gn-123", 99))
    check(!validStoredRadius("../a", 50))
    check(searchFilterLengths.size == 18)
    check(legacySearchFields.keys.all { it in searchFilterLengths })
    check("details" !in limbaScreens)
    println("PASS Kotlin client-state smoke tests")
}
