package ch.luma.auto

import android.app.Activity
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import com.google.android.gms.tasks.Task
import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.firestore.CollectionReference
import com.google.firebase.firestore.DocumentSnapshot
import com.google.firebase.firestore.FieldPath
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.Source
import com.google.firebase.functions.FirebaseFunctions
import com.google.firebase.functions.HttpsCallableResult
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.storage.FirebaseStorage
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.URI
import java.time.LocalDate
import java.util.concurrent.TimeUnit

/**
 * Shared Limba production backend, opt-in by supplying assets/firebase-config.json.
 * There are no administrator credentials or hidden passwords in the APK.
 * Demo mode is entirely local when the configuration is absent.
 */
class LimbaFirebase(private val activity: Activity) {
    val auth: FirebaseAuth?
    private val db: FirebaseFirestore?
    private val storage: FirebaseStorage?
    private val functions: FirebaseFunctions?
    private val secureFunctions: FirebaseFunctions?
    private var publicListener: ListenerRegistration? = null
    private var inventoryReleaseListener: ListenerRegistration? = null
    private var inventoryMetaListener: ListenerRegistration? = null
    private var inventoryRowsListener: ListenerRegistration? = null
    private var inventoryWatchEpoch = 0
    private var ownListener: ListenerRegistration? = null
    private var favoritesListener: ListenerRegistration? = null
    private var closed = false
    private var authListener: FirebaseAuth.AuthStateListener? = null
    val ready: Boolean get() = auth != null && db != null && storage != null

    init {
        val app = limbaFirebaseApp(activity)
        auth = app?.let { FirebaseAuth.getInstance(it) }
        db = app?.let { FirebaseFirestore.getInstance(it) }
        storage = app?.let { FirebaseStorage.getInstance(it) }
        functions = app?.let { FirebaseFunctions.getInstance(it, "europe-west1") }
        secureFunctions = app?.let { FirebaseFunctions.getInstance(it, "europe-west6") }
    }

    fun watchAuth(onChanged: (FirebaseUser?) -> Unit) {
        val service = auth ?: return
        authListener?.let { service.removeAuthStateListener(it) }
        val listener = FirebaseAuth.AuthStateListener { if (!closed) onChanged(it.currentUser) }
        authListener = listener
        service.addAuthStateListener(listener)
    }

    private fun asJson(snapshot: DocumentSnapshot): JSONObject {
        val item = JSONObject()
        item.put("id", snapshot.id)
        for (key in listOf("category","uid","make","model","modelExtension","title","description","city","country","fuel",
            "transmission","body","condition","accidentStatus","conditionNote","engineName","serviceHistory","modificationNotes","documentNotes","sellerType",
            "contactEmail","image","status","placeId","customsStatus","customsCountry")) {
            item.put(key, (snapshot.get(key) as? String).orEmpty())
        }
        for (key in listOf("year","mileage","power","price")) {
            item.put(key, (snapshot.get(key) as? Number)?.toLong() ?: 0L)
        }
        (snapshot.get("engineCapacity") as? Number)?.toLong()?.let {item.put("engineCapacity",it)}
        (snapshot.get("createdAt") as? Timestamp)?.let { item.put("createdAt", it.toDate().time) }
        for (key in listOf("photoDetails", "batteryReport")) {
            (snapshot.get(key) as? Map<*, *>)?.let { item.put(key, toJsonValue(it)) }
        }
        val images = JSONArray()
        (snapshot.get("images") as? List<*>)?.filterIsInstance<String>()?.forEach { images.put(it) }
        item.put("images", images)
        return item
    }

    private fun toJsonValue(value: Any?): Any = when (value) {
        null -> JSONObject.NULL
        is Timestamp -> value.toDate().time
        is Map<*, *> -> JSONObject().apply {
            for ((key, entry) in value) if (key is String) put(key, toJsonValue(entry))
        }
        is List<*> -> JSONArray().apply { value.forEach { put(toJsonValue(it)) } }
        else -> value
    }

    private fun toFirestoreMap(value: JSONObject): Map<String, Any?> =
        value.keys().asSequence().associateWith { toFirestoreValue(value.get(it)) }

    private fun toFirestoreValue(value: Any): Any? = when (value) {
        JSONObject.NULL -> null
        is JSONObject -> toFirestoreMap(value)
        is JSONArray -> List(value.length()) { toFirestoreValue(value.get(it)) }
        else -> value
    }

    private fun featureDocument(snapshot: DocumentSnapshot): JSONObject =
        (toJsonValue(snapshot.data.orEmpty()) as JSONObject).put("id", snapshot.id)

    fun watchPublic(onChanged: (List<JSONObject>) -> Unit, onError: (String) -> Unit, onConfirmed: (List<JSONObject>) -> Unit = {}, useIndex: Boolean = false) {
        val service = db ?: return
        val epoch = ++inventoryWatchEpoch
        publicListener?.remove(); inventoryReleaseListener?.remove(); inventoryMetaListener?.remove(); inventoryRowsListener?.remove()
        publicListener = null; inventoryReleaseListener = null; inventoryMetaListener = null; inventoryRowsListener = null
        var generation: String? = null
        var initialized = false
        var revision = 0
        var legacyRevision = 0
        var rowsRevision = 0
        val facetKeys = listOf("country","make","model","engineName","fuel","transmission","body","sellerType")
        fun valid() = !closed && inventoryWatchEpoch == epoch
        fun stopLegacy() { legacyRevision++; publicListener?.remove(); publicListener = null }
        fun stopRows() { rowsRevision++; inventoryRowsListener?.remove(); inventoryRowsListener = null }
        fun startLegacy() {
            if (!valid() || publicListener != null) return
            val token = ++legacyRevision
            publicListener = service.collection("listings").whereEqualTo("status","active")
                .addSnapshotListener(com.google.firebase.firestore.MetadataChanges.INCLUDE) { snapshot, error ->
                    if (!valid() || token != legacyRevision) return@addSnapshotListener
                    if (error != null) { onConfirmed(emptyList()); onError(error.localizedMessage ?: "Firestore read failed"); return@addSnapshotListener }
                    val docs = snapshot?.documents.orEmpty().filter {
                        it.get("category") == "vehicles" && it.get("status") == "active" &&
                            !it.id.startsWith("demo-") && it.get("isDemo") != true && it.get("isPreview") != true &&
                            !(it.get("make") as? String).isNullOrBlank() && !(it.get("model") as? String).isNullOrBlank()
                    }
                    val confirmed = snapshot != null && !snapshot.metadata.isFromCache
                    onConfirmed(if (confirmed) docs.filter { !it.metadata.hasPendingWrites() }.map { doc ->
                        JSONObject().put("id",doc.id).put("category","vehicles").put("status","active").also { row ->
                            facetKeys.forEach { key -> row.put(key,doc.get(key) as? String ?: "") }
                        }
                    } else emptyList())
                    onChanged(docs.mapNotNull { runCatching { asJson(it) }.getOrNull() })
                }
        }
        fun switchGeneration(next: String?) {
            if (!valid() || (initialized && generation == next)) return
            initialized = true; generation = next
            val token = ++revision
            stopLegacy(); stopRows(); inventoryMetaListener?.remove(); inventoryMetaListener = null
            onConfirmed(emptyList())
            if (next == null) { startLegacy(); return }
            val index = service.collection("inventoryIndexes").document(next)
            fun fallback() {
                if (!valid() || token != revision) return
                stopRows(); onConfirmed(emptyList()); startLegacy()
            }
            inventoryMetaListener = index.addSnapshotListener(com.google.firebase.firestore.MetadataChanges.INCLUDE) metaListener@{ meta, error ->
                if (!valid() || token != revision) return@metaListener
                if (error != null) { fallback(); return@metaListener }
                if (meta?.metadata?.isFromCache != false) { if (publicListener == null) onConfirmed(emptyList()); return@metaListener }
                if (meta.getBoolean("ready") != true) { fallback(); return@metaListener }
                if (inventoryRowsListener != null) return@metaListener
                stopLegacy(); onConfirmed(emptyList())
                val rowToken = ++rowsRevision
                inventoryRowsListener = index.collection("rows").addSnapshotListener(com.google.firebase.firestore.MetadataChanges.INCLUDE) rowsListener@{ snap, failure ->
                    if (!valid() || token != revision || rowToken != rowsRevision) return@rowsListener
                    if (failure != null) { fallback(); return@rowsListener }
                    if (snap?.metadata?.isFromCache != false) { onConfirmed(emptyList()); return@rowsListener }
                    val rows = snap.documents.filter { !it.metadata.hasPendingWrites() }.mapNotNull { doc ->
                        val count = doc.get("count") as? Long ?: return@mapNotNull null
                        if (count <= 0 || count > 9007199254740991L || !doc.id.matches(Regex("[a-f0-9]{64}")) ||
                            !facetKeys.all { doc.get(it) is String } || (doc.get("make") as String).isBlank() || (doc.get("model") as String).isBlank()) return@mapNotNull null
                        JSONObject().put("id",doc.id).put("category","vehicles").put("status","active").put("inventoryCount",count).also { row ->
                            facetKeys.forEach { key -> row.put(key,doc.get(key)) }
                        }
                    }
                    onConfirmed(rows)
                }
            }
        }
        if (!useIndex) { switchGeneration(null); return }
        inventoryReleaseListener = service.collection("marketplaceRelease").document("v1_9")
            .addSnapshotListener(com.google.firebase.firestore.MetadataChanges.INCLUDE) releaseListener@{ snap, error ->
                if (!valid()) return@releaseListener
                if (error != null) { switchGeneration(null); return@releaseListener }
                if (snap?.metadata?.isFromCache != false) return@releaseListener
                val gen = (snap.get("inventoryIndexGeneration") as? String)?.takeIf { it.matches(Regex("[a-zA-Z0-9_-]{1,64}")) }
                switchGeneration(if (snap.getBoolean("inventoryIndexBuildEnabled") == true && snap.getBoolean("inventoryIndexEnabled") == true &&
                    (snap.getBoolean("searchEnabled") == true || snap.getBoolean("firestoreSearchEnabled") == true)) gen else null)
            }
    }

    fun watchOwned(uid: String?, onError: (String) -> Unit, onChanged: (List<JSONObject>) -> Unit) {
        ownListener?.remove(); ownListener = null
        if (uid.isNullOrBlank() || db == null) { onChanged(emptyList()); return }
        ownListener = db.collection("listings").whereEqualTo("uid",uid)
            .limit(100).addSnapshotListener { snapshot, error ->
                if (closed || auth?.currentUser?.uid != uid) return@addSnapshotListener
                if (error != null) { onError(error.localizedMessage ?: "Firestore read failed"); return@addSnapshotListener }
                onChanged(snapshot?.documents.orEmpty().filter { it.get("category") == "vehicles" }.mapNotNull { runCatching { asJson(it) }.getOrNull() })
            }
    }

    fun watchFavorites(uid: String?, onError: (String) -> Unit, onChanged: (Set<String>) -> Unit) {
        favoritesListener?.remove(); favoritesListener = null
        if (uid.isNullOrBlank() || db == null) { onChanged(emptySet()); return }
        favoritesListener = db.collection("users").document(uid).collection("favorites")
            .addSnapshotListener { snapshot, error ->
                if (closed || auth?.currentUser?.uid != uid) return@addSnapshotListener
                if (error != null) { onError(error.localizedMessage ?: "Firestore read failed"); return@addSnapshotListener }
                onChanged(snapshot?.documents?.map { it.id }?.toSet() ?: emptySet())
            }
    }

    fun toggleFavorite(id: String, add: Boolean, result: (String?) -> Unit) {
        val uid = auth?.currentUser?.uid ?: return result("Sign in required")
        val ref = db?.collection("users")?.document(uid)?.collection("favorites")?.document(id)
            ?: return result("Firestore unavailable")
        val task = if (add) ref.set(mapOf("createdAt" to FieldValue.serverTimestamp())) else ref.delete()
        task.addOnSuccessListener { result(null) }.addOnFailureListener { result(it.localizedMessage) }
    }

    private fun accountCollection(name: String): CollectionReference? {
        val uid = auth?.currentUser?.uid ?: return null
        return db?.collection("users")?.document(uid)?.collection(name)
    }

    private fun watchQuery(
        query: Query?,
        reverse: Boolean = false,
        done: (List<JSONObject>, String?) -> Unit
    ): ListenerRegistration? {
        val uid = auth?.currentUser?.uid
        if (query == null || uid == null) {
            done(emptyList(), "Sign in required")
            return null
        }
        return query.addSnapshotListener { snapshot, error ->
            if (closed || auth?.currentUser?.uid != uid) return@addSnapshotListener
            val rows = snapshot?.documents.orEmpty().map(::featureDocument)
            done(if (reverse) rows.asReversed() else rows, error?.let { it.localizedMessage ?: "Firestore read failed" })
        }
    }

    private fun isDocumentId(id: String): Boolean = id.isNotBlank() && '/' !in id

    fun fetchListing(id: String, done: (JSONObject?, String?) -> Unit) = fetchListing(id, Source.DEFAULT, done)

    fun fetchServerListing(id: String, done: (JSONObject?, String?) -> Unit) = fetchListing(id, Source.SERVER, done)

    private fun fetchListing(id: String, source: Source, done: (JSONObject?, String?) -> Unit) {
        val service = db ?: return done(null, "Firestore unavailable")
        if (!isDocumentId(id)) return done(null, "Listing unavailable")
        val uid = auth?.currentUser?.uid
        service.collection("listings").document(id).get(source)
            .addOnSuccessListener { snapshot ->
                if (!closed && auth?.currentUser?.uid == uid) {
                    if (snapshot.exists() && snapshot.get("category") == "vehicles") {
                        runCatching { asJson(snapshot) }.fold({ done(it, null) }, { done(null, "Listing unavailable") })
                    }
                    else done(null, "Listing unavailable")
                }
            }.addOnFailureListener { error ->
                if (!closed && auth?.currentUser?.uid == uid) done(null, error.localizedMessage ?: "Listing unavailable")
            }
    }

    fun checkThreadAccess(threadId: String, done: (Boolean) -> Unit) {
        val uid = auth?.currentUser?.uid ?: return done(false)
        val service = db?.takeIf { isDocumentId(threadId) } ?: return done(false)
        service.collection("chatThreads").document(threadId).get(Source.SERVER)
            .addOnSuccessListener { snapshot ->
                val participants = snapshot.get("participants") as? List<*>
                done(uid == auth?.currentUser?.uid && participants?.contains(uid) == true)
            }.addOnFailureListener { done(false) }
    }

    private var searchEndpoint = "searchListings"
    var smartSpecsEnabled = false
    var warrantyEnabled = false
    var aiEnabled = false
    var aiModelEnabled = false
    var aiTextEnabled = false
    var scanEnabled = false
        private set
    var draftPhotoLocalEnabled = false
        private set
    var listingUploadResumeEnabled = false
        private set
    var listingUploadChunkEnabled = false
        private set
    var radarEditingEnabled = false
        private set
    var radarDigestEnabled = false
        private set
    var driveEnabled = false
        private set

    fun getSearchEnabled(onResult: (Boolean) -> Unit) {
        val ref = db?.collection("marketplaceRelease")?.document("v1_9") ?: return onResult(false)
        ref.get(Source.SERVER).addOnCompleteListener { task ->
            val elastic = task.isSuccessful && task.result.getBoolean("searchEnabled") == true
            val firestore = task.isSuccessful && task.result.getBoolean("firestoreSearchEnabled") == true
            smartSpecsEnabled = task.isSuccessful && task.result.getBoolean("smartSpecsEnabled") == true
            warrantyEnabled = task.isSuccessful && task.result.getBoolean("warrantyEnabled") == true
            aiEnabled = task.isSuccessful && task.result.getBoolean("limbaAiEnabled") == true
            aiModelEnabled = aiEnabled && task.result.getBoolean("limbaAiModelEnabled") == true
            aiTextEnabled = aiModelEnabled && task.result.getBoolean("limbaAiTextEnabled") == true
            scanEnabled = task.isSuccessful && task.result.getBoolean("limbaScanEnabled") == true
            draftPhotoLocalEnabled = task.isSuccessful && task.result.getBoolean("draftPhotoLocalEnabled") == true
            listingUploadResumeEnabled = task.isSuccessful && task.result.getBoolean("listingUploadResumeEnabled") == true
            listingUploadChunkEnabled = listingUploadResumeEnabled && task.result.getBoolean("listingUploadChunkEnabled") == true
            radarEditingEnabled = task.isSuccessful && task.result.getBoolean("radarEditingEnabled") == true
            radarDigestEnabled = task.isSuccessful && task.result.getBoolean("radarDigestEnabled") == true
            driveEnabled = task.isSuccessful && task.result.getBoolean("limbaDriveRecommendationsEnabled") == true
            searchEndpoint = if (elastic) "searchListings" else "searchListingsFirestore"
            onResult(elastic || firestore)
        }
    }

    private fun marketplaceObject(
        name: String, data: Map<String, Any>, done: (Result<JSONObject>) -> Unit
    ) {
        val task = callMarketplace(name, data)
            ?: return done(Result.failure(IllegalStateException("Marketplace unavailable")))
        task.addOnSuccessListener { done(runCatching { toJsonValue(it.data) as JSONObject }) }
            .addOnFailureListener { done(Result.failure(it)) }
    }

    fun searchListings(
        filters: Map<String, String>, countries: Set<String>, sort: String, radius: LimbaRadius?,
        cursor: String?, onResult: (Result<LimbaSearchPage>) -> Unit
    ) {
        val compact = filters.filter { (key,value) -> key !in smartSpecFilterKeys || value.isNotBlank() }
        val data = mutableMapOf<String, Any>("filters" to compact, "countries" to countries.sorted(), "sort" to sort)
        radius?.let { data["radius"] = it.request() }
        cursor?.let { data["cursor"] = it }
        marketplaceObject(searchEndpoint, data) { result -> onResult(result.mapCatching { payload ->
            val items = payload.getJSONArray("items")
            LimbaSearchPage(List(items.length()) { items.getJSONObject(it) },
                payload.optString("nextCursor").takeUnless { it.isBlank() || payload.isNull("nextCursor") })
        }) }
    }

    fun reorderListingPhotos(id: String, expected: List<String>, order: List<Int>, done: (Result<JSONObject>) -> Unit) {
        marketplaceObject("reorderListingPhotos", mapOf("listingId" to id, "expected" to expected, "order" to order), done)
    }

    // Feature flags must be read from the server, never a stale local cache.
    fun rulePhotoPath(url: String): String? = storage?.reference?.bucket?.let { LimbaMediaPolicy.rulePhotoPath(url, it) }

    fun readRulePhoto(path: String, done: (ByteArray?) -> Unit) {
        val uid = auth?.currentUser?.uid
        val ref = storage?.reference?.child(path) ?: return done(null)
        ref.getBytes(5L * 1024 * 1024).addOnSuccessListener { bytes ->
            if (!closed && auth?.currentUser?.uid == uid) done(bytes)
            else bytes.fill(0)
        }.addOnFailureListener { if (!closed && auth?.currentUser?.uid == uid) done(null) }
    }

    fun mediaEnabled(flag: String, done: (Boolean) -> Unit) {
        require(flag in setOf("photoReplacementEnabled", "dealerMediaEnabled", "photoTransformEnabled", "limbaScanEnabled"))
        val uid = auth?.currentUser?.uid ?: return done(false)
        val ref = db?.collection("marketplaceRelease")?.document("v1_9") ?: return done(false)
        ref.get(Source.SERVER).addOnCompleteListener { task ->
            if (!closed && auth?.currentUser?.uid == uid) done(task.isSuccessful && task.result.getBoolean(flag) == true)
        }
    }

    private fun mediaCall(uid: String, name: String, fields: Map<String, Any>, uri: Uri?, done: (Result<JSONObject>) -> Unit) {
        if (closed || auth?.currentUser?.uid != uid) return
        // Decoding can be expensive. Do not perform it on the UI thread.
        Thread {
            val payload = runCatching {
                fields.toMutableMap().apply {
                    if (uri != null) {
                        val bytes = compress(uri)
                        try { put("mimeType", "image/jpeg"); put("base64", Base64.encodeToString(bytes, Base64.NO_WRAP)) }
                        finally { bytes.fill(0) }
                    }
                }
            }
            activity.runOnUiThread {
                if (!closed && auth?.currentUser?.uid == uid) {
                    payload.fold({ marketplaceObject(name, it) { result ->
                        if (!closed && auth?.currentUser?.uid == uid) done(result)
                    } }, { done(Result.failure(it)) })
                }
            }
        }.start()
    }

    fun changeListingPhoto(uid: String, id: String, expected: List<String>, slot: Int, operation: String,
                           uri: Uri?, margins:List<Int>?=null, done: (Result<JSONObject>) -> Unit) {
        if (!isDocumentId(id) || !LimbaMediaPolicy.valid(expected.size, slot, operation, uri != null) || (if(operation=="freeCrop")margins?.let{it.size==4&&it.all{n->n in 0..95}&&it[0]+it[2]<=95&&it[1]+it[3]<=95}!=true else margins!=null))
            return done(Result.failure(IllegalArgumentException("Invalid photo operation")))
        val fields=mutableMapOf<String,Any>("listingId" to id,"expected" to expected,"slot" to slot,"operation" to operation)
        if(margins!=null)fields["margins"]=margins
        mediaCall(uid, "replaceListingPhoto", fields, uri, done)
    }

    fun getDealerMedia(uid: String, done: (Result<Map<String, String>>) -> Unit) {
        val viewer = auth?.currentUser?.uid
        val ref = db?.takeIf { isDocumentId(uid) }?.collection("dealerMedia")?.document(uid)
            ?: return done(Result.failure(IllegalArgumentException("Company media unavailable")))
        ref.get(Source.SERVER).addOnSuccessListener { snapshot ->
            if (!closed && viewer == auth?.currentUser?.uid) done(Result.success(
                LimbaMediaPolicy.dealerSlots.associateWith { snapshot.getString(it).orEmpty() }))
        }.addOnFailureListener { if (!closed && viewer == auth?.currentUser?.uid) done(Result.failure(it)) }
    }

    fun changeDealerMedia(uid: String, slot: String, uri: Uri?, done: (Result<JSONObject>) -> Unit) {
        if (slot !in LimbaMediaPolicy.dealerSlots) return done(Result.failure(IllegalArgumentException("Invalid media slot")))
        mediaCall(uid, "setDealerMedia", mapOf("slot" to slot, "remove" to (uri == null), "expectedUid" to uid), uri, done)
    }

    fun lookupListingPlaces(query: String, country: String?, onResult: (Result<List<LimbaPlace>>) -> Unit) {
        val data = mutableMapOf("query" to query)
        country?.takeIf { it.isNotBlank() }?.let { data["country"] = it }
        marketplaceObject("lookupListingPlaces", data) { result -> onResult(result.mapCatching { payload ->
            val places = payload.getJSONArray("places")
            List(places.length()) { index -> places.getJSONObject(index).let {
                LimbaPlace(it.getString("id"), it.getString("name"), it.getString("country"), it.optString("region"))
            } }
        }) }
    }

    fun getDealerProfile(uid: String, onResult: (Result<LimbaDealerProfile?>) -> Unit) {
        val ref = db?.takeIf { isDocumentId(uid) }?.collection("dealerProfiles")?.document(uid)
            ?: return onResult(Result.failure(IllegalArgumentException("Dealer profile unavailable")))
        ref.get(Source.SERVER).addOnSuccessListener { snapshot ->
            onResult(Result.success(if (!snapshot.exists()) null else LimbaDealerProfile(
                uid, snapshot.getString("companyName").orEmpty(), snapshot.getString("country").orEmpty(),
                snapshot.getString("city").orEmpty(), snapshot.getString("website").orEmpty(),
                snapshot.getBoolean("published") == true
            )))
        }.addOnFailureListener { error ->
            if (error is FirebaseFirestoreException && error.code == FirebaseFirestoreException.Code.PERMISSION_DENIED)
                onResult(Result.success(null))
            else onResult(Result.failure(error))
        }
    }

    fun saveDealerProfile(profile: LimbaDealerProfile, onResult: (Result<Unit>) -> Unit) {
        val user = auth?.currentUser
        val ref = db?.takeIf { user != null && user.uid == profile.uid && user.isEmailVerified }
            ?.collection("dealerProfiles")?.document(profile.uid)
            ?: return onResult(Result.failure(IllegalStateException("Verify your email first")))
        ref.set(mapOf(
            "companyName" to profile.companyName, "country" to profile.country, "city" to profile.city.trim(),
            "website" to profile.website.trim(), "published" to profile.published, "updatedAt" to FieldValue.serverTimestamp()
        )).addOnSuccessListener { onResult(Result.success(Unit)) }
            .addOnFailureListener { onResult(Result.failure(it)) }
    }

    fun getDealerStock(uid: String, cursor: String?, onResult: (Result<LimbaSearchPage>) -> Unit) {
        val service = db ?: return onResult(Result.failure(IllegalStateException("Firestore unavailable")))
        var query: Query = service.collection("listings").whereEqualTo("uid", uid)
            .whereEqualTo("status", "active").whereEqualTo("sellerType", "dealer").orderBy(FieldPath.documentId())
        if (cursor != null) query = query.startAfter(cursor)
        query.limit(25).get(Source.SERVER).addOnSuccessListener { snapshot ->
            val items = snapshot.documents.take(24)
            onResult(Result.success(LimbaSearchPage(items.map(::asJson),
                if (snapshot.size() > items.size) items.last().id else null)))
        }.addOnFailureListener { onResult(Result.failure(it)) }
    }

    fun getDealerStatistics(days: Int, onResult: (Result<LimbaDealerStatistics>) -> Unit) {
        val uid = auth?.currentUser?.uid
        marketplaceObject("getDealerStatistics", mapOf("days" to days, "includeDaily" to true)) { result ->
            if (uid == auth?.currentUser?.uid) onResult(result.mapCatching {
                LimbaDealerStatistics(it.getInt("views"), it.getInt("inquiries"), it.getInt("days"),
                    it.optJSONArray("daily")?.let { daily -> List(daily.length()) { i -> daily.getJSONObject(i).let { row -> LimbaDealerDay(row.getString("date"), row.getInt("views"), row.getInt("inquiries")) } } }.orEmpty())
            })
        }
    }

    fun recordDealerListingView(id: String) {
        if (auth?.currentUser?.isEmailVerified == true && isDocumentId(id)) {
            callMarketplace("recordDealerListingView", mapOf("listingId" to id))
        }
    }

    fun watchThreads(done: (List<JSONObject>, String?) -> Unit): ListenerRegistration? {
        val uid = auth?.currentUser?.uid
        val query = uid?.let {
            db?.collection("chatThreads")?.whereArrayContains("participants", it)
                ?.orderBy("updatedAt", Query.Direction.DESCENDING)?.limit(50)
        }
        return watchQuery(query, done = done)
    }

    fun watchThread(threadId: String, done: (JSONObject?, String?) -> Unit): ListenerRegistration? {
        val uid = auth?.currentUser?.uid
        val service = db
        if (!isDocumentId(threadId) || uid == null || service == null) {
            done(null, "Conversation unavailable")
            return null
        }
        return service.collection("chatThreads").document(threadId).addSnapshotListener { snapshot, error ->
            if (closed || auth?.currentUser?.uid != uid) return@addSnapshotListener
            if (snapshot?.exists() == true) done(featureDocument(snapshot), null)
            else done(null, error?.localizedMessage ?: "Conversation unavailable")
        }
    }

    private fun messageDocument(snapshot: DocumentSnapshot, confirmed: Boolean): JSONObject = featureDocument(snapshot).apply {
        val at = snapshot.getTimestamp("createdAt")
        put("createdAtSeconds", at?.seconds ?: 0L)
        put("createdAtNanos", at?.nanoseconds ?: 0)
        put("serverConfirmed", confirmed)
    }

    private fun messageQuery(threadId: String): Query? = db?.collection("chatThreads")?.document(threadId)?.collection("messages")
        ?.orderBy("createdAt", Query.Direction.DESCENDING)?.orderBy(FieldPath.documentId(), Query.Direction.DESCENDING)

    fun watchMessages(threadId: String, done: (List<JSONObject>, String?) -> Unit): ListenerRegistration? {
        val uid = auth?.currentUser?.uid
        val query = if (isDocumentId(threadId)) messageQuery(threadId) else null
        if (uid == null || query == null) { done(emptyList(), "Conversation unavailable"); return null }
        return query.limit(50).addSnapshotListener(com.google.firebase.firestore.MetadataChanges.INCLUDE) { snapshot, error ->
            if (closed || auth?.currentUser?.uid != uid) return@addSnapshotListener
            val rows = snapshot?.documents.orEmpty().map { messageDocument(it, !it.metadata.isFromCache && !it.metadata.hasPendingWrites()) }
            done(rows.asReversed(), error?.localizedMessage)
        }
    }

    fun olderMessages(threadId: String, beforeId: String, done: (List<JSONObject>, String?) -> Unit) {
        val uid = auth?.currentUser?.uid
        val query = if (isDocumentId(threadId) && isDocumentId(beforeId)) messageQuery(threadId) else null
        val ref = db?.collection("chatThreads")?.document(threadId)?.collection("messages")?.document(beforeId)
        if (uid == null || query == null || ref == null) return done(emptyList(), "Conversation unavailable")
        ref.get(Source.SERVER).addOnSuccessListener { anchor ->
            if (closed || auth?.currentUser?.uid != uid) return@addOnSuccessListener
            if (!anchor.exists()) return@addOnSuccessListener done(emptyList(), "Message unavailable")
            query.startAfter(anchor).limit(50).get(Source.SERVER).addOnSuccessListener { page ->
                if (!closed && auth?.currentUser?.uid == uid) done(page.documents.map { messageDocument(it, true) }.asReversed(), null)
            }.addOnFailureListener { if (!closed && auth?.currentUser?.uid == uid) done(emptyList(), it.localizedMessage ?: "Read failed") }
        }.addOnFailureListener { if (!closed && auth?.currentUser?.uid == uid) done(emptyList(), it.localizedMessage ?: "Read failed") }
    }

    fun markListingChatRead(threadId: String, messageId: String, done: (String?) -> Unit) =
        callFeature("markListingChatRead", mapOf("threadId" to threadId, "messageId" to messageId), done)

    fun readRadarPriceAvailability(done: (Boolean) -> Unit) {
        val uid = auth?.currentUser?.uid ?: return done(false)
        val release = db?.collection("marketplaceRelease")?.document("v1_9") ?: return done(false)
        release.get(Source.SERVER).addOnCompleteListener { task ->
            if (!closed && auth?.currentUser?.uid == uid) done(task.isSuccessful && task.result.getBoolean("radarPriceDropsEnabled") == true)
        }
    }

    fun readVehiclePriceAlert(id:String,done:(JSONObject?,Boolean,Boolean,String?)->Unit) {
        val uid=auth?.currentUser?.uid ?: return done(null,false,false,"Sign in required")
        if(!isDocumentId(id))return done(null,false,false,"Listing unavailable")
        val service=db?:return done(null,false,false,"Firestore unavailable")
        service.document("users/$uid/favorites/$id").get(Source.SERVER).addOnSuccessListener { favorite ->
            if(closed||auth?.currentUser?.uid!=uid)return@addOnSuccessListener
            service.document("marketplaceRelease/v1_9").get(Source.SERVER).addOnSuccessListener { flag ->
                if(!closed&&auth?.currentUser?.uid==uid)done((favorite.get("priceAlert") as? Map<*,*>)?.let{toJsonValue(it) as JSONObject},favorite.exists(),flag.getBoolean("priceAlertsEnabled")==true&&flag.getBoolean("priceAlertsV2Enabled")==true,null)
            }.addOnFailureListener{if(!closed&&auth?.currentUser?.uid==uid)done(null,false,false,it.localizedMessage)}
        }.addOnFailureListener{if(!closed&&auth?.currentUser?.uid==uid)done(null,false,false,it.localizedMessage)}
    }

    fun saveVehiclePriceAlert(id:String,enabled:Boolean,target:Int?,percent:Int?,availableAgain:Boolean,done:(String?)->Unit) {
        val uid=auth?.currentUser?.uid?:return done("Sign in required")
        val data=mutableMapOf<String,Any>("listingId" to id,"enabled" to enabled,"availableAgain" to availableAgain)
        target?.let{data["targetPrice"]=it};percent?.let{data["minPercent"]=it}
        val task=callFeature("setVehiclePriceAlert",data)?:return done("Firebase unavailable")
        task.addOnSuccessListener{if(!closed&&auth?.currentUser?.uid==uid)done(if((it.data as? Map<*,*>)?.get("saved")==true)null else "Price alert unavailable")}
            .addOnFailureListener{if(!closed&&auth?.currentUser?.uid==uid)done(it.localizedMessage?:"Firebase request failed")}
    }

    fun readPriceAlertPreference(done: (Boolean, Boolean, String?) -> Unit) {
        val uid = auth?.currentUser?.uid ?: return done(false, false, "Sign in required")
        val ref = accountCollection("data")?.document("priceAlerts") ?: return done(false, false, "Firestore unavailable")
        val release = db?.collection("marketplaceRelease")?.document("v1_9") ?: return done(false, false, "Firestore unavailable")
        ref.get(Source.SERVER).addOnSuccessListener { row ->
            if (closed || auth?.currentUser?.uid != uid) return@addOnSuccessListener
            release.get(Source.SERVER).addOnSuccessListener { flag ->
                if (!closed && auth?.currentUser?.uid == uid) done(row.getBoolean("enabled") == true, flag.getBoolean("priceAlertsEnabled") == true, null)
            }.addOnFailureListener { if (!closed && auth?.currentUser?.uid == uid) done(false, false, it.localizedMessage ?: "Read failed") }
        }.addOnFailureListener { if (!closed && auth?.currentUser?.uid == uid) done(false, false, it.localizedMessage ?: "Read failed") }
    }

    fun writePriceAlertPreference(enabled: Boolean, done: (String?) -> Unit) {
        val uid = auth?.currentUser?.uid ?: return done("Sign in required")
        val ref = accountCollection("data")?.document("priceAlerts") ?: return done("Firestore unavailable")
        ref.set(mapOf("enabled" to enabled, "updatedAt" to FieldValue.serverTimestamp()))
            .addOnSuccessListener { if (!closed && auth?.currentUser?.uid == uid) done(null) }
            .addOnFailureListener { if (!closed && auth?.currentUser?.uid == uid) done(it.localizedMessage ?: "Write failed") }
    }

    fun watchNotifications(done: (List<JSONObject>, String?) -> Unit): ListenerRegistration? =
        watchQuery(accountCollection("notifications")?.orderBy("createdAt", Query.Direction.DESCENDING)?.limit(100), done = done)

    // Live newest page and explicitly requested older pages share the same stable Firestore order.
    private fun notificationPage(documents: List<DocumentSnapshot>, done: (List<JSONObject>, DocumentSnapshot?, String?) -> Unit) {
        val visible = documents.take(100)
        done(visible.map(::featureDocument), if (documents.size > 100) visible.lastOrNull() else null, null)
    }

    internal fun watchNotificationPage(done: (List<JSONObject>, DocumentSnapshot?, String?) -> Unit): ListenerRegistration? {
        val uid = auth?.currentUser?.uid
        val query = accountCollection("notifications")?.orderBy("createdAt", Query.Direction.DESCENDING)?.limit(101)
        if (uid == null || query == null) { done(emptyList(), null, "Sign in required"); return null }
        return query.addSnapshotListener { snapshot, error ->
            if (closed || auth?.currentUser?.uid != uid) return@addSnapshotListener
            if (error != null || snapshot == null) done(emptyList(), null, error?.localizedMessage ?: "Read failed")
            else notificationPage(snapshot.documents, done)
        }
    }

    internal fun fetchOlderNotificationPage(uid: String, cursor: DocumentSnapshot, done: (List<JSONObject>, DocumentSnapshot?, String?) -> Unit) {
        if (closed || auth?.currentUser?.uid != uid || cursor.reference.parent.path != "users/$uid/notifications")
            return done(emptyList(), null, "Account changed")
        val query = accountCollection("notifications")?.orderBy("createdAt", Query.Direction.DESCENDING)?.startAfter(cursor)?.limit(101)
            ?: return done(emptyList(), null, "Firestore unavailable")
        query.get(Source.SERVER).addOnSuccessListener { snapshot ->
            if (!closed && auth?.currentUser?.uid == uid) notificationPage(snapshot.documents, done)
        }.addOnFailureListener { error ->
            if (!closed && auth?.currentUser?.uid == uid) done(emptyList(), null, error.localizedMessage ?: "Read failed")
        }
    }

    fun watchSavedSearchAlerts(done: (List<JSONObject>, String?) -> Unit): ListenerRegistration? =
        watchQuery(accountCollection("searchAlerts")?.limit(20), done = done)

    fun watchSavedSearches(uid: String, done: (List<JSONObject>, String?) -> Unit): ListenerRegistration? {
        if (auth?.currentUser?.uid != uid) {
            done(emptyList(), "Sign in required")
            return null
        }
        val searches = accountCollection("data")?.document("searches")
        if (searches == null) {
            done(emptyList(), "Firestore unavailable")
            return null
        }
        return searches.addSnapshotListener { snapshot, error ->
            if (closed || auth?.currentUser?.uid != uid) return@addSnapshotListener
            val items = (snapshot?.get("items") as? List<*>).orEmpty()
                .filterIsInstance<Map<*, *>>().map { toJsonValue(it) as JSONObject }
            done(items, error?.let { it.localizedMessage ?: "Firestore read failed" })
        }
    }

    /** Account-wide search countries, shared with the Limba website. */
    fun watchCountries(uid: String, done: (Set<String>, Boolean, String?) -> Unit): ListenerRegistration? {
        if (auth?.currentUser?.uid != uid) {
            done(emptySet(), false, "Sign in required")
            return null
        }
        val reference = db?.collection("users")?.document(uid)?.collection("data")?.document("preferences")
        if (reference == null) {
            done(emptySet(), false, "Firestore unavailable")
            return null
        }
        return reference.addSnapshotListener { snapshot, error ->
            if (closed || auth?.currentUser?.uid != uid) return@addSnapshotListener
            if (error != null) {
                done(emptySet(), false, error.localizedMessage ?: "Could not load preferences")
                return@addSnapshotListener
            }
            val allowed = setOf("AL","TR","GR","RS","SI","XK","MK","HR","BA","ME","BG","RO")
            val selected = (snapshot?.get("countries") as? List<*>).orEmpty()
                .filterIsInstance<String>().filter { it in allowed }.toSet()
            done(selected, snapshot?.exists() == true, null)
        }
    }

    fun saveCountries(countries: Set<String>, done: (String?) -> Unit) {
        val uid = auth?.currentUser?.uid ?: return done("Sign in required")
        val allowed = setOf("AL","TR","GR","RS","SI","XK","MK","HR","BA","ME","BG","RO")
        val reference = db?.collection("users")?.document(uid)?.collection("data")?.document("preferences")
            ?: return done("Firestore unavailable")
        val values = countries.filter { it in allowed }.sorted()
        reference.set(mapOf("countries" to values)).addOnSuccessListener { done(null) }
            .addOnFailureListener { done(it.localizedMessage ?: "Could not save preferences") }
    }

    private data class SavedSearchKey(
        val name: String, val filters: Map<String, String>, val countries: Set<String>, val radius: LimbaRadius?
    )

    private fun savedSearchKey(item: Map<*, *>): SavedSearchKey {
        val filters = (item["filters"] as? Map<*, *>).orEmpty().entries.mapNotNull { (key, value) ->
            val field = key as? String ?: return@mapNotNull null
            val filter = (value as? String)?.trim()?.takeIf { it.isNotEmpty() } ?: return@mapNotNull null
            field to filter
        }.toMap()
        val countries = (item["countries"] as? List<*>).orEmpty().filterIsInstance<String>().toSet()
        val radius = (item["radius"] as? Map<*, *>)?.let {
            val placeId = it["placeId"] as? String ?: return@let null
            val km = (it["km"] as? Number)?.toInt() ?: return@let null
            LimbaRadius(placeId, km)
        }
        return SavedSearchKey((item["name"] as? String).orEmpty().trim(), filters, countries, radius)
    }

    fun sameSavedSearch(first: JSONObject, second: JSONObject): Boolean =
        savedSearchKey(toFirestoreMap(first)) == savedSearchKey(toFirestoreMap(second))

    fun saveSearch(item: JSONObject, done: (String?) -> Unit) {
        val searches = accountCollection("data")?.document("searches") ?: return done("Sign in required")
        val saved = toFirestoreMap(item)
        val key = savedSearchKey(saved)
        finish(searches.firestore.runTransaction { transaction ->
            val existing = (transaction.get(searches).get("items") as? List<*>).orEmpty().filterIsInstance<Map<*, *>>()
            val remaining = existing.distinctBy(::savedSearchKey).filterNot { savedSearchKey(it) == key }
            check(remaining.size < 20) { "Saved search limit reached" }
            val items = listOf(saved) + remaining
            if (items != existing) transaction.set(searches, mapOf("items" to items))
            Unit
        }, done)
    }

    fun removeSavedSearch(item:JSONObject,done:(String?)->Unit) {
        val searches=accountCollection("data")?.document("searches")?:return done("Sign in required")
        val key=savedSearchKey(toFirestoreMap(item))
        finish(searches.firestore.runTransaction{transaction->
            val snapshot=transaction.get(searches)
            val existing=(snapshot.get("items") as? List<*>).orEmpty().filterIsInstance<Map<*,*>>()
            val remaining=existing.filterNot{savedSearchKey(it)==key}
            if(remaining!=existing)transaction.set(searches,mapOf("items" to remaining))
            Unit
        },done)
    }

    fun readLimbaValueAvailability(done:(Boolean)->Unit){
        val owner=auth?.currentUser?.uid
        val ref=db?.document("marketplaceRelease/v1_9")?:return done(false)
        ref.get(Source.SERVER).addOnCompleteListener{task->if(!closed&&auth?.currentUser?.uid==owner)done(task.isSuccessful&&task.result.getBoolean("limbaValueEnabled")==true)}
    }
    fun runLimbaAiText(mode:String,id:String,source:String,language:String,done:(JSONObject?)->Unit){
        val owner=auth?.currentUser?.uid?:return done(null)
        if(!aiTextEnabled||mode !in listOf("translate","improve"))return done(null)
        val task=callMarketplace("limbaAiText",mapOf("mode" to mode,"listingId" to id,"source" to source,"locale" to language,"consent" to true))?:return done(null)
        task.addOnSuccessListener{if(!closed&&auth?.currentUser?.uid==owner)done(toJsonValue(it.data) as? JSONObject)}
            .addOnFailureListener{if(!closed&&auth?.currentUser?.uid==owner)done(null)}
    }
    fun runLimbaAi(mode:String,prompt:String,listingId:String?,paid:Boolean,listingIds:List<String> = emptyList(),done:(JSONObject?)->Unit){
        val owner=auth?.currentUser?.uid?:return done(null)
        if(!aiEnabled||paid&&!aiModelEnabled)return done(null)
        val args=mutableMapOf<String,Any>("mode" to mode,"prompt" to prompt,"consent" to paid)
        if(listingId!=null&&mode !in listOf("search","compare","glossary"))args["listingId"]=listingId
        if(mode=="compare")args["listingIds"]=listingIds
        val task=callMarketplace(if(paid)"limbaAiModel" else "limbaAiAssist",args)?:return done(null)
        task.addOnSuccessListener{if(!closed&&auth?.currentUser?.uid==owner)done(toJsonValue(it.data) as? JSONObject)}
            .addOnFailureListener{if(!closed&&auth?.currentUser?.uid==owner)done(null)}
    }
    fun getLimbaValue(id:String,done:(JSONObject?)->Unit){
        val owner=auth?.currentUser?.uid?:return done(null)
        if(!isDocumentId(id))return done(null)
        val task=callFeature("getLimbaValue",mapOf("listingId" to id))?:return done(null)
        task.addOnSuccessListener{if(!closed&&auth?.currentUser?.uid==owner)done(toJsonValue(it.data) as? JSONObject)}
            .addOnFailureListener{if(!closed&&auth?.currentUser?.uid==owner)done(null)}
    }

    fun listPriceHistory(listingId: String, done: (List<JSONObject>, String?) -> Unit) {
        val service = db ?: return done(emptyList(), "Firestore unavailable")
        if (!isDocumentId(listingId)) return done(emptyList(), "Listing unavailable")
        val uid = auth?.currentUser?.uid
        service.collection("listings").document(listingId).collection("priceHistory")
            .orderBy("changedAt", Query.Direction.DESCENDING).limit(50).get(Source.SERVER)
            .addOnSuccessListener { snapshot ->
                if (auth?.currentUser?.uid == uid) done(snapshot.documents.map(::featureDocument), null)
            }.addOnFailureListener { error ->
                if (auth?.currentUser?.uid == uid) done(emptyList(), error.localizedMessage ?: "Firestore read failed")
            }
    }

    fun markNotificationRead(notificationId: String, done: (String?) -> Unit) {
        if (!isDocumentId(notificationId)) return done("Notification unavailable")
        val ref = accountCollection("notifications")?.document(notificationId) ?: return done("Sign in required")
        finish(ref.update("read", true), done)
    }

    private fun finish(task: Task<*>, done: (String?) -> Unit) {
        task.addOnSuccessListener { done(null) }
            .addOnFailureListener { done(it.localizedMessage ?: "Firebase request failed") }
    }

    private fun callFeature(name: String, data: Map<String, Any>): Task<HttpsCallableResult>? =
        functions?.getHttpsCallable(name)?.call(data)

    private fun callFeature(name: String, data: Map<String, Any>, done: (String?) -> Unit) {
        if (auth?.currentUser == null) return done("Sign in required")
        finish(callFeature(name, data) ?: return done("Firebase unavailable"), done)
    }

    fun startListingChat(listingId: String, done: (String?, String?) -> Unit) {
        val uid = auth?.currentUser?.uid ?: return done(null, "Sign in required")
        val task = callFeature("startListingChat", mapOf("listingId" to listingId))
            ?: return done(null, "Firebase unavailable")
        task.addOnSuccessListener { result ->
            if (auth?.currentUser?.uid != uid) return@addOnSuccessListener
            val id = (result.data as? Map<*, *>)?.get("threadId") as? String
            if (id == null || !isDocumentId(id)) done(null, "Conversation unavailable") else done(id, null)
        }.addOnFailureListener { error ->
            if (auth?.currentUser?.uid == uid) done(null, error.localizedMessage ?: "Firebase request failed")
        }
    }

    fun sendListingMessage(threadId: String, text: String, messageId: String, done: (String?) -> Unit) =
        callFeature("sendListingMessage", mapOf("threadId" to threadId, "text" to text, "messageId" to messageId), done)

    fun setListingChatBlocked(threadId: String, blocked: Boolean, done: (String?) -> Unit) =
        callFeature("setListingChatBlocked", mapOf("threadId" to threadId, "blocked" to blocked), done)

    fun reportListingChat(threadId: String, reason: String, done: (String?) -> Unit) =
        callFeature("reportListingChat", mapOf("threadId" to threadId, "reason" to reason), done)

    fun setSavedSearchAlert(
        name: String, filters: JSONObject, countries: List<String>, enabled: Boolean,
        radius: LimbaRadius? = null, priceDrops: Boolean? = null, intervalMinutes: Int? = null, paused: Boolean? = null, done: (String?) -> Unit
    ) {
        val data = mutableMapOf<String, Any>(
            "name" to name, "filters" to toFirestoreMap(filters), "countries" to countries, "enabled" to enabled
        )
        radius?.let { data["radius"] = it.request() }
        priceDrops?.let { data["priceDrops"] = it }
        intervalMinutes?.let { data["intervalMinutes"] = it }
        paused?.let{data["paused"]=it}
        if (priceDrops == null && intervalMinutes == null && paused == null) {
            callFeature("setSavedSearchAlert", data, done)
            return
        }
        val uid = auth?.currentUser?.uid ?: return done("Sign in required")
        val task = callFeature("setSavedSearchAlert", data) ?: return done("Firebase unavailable")
        task.addOnSuccessListener { result ->
            if (auth?.currentUser?.uid != uid) return@addOnSuccessListener
            val row = result.data as? Map<*, *>
            if ((priceDrops == null || row?.get("priceDrops") == priceDrops) && (intervalMinutes == null || (row?.get("intervalMinutes") as? Number)?.toInt() == intervalMinutes) && (paused==null||row?.get("paused")==paused)) done(null)
            else done("Radar backend unavailable")
        }.addOnFailureListener { error ->
            if (auth?.currentUser?.uid == uid) done(error.localizedMessage ?: "Firebase request failed")
        }
    }

    fun replaceRadar(source:JSONObject,target:JSONObject,expectedId:String,done:(String?)->Unit) {
        val uid=auth?.currentUser?.uid ?: return done("Sign in required")
        if(!radarEditingEnabled||!expectedId.matches(Regex("[a-f0-9]{64}")))return done("Radar editing unavailable")
        val data=mutableMapOf<String,Any>("name" to target.optString("name"),"filters" to toFirestoreMap(target.getJSONObject("filters")),
            "countries" to toFirestoreValue(target.getJSONArray("countries"))!!,"enabled" to true,"replaceFrom" to toFirestoreMap(source))
        target.optJSONObject("radius")?.let{data["radius"]=toFirestoreMap(it)}
        val task=callFeature("setSavedSearchAlert",data)?:return done("Firebase unavailable")
        task.addOnSuccessListener{result->
            if(closed||auth?.currentUser?.uid!=uid)return@addOnSuccessListener
            val row=result.data as? Map<*,*>
            val id=row?.get("alertId") as? String
            done(if(row?.get("enabled")==true&&row["replacedAlertId"]==expectedId&&id?.matches(Regex("[a-f0-9]{64}"))==true)null else "Radar backend unavailable")
        }.addOnFailureListener{error->if(!closed&&auth?.currentUser?.uid==uid)done(error.localizedMessage?:"Firebase request failed")}
    }

    fun signIn(email: String, password: String, done: (String?) -> Unit) {
        val a = auth ?: return done("Firebase not configured")
        a.signInWithEmailAndPassword(email, password).addOnSuccessListener { done(null) }
            .addOnFailureListener { done(it.localizedMessage ?: "Login failed") }
    }

    fun register(email: String, password: String, dealerName: String?, done: (String?) -> Unit) {
        val service = auth ?: return done("Firebase not configured")
        service.createUserWithEmailAndPassword(email, password).addOnSuccessListener { credential ->
            val user = credential.user ?: return@addOnSuccessListener done("Missing user")
            fun sendVerification(applicationError: String?) {
                user.sendEmailVerification().addOnSuccessListener { done(applicationError) }
                    .addOnFailureListener { done(it.localizedMessage ?: "Email failed") }
            }
            if (dealerName == null) sendVerification(null)
            else saveDealerApplication(dealerName, ::sendVerification)
        }.addOnFailureListener { done(it.localizedMessage ?: "Registration failed") }
    }

    fun watchDealerApplication(done: (JSONObject?, String?) -> Unit): ListenerRegistration? {
        val uid = auth?.currentUser?.uid ?: return null
        return db?.collection("dealerApplications")?.document(uid)?.addSnapshotListener { snapshot, error ->
            if (auth?.currentUser?.uid != uid || snapshot?.metadata?.hasPendingWrites() == true) return@addSnapshotListener
            done(snapshot?.takeIf { it.exists() }?.let(::featureDocument), error?.localizedMessage)
        }
    }

    fun saveDealerApplication(companyName: String, done: (String?) -> Unit) {
        val user = auth?.currentUser ?: return done("Sign in required")
        val service = db ?: return done("Firestore unavailable")
        val reference = service.collection("dealerApplications").document(user.uid)
        val task = service.runTransaction { transaction ->
            val existing = transaction.get(reference)
            val data = mutableMapOf<String, Any>(
                "companyName" to companyName.trim(),
                "email" to user.email.orEmpty(),
                "status" to if (user.isEmailVerified) "pending" else "verificationRequired",
                "reviewerUid" to "",
                "updatedAt" to FieldValue.serverTimestamp(),
            )
            if (existing.exists()) transaction.update(reference, data)
            else {
                data["createdAt"] = FieldValue.serverTimestamp()
                transaction.set(reference, data)
            }
            Unit
        }
        finish(task, done)
    }

    fun submitVerifiedDealerApplication(done: (String?) -> Unit) {
        val user = auth?.currentUser ?: return done("Sign in required")
        val reference = db?.collection("dealerApplications")?.document(user.uid) ?: return done("Firestore unavailable")
        if (!user.isEmailVerified) return done("Verify your email first")
        user.getIdToken(true).addOnSuccessListener {
            finish(reference.update(mapOf(
                "email" to user.email.orEmpty(),
                "status" to "pending",
                "updatedAt" to FieldValue.serverTimestamp(),
            )), done)
        }.addOnFailureListener { done(it.localizedMessage ?: "Firebase request failed") }
    }

    fun mayReviewDealers(done: (Boolean) -> Unit) {
        val user = auth?.currentUser ?: return done(false)
        if (!user.isEmailVerified) return done(false)
        user.getIdToken(true).addOnSuccessListener { result ->
            done(auth?.currentUser?.uid == user.uid && result.claims["limbaAdmin"] == true)
        }.addOnFailureListener { done(false) }
    }

    fun pendingDealers(done: (List<JSONObject>, String?) -> Unit) {
        val uid = auth?.currentUser?.uid ?: return done(emptyList(), "Sign in required")
        val applications = db?.collection("dealerApplications") ?: return done(emptyList(), "Firestore unavailable")
        applications.whereEqualTo("status", "pending").limit(50).get(Source.SERVER).addOnSuccessListener { snapshot ->
            if (auth?.currentUser?.uid == uid) done(snapshot.documents.map(::featureDocument), null)
        }.addOnFailureListener { done(emptyList(), it.localizedMessage ?: "Firebase request failed") }
    }

    fun reviewDealer(uid: String, approved: Boolean, reason: String, done: (String?) -> Unit) {
        val reviewer = auth?.currentUser?.uid ?: return done("Sign in required")
        if (!isDocumentId(uid) || uid == reviewer || reason.isBlank() || reason.length > 500) return done("Invalid decision")
        val task = callMarketplace("reviewDealer", mapOf("uid" to uid, "decision" to if (approved) "approved" else "rejected", "reason" to reason)) ?: return done("Marketplace unavailable")
        task.addOnSuccessListener { if (!closed && auth?.currentUser?.uid == reviewer) done(null) }
            .addOnFailureListener { if (!closed && auth?.currentUser?.uid == reviewer) done(it.localizedMessage ?: "Firebase request failed") }
    }

    fun refreshVerification(done: (Boolean) -> Unit) {
        val user = auth?.currentUser ?: return done(false)
        user.reload().addOnCompleteListener {
            user.getIdToken(true).addOnCompleteListener { done(user.isEmailVerified) }
        }
    }

    fun sendVerification(done: (String?) -> Unit) {
        val user = auth?.currentUser ?: return done("Sign in required")
        user.sendEmailVerification().addOnSuccessListener { done(null) }
            .addOnFailureListener { done(it.localizedMessage) }
    }

    fun resetPassword(email: String, done: (String?) -> Unit) {
        auth?.sendPasswordResetEmail(email)?.addOnSuccessListener { done(null) }
            ?.addOnFailureListener { done(it.localizedMessage) } ?: done("Firebase not configured")
    }

    private fun photoDetails(input: JSONObject, photoCount: Int): Map<String, Map<String, String>> =
        input.keys().asSequence().associateWith { slot ->
            require(slot.length == 1 && slot[0] - '0' in 0 until photoCount.coerceAtMost(6)) { "Invalid photo position" }
            val detail = input.getJSONObject(slot)
            val kind = detail.getString("kind")
            val note = detail.optString("note").trim()
            require(kind in setOf("exterior", "interior", "odometer", "damage", "other") && note.length <= 160) {
                "Invalid photo details"
            }
            mapOf("kind" to kind, "note" to note)
        }

    private fun batteryReport(input: JSONObject): Map<String, Any> {
        val health = input.optDouble("health")
        val measuredAt = input.optString("measuredAt").trim()
        val issuer = input.optString("issuer").trim()
        val url = input.optString("url").trim()
        require(health in 0.0..100.0 && measuredAt.length == 10 &&
            runCatching { LocalDate.parse(measuredAt) }.isSuccess && issuer.length in 1..120) {
            "Invalid battery report"
        }
        return mutableMapOf<String, Any>("health" to health, "measuredAt" to measuredAt, "issuer" to issuer).apply {
            if (url.isNotEmpty()) {
                val uri = runCatching { URI(url) }.getOrNull()
                require(url.length <= 500 && uri?.scheme == "https" && !uri.host.isNullOrBlank() && uri.userInfo == null) {
                    "Invalid battery report link"
                }
                put("url", url)
            }
        }
    }

    private fun data(car: JSONObject, editing: Boolean, photoCount: Int): MutableMap<String, Any> {
        val fields = mutableMapOf<String,Any>()
        for (key in listOf("make","model","description","city","country","fuel","transmission",
            "body","condition","accidentStatus","conditionNote","sellerType")) {
            fields[key] = car.optString(key)
        }
        if (car.has("placeId")) {
            val placeId = car.optString("placeId")
            if (placeId.isNotEmpty()) fields["placeId"] = placeId
            else if (editing) fields["placeId"] = FieldValue.delete()
        }
        val motor=car.optString("engineName").trim().take(80)
        if(motor.isNotBlank())fields["engineName"]=motor
        else if(car.optBoolean("clearEngineName"))fields["engineName"]=FieldValue.delete()
        if(car.has("engineCapacity")&&!car.isNull("engineCapacity"))fields["engineCapacity"]=car.optInt("engineCapacity")
        else if(car.optBoolean("clearEngineCapacity"))fields["engineCapacity"]=FieldValue.delete()
        if (car.has("warrantyStatus")) { val value = car.getString("warrantyStatus"); require(value in listOf("unknown","yes","no")); fields["warrantyStatus"] = value }
        if (car.has("equipmentText")) {
            val value=car.optString("equipmentText").takeUnless { car.isNull("equipmentText") }.orEmpty().trim()
            require(value.length<=500)
            if(value.isNotBlank()) fields["equipmentText"]=value else if(editing) fields["equipmentText"]=FieldValue.delete()
        }
        for (range in smartSpecRanges.values) if(car.has(range.field)) {
            if(car.isNull(range.field)) { if(editing) fields[range.field]=FieldValue.delete() }
            else { val value=car.getDouble(range.field);require(value.isFinite()&&value in range.min..range.max);fields[range.field]=value }
        }
        // Optional vehicle-passport seller statements, limited by Firestore validation.
        for ((field,limit) in listOf("serviceHistory" to 500, "modificationNotes" to 500, "documentNotes" to 240)) {
            val value = car.optString(field).trim().take(limit)
            if (value.isNotBlank()) fields[field] = value
            else if (car.optBoolean("clear" + field.replaceFirstChar { it.uppercase() }))
                fields[field] = FieldValue.delete()
        }
        // Preserve compatibility with current production rules until the optional field is deployed.
        val modelExtension = car.optString("modelExtension")
        if (modelExtension.isNotBlank()) fields["modelExtension"] = modelExtension
        else if (car.optBoolean("clearModelExtension")) fields["modelExtension"] = FieldValue.delete()
        val customs = car.optString("customsStatus").takeIf { it in setOf("unknown","cleared","importRequired") && car.optString("customsCountry")==car.optString("country") }
        if(customs!=null){ fields["customsStatus"]=customs;fields["customsCountry"]=car.optString("country") }
        // Public listing documents never contain seller PII.
        fields["contactEmail"] = ""
        fields["title"] = listOf(car.optString("make"),car.optString("model"),car.optString("modelExtension")).filter{it.isNotBlank()}.joinToString(" ")
        fields["category"] = "vehicles"
        for (key in listOf("year","mileage","power","price")) fields[key] = car.optInt(key)
        if (car.has("photoDetails")) {
            val photos = if (car.isNull("photoDetails")) null else car.getJSONObject("photoDetails")
            if (photos != null && photos.length() > 0) fields["photoDetails"] = photoDetails(photos, photoCount)
            else if (editing) fields["photoDetails"] = FieldValue.delete()
        }
        if (car.has("batteryReport")) {
            val report = if (car.isNull("batteryReport")) null else car.getJSONObject("batteryReport")
            if (report != null && report.length() > 0) fields["batteryReport"] = batteryReport(report)
            else if (editing) fields["batteryReport"] = FieldValue.delete()
        }
        return fields
    }

    // Photo files are converted to JPEG and constrained to 1600px before upload.
    internal fun prepareListingPhoto(uri: Uri, operation: String, margins:IntArray?=null): ByteArray = compress(uri, operation, margins)

    private fun compress(uri: Uri, operation: String = "none", margins:IntArray?=null): ByteArray {
        val resolver = activity.contentResolver
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        resolver.openInputStream(uri).use { BitmapFactory.decodeStream(it,null,bounds) }
        require(bounds.outWidth > 0 && bounds.outHeight > 0)
        var sample = 1
        while ((bounds.outWidth.toLong() + sample - 1) / sample > 1600 || (bounds.outHeight.toLong() + sample - 1) / sample > 1600) sample *= 2
        val opts = BitmapFactory.Options().apply { inSampleSize = sample }
        val orientation = runCatching {
            resolver.openInputStream(uri)?.use {
                android.media.ExifInterface(it).getAttributeInt(android.media.ExifInterface.TAG_ORIENTATION, 1)
            } ?: 1
        }.getOrDefault(1)
        val image = resolver.openInputStream(uri).use { BitmapFactory.decodeStream(it,null,opts) }
            ?: throw IllegalArgumentException("Invalid image")
        var rotated = image
        var edited: android.graphics.Bitmap? = null
        try {
            val matrix = android.graphics.Matrix()
            when (orientation) {
                2 -> matrix.setScale(-1f, 1f)
                3 -> matrix.setRotate(180f)
                4 -> matrix.setScale(1f, -1f)
                5 -> { matrix.setRotate(90f); matrix.postScale(-1f, 1f) }
                6 -> matrix.setRotate(90f)
                7 -> { matrix.setRotate(270f); matrix.postScale(-1f, 1f) }
                8 -> matrix.setRotate(270f)
            }
            if (!matrix.isIdentity) rotated = android.graphics.Bitmap.createBitmap(image, 0, 0, image.width, image.height, matrix, true)
            edited = when (operation) {
                "rotate" -> android.graphics.Bitmap.createBitmap(rotated, 0, 0, rotated.width, rotated.height,
                    android.graphics.Matrix().apply { setRotate(90f) }, true)
                "crop", "freeCrop" -> {
                    val crop = if(operation=="freeCrop")freeListingPhotoCropBounds(rotated.width,rotated.height,requireNotNull(margins)) else listingPhotoCropBounds(rotated.width, rotated.height)
                    android.graphics.Bitmap.createBitmap(rotated, crop.x, crop.y, crop.width, crop.height)
                }
                else -> rotated
            }
            val out = ByteArrayOutputStream()
            require(edited!!.compress(android.graphics.Bitmap.CompressFormat.JPEG, 82, out))
            // New JPEG contains no copied source EXIF/GPS tags.
            return out.toByteArray().also { require(it.size in 1 until 5*1024*1024 && listingJpegMetadataFree(it)) }
        } finally {
            edited?.let { if (it !== rotated && it !== image) it.recycle() }
            if (rotated !== image) rotated.recycle()
            image.recycle()
        }
    }

    private fun withMarketplaceMode(
        done: (String?) -> Unit,
        action: (Boolean) -> Unit
    ) {
        val config = db?.collection("marketplaceSecurity")?.document("enforcement")
            ?: return done("Firestore unavailable")
        config.get(Source.SERVER).addOnSuccessListener {
            action(it.getBoolean("pipelineEnabled") == true || it.getBoolean("requirePipeline") == true)
        }.addOnFailureListener {
            // A client can update before the corresponding rules are deployed.
            if (it is FirebaseFirestoreException && it.code == FirebaseFirestoreException.Code.PERMISSION_DENIED) {
                action(false)
            } else done(it.localizedMessage ?: "Marketplace unavailable")
        }
    }

    private fun callMarketplace(name: String, data: Map<String, Any>): Task<HttpsCallableResult>? =
        secureFunctions?.getHttpsCallable(name)?.withTimeout(130, TimeUnit.SECONDS)?.call(data)

    // Only callable endpoints; server enforces current claims and recent authentication.
    fun adminCall(uid: String, name: String, args: Map<String, Any>, done: (JSONObject?) -> Unit) {
        if (closed || auth?.currentUser?.uid != uid || name !in setOf(
                "getPrivacyRoles", "listAdminCases", "lookupAdminAccount", "reviewDealer", "revokeDealer",
                "reviewDeletion", "approveDeletion", "reviewReport", "releaseListingHold", "restrictAccount", "limbaAccountAppeal", "limbaSellerReview",
                "getDealerPackage", "saveDealerPackage", "assignDealerPackage")) return done(null)
        val task = callMarketplace(name, args) ?: return done(null)
        task.addOnSuccessListener { response ->
            if (!closed && auth?.currentUser?.uid == uid) done(toJsonValue(response.data) as? JSONObject)
        }.addOnFailureListener { if (!closed && auth?.currentUser?.uid == uid) done(null) }
    }

    fun getTrustStatus(uid: String, done: (JSONObject?) -> Unit) {
        if (closed || auth?.currentUser?.uid != uid) return done(null)
        val task = callMarketplace("getLimbaTrustStatus", emptyMap()) ?: return done(null)
        task.addOnSuccessListener { response ->
            if (!closed && auth?.currentUser?.uid == uid) done(toJsonValue(response.data) as? JSONObject)
        }.addOnFailureListener { if (!closed && auth?.currentUser?.uid == uid) done(null) }
    }

    fun trustReviewAction(uid: String, fields: Map<String, Any>, uri: Uri? = null, done: (Result<JSONObject>) -> Unit) = privateEvidenceCall(uid, "limbaTrustReview", fields, uri, done)

    fun vehiclePassAction(uid: String, fields: Map<String, Any>, uri: Uri? = null, done: (Result<JSONObject>) -> Unit) = privateEvidenceCall(uid, "limbaVehiclePass", fields, uri, done)

    fun vehicleDocumentReviewAction(uid: String, fields: Map<String, Any>, done: (Result<JSONObject>) -> Unit) = privateEvidenceCall(uid, "limbaVehicleDocumentReview", fields, null, done)

    private fun privateEvidenceCall(uid: String, endpoint: String, fields: Map<String, Any>, uri: Uri?, done: (Result<JSONObject>) -> Unit) {
        if (closed || auth?.currentUser?.uid != uid) return
        Thread {
            val payload = runCatching {
                fields.toMutableMap().apply {
                    if (uri != null) {
                        val buffer = ByteArray(2 * 1024 * 1024 + 1)
                        try {
                            val total = activity.contentResolver.openInputStream(uri)?.use { stream ->
                                var offset = 0
                                while (offset < buffer.size) {
                                    val count = stream.read(buffer, offset, buffer.size - offset)
                                    if (count < 0) break
                                    require(count > 0)
                                    offset += count
                                }
                                offset
                            } ?: error("File unavailable")
                            require(total in 1 until buffer.size)
                            put("base64", Base64.encodeToString(buffer, 0, total, Base64.NO_WRAP))
                        } finally { buffer.fill(0) }
                    }
                }
            }
            activity.runOnUiThread {
                if (!closed && auth?.currentUser?.uid == uid) {
                    payload.fold({ marketplaceObject(endpoint, it) { result ->
                        if (!closed && auth?.currentUser?.uid == uid) done(result)
                    } }, { done(Result.failure(it)) })
                }
            }
        }.start()
    }

    fun exportPersonalDataPage(uid: String, args: Map<String, Any>, done: (Result<Map<*, *>>) -> Unit) {
        if (closed || auth?.currentUser?.uid != uid) return done(Result.failure(IllegalStateException("Account changed")))
        val task = callMarketplace("exportPersonalData", args)
            ?: return done(Result.failure(IllegalStateException("Privacy service unavailable")))
        task.addOnSuccessListener { response ->
            if (!closed && auth?.currentUser?.uid == uid) {
                val page = response.data as? Map<*, *>
                if (page == null) done(Result.failure(IllegalStateException("Invalid export response")))
                else done(Result.success(page))
            }
        }.addOnFailureListener { error ->
            if (!closed && auth?.currentUser?.uid == uid) done(Result.failure(error))
        }
    }

    // The privacy service returns only the current authenticated account's request status.
    fun privacyDeletionStatus(submit: Boolean, done: (String?, String?) -> Unit) {
        val uid = auth?.currentUser?.uid ?: return done(null, "Sign in first")
        val task = callMarketplace(if (submit) "requestAccountDeletion" else "getDeletionStatus",
            if (submit) mapOf("confirm" to "DELETE_ACCOUNT") else emptyMap())
            ?: return done(null, "Privacy service unavailable")
        task.addOnSuccessListener { result ->
            if (auth?.currentUser?.uid == uid && !closed) {
                val status = (result.data as? Map<*, *>)?.get("status") as? String
                if (status in setOf("none", "pending", "in_review", "approved", "processing", "completed")) done(status, null)
                else done(null, "Invalid privacy response")
            }
        }.addOnFailureListener { error ->
            if (auth?.currentUser?.uid == uid && !closed) done(null, error.localizedMessage ?: "Privacy request failed")
        }
    }

    private fun draftReference() = auth?.currentUser?.takeIf { it.isEmailVerified }?.let { user ->
        db?.collection("users")?.document(user.uid)?.collection("listingDrafts")?.document("current")
    }

    fun readListingDraft(done: (JSONObject?, String?) -> Unit) {
        val ref = draftReference() ?: return done(null, "Verify your email first")
        val uid = auth?.currentUser?.uid
        ref.get(Source.SERVER).addOnSuccessListener {
            if (auth?.currentUser?.uid == uid) done(if (it.exists()) featureDocument(it) else null, null)
        }.addOnFailureListener {
            if (auth?.currentUser?.uid == uid) done(null, it.localizedMessage ?: "Draft unavailable")
        }
    }

    fun saveListingDraft(draftId: String, revision: Long, fields: JSONObject, done: (Long?, String?) -> Unit) {
        val ref = draftReference() ?: return done(null, "Verify your email first")
        val uid = auth?.currentUser?.uid
        val storedFields = toFirestoreMap(fields)
        ref.firestore.runTransaction { transaction ->
            val current = transaction.get(ref)
            val matches = if (revision == 0L) {
                !current.exists() || (current.getString("state") in setOf("published", "discarded") &&
                    current.getString("draftId") != draftId)
            } else current.getString("state") == "open" && current.getString("draftId") == draftId &&
                current.getLong("revision") == revision
            check(matches) { "Draft changed on another device" }
            val next = revision + 1
            transaction.set(ref, mapOf(
                "draftId" to draftId, "revision" to next, "fields" to storedFields,
                "state" to "open", "updatedAt" to FieldValue.serverTimestamp()
            ))
            next
        }.addOnSuccessListener { if (auth?.currentUser?.uid == uid) done(it, null) }
            .addOnFailureListener { if (auth?.currentUser?.uid == uid) done(null, it.localizedMessage ?: "Draft unavailable") }
    }

    fun discardListingDraft(draftId: String, revision: Long, done: (String?) -> Unit) {
        val ref = draftReference() ?: return done("Verify your email first")
        finish(ref.firestore.runTransaction { transaction ->
            val current = transaction.get(ref)
            check(current.getString("state") == "open" && current.getString("draftId") == draftId &&
                current.getLong("revision") == revision) { "Draft changed on another device" }
            transaction.set(ref, mapOf(
                "draftId" to draftId, "revision" to revision + 1, "state" to "discarded",
                "updatedAt" to FieldValue.serverTimestamp()
            ))
            Unit
        }, done)
    }

    fun publish(car: JSONObject, selected: List<Uri>, done: (String?) -> Unit) =
        publish(car, selected, null, 0, done)

    fun publish(
        car: JSONObject, selected: List<Uri>, draftId: String?, draftRevision: Long, done: (String?) -> Unit
    ) = publish(car, selected, draftId, draftRevision, done) { _, _ -> }

    fun publish(
        car: JSONObject, selected: List<Uri>, draftId: String?, draftRevision: Long, done: (String?) -> Unit,
        progress: (Int, Int) -> Unit
    ) {
        val user = auth?.currentUser ?: return done("Sign in required")
        if (!user.isEmailVerified) return done("Verify your email first")
        if (selected.isEmpty() || selected.size > 6) return done("Select 1 to 6 photos")
        val service = db ?: return done("Firestore unavailable")
        val store = storage ?: return done("Storage unavailable")
        val fields = runCatching { data(car, editing = false, photoCount = selected.size) }
            .getOrElse { return done(it.localizedMessage ?: "Invalid vehicle data") }
        val draft = if (draftId == null) null else draftReference() ?: return done("Draft unavailable")
        fun currentAccount() = !closed && auth?.currentUser?.uid == user.uid

        fun uploadPhotos(id: String, secure: Boolean, prepared:List<ByteArray>?=null, completed:Set<Int> = emptySet(), ready:List<String>?=null, chunked:Boolean=false, uploadedChunks:Map<*,*> = emptyMap<Any,Any>()) {
            val document = service.collection("listings").document(id)
            val uploaded = mutableListOf<com.google.firebase.storage.StorageReference>()
            val legacyUrls = mutableListOf<String>()

            fun failure(message: String) {
                prepared?.forEach{it.fill(0)}
                if (!secure) uploaded.forEach { it.delete() }
                done(message)
            }

            fun writeListing(urls: List<String>) {
                prepared?.forEach{it.fill(0)}
                if (!currentAccount()) return failure("Sign in required")
                fields["uid"] = user.uid
                fields["status"] = "active"
                fields["createdAt"] = FieldValue.serverTimestamp()
                fields["images"] = urls
                fields["image"] = urls.first()
                val grant = service.collection("listingUploads").document(id)
                val write = if (draft != null) {
                    service.runTransaction { transaction ->
                        val current = transaction.get(draft)
                        check(current.getString("state") == "open" && current.getString("draftId") == draftId &&
                            current.getLong("revision") == draftRevision) { "Draft changed on another device" }
                        transaction.set(document, fields)
                        transaction.update(grant, "used", true)
                        transaction.set(draft, mapOf(
                            "draftId" to draftId, "revision" to draftRevision + 1, "state" to "published",
                            "listingId" to document.id, "updatedAt" to FieldValue.serverTimestamp()
                        ))
                        Unit
                    }
                } else if (secure) {
                    service.batch().set(document, fields)
                        .update(grant, "used", true).commit()
                } else document.set(fields)
                write.addOnSuccessListener { done(null) }
                    .addOnFailureListener { error ->
                        document.get(Source.SERVER).addOnSuccessListener {
                            if (it.exists() && it.getString("uid") == user.uid) done(null)
                            else if(draft != null) draft.get(Source.SERVER).addOnSuccessListener { latest ->
                                if(latest.getString("draftId")==draftId && latest.getString("state")=="published" && !latest.getString("listingId").isNullOrBlank())done(null)
                                else failure(error.localizedMessage ?: "Firestore write failed")
                            }.addOnFailureListener { done(error.localizedMessage ?: "Publication status unavailable") }
                            else failure(error.localizedMessage ?: "Firestore write failed")
                        }.addOnFailureListener { done(error.localizedMessage ?: "Firestore write failed") }
                    }
            }

            var completeUrls=ready
            fun uploadAt(index: Int) {
                if (!currentAccount()) return failure("Sign in required")
                if(index>=selected.size){val urls=completeUrls;if(urls?.size==selected.size)writeListing(urls) else failure("Photos unavailable");return}
                if(index in completed){progress(index+1,selected.size);uploadAt(index+1);return}
                Thread {
                    val photo = runCatching { prepared?.get(index) ?: compress(selected[index]) }
                    activity.runOnUiThread {
                        if (!currentAccount()) { photo.getOrNull()?.fill(0); failure("Sign in required"); return@runOnUiThread }
                        if (photo.isFailure) {
                            failure(photo.exceptionOrNull()?.localizedMessage ?: "Invalid photo")
                        } else if (secure) {
                            val bytes=photo.getOrThrow()
                            fun finish(payload:Map<String,Any>){
                                if(!currentAccount())return failure("Sign in required")
                                val task=callMarketplace("uploadListingPhoto",payload)?:return failure("Marketplace unavailable")
                                task.addOnSuccessListener { result ->
                                    if (!currentAccount()) return@addOnSuccessListener failure("Sign in required")
                                    progress(index + 1, selected.size)
                                    val urls=((result.data as? Map<*, *>)?.get("images") as? List<*>)?.filterIsInstance<String>()
                                    if(urls?.size==selected.size)completeUrls=urls
                                    uploadAt(index+1)
                                }.addOnFailureListener { failure(it.localizedMessage ?: "Photo validation failed") }
                            }
                            if(chunked&&prepared!=null){
                                val size=512*1024;val count=(bytes.size+size-1)/size
                                val skip=(uploadedChunks[index.toString()] as? List<*>)?.mapNotNull{(it as? Number)?.toInt()?.takeIf{part->part in 0 until count}}?.toSet().orEmpty()
                                fun part(position:Int){
                                    if(!currentAccount())return failure("Sign in required")
                                    if(position>=count){finish(mapOf("listingId" to id,"slot" to index,"action" to "finish"));return}
                                    if(position in skip){part(position+1);return}
                                    val chunk=bytes.copyOfRange(position*size,minOf(bytes.size,(position+1)*size))
                                    val encoded=try{Base64.encodeToString(chunk,Base64.NO_WRAP)}finally{chunk.fill(0)}
                                    val task=callMarketplace("uploadListingPhoto",mapOf("listingId" to id,"slot" to index,"action" to "chunk","index" to position,"base64" to encoded))?:return failure("Marketplace unavailable")
                                    task.addOnSuccessListener{result->
                                        if(!currentAccount())return@addOnSuccessListener failure("Sign in required")
                                        if(((result.data as? Map<*,*>)?.get("acknowledged") as? Number)?.toInt()!=position)return@addOnSuccessListener failure("Chunk acknowledgement missing")
                                        part(position+1)
                                    }.addOnFailureListener{failure(it.localizedMessage?:"Photo upload failed")}
                                }
                                part(0)
                            }else finish(mapOf("listingId" to id,"slot" to index,"mimeType" to "image/jpeg","base64" to Base64.encodeToString(bytes,Base64.NO_WRAP)))
                        } else {
                            val ref = store.reference.child("listings/${user.uid}/$id/$index.jpg")
                            ref.putBytes(photo.getOrThrow(),
                                com.google.firebase.storage.StorageMetadata.Builder()
                                    .setContentType("image/jpeg").build())
                                .addOnSuccessListener {
                                    uploaded.add(ref)
                                    ref.downloadUrl.addOnSuccessListener { uri ->
                                        if (auth?.currentUser?.uid != user.uid) return@addOnSuccessListener failure("Sign in required")
                                        legacyUrls.add(uri.toString())
                                        progress(index + 1, selected.size)
                                        if (index + 1 == selected.size) writeListing(legacyUrls.toList())
                                        else uploadAt(index + 1)
                                    }.addOnFailureListener { failure(it.localizedMessage ?: "URL unavailable") }
                                }.addOnFailureListener { failure(it.localizedMessage ?: "Upload failed") }
                        }
                    }
                }.start()
            }
            uploadAt(0)
        }

        val startUpload: (Boolean) -> Unit = upload@{ secure ->
            if (!secure) {
                uploadPhotos(service.collection("listings").document().id, false)
            } else {
                fun reserve(payload:Map<String,Any>,prepared:List<ByteArray>?=null){
                    if(!currentAccount()){prepared?.forEach{it.fill(0)};done("Sign in required");return}
                    val task=callMarketplace("reserveListingUpload",payload)?:run{prepared?.forEach{it.fill(0)};return done("Marketplace unavailable")}
                    task.addOnSuccessListener{
                        if(!currentAccount()){prepared?.forEach{it.fill(0)};done("Sign in required");return@addOnSuccessListener}
                        val row=it.data as? Map<*,*>
                        val id=row?.get("listingId") as? String
                        val completed=(row?.get("uploadedSlots") as? List<*>)?.mapNotNull{(it as? Number)?.toInt()?.takeIf{slot->slot in selected.indices}}?.toSet().orEmpty()
                        val ready=(row?.get("images") as? List<*>)?.filterIsInstance<String>()
                        val chunked=payload.containsKey("chunkManifest")&&row?.get("chunked")==true
                        val chunks=(row?.get("uploadedChunks") as? Map<*,*>)?:emptyMap<Any,Any>()
                        if(id!=null&&isDocumentId(id))uploadPhotos(id,true,prepared,completed,ready,chunked,chunks) else {prepared?.forEach{it.fill(0)};done("Upload unavailable")}
                    }.addOnFailureListener{prepared?.forEach{it.fill(0)};done(it.localizedMessage?:"Upload unavailable")}
                }
                if(listingUploadResumeEnabled&&draftId!=null){
                    Thread{
                        val result=runCatching{
                            val prepared=mutableListOf<ByteArray>()
                            try { for(uri in selected){check(currentAccount());prepared.add(compress(uri))};check(currentAccount()) }
                            catch(error:Exception){prepared.forEach{it.fill(0)};throw error}
                            fun sha(bytes:ByteArray)=java.security.MessageDigest.getInstance("SHA-256").digest(bytes).joinToString(""){b->"%02x".format(b.toInt() and 255)}
                            val manifest=prepared.map(::sha)
                            val bucket=System.currentTimeMillis()/3600000
                            fun keyFor(hour:Long)=sha(JSONArray().put(draftId).put(draftRevision).put(JSONArray(manifest)).put(hour).toString().toByteArray(Charsets.UTF_8))
                            val payload=mutableMapOf<String,Any>("count" to selected.size,"resumeKey" to keyFor(bucket),"previousResumeKey" to keyFor(bucket-1),"manifest" to manifest)
                            if(listingUploadChunkEnabled){
                                payload["chunkManifest"]=prepared.map{bytes->
                                    val size=512*1024
                                    val hashes=(bytes.indices step size).map{offset->
                                        val chunk=bytes.copyOfRange(offset,minOf(bytes.size,offset+size))
                                        try{sha(chunk)}finally{chunk.fill(0)}
                                    }
                                    mapOf("size" to bytes.size,"hashes" to hashes)
                                }
                            }
                            Pair(prepared,payload)
                        }
                        activity.runOnUiThread{
                            result.onSuccess{(prepared,payload)->reserve(payload,prepared)}
                                .onFailure{done(it.localizedMessage?:"Photo preparation failed")}
                        }
                    }.start()
                }else reserve(mapOf("count" to selected.size))
            }
        }
        if (draft == null) withMarketplaceMode(done, startUpload)
        else draft.get(Source.SERVER).addOnSuccessListener { latest ->
            if (auth?.currentUser?.uid != user.uid) done("Sign in required")
            else if (latest.getString("draftId") == draftId && latest.getString("state") == "published") done(null)
            else if (latest.getString("draftId") == draftId && latest.getString("state") == "open" &&
                latest.getLong("revision") == draftRevision) startUpload(true)
            else done("Draft changed on another device")
        }.addOnFailureListener { done(it.localizedMessage ?: "Draft unavailable") }
    }

    fun update(car: JSONObject, done: (String?) -> Unit) {
        val user = auth?.currentUser ?: return done("Sign in required")
        if (car.optString("uid") != user.uid) return done("Not your listing")
        val photoCount = car.optJSONArray("images")?.length() ?: 6
        val fields = runCatching { data(car, editing = true, photoCount = photoCount) }
            .getOrElse { return done(it.localizedMessage ?: "Invalid vehicle data") }
        db?.collection("listings")?.document(car.optString("id"))?.update(fields)
            ?.addOnSuccessListener { done(null) }
            ?.addOnFailureListener { done(it.localizedMessage) } ?: done("Firestore unavailable")
    }

    fun status(car: JSONObject, value: String, done: (String?) -> Unit) {
        val user = auth?.currentUser ?: return done("Sign in required")
        if (car.optString("uid") != user.uid || value !in listOf("active","sold","paused")) {
            return done("Invalid status")
        }
        db?.collection("listings")?.document(car.optString("id"))?.update("status",value)
            ?.addOnSuccessListener { done(null) }
            ?.addOnFailureListener { done(it.localizedMessage) } ?: done("Firestore unavailable")
    }

    fun remove(car: JSONObject, done: (String?) -> Unit) {
        val user = auth?.currentUser ?: return done("Sign in required")
        if (car.optString("uid") != user.uid) return done("Not your listing")
        val images = car.optJSONArray("images")
        db?.collection("listings")?.document(car.optString("id"))?.delete()
            ?.addOnSuccessListener {
                if (images != null && storage != null) {
                    for (i in 0 until images.length()) {
                        runCatching { storage?.getReferenceFromUrl(images.optString(i))?.delete() }
                    }
                }
                done(null)
            }?.addOnFailureListener { done(it.localizedMessage) } ?: done("Firestore unavailable")
    }

    fun report(listingId: String, reason: String, done: (String?) -> Unit) {
        val user = auth?.currentUser ?: return done("Sign in required")
        if (!user.isEmailVerified) return done("Verify your email first")
        withMarketplaceMode(done) { secure ->
            if (secure) {
                val task = callMarketplace("submitListingReport", mapOf("listingId" to listingId, "reason" to reason))
                    ?: return@withMarketplaceMode done("Marketplace unavailable")
                finish(task, done)
            } else {
                val reportId = "${user.uid}_$listingId"
                val task = db?.collection("reports")?.document(reportId)?.set(mapOf(
                    "listingId" to listingId,
                    "reporterUid" to user.uid,
                    "reason" to reason,
                    "createdAt" to FieldValue.serverTimestamp()))
                    ?: return@withMarketplaceMode done("Firestore unavailable")
                finish(task, done)
            }
        }
    }

    fun close() {
        closed = true
        inventoryWatchEpoch++; inventoryReleaseListener?.remove(); inventoryMetaListener?.remove(); inventoryRowsListener?.remove()
        inventoryReleaseListener = null; inventoryMetaListener = null; inventoryRowsListener = null
        publicListener?.remove(); ownListener?.remove(); favoritesListener?.remove()
        authListener?.let { listener -> auth?.removeAuthStateListener(listener) }
        publicListener = null; ownListener = null; favoritesListener = null; authListener = null
    }
}
