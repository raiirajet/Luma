package ch.luma.auto

import org.junit.Assert.*
import org.junit.Test

class LimbaClientStateTest {
    @Test fun catalogNormalization() {
        assertEquals("skoda", normalizeCatalogName(" Škoda "))
        assertEquals("mercedes benz", normalizeCatalogName("Mercedes-Benz"))
        assertEquals("Volkswagen", brandAliases[normalizeCatalogName("VW")])
    }
    @Test fun radiusValidation() {
        for (km in listOf(25, 50, 100, 250)) assertTrue(validStoredRadius("gn-12345", km))
        assertFalse(validStoredRadius("gn-12345678901", 50))
        assertFalse(validStoredRadius("../abc", 50))
        assertFalse(validStoredRadius("gn-123", 0))
    }
    @Test fun sharedFilterContract() {
        assertEquals(23, searchFilterLengths.size)
        assertTrue(smartSpecFilterKeys.all { it in searchFilterLengths })
        assertEquals(120, searchFilterLengths["keyword"])
        assertEquals(80, searchFilterLengths["engineTerm"])
        assertTrue(legacySearchFields.keys.all { it in searchFilterLengths })
        assertFalse("details" in limbaScreens)
    }
    @Test fun comparisonContract() {
        assertEquals(listOf("a","b","c","d"),comparisonIds(listOf("a","b","a","c","d","e","demo-x")))
        assertEquals(listOf("a"),comparisonIds(listOf(null,"","a/b","demo-x","a")))
        assertFalse(comparisonDiffers(listOf(null,10,10)))
        assertTrue(comparisonDiffers(listOf(null,10,20)))
        assertEquals(300.0,comparisonAnnualCost(100.0,200.0)!!,0.0)
        assertNull(comparisonAnnualCost(Double.NaN,200.0))
        assertNull(comparisonAnnualCost(-1.0,200.0))
        assertEquals(3000.0,comparisonConsumptionCost(8.0,15000.0,2.0,600.0)!!,0.0)
        assertNull(comparisonConsumptionCost(null,15000.0,2.0,600.0))
        assertNull(comparisonConsumptionCost(8.0,-1.0,2.0,600.0))
    }
    @Test fun driveOptInAndDeck() {
        val now=1700000000000L
        val a=DriveCar("a","BMW",body="suv",fuel="diesel")
        val b=DriveCar("b","Audi",body="suv",fuel="diesel")
        val c=DriveCar("c","BMW",body="suv",fuel="diesel")
        val d=DriveCar("d","Ford",body="wagon",fuel="diesel")
        val pool=listOf(a,b,c,d,DriveCar("x",active=false),DriveCar("demo-x"))
        val history=listOf(DriveEvent("a","skip",now),DriveEvent("b","interest",now))
        val p=DrivePrefs(true,true,true,history)
        assertEquals(listOf("a","b","c","d"),driveRank(pool,DrivePrefs(),setOf("c"),listOf(DriveSearch(make="Audi")),emptyList(),now).map{it.car.id})
        val ranked=driveRank(pool,p,setOf("c"),listOf(DriveSearch(make="Audi")),emptyList(),now)
        assertTrue(ranked.first{it.car.id=="b"}.reasons.contains("driveReasonSearch"))
        assertTrue(ranked.first{it.car.id=="a"}.seen)
        assertTrue(ranked.first{it.car.id=="c"}.reasons.contains("driveReasonFavorite"))
        assertEquals(6,driveSimilarity(a,c))
        assertEquals(listOf("b","a","c"),driveDeck(listOf("b","a","missing"),listOf("a","b","c")))
        assertTrue(normalizeDrivePrefs(p.copy(swipes=false),now).history.isEmpty())
        assertTrue(normalizeDrivePrefs(p.copy(history=listOf(DriveEvent("a","view",now-31L*86400000))),now).history.isEmpty())
        assertEquals("interest",driveRecord(p,b,"view",now).history.first{it.id=="b"}.kind)
        assertEquals("d",driveRecord(p,d,"skip",now).history.first().id)
        val models=listOf(a.copy(model="X3",country="CH"),c.copy(model="X5",country="CH"),b.copy(model="X3",country="DE"),a.copy(model="X5"))
        val byModel=driveRank(models,DrivePrefs(searches=true),emptySet(),listOf(DriveSearch(make="BMW",model="X3",countries=setOf("CH"))),emptyList(),now)
        assertEquals(listOf("a"),byModel.filter{it.reasons.contains("driveReasonSearch")}.map{it.car.id})
        assertEquals("X3",byModel.first{it.car.id=="a"}.car.model)
        assertEquals(listOf("c"),driveRank(models,DrivePrefs(searches=true),emptySet(),listOf(DriveSearch(model="X5")),emptyList(),now).filter{it.reasons.contains("driveReasonSearch")}.map{it.car.id})
        assertTrue(driveRank(pool,DrivePrefs(searches=true),emptySet(),listOf(DriveSearch(model="X3")),emptyList(),now).none{it.reasons.contains("driveReasonSearch")})
        assertEquals(listOf("b","a","c"),driveDeck(listOf("b","a","b","missing"),listOf("a","b","c","c")))
    }
}
