package ch.luma.auto

/** User-entered EUR amounts and rates only; no jurisdiction-specific tax advice. */
object LimbaBorderless {
    data class Estimate(val customs: Double, val tax: Double, val total: Double)
    fun estimate(price: Double, transport: Double, customsRate: Double, taxRate: Double, registration: Double): Estimate? {
        if (listOf(price, transport, registration).any { !it.isFinite() || it !in 0.0..100_000_000.0 } || price <= 0 ||
            listOf(customsRate, taxRate).any { !it.isFinite() || it !in 0.0..100.0 }) return null
        val customs = (price + transport) * customsRate / 100
        val tax = (price + transport + customs) * taxRate / 100
        return Estimate(customs, tax, price + transport + customs + tax + registration)
    }
}
