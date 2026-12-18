package ch.luma.auto

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.provider.Settings
import androidx.core.content.FileProvider
import android.view.WindowInsets
import android.content.res.ColorStateList
import android.view.ContextThemeWrapper
import android.view.Gravity
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.AutoCompleteTextView
import android.widget.Button
import android.widget.CheckBox
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import com.google.firebase.firestore.ListenerRegistration
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.text.NumberFormat
import java.time.LocalDate
import java.util.Locale
import java.util.UUID
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import java.security.SecureRandom
import java.security.MessageDigest
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher

/**
 * Native Limba Auto marketplace with Firebase authentication.
 */
class MainActivity : Activity() {
    private data class DraftSession(val uid: String, var id: String, var revision: Long, var fields: JSONObject, var dirty: Boolean, var step: Int = 0)

    private val darkMode: Boolean get() = when (prefs.getString("appearance", "light")) {
        "dark" -> true
        "system" -> resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
        else -> false
    }
    private val ink get() = LimbaDesign.ink(darkMode)
    private val navy get() = LimbaDesign.navy(darkMode)
    private val orange get() = LimbaDesign.accentText(darkMode)
    private val accentFill get() = LimbaDesign.buttonFill(darkMode)
    private val onAccent = LimbaDesign.White
    private val selectedSurface get() = LimbaDesign.selection(darkMode)
    private val paper get() = LimbaDesign.surface(darkMode)
    private val mist get() = LimbaDesign.background(darkMode)
    private val muted get() = LimbaDesign.muted(darkMode)
    private val border get() = LimbaDesign.border(darkMode)
    private lateinit var root: FrameLayout
    private lateinit var messages: JSONObject
    private lateinit var releaseMessages: JSONObject
    private lateinit var brands: JSONObject
    private val canonicalBrands by lazy {
        val makes = brands.getJSONArray("makes")
        (0 until makes.length()).map(makes::getString).associateBy(::normalizeCatalogName)
    }
    private val prefs by lazy { getSharedPreferences("luma_native_v1", MODE_PRIVATE) }
    private var locale = "de"
    private var screen = "discover"
    private val navigationHistory = java.util.ArrayDeque<String>()
    private var backFromDetail = "home"
    private var starred = false
    private val compareVehicleIds = linkedSetOf<String>()
    private val quickCompareIds get() = compareVehicleIds
    private var comparisonDialog: AlertDialog? = null
    private var quickCompareGeneration = 0
    private var swipeSeen = false
    private var swipeGuideView: View? = null
    private var listingsLoaded = false
    private var priceCurrency = "EUR"
    private val exchangeRates = mutableMapOf("EUR" to 1.0)
    private var fxUpdated = ""
    private var activeCountry = mutableSetOf<String>()
    private var keyword = ""
    private val smartFilters=mutableMapOf<String,String>()
    private fun smartSpecUiEnabled()=backend.smartSpecsEnabled||previewUser.isNotBlank()
    private fun matchesLocalSmartSpecs(car:JSONObject):Boolean {
        val equipment=smartFilters["equipmentTerm"].orEmpty()
        if(equipment.isNotBlank()&&!smartTextMatch(equipment,car.optString("equipmentText"),""))return false
        return smartSpecRanges.all { (key,range) ->
            val filter=smartFilters[key].orEmpty()
            if(filter.isBlank())true else {
                val target=smartSpecNumber(filter,range.min,range.max)
                val value=(car.opt(range.field) as? Number)?.toDouble()
                target!=null&&value!=null&&value.isFinite()&&value in range.min..range.max&&(if(range.minimum)value>=target else value<=target)
            }
        }
    }
    private var make = ""
    private var model = ""
    private var maxPrice = ""
    private var yearFrom = ""
    private var maxMileage = ""
    private var minMileage = ""
    private var yearTo = ""
    private var minPrice = ""
    private var minPower = ""
    private var maxPower = ""
    private var engineQuery = ""
    private var minCapacity = ""
    private var maxCapacity = ""
    private var sellerFilter = ""
    private var fuel = ""
    private var transmission = ""
    private var body = ""
    private var sortOrder = "recent"
    private var searchPlace: LimbaPlace? = null
    private var radiusKm = 50
    private var listingSearchEnabled = false
    private var searchKey = ""
    private var searchGeneration = 0
    private var searchLoading = false
    private var legacySearchFailure = false
    private val expandedFilterGroups = mutableSetOf("filterGroupVehicle","filterGroupPrice","filterGroupEngine","filterGroupEfficiency")
    private var searchFailure = false
    private var searchCursor: String? = null
    private val seenSearchCursors = mutableSetOf<String>()
    private val searchResults = mutableListOf<JSONObject>()
    private var redrawSearchResults: (() -> Unit)? = null
    private var searchViewport: ScrollView? = null
    private var searchScrollY = 0
    private var pendingContact: String? = null
    private var pendingContactUid: String? = null
    private var resumeContactInProgress = false
    private var pendingPushIntent: Intent? = null
    private var listingEditor: AlertDialog? = null
    private var openingDraft = false
    private val favoriteCars = linkedMapOf<String, JSONObject>()
    private var previewUser = ""
    private val previewCars = mutableListOf<JSONObject>()
    private val cloudCars = mutableListOf<JSONObject>()
    private var confirmedSearchInventory: List<JSONObject> = emptyList()
    private val localResultBatch = 48
    private var localResultLimit = localResultBatch
    private var refreshSearchInventory: (() -> Unit)? = null
    private val ownCars = mutableListOf<JSONObject>()
    private var cloudStars = mutableSetOf<String>()
    private var cloudUser: com.google.firebase.auth.FirebaseUser? = null
    private var countryRegistration: ListenerRegistration? = null
    private var dealerRegistration: ListenerRegistration? = null
    private var dealerApplication: JSONObject? = null
    private var profileDealerLoaded = false
    private var profileAdminUid: String? = null
    private var profileRoleGeneration = 0
    private val expandedPreferences = mutableSetOf<String>()
    private var settingsViewport: ScrollView? = null
    private var settingsScrollY = 0
    private val profileCounters = mutableMapOf<String,TextView>()
    private fun profileAdminAllowed() = cloudUser?.uid?.let { it == profileAdminUid } == true
    private fun refreshProfileRoles() {
        val user = cloudUser ?: return
        if (!user.isEmailVerified || !backend.ready) return
        val uid = user.uid
        val generation = ++profileRoleGeneration
        profileAdminUid = null
        backend.adminCall(uid,"getPrivacyRoles",emptyMap()) { roles ->
            if (isDestroyed || cloudUser?.uid != uid || profileRoleGeneration != generation) return@adminCall
            profileAdminUid = uid.takeIf { profileRoleAllowed(roles?.opt("moderator"),roles?.opt("privacyAdmin"),roles?.opt("dealerAdmin")) }
            if (screen=="account") renderAccount()
            if (screen=="settings") renderSettings()
        }
    }
    private fun dealerStatusLabel(): String = if (!profileDealerLoaded) t("loading") else t(when(dealerApplication?.optString("status")){
        "verificationRequired" -> "dealerVerificationRequired"
        "pending" -> "dealerPending"
        "approved" -> "dealerApproved"
        "rejected" -> "dealerRejected"
        "revoked" -> "dealerRevoked"
        null -> "privateSeller"
        else -> "dealerLoadError"
    })
    private fun refreshProfileCounters() {
        val real = cloudUser != null
        val local = BuildConfig.DEBUG && !backend.ready && previewUser.isNotBlank()
        val values = mapOf(
            "myAds" to if(real) ownCars.count { it.optString("uid")==cloudUser?.uid && it.optString("category")=="vehicles" } else if(local) previewCars.count { it.optString("uid")==previewUser } else 0,
            "favoritesNav" to if(real) cloudStars.size else if(local) previewStars.size else 0,
            "yourSavedSearch" to if(real) cloudSearches.size else 0,
            "messages" to if(real) unreadChatCount else 0,
            "notifications" to if(real) unreadNotificationCount else 0
        )
        for((key,view) in profileCounters) {
            val count=profileLoadedCount(real||local,values[key]?:0)
            view.text=t(key)+(count?.let { " · "+number(it) }.orEmpty())
        }
    }
    private var submittingDealerApplication = false
    private var cloudSearches = emptyList<JSONObject>()
    private var searchAlerts = emptyList<JSONObject>()
    private var searchAlertsLoaded = false
    private var searchAlertsLoadFailed = false
    private var openingSellerChat = false
    private val searchRegistrations = mutableListOf<ListenerRegistration>()
    private var screenRegistration: ListenerRegistration? = null
    private var navigationChatRegistration: ListenerRegistration? = null
    private var navigationNotificationRegistration: ListenerRegistration? = null
    private var unreadChatCount = 0
    private var unreadNotificationCount = 0
    private var dashboardNotices = emptyList<JSONObject>()
    private val dashboardRecent = mutableListOf<String>()
    private var dashboardViewport: ScrollView? = null
    private var dashboardScrollY = 0
    private var dashboardQueryDraft: String? = null
    private fun dashboardPersonal(): Boolean = cloudUser?.uid?.let { prefs.getBoolean("homePersonal:$it", false) } == true
    private var chatBadgeView: TextView? = null
    private var notificationBadgeView: TextView? = null
    private var chatNavigationCell: View? = null
    private var notificationNavigationCell: View? = null
    private var navigationBadgeGeneration = 0
    private var keyboardVisible = false
    private var currentNavigationBar: View? = null

    private fun updateNavigationBadges() {
        fun update(badge: TextView?, cell: View?, count: Int, caption: String) {
            badge?.text = count.toString()
            badge?.visibility = if (count > 0) View.VISIBLE else View.GONE
            cell?.contentDescription = if (count > 0) "$caption · ${t("chatUnread")}: $count" else caption
        }
        refreshProfileCounters()
        update(chatBadgeView, chatNavigationCell, unreadChatCount, t("messages"))
        update(notificationBadgeView, notificationNavigationCell, unreadNotificationCount, t("notifications"))
    }

    private fun stopNavigationBadges() {
        navigationBadgeGeneration++
        navigationChatRegistration?.remove()
        navigationNotificationRegistration?.remove()
        navigationChatRegistration = null
        navigationNotificationRegistration = null
        unreadChatCount = 0
        unreadNotificationCount = 0
        dashboardNotices = emptyList()
        updateNavigationBadges()
    }

    private fun connectNavigationBadges(uid: String?) {
        stopNavigationBadges()
        if (uid == null) return
        val generation = navigationBadgeGeneration
        navigationChatRegistration = backend.watchThreads { threads, error ->
            if (isDestroyed || cloudUser?.uid != uid || generation != navigationBadgeGeneration) return@watchThreads
            unreadChatCount = if (error != null) 0 else threads.count { thread ->
                val sender = thread.optString("lastSenderUid")
                val key = if (uid == thread.optString("buyerUid")) "buyerReadSequence" else "sellerReadSequence"
                sender.isNotBlank() && sender != uid && thread.optLong("messageSequence") > thread.optLong(key)
            }
            updateNavigationBadges()
            if (screen == "discover" && dashboardViewport?.findFocus() !is EditText) renderDiscover()
        }
        navigationNotificationRegistration = backend.watchNotifications { items, error ->
            if (isDestroyed || cloudUser?.uid != uid || generation != navigationBadgeGeneration) return@watchNotifications
            dashboardNotices = if (error == null) items else emptyList()
            unreadNotificationCount = dashboardNotices.count { !it.optBoolean("read") }
            updateNavigationBadges()
            if (screen == "discover" && dashboardViewport?.findFocus() !is EditText) renderDiscover()
            else if (screen in setOf("home","favorites","performance","mine") && root.findFocus() !is EditText) render()
        }
    }

    private fun navigationBadge(): TextView = text("", 10f, onAccent, true).apply {
        gravity = Gravity.CENTER
        background = c(accentFill, 12)
        setPadding(px(3), 0, px(3), 0)
        minimumWidth = px(18)
        minimumHeight = px(18)
        importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        visibility = View.GONE
    }
    private var conversationDialog: AlertDialog? = null
    private lateinit var backend: LimbaFirebase
    private val pickedImages = mutableListOf<Uri>()
    private val draftPhotoStore by lazy { DraftPhotoStore(File(noBackupFilesDir,"listing-photo-drafts")) }
    @Volatile private var photoDraftGeneration=0L
    private var photoDraftOwner:String?=null
    private var pickedImagesLabel: TextView? = null
    private var renderPickedPhotoFields: (() -> Unit)? = null
    private var detailPhotoIndex = 0
    private var detailFavoriteControl: TextView? = null
    private var detailCompareControl: TextView? = null
    private val photoKinds = listOf("exterior", "interior", "odometer", "damage", "other")
    private val pickPhotosRequest = 1414
    private val takePhotoRequest = 1415
    private val cameraPermissionRequest = 1416
    private val notificationPermissionRequest = 1417
    private val mediaPickerRequest = 1419
    private var mediaPickerOpen = false
    private var mediaBusy = false
    private var mediaGeneration = 0
    private var mediaAction: ((Uri) -> Unit)? = null
    private var mediaDialog: AlertDialog? = null
    private fun clearMediaAction() {
        mediaGeneration++
        mediaAction = null
        mediaBusy = false
        val previous = mediaDialog
        mediaDialog = null
        previous?.dismiss()
    }
    private var adminDialog: AlertDialog? = null
    private var adminGeneration = 0
    private val privacyExportRequest = 1418
    private var privacyExportGeneration = 0
    private var privacyExportBusy = false
    private var privacyExportBytes: ByteArray? = null
    private var privacyExportUid: String? = null
    private var privacyPickerOpen = false
    private fun clearPrivacyExport() {
        privacyExportGeneration++
        privacyExportBusy = false
        privacyExportBytes?.fill(0)
        privacyExportBytes = null
        privacyExportUid = null
    }
    private val stagedCameraFiles = mutableSetOf<File>()
    private var pendingCameraPhoto: File? = null
    // External pickers/permission results are bound to the editor that launched them.
    private var listingPhotoEditor: AlertDialog? = null
    private var listingPhotoUid: String? = null
    private var listingPhotoPreview: String? = null
    private fun bindListingPhotoRequest(): Boolean {
        val editor = listingEditor ?: return false
        if (!editor.isShowing || pickedImagesLabel == null) return false
        listingPhotoEditor = editor
        listingPhotoUid = cloudUser?.uid
        listingPhotoPreview = previewUser
        return true
    }
    private fun currentListingPhotoRequest(): Boolean =
        listingPhotoEditor != null && listingPhotoEditor === listingEditor &&
            listingPhotoEditor?.isShowing == true && pickedImagesLabel != null &&
            listingPhotoUid == cloudUser?.uid && listingPhotoPreview == previewUser &&
            (listingPhotoUid == null || backend.auth?.currentUser?.uid == listingPhotoUid)
    private fun clearListingPhotoRequest() {
        listingPhotoEditor = null
        listingPhotoUid = null
        listingPhotoPreview = null
    }
    private val openNotificationsExtra = "ch.luma.auto.OPEN_NOTIFICATIONS"
    private var activePreviewCar: JSONObject? = null
    private var swipeIndex = 0
    private var driveOrder=emptyList<String>()
    private var driveCurrentId:String?=null
    private var driveContext=""
    private var driveSettingsDialog:AlertDialog?=null
    private var driveRows=emptyMap<String,DriveRank>()
    private val driveUndo=mutableListOf<Pair<String,List<DriveEvent>>>()
    private var drivePhotoId: String? = null
    private var drivePhotoIndex = 0
    private var advanceSwipeAfterPage = false
    private var showroomId: String? = null
    private var previewStars = mutableSetOf<String>()
    private var carPhoto: android.graphics.Bitmap? = null
    private val countries = listOf(
        Triple("AL", "🇦🇱", "Albania"), Triple("TR", "🇹🇷", "Türkiye"),
        Triple("GR", "🇬🇷", "Greece"), Triple("RS", "🇷🇸", "Serbia"),
        Triple("SI", "🇸🇮", "Slovenia"), Triple("XK", "🇽🇰", "Kosovo"),
        Triple("MK", "🇲🇰", "North Macedonia"), Triple("HR", "🇭🇷", "Croatia"),
        Triple("BA", "🇧🇦", "Bosnia and Herzegovina"), Triple("ME", "🇲🇪", "Montenegro"),
        Triple("BG", "🇧🇬", "Bulgaria"), Triple("RO", "🇷🇴", "Romania")
    )
    private val codes = listOf("de", "en", "sq", "tr", "el", "sr-Latn", "sr-Cyrl", "sl", "hr", "mk", "bs", "cnr", "bg", "ro")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN)
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS)
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        // Edge-to-edge visual layout, but never immersive: system status and gesture bars
        // remain visible and all touch targets stay inside the real safe area.
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
        } else {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
                View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        }
        window.statusBarColor = mist
        window.navigationBarColor = mist
        if (Build.VERSION.SDK_INT >= 29) {
            window.isStatusBarContrastEnforced = false
            window.isNavigationBarContrastEnforced = false
        }
        root = FrameLayout(this)
        updateBarAppearance()
        root.setOnApplyWindowInsetsListener { view, insets ->
            if (Build.VERSION.SDK_INT >= 30) {
                val safe = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                val ime = insets.getInsets(WindowInsets.Type.ime())
                keyboardVisible = insets.isVisible(WindowInsets.Type.ime())
                view.setPadding(safe.left, safe.top, safe.right, maxOf(safe.bottom, ime.bottom))
                currentNavigationBar?.visibility = if (keyboardVisible) View.GONE else View.VISIBLE
            } else {
                @Suppress("DEPRECATION")
                view.setPadding(insets.systemWindowInsetLeft, insets.systemWindowInsetTop,
                    insets.systemWindowInsetRight, insets.systemWindowInsetBottom)
            }
            insets
        }
        setContentView(root)
        root.requestApplyInsets()
        messages = JSONObject(assets.open("i18n.json").bufferedReader().use { it.readText() })
        releaseMessages = JSONObject(assets.open("release-i18n.json").bufferedReader().use { it.readText() })
        brands = JSONObject(assets.open("brands.json").bufferedReader().use { it.readText() })
        locale = prefs.getString("language", "de") ?: "de"
        if (locale !in codes) locale = "de"
        starred = prefs.getBoolean("favorite", false)
        swipeSeen = prefs.getBoolean("swipeSeen", false)
        priceCurrency = prefs.getString("displayCurrency", "EUR").orEmpty().takeIf { it in listOf("EUR", "MKD", "ALL", "RSD", "CHF") } ?: "EUR"
        activeCountry = (prefs.getStringSet("countries", emptySet()) ?: emptySet()).toMutableSet()
        backend = LimbaFirebase(this)
        restoreSearchState(backend.auth?.currentUser?.uid)
        searchScrollY = savedInstanceState?.getInt("searchScrollY") ?: 0
        pendingContact = savedInstanceState?.getString("pendingContact")
        pendingContactUid = savedInstanceState?.getString("pendingContactUid")
        pendingPushIntent = intent
        screen = savedInstanceState?.getString("screen")?.takeIf { it in limbaScreens } ?: "discover"
        savedInstanceState?.getStringArrayList("navigationHistory").orEmpty().filter { it in limbaScreens }.takeLast(50).forEach(navigationHistory::addLast)
        listingsLoaded = !backend.ready
        if (priceCurrency != "EUR") loadExchangeRates()
        if (BuildConfig.DEBUG && !backend.ready) {
            previewUser = prefs.getString("previewUser", "").orEmpty().takeUnless { it == "limba" }.orEmpty()
            val stored = runCatching { JSONArray(prefs.getString("previewCars", "[]")) }.getOrDefault(JSONArray())
            for (i in 0 until stored.length()) stored.optJSONObject(i)?.let { previewCars.add(it) }
            previewStars = prefs.getStringSet("previewStars", emptySet()).orEmpty().toMutableSet()
            runCatching { assets.open("gtr.jpg").use { carPhoto = BitmapFactory.decodeStream(it) } }
        } else {
            prefs.edit().remove("previewUser").apply()
        }
        draftPhotoStore.prune()
        val oldPhotoCutoff = System.currentTimeMillis() - 24 * 60 * 60 * 1000
        File(cacheDir, "listing-photos").listFiles()?.filter { it.lastModified() < oldPhotoCutoff || it.name.startsWith("vehicle-draft-view-") }?.forEach { it.delete() }
        if (intent.getBooleanExtra(openNotificationsExtra, false)) screen = "notifications"
        if (backend.ready) {
            backend.watchAuth { user ->
                if (isDestroyed || isFinishing) return@watchAuth
                val accountChanged = cloudUser?.uid != user?.uid
                if (accountChanged) {
                    profileRoleGeneration++; profileAdminUid=null; profileDealerLoaded=false
                    expandedPreferences.clear();settingsScrollY=0
                    dashboardRecent.clear()
                    cloudSearches = emptyList()
                    searchAlerts = emptyList()
                    dashboardQueryDraft = null
                    dashboardScrollY = 0
                    clearMediaAction()
                    clearPrivacyExport()
                    adminGeneration++
                    adminDialog?.dismiss()
                    adminDialog = null
                    val formerUid = cloudUser?.uid
                    if(formerUid!=null)draftPhotoStore.clear(formerUid)
                    if (formerUid != null || (pendingContactUid != null && pendingContactUid != user?.uid)) {
                        clearPendingContact()
                    }
                    listingEditor?.dismiss()
                    openingSellerChat = false
                    conversationDialog?.dismiss()
                    countryRegistration?.remove()
                    countryRegistration = null
                    dealerRegistration?.remove()
                    dealerRegistration = null
                    dealerApplication = null
                    favoriteCars.clear()
                    ownCars.clear()
                    cloudStars.clear()
                    compareVehicleIds.clear()
                    quickCompareIds.clear(); quickCompareGeneration++; comparisonDialog?.dismiss(); comparisonDialog = null; aiDialog?.dismiss(); aiDialog = null;driveSettingsDialog?.dismiss();driveSettingsDialog=null
                    drivePhotoId = null; drivePhotoIndex = 0; resetDriveSession()
                    if (formerUid != null) {
                        screenRegistration?.remove(); screenRegistration = null
                        activePreviewCar = null
                        navigationHistory.clear()
                        if (screen in setOf("details", "mine", "favorites", "messages", "notifications", "searches")) screen = "home"
                    }
                    activeCountry = (prefs.getStringSet(
                        if (user == null) "countries" else "countries:" + user.uid,
                        emptySet()
                    ) ?: emptySet()).toMutableSet()
                    restoreSearchState(user?.uid)
                    resetSearchPage()
                }
                cloudUser = user
                if (accountChanged) connectNavigationBadges(user?.uid)
                if (accountChanged && user != null) {
                    dealerRegistration = backend.watchDealerApplication { application, error ->
                        if (cloudUser?.uid == user.uid && error == null) {
                            dealerApplication = application
                            profileDealerLoaded = true
                            submitDealerAfterVerification()
                            if (screen == "account") renderAccount()
                            if (screen == "settings") renderSettings()
                        }
                    }
                }
                LimbaPush.sync(this, backend, locale)
                searchRegistrations.forEach { it.remove() }
                searchRegistrations.clear()
                cloudSearches = emptyList()
                searchAlerts = emptyList()
                searchAlertsLoaded = false
                searchAlertsLoadFailed = false
                user?.let {
                    countryRegistration?.remove()
                    countryRegistration = backend.watchCountries(it.uid) { selected, exists, error ->
                        if (cloudUser?.uid != it.uid || error != null) return@watchCountries
                        if (exists) {
                            activeCountry = selected.toMutableSet()
                            prefs.edit().putStringSet("countries:" + it.uid, selected).apply()
                        } else {
                            val legacy = prefs.getStringSet("countries", emptySet()).orEmpty()
                            if (legacy.isNotEmpty() && prefs.getString("legacyCountryOwner", null) == null) {
                                prefs.edit().putString("legacyCountryOwner", it.uid).apply()
                                activeCountry = legacy.toMutableSet()
                                backend.saveCountries(activeCountry) { saveError ->
                                    if (saveError != null) toast(saveError)
                                }
                            }
                        }
                        if (screen == "home" || screen == "settings") render()
                    }
                    backend.watchSavedSearches(it.uid) { searches, _ ->
                        if (cloudUser?.uid != it.uid) return@watchSavedSearches
                        cloudSearches = searches
                        refreshProfileCounters()
                        if (screen == "searches") renderSavedSearches()
                        if (screen == "discover" && dashboardViewport?.findFocus() !is EditText) renderDiscover()
                    }?.let(searchRegistrations::add)
                    backend.watchSavedSearchAlerts { alerts, error ->
                        if (cloudUser?.uid != it.uid) return@watchSavedSearchAlerts
                        searchAlerts = alerts
                        searchAlertsLoaded = error == null
                        searchAlertsLoadFailed = error != null
                        if (screen == "searches") renderSavedSearches()
                    }?.let(searchRegistrations::add)
                }
                backend.watchOwned(user?.uid, { error -> toast(error) }) { cars ->
                    if(cloudUser?.uid != user?.uid)return@watchOwned
                    ownCars.clear();ownCars.addAll(cars)
                    refreshProfileCounters()
                    if (screen == "mine") render()
                }
                backend.watchFavorites(user?.uid, { error -> toast(error) }) { ids ->
                    if(cloudUser?.uid != user?.uid)return@watchFavorites
                    cloudStars = ids.toMutableSet()
                    refreshProfileCounters()
                    hydrateFavorites(user?.uid)
                    if (screen != "details") render() else syncDetailActions()
                }
                render()
                if(screen=="account"||screen=="settings")refreshProfileRoles()
                resumeSellerContact()
                openPendingPush()
            }
            backend.getSearchEnabled { enabled ->
                if (isDestroyed) return@getSearchEnabled
                listingSearchEnabled = enabled
                if (enabled) {
                    refreshServerSearch()
                    render()
                }
                backend.watchPublic({ cars ->
                    cloudCars.clear();cloudCars.addAll(cars)
                    if (listingSearchEnabled) {
                        if (screen == "home") refreshSearchInventory?.invoke()
                    } else {
                        listingsLoaded = true
                        legacySearchFailure=false
                        if (screen in listOf("home", "discover", "favorites", "performance", "swipe")) render()
                    }
                }, { error ->
                    cloudCars.clear()
                    if (listingSearchEnabled) {
                        if (screen == "home") refreshSearchInventory?.invoke()
                    } else { listingsLoaded = true; legacySearchFailure=true; toast(error); render() }
                }, { confirmed ->
                    confirmedSearchInventory = confirmed
                    if (screen == "home" && listingSearchEnabled) redrawSearchResults?.invoke()
                }, enabled)
            }
        }
        render()
        if (!prefs.contains("language")) root.post { chooseFirstLanguage() }
    }

    private fun chooseFirstLanguage() {
        dialogBuilder(R.drawable.limba_premium_language).setTitle(t("chooseLanguage"))
            .setCancelable(false)
            .setItems(codes.map { messages.optJSONObject(it)?.optString("displayName") ?: it }.toTypedArray()) { _,index ->
                locale = codes[index]
                prefs.edit().putString("language", locale).apply()
                render()
            }.show()
    }

    private fun dialogBuilder(icon: Int = R.drawable.limba_info): AlertDialog.Builder =
        AlertDialog.Builder(this, if (darkMode) R.style.LimbaDialogDark else R.style.LimbaDialogLight)
            .setIcon(icon)

    private fun t(k: String): String {
        releaseMessages.optJSONObject(locale)?.optString(k)?.takeIf { it.isNotBlank() }?.let { return it }
        val local = messages.optJSONObject(locale)
        val value = local?.optString(k) ?: ""
        if (value.isNotBlank() && value != k) return value
        val fallback = if (locale == "de") "de" else "en"
        val de = releaseMessages.optJSONObject(fallback)?.optString(k)?.takeIf { it.isNotBlank() }
            ?: releaseMessages.optJSONObject("de")?.optString(k)?.takeIf { it.isNotBlank() }
            ?: messages.optJSONObject("de")?.optString(k).orEmpty()
        return if (de.isNotBlank()) de else k
    }
    private fun fieldTheme() = ContextThemeWrapper(this,
        if (darkMode) android.R.style.Theme_Material else android.R.style.Theme_Material_Light)

    private fun px(dp: Int): Int = (dp * resources.displayMetrics.density + .5f).toInt()
    private fun c(color: Int, radius: Int = 18, stroke: Int? = null): GradientDrawable = GradientDrawable().apply {
        setColor(color); cornerRadius = px(radius).toFloat()
        if (stroke != null) setStroke(px(1), stroke)
    }
    private fun premiumSurface(radius: Int = LimbaDesign.PremiumCardRadius): GradientDrawable =
        GradientDrawable(GradientDrawable.Orientation.TL_BR,
            intArrayOf(paper, LimbaDesign.premiumSurfaceEnd(darkMode))).apply {
            cornerRadius = px(radius).toFloat()
            setStroke(px(1), LimbaDesign.premiumEdge(darkMode))
        }
    private fun premiumAction(fill: Int, stroke: Int?, radius: Int): GradientDrawable =
        if (fill == accentFill) GradientDrawable(GradientDrawable.Orientation.TL_BR,
            intArrayOf(fill, LimbaDesign.premiumAccentEnd(darkMode))).apply {
            cornerRadius = px(radius).toFloat()
            if (stroke != null) setStroke(px(1), stroke)
        } else c(fill, radius, stroke)
    private fun gradient(): GradientDrawable = GradientDrawable(
        GradientDrawable.Orientation.BOTTOM_TOP, intArrayOf(0xF0000D17.toInt(), 0x660B2838, 0x140B2838)
    )
    private fun col(bg: Int? = null): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        if (bg != null) background = c(bg)
    }
    private fun row(bg: Int? = null): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        if (bg != null) background = c(bg)
    }
    private fun text(s: String, size: Float = LimbaDesign.BodyText, color: Int = ink, bold: Boolean = false): TextView = TextView(this).apply {
        text = s; textSize = size; setTextColor(color)
        if (bold) setTypeface(null, Typeface.BOLD)
        includeFontPadding = true
    }
    private fun actionBackground(fill: Int, stroke: Int? = null, radius: Int = LimbaDesign.ControlRadius) =
        android.graphics.drawable.RippleDrawable(ColorStateList.valueOf(if (darkMode) 0x337ab9ff else 0x22b74410),
            premiumAction(fill, stroke, radius), c(Color.WHITE, radius))
    // Icons are keyed by stable action identifiers, never translated display text.
    private fun actionIconResource(key: String): Int? = when (key) {
        "myAds" -> R.drawable.limba_premium_mycar
        "favoritesNav" -> R.drawable.limba_premium_garage
        "yourSavedSearch" -> R.drawable.limba_premium_radar
        "messages" -> R.drawable.limba_messages
        "notifications" -> R.drawable.limba_notifications
        "settings" -> R.drawable.limba_settings
        "privacyTitle" -> R.drawable.limba_security
        "privacyInfo" -> R.drawable.limba_lock
        "accountLogin" -> R.drawable.limba_profile
        "manageAccount" -> R.drawable.limba_profile
        "profileDetails" -> R.drawable.limba_profile
        "dealerPublicProfile" -> R.drawable.limba_premium_dealer
        "dealerStatistics" -> R.drawable.limba_premium_performance
        "dealerMediaTitle" -> R.drawable.limba_camera
        "adminConsole" -> R.drawable.limba_premium_admin
        "prefAccount" -> R.drawable.limba_profile
        "prefDesign" -> R.drawable.limba_settings
        "prefLanguage" -> R.drawable.limba_premium_language
        "prefCountries" -> R.drawable.limba_map
        "prefCurrency" -> R.drawable.limba_premium_value
        "prefNotifications" -> R.drawable.limba_notifications
        "prefPrivacy" -> R.drawable.limba_security
        "prefSecurity" -> R.drawable.limba_lock
        "prefDealers" -> R.drawable.limba_premium_dealer
        "prefAdministration" -> R.drawable.limba_premium_admin
        "prefHelp" -> R.drawable.limba_info
        "prefApp" -> R.drawable.limba_info
        "prefChangelog" -> R.drawable.limba_vehicle_cards
        "filterCountry" -> R.drawable.limba_map
        "driveSettings" -> R.drawable.limba_premium_drive
        "helpWebsite" -> R.drawable.limba_info
        "verifiedRequired" -> R.drawable.limba_security
        "safeTrading" -> R.drawable.limba_security
        "searchNav" -> R.drawable.limba_search
        "retrySearch" -> R.drawable.limba_search
        "showResults" -> R.drawable.limba_search
        "resetFilters" -> R.drawable.limba_filter
        "clearSearchHistory" -> R.drawable.limba_premium_delete
        "saveSearch" -> R.drawable.limba_premium_radar
        "sortListings" -> R.drawable.limba_filter
        "allCountries" -> R.drawable.limba_map
        "loadMoreResults" -> R.drawable.limba_vehicle_cards
        "openShowroom" -> R.drawable.limba_premium_showroom
        "compare" -> R.drawable.limba_premium_comparison
        "compareSave" -> R.drawable.limba_premium_check
        "compareLoad" -> R.drawable.limba_premium_comparison
        "compareDeleteSaved" -> R.drawable.limba_premium_delete
        "clearCompare" -> R.drawable.limba_premium_delete
        "valueCheck" -> R.drawable.limba_premium_value
        "radarFrequency" -> R.drawable.limba_premium_radar
        "radarEdit" -> R.drawable.limba_premium_edit
        "priceSaveAlert" -> R.drawable.limba_premium_radar
        "pushSettings" -> R.drawable.limba_notifications
        "vehicleDetails" -> R.drawable.limba_vehicle_cards
        "notificationRead" -> R.drawable.limba_premium_check
        "chatOlder" -> R.drawable.limba_messages
        "chatBlock" -> R.drawable.limba_lock
        "chatReport" -> R.drawable.limba_security
        "sellerReviewTitle" -> R.drawable.limba_premium_trust
        "sellerReviewWithdraw" -> R.drawable.limba_premium_undo
        "homeRadar" -> R.drawable.limba_premium_radar
        "homeEnable" -> R.drawable.limba_settings
        "aiReview" -> R.drawable.limba_premium_ai_assistant
        "driveReset" -> R.drawable.limba_premium_undo
        "driveUndo" -> R.drawable.limba_premium_undo
        "backToMarket" -> R.drawable.limba_back
        "backToCar" -> R.drawable.limba_back
        "backToListing" -> R.drawable.limba_back
        "swipeStart" -> R.drawable.limba_premium_drive
        "priceHistory" -> R.drawable.limba_premium_value
        "priceAlertVehicle" -> R.drawable.limba_premium_radar
        "askSeller" -> R.drawable.limba_messages
        "sellerMessage" -> R.drawable.limba_messages
        "borderless" -> R.drawable.limba_premium_borderless
        "borderCalculate" -> R.drawable.limba_premium_borderless
        "reportCar" -> R.drawable.limba_security
        "dealerProfile" -> R.drawable.limba_premium_dealer
        "dealerCustomStatistics" -> R.drawable.limba_premium_performance
        "dealerWebsite" -> R.drawable.limba_location
        "trustView" -> R.drawable.limba_premium_trust
        "passShare" -> R.drawable.limba_premium_share
        "passUnshare" -> R.drawable.limba_lock
        "passRemove" -> R.drawable.limba_premium_delete
        "passAdd" -> R.drawable.limba_premium_vehicle_pass
        "shareCar" -> R.drawable.limba_premium_share
        "saveFavourites" -> R.drawable.limba_favorites
        "replacePhoto" -> R.drawable.limba_camera
        "photoCrop" -> R.drawable.limba_premium_edit
        "choosePhoto" -> R.drawable.limba_camera
        "photoRotate" -> R.drawable.limba_premium_undo
        "draftPhotoKeep" -> R.drawable.limba_premium_check
        "draftPhotoRestore" -> R.drawable.limba_premium_undo
        "draftPhotoDelete" -> R.drawable.limba_premium_delete
        "addListingPhoto" -> R.drawable.limba_camera
        "listingPhotos" -> R.drawable.limba_camera
        "removeCompanyPhoto" -> R.drawable.limba_premium_delete
        "removeAd" -> R.drawable.limba_premium_delete
        "editAd" -> R.drawable.limba_premium_edit
        "selectLocation" -> R.drawable.limba_map
        "engineReferenceTitle" -> R.drawable.limba_car
        "delete" -> R.drawable.limba_premium_delete
        "appealSubmit" -> R.drawable.limba_premium_check
        "pushSystemSettings" -> R.drawable.limba_settings
        "batteryOpen" -> R.drawable.limba_info
        else -> null
    }
    private fun actionIcon(view: TextView, key: String): TextView = view.apply {
        actionIconResource(key)?.let { resource ->
            val image = getDrawable(resource)?.mutate()
            image?.setBounds(0, 0, px(32), px(32))
            setCompoundDrawablesRelative(image, null, null, null)
            compoundDrawablePadding = px(8)
        }
    }
    private fun actionButton(key: String, filled: Boolean = true, action: () -> Unit): TextView =
        actionIcon(btn(t(key), filled, action), key)
    private fun brandedButton(view: TextView, glyph: String): TextView = view.apply {
        LimbaExperienceIcons.brandedResource(glyph)?.let { resource ->
            val image = getDrawable(resource)?.mutate()
            image?.setBounds(0, 0, px(32), px(32))
            setCompoundDrawablesRelative(image, null, null, null)
            compoundDrawablePadding = px(8)
        }
    }
    private fun motionEnabled(): Boolean = android.animation.ValueAnimator.areAnimatorsEnabled()
    private fun animateEntrance(view: View) {
        view.animate().cancel()
        view.alpha = 1f
        if (motionEnabled()) {
            view.alpha = .86f
            view.animate().alpha(1f).setDuration(LimbaDesign.PremiumMotionMs).start()
        }
    }
    private fun actionFeedback(view: View) {
        // Respect system haptic settings; never force feedback.
        if (view.isShown && view.isEnabled) view.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY)
    }
    private fun actionRole(view: View) {
        view.accessibilityDelegate = object : View.AccessibilityDelegate() {
            override fun onInitializeAccessibilityNodeInfo(host: View, info: android.view.accessibility.AccessibilityNodeInfo) {
                super.onInitializeAccessibilityNodeInfo(host, info)
                info.className = Button::class.java.name
            }
        }
    }
    private fun btn(s: String, filled: Boolean = true, action: () -> Unit): TextView = text(s, LimbaDesign.BodyText, if (filled) onAccent else ink, true).apply {
        gravity = Gravity.CENTER
        background = actionBackground(if (filled) accentFill else paper, if (filled) null else border)
        actionRole(this)
        setPadding(px(LimbaDesign.Padding), px(13), px(LimbaDesign.Padding), px(13))
        isClickable = true; isFocusable = true
        minimumHeight = px(LimbaDesign.Touch)
        elevation = if (filled && !darkMode) px(2).toFloat() else 0f
        setOnClickListener { actionFeedback(it); action() }
    }
    private val limbaRasterIds: Set<Int> by lazy { setOf(
        R.drawable.limba_home, R.drawable.limba_vehicle_cards, R.drawable.limba_search,
        R.drawable.limba_filter, R.drawable.limba_favorites, R.drawable.limba_add_car,
        R.drawable.limba_messages, R.drawable.limba_notifications, R.drawable.limba_profile,
        R.drawable.limba_car, R.drawable.limba_location, R.drawable.limba_settings,
        R.drawable.limba_info, R.drawable.limba_back, R.drawable.limba_camera,
        R.drawable.limba_security, R.drawable.limba_lock, R.drawable.limba_map,
        R.drawable.limba_logo_symbol, R.drawable.limba_logo_wordmark,
        R.drawable.limba_premium_showroom,
        R.drawable.limba_premium_drive,
        R.drawable.limba_premium_garage,
        R.drawable.limba_premium_performance,
        R.drawable.limba_premium_borderless,
        R.drawable.limba_premium_radar,
        R.drawable.limba_premium_value,
        R.drawable.limba_premium_scan,
        R.drawable.limba_premium_trust,
        R.drawable.limba_premium_dealer,
        R.drawable.limba_premium_admin,
        R.drawable.limba_premium_vehicle_pass,
        R.drawable.limba_premium_comparison,
        R.drawable.limba_premium_connect,
        R.drawable.limba_premium_mycar,
        R.drawable.limba_premium_ai_assistant,
        R.drawable.limba_premium_language,
        R.drawable.limba_premium_export,
        R.drawable.limba_premium_delete,
        R.drawable.limba_premium_edit,
        R.drawable.limba_premium_share,
        R.drawable.limba_premium_check,
        R.drawable.limba_premium_undo
    ) }
    private fun drawableIcon(res: Int, color: Int = ink, size: Int = 24): ImageView = ImageView(this).apply {
        setImageResource(res)
        // Tinting a PNG discards the requested blue/black/white 3D appearance.
        imageTintList = when {
            res == R.drawable.limba_logo_wordmark && darkMode -> ColorStateList.valueOf(ink)
            res in limbaRasterIds -> null
            else -> ColorStateList.valueOf(color)
        }
        scaleType = ImageView.ScaleType.FIT_CENTER
        layoutParams = lp(size, size)
        importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
    }
    private fun iconButton(res: Int, description: String, color: Int = ink, backgroundColor: Int = paper,
                           action: () -> Unit): FrameLayout = FrameLayout(this).apply {
        background = actionBackground(backgroundColor, if (backgroundColor == paper) border else null, LimbaDesign.ControlRadius)
        actionRole(this)
        minimumWidth = px(LimbaDesign.Touch); minimumHeight = px(LimbaDesign.Touch)
        isClickable = true; isFocusable = true
        contentDescription = description
        val glyph = drawableIcon(res, color, 23)
        addView(glyph, fp(28, 28, Gravity.CENTER))
        elevation = if (!darkMode && backgroundColor == paper) px(2).toFloat() else 0f
        setOnClickListener { actionFeedback(it); action() }
    }
    private fun iconText(res: Int, caption: String, action: () -> Unit, fill: Boolean = false): LinearLayout = row().apply {
        gravity = Gravity.CENTER
        background = actionBackground(if (fill) accentFill else paper, if (fill) null else border)
        actionRole(this)
        isClickable = true; isFocusable = true; minimumHeight = px(48)
        contentDescription = caption
        setPadding(px(12), px(10), px(12), px(10))
        addView(drawableIcon(res, if (fill) onAccent else ink, 20), lp(20, 20))
        addView(spaceHorizontal(8))
        addView(text(caption, 13f, if (fill) onAccent else ink, true))
        setOnClickListener { action() }
    }
    private fun label(s: String): TextView = text(s, LimbaDesign.LabelText, muted, true).apply {
        setPadding(0, px(12), 0, px(5))
    }
    private fun lp(w: Int = -1, h: Int = -2) = LinearLayout.LayoutParams(if (w < 0) w else px(w), if (h < 0) h else px(h))
    private fun fp(w: Int = -1, h: Int = -1, g: Int = Gravity.TOP or Gravity.START) = FrameLayout.LayoutParams(if (w < 0) w else px(w), if (h < 0) h else px(h), g)
    private fun space(height: Int) = View(this).apply { layoutParams = lp(-1, height) }
    private fun pad(v: View, x: Int = 18, y: Int = 16) { v.setPadding(px(x), px(y), px(x), px(y)) }
    private fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_SHORT).show()
    private fun euro(n: Int): String {
        val rate = exchangeRates[priceCurrency]
        val currency = if (rate != null && rate > 0.0) priceCurrency else "EUR"
        val value = n.toDouble() * (if (currency == "EUR") 1.0 else rate!!)
        val formatted = NumberFormat.getNumberInstance(Locale.GERMANY).apply { maximumFractionDigits = 0 }.format(value)
        return formatted + if (currency == "EUR") " €" else " " + currency + " ≈"
    }
    private fun loadExchangeRates() {
        Thread {
            val values = runCatching {
                val connection = java.net.URL("https://open.er-api.com/v6/latest/EUR").openConnection() as java.net.HttpURLConnection
                connection.connectTimeout = 6000
                connection.readTimeout = 6000
                connection.setRequestProperty("Accept", "application/json")
                try {
                    if (connection.responseCode != 200) throw IllegalStateException("FX network")
                    val payload = JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
                    if (payload.optString("result") != "success") throw IllegalStateException("FX response")
                    val data = payload.getJSONObject("rates")
                    val rates = listOf("MKD", "ALL", "RSD", "CHF").associateWith { data.optDouble(it, 0.0) }
                    if (rates.values.any { !it.isFinite() || it <= 0.0 }) throw IllegalStateException("FX incomplete")
                    rates to payload.optString("time_last_update_utc")
                } finally { connection.disconnect() }
            }
            runOnUiThread {
                if (isDestroyed || isFinishing) return@runOnUiThread
                values.onSuccess { (rates, date) ->
                    exchangeRates.putAll(rates)
                    fxUpdated = date
                    if (screen in listOf("home","details","favorites","performance","mine","swipe")) render()
                }.onFailure {
                    priceCurrency = "EUR"
                    prefs.edit().putString("displayCurrency", "EUR").apply()
                    toast("Wechselkurs nicht verfügbar – Anzeige in EUR")
                    if (screen == "home") renderHome()
                }
            }
        }.start()
    }
    private fun showCurrencyPicker() {
        val currencies = listOf("EUR", "MKD", "ALL", "RSD", "CHF")
        dialogBuilder(R.drawable.limba_premium_value).setTitle(t("prefCurrency")+" · EUR")
            .setSingleChoiceItems(currencies.toTypedArray(), currencies.indexOf(priceCurrency)) { dialog, index ->
                priceCurrency = currencies[index]
                prefs.edit().putString("displayCurrency", priceCurrency).apply()
                dialog.dismiss()
                if (priceCurrency != "EUR" && exchangeRates[priceCurrency] == null) loadExchangeRates()
                render()
            }
            .setNegativeButton(t("cancel"), null).show()
    }
    private fun number(n: Int) = NumberFormat.getIntegerInstance(Locale.GERMANY).format(n)
    private fun navigate(next: String) {
        if (screen == "details" && next != "details") clearPendingContact()
        val changed = next != screen
        if (changed) {
            if (screen == "home") searchViewport?.let { searchScrollY = it.scrollY }
            navigationHistory.addLast(screen)
            while (navigationHistory.size > 50) navigationHistory.removeFirst()
        }
        screen = next
        if (next == "account" || next == "settings") { profileAdminUid = null }
        if (next == "favorites" && backend.ready) { favoriteCars.clear(); hydrateFavorites(cloudUser?.uid, true) }
        render()
        if (changed) root.getChildAt(0)?.let(::animateEntrance)
        if (next == "account" || next == "settings") refreshProfileRoles()
    }
    private fun goBack() {
        if (screen == "details") clearPendingContact()
        if (navigationHistory.isNotEmpty()) {
            if (screen == "details") activePreviewCar = null
            screen = navigationHistory.removeLast()
            if(screen=="account"||screen=="settings")profileAdminUid=null
            render()
            root.getChildAt(0)?.let(::animateEntrance)
            if(screen=="account"||screen=="settings")refreshProfileRoles()
        } else if (screen != "discover") {
            screen = "discover"
            render()
        } else super.onBackPressed()
    }
    private fun container(): LinearLayout {
        screenRegistration?.remove()
        screenRegistration = null
        profileCounters.clear();settingsViewport=null
        detailFavoriteControl = null; detailCompareControl = null
        searchViewport = null
        dashboardViewport = null
        redrawSearchResults = null
        currentNavigationBar = null
        chatBadgeView = null; notificationBadgeView = null
        chatNavigationCell = null; notificationNavigationCell = null
        root.removeAllViews()
        root.setBackgroundColor(mist)
        val main = col()
        main.setBackgroundColor(mist)
        root.addView(main, fp())
        return main
    }

    private fun toolbar(main: LinearLayout, section: String, back: (() -> Unit)? = null) {
        val line = row(paper).apply { background = premiumSurface(22); elevation = px(2).toFloat() }
        line.setPadding(px(12), px(7), px(12), px(7))
        if (back != null) {
            val backButton = iconButton(R.drawable.limba_back, t("backToMarket")) { goBack() }
            backButton.background = null
            line.addView(backButton, lp(48, 48))
        }
        val headline = col()
        headline.addView(drawableIcon(R.drawable.limba_logo_wordmark, ink, 135), lp(135, 38))
        headline.addView(text(section, 12f, muted, true).apply { if (Build.VERSION.SDK_INT >= 28) isAccessibilityHeading = true })
        line.addView(headline, LinearLayout.LayoutParams(0, -2, 1f))
        line.addView(iconButton(R.drawable.limba_vehicle_cards, t("discoverNav")) { navigate("discover") }, lp(48,48))
        val notificationsButton = iconButton(R.drawable.limba_notifications, t("notifications")) { navigate("notifications") }
        notificationBadgeView = navigationBadge()
        notificationsButton.addView(notificationBadgeView!!, fp(-2, -2, Gravity.TOP or Gravity.END))
        notificationNavigationCell = notificationsButton
        line.addView(notificationsButton, lp(48,48))
        updateNavigationBadges()
        main.addView(line, lp(-1, -2).apply { setMargins(px(12), px(8), px(12), px(6)) })
    }

    private fun navigation(main: LinearLayout) {
        val nav = row(paper).apply {
            gravity = Gravity.CENTER
            background = premiumSurface(LimbaDesign.PremiumNavRadius)
            setPadding(px(5), px(4), px(5), px(4))
            elevation = px(if (darkMode) 3 else 7).toFloat()
        }
        val routes = listOf(
            Triple("discover", R.drawable.limba_home, t("homeNav")),
            Triple("home", R.drawable.limba_search, t("searchNav")),
            Triple("sell", R.drawable.limba_add_car, t("sellNav")),
            Triple("messages", R.drawable.limba_messages, t("messages")),
            Triple("account", R.drawable.limba_profile, t("accountNav"))
        )
        routes.forEach { (route, icon, name) ->
            val selected = screen == route || (route == "account" && screen in listOf("settings", "mine", "searches", "notifications", "favorites"))
            val primary = route == "sell"
            val cell = col().apply {
                gravity = Gravity.CENTER
                setPadding(px(3), px(6), px(3), px(6))
                isClickable = true; isFocusable = true; minimumHeight = px(64)
                contentDescription = name
                isSelected = selected
                background = actionBackground(if (primary) accentFill else if (selected) selectedSurface else Color.TRANSPARENT, null, 22)
                actionRole(this)
            }
            val glyphSize = if (primary) 34 else 28
            val glyph = drawableIcon(icon, if (primary) onAccent else if (selected) orange else muted, glyphSize)
            val center = FrameLayout(this).apply {
                background = c(if (primary) accentFill else if (selected) selectedSurface else LimbaDesign.premiumSurfaceEnd(darkMode), 16)
            }
            center.addView(glyph, fp(glyphSize, glyphSize, Gravity.CENTER))
            if (route == "messages") {
                chatBadgeView = navigationBadge()
                center.addView(chatBadgeView!!, fp(-2, -2, Gravity.TOP or Gravity.END))
                chatNavigationCell = cell
            }
            cell.addView(center, lp(40, 36))
            cell.addView(text(name, 10f, if (primary) onAccent else if (selected) ink else muted, selected || primary).apply {
                gravity = Gravity.CENTER
                importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            })
            if (selected) cell.addView(View(this).apply { background = c(orange, 3); importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO }, lp(14, 3))
            nav.addView(cell, LinearLayout.LayoutParams(0, -2, 1f))
            cell.setOnClickListener { actionFeedback(it); if (route == "sell") showCarForm() else navigate(route) }
        }
        currentNavigationBar = nav
        nav.visibility = if (keyboardVisible) View.GONE else View.VISIBLE
        main.addView(nav, lp(-1, -2).apply { setMargins(px(12), px(4), px(12), px(10)) })
        updateNavigationBadges()
    }
    private fun body(main: LinearLayout, content: LinearLayout): ScrollView {
        val scroll = ScrollView(this).apply { isFillViewport = true; isVerticalScrollBarEnabled = false }
        scroll.addView(content)
        main.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f))
        return scroll
    }
    private fun render() {
        if (isDestroyed || isFinishing) return
        when (screen) {
            "swipe" -> renderSwipe()
            "details" -> renderDetails()
            "favorites" -> renderFavorites()
            "performance" -> renderPerformance()
            "settings" -> renderSettings()
            "searches" -> renderSavedSearches()
            "messages" -> renderMessages()
            "notifications" -> renderNotifications()
            "mine" -> renderMine()
            "account" -> renderAccount()
            "discover" -> renderDiscover()
            else -> renderHome()
        }
    }

    private fun image(height: Int = 210): FrameLayout {
        val frame = FrameLayout(this)
        frame.background = c(navy, 15)
        if (carPhoto != null) {
            val img = ImageView(this).apply { setImageBitmap(carPhoto); scaleType = ImageView.ScaleType.CENTER_CROP }
            frame.addView(img, fp())
        } else {
            frame.addView(drawableIcon(R.drawable.limba_car, onAccent, 90), fp(90, 90, Gravity.CENTER))
        }
        frame.layoutParams = lp(-1, height)
        frame.clipToOutline = true
        return frame
    }
    private fun listingAvailable(): Boolean {
        if (searchPlace!=null || !validSearchFilterRanges(searchFilters()) || !BuildConfig.DEBUG || backend.ready || smartFilters.values.any { it.isNotBlank() }) return false
        if (activeCountry.isNotEmpty() && "HR" !in activeCountry) return false
        if (keyword.isNotBlank() && !"nissan gt-r r35 black edition zagreb".contains(keyword.trim().lowercase())) return false
        if (!matchesMake("Nissan") || !matchesModel("GT-R")) return false
        if (maxPrice.toIntOrNull()?.let { 68900 > it } == true) return false
        if (yearFrom.toIntOrNull()?.let { 2013 < it } == true) return false
        if (yearTo.toIntOrNull()?.let { 2013 > it } == true) return false
        if (minMileage.toIntOrNull()?.let { 49500 < it } == true) return false
        if (minPrice.toIntOrNull()?.let { 68900 < it } == true) return false
        if (minPower.toIntOrNull()?.let { 550 < it } == true) return false
        if (maxPower.toIntOrNull()?.let { 550 > it } == true) return false
        if (engineQuery.isNotBlank() && !"3.8 V6 Bi-Turbo VR38DETT".contains(engineQuery,ignoreCase=true)) return false
        if (minCapacity.toIntOrNull()?.let { 3800 < it } == true) return false
        if (maxCapacity.toIntOrNull()?.let { 3800 > it } == true) return false
        if (sellerFilter.isNotBlank() && sellerFilter != "privateSeller") return false
        if (maxMileage.toIntOrNull()?.let { 49500 > it } == true) return false
        if (fuel.isNotBlank() && fuel != "petrol") return false
        if (transmission.isNotBlank() && transmission != "automatic") return false
        if (body.isNotBlank() && body != "coupe") return false
        return true
    }

    private fun canonicalBrand(input: String): String {
        val key = normalizeCatalogName(input)
        return brandAliases[key] ?: canonicalBrands[key] ?: input.trim()
    }

    private fun matchesMake(value: String): Boolean = make.isBlank() ||
        smartTextMatch(canonicalBrand(make), canonicalBrand(value))

    private fun matchesModel(value: String): Boolean = model.isBlank() ||
        smartTextMatch(model,value)
    private fun vehicleDisplayName(car: JSONObject): String =
        listOf(car.optString("make"),car.optString("model"),car.optString("modelExtension"))
            .filter { it.isNotBlank() }.joinToString(" ")

    // Public inventory only; never include private drafts, favorites or the full sell catalogue.
    private fun searchInventoryCounts(field: String, selectedMake: String = "", selectedModel: String = ""): Map<String,Long> {
        val source = if (BuildConfig.DEBUG && !backend.ready) {
            val ownPreview = previewCars.filter { previewUser.isNotBlank() && it.optString("uid") == previewUser }
            val demo = JSONObject().put("category","vehicles").put("status","active").put("make","Nissan")
                .put("model","GT-R").put("country","HR").put("engineName","3.8 V6 Bi-Turbo VR38DETT")
                .put("fuel","petrol").put("transmission","automatic").put("body","coupe").put("sellerType","privateSeller")
            ownPreview + demo
        } else confirmedSearchInventory
        val matches = source.filter { car ->
            car.optString("category") == "vehicles" && car.optString("status") == "active" &&
                (activeCountry.isEmpty() || car.optString("country") in activeCountry) &&
                (selectedMake.isBlank() || canonicalBrand(selectedMake).equals(canonicalBrand(car.optString("make")), true)) &&
                (selectedModel.isBlank() || normalizeCatalogName(selectedModel) == normalizeCatalogName(car.optString("model")))
        }
        val counts = mutableMapOf<String,Pair<String,Long>>()
        for (car in matches) {
            val value = if (field == "make") canonicalBrand(car.optString(field)) else car.optString(field)
            if (value.isBlank()) continue
            val key = if (field == "make" || field == "model") normalizeCatalogName(value) else value
            val old = counts[key]
            val label = if (old != null && old.first < value) old.first else value
            counts[key] = label to ((old?.second ?: 0L) + car.optLong("inventoryCount",1L).coerceAtLeast(1L))
        }
        return counts.values.sortedWith(compareBy<Pair<String,Long>> { it.first.lowercase(Locale.ROOT) }.thenBy { it.first }).toMap()
    }
    private fun searchInventoryValues(field: String, selectedMake: String = "", selectedModel: String = ""): List<String> =
        searchInventoryCounts(field,selectedMake,selectedModel).keys.toList()
    private fun availableSearchChoices(field: String, values: List<Pair<String,String>>): List<Pair<String,String>> {
        val available = searchInventoryValues(field, make, model).toSet()
        return values.filter { it.first.isBlank() || it.first in available }
    }

    private fun smartCatalogAdapter(values:List<String>, counts:Map<String,Long> = emptyMap()):ArrayAdapter<String> {
        val source=values.toList()
        return object:ArrayAdapter<String>(fieldTheme(),android.R.layout.simple_dropdown_item_1line,source.toMutableList()){
            private val smartFilter=object:android.widget.Filter(){
                override fun performFiltering(constraint:CharSequence?):FilterResults {
                    val found=smartCatalogSuggestions(constraint?.toString().orEmpty(),source)
                    return FilterResults().apply{this.values=found;this.count=found.size}
                }
                override fun publishResults(constraint:CharSequence?,results:FilterResults?){
                    val found=(results?.values as? List<*>)?.filterIsInstance<String>().orEmpty()
                    setNotifyOnChange(false);clear();addAll(found);notifyDataSetChanged()
                }
            }
            override fun getFilter():android.widget.Filter=smartFilter
            override fun getView(position:Int, convertView:View?, parent:android.view.ViewGroup):View {
                val view = super.getView(position,convertView,parent)
                val item = getItem(position).orEmpty()
                val count = counts[item]
                if (view is TextView && count != null) view.text = "$item (${java.text.NumberFormat.getIntegerInstance(java.util.Locale.forLanguageTag(locale)).format(count)})"
                return view
            }
        }
    }

    private fun autoComplete(value: String, hint: String, suggestions: List<String>, smart:Boolean=false, callback: (String) -> Unit): AutoCompleteTextView {
        val field = AutoCompleteTextView(this).apply {
            setSingleLine(true); setTextSize(15f); setTextColor(ink); setHintTextColor(muted)
            setHint(hint); setText(value); threshold = 0
            dropDownHeight=px(310)
            setCompoundDrawablesWithIntrinsicBounds(0,0,android.R.drawable.arrow_down_float,0)
            compoundDrawablePadding=px(5)
            setPadding(px(13), px(11), px(13), px(11))
            background = android.graphics.drawable.StateListDrawable().apply {
                addState(intArrayOf(android.R.attr.state_focused), c(LimbaDesign.inputSurface(darkMode), LimbaDesign.ControlRadius, orange))
                addState(intArrayOf(), c(LimbaDesign.inputSurface(darkMode), LimbaDesign.ControlRadius, LimbaDesign.controlBorder(darkMode)))
            }
            minimumHeight = px(LimbaDesign.Touch)
            setAdapter(if(smart)smartCatalogAdapter(suggestions) else ArrayAdapter(fieldTheme(), android.R.layout.simple_dropdown_item_1line, suggestions))
            setOnFocusChangeListener { _, hasFocus -> if (hasFocus) post { showDropDown() } else callback(text.toString().trim()) }
            setOnClickListener { showDropDown() }
            setOnTouchListener { _, event ->
                if(event.action==MotionEvent.ACTION_UP && event.x>=width-px(46)) {
                    setText(text,false);showDropDown();true
                } else false
            }
            setOnItemClickListener { _, _, _, _ -> callback(text.toString().trim());dismissDropDown() }
        }
        return field
    }
    private fun input(value: String, hint: String, numeric: Boolean = false): EditText = EditText(this).apply {
        setSingleLine(true); setText(value); setHint(hint); textSize = LimbaDesign.InputText
        setTextColor(ink); setHintTextColor(muted)
        if (numeric) inputType = android.text.InputType.TYPE_CLASS_NUMBER
        background = android.graphics.drawable.StateListDrawable().apply {
            addState(intArrayOf(android.R.attr.state_focused), c(LimbaDesign.inputSurface(darkMode), LimbaDesign.ControlRadius, orange))
            addState(intArrayOf(), c(LimbaDesign.inputSurface(darkMode), LimbaDesign.ControlRadius, LimbaDesign.controlBorder(darkMode)))
        }
        minimumHeight = px(LimbaDesign.Touch)
        setPadding(px(13), px(11), px(13), px(11))
    }
    private fun editField(parent: LinearLayout, caption: String, existing: String, hint: String, numeric: Boolean = false): EditText {
        val captionView = label(caption)
        parent.addView(captionView)
        val field = input(existing, hint, numeric)
        field.id = View.generateViewId()
        captionView.labelFor = field.id
        field.minimumHeight = px(LimbaDesign.Touch)
        parent.addView(field, lp(-1, -2))
        return field
    }
    private fun picker(parent: LinearLayout, title: String, values: List<Pair<String, String>>, current: String, onPick: (String) -> Unit) {
        val titleLabel = label(title)
        parent.addView(titleLabel)
        val spinner = Spinner(this).apply {
            id = View.generateViewId()
            titleLabel.labelFor = id
            background = c(LimbaDesign.inputSurface(darkMode), LimbaDesign.ControlRadius, LimbaDesign.controlBorder(darkMode))
            minimumHeight = px(LimbaDesign.Touch)
        }
        spinner.adapter = ArrayAdapter(fieldTheme(), android.R.layout.simple_spinner_dropdown_item, values.map { it.second })
        spinner.setSelection(values.indexOfFirst { it.first == current }.coerceAtLeast(0))
        spinner.onItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
            override fun onNothingSelected(parent: android.widget.AdapterView<*>?) {}
            override fun onItemSelected(parent: android.widget.AdapterView<*>?, view: View?, position: Int, id: Long) { onPick(values[position].first) }
        }
        parent.addView(spinner, lp(-1, -2))
    }

    // Two equally sized search controls with aligned labels and 48dp touch targets.
    private fun compactSearchPair(parent: LinearLayout, leftLabel: String, leftField: View,
                                  rightLabel: String, rightField: View) {
        fun cell(caption: String, field: View): LinearLayout = col().apply {
            if (field.id == View.NO_ID) field.id = View.generateViewId()
            addView(label(caption).apply {
                labelFor = field.id
                minHeight = px(43)
                gravity = Gravity.BOTTOM or Gravity.START
                setPadding(0, px(4), 0, px(6))
            }, lp(-1, -2))
            addView(field, lp(-1, -2))
        }
        if (resources.configuration.screenWidthDp < 360 || resources.configuration.fontScale > 1.25f) {
            parent.addView(cell(leftLabel, leftField)); parent.addView(cell(rightLabel, rightField))
            return
        }
        val pair = row().apply { gravity = Gravity.BOTTOM }
        pair.addView(cell(leftLabel, leftField), LinearLayout.LayoutParams(0, -2, 1f))
        pair.addView(spaceHorizontal(10))
        pair.addView(cell(rightLabel, rightField), LinearLayout.LayoutParams(0, -2, 1f))
        parent.addView(pair, lp(-1, -2))
        parent.addView(space(4))
    }

    private fun photoKindLabel(kind: String): String = t("photo" + kind.replaceFirstChar { it.uppercase() })

    private fun validHttps(url: String): Boolean {
        val uri = Uri.parse(url)
        return uri.scheme.equals("https", ignoreCase = true) && !uri.host.isNullOrBlank() && uri.userInfo == null
    }

    private fun loadListingPhoto(url: String, view: ImageView) {
        view.tag = url
        val path = if (::backend.isInitialized) backend.rulePhotoPath(url) else null
        if (path == null) {
            com.bumptech.glide.Glide.with(this).load(url).centerCrop().into(view)
            return
        }
        com.bumptech.glide.Glide.with(this).clear(view)
        view.setImageDrawable(null)
        val uid = cloudUser?.uid
        view.tag = url
        backend.readRulePhoto(path) { bytes ->
            if (bytes == null) return@readRulePhoto
            if (!isDestroyed && cloudUser?.uid == uid && view.tag == url) {
                // Skip Glide's disk and memory caches for authorization-controlled content.
                com.bumptech.glide.Glide.with(this).load(bytes).diskCacheStrategy(com.bumptech.glide.load.engine.DiskCacheStrategy.NONE)
                    .skipMemoryCache(true).centerCrop().into(view)
            } else bytes.fill(0)
        }
    }

    private fun listingImage(url: String?, description: String, height: Int): FrameLayout = FrameLayout(this).apply {
        background = c(navy, 14)
        clipToOutline = true
        addView(drawableIcon(R.drawable.limba_car, paper, 78), fp(78, 78, Gravity.CENTER))
        if (url.isNullOrBlank() || !validHttps(url)) {
            contentDescription = description
        } else {
            val photo = ImageView(this@MainActivity).apply {
                scaleType = ImageView.ScaleType.CENTER_CROP
                contentDescription = description
            }
            addView(photo, fp())
            loadListingPhoto(url, photo)
        }
        layoutParams = lp(-1, height)
    }

    private fun listingPhotos(car: JSONObject): List<Pair<Int, String>> {
        val images = car.optJSONArray("images")
        val gallery = (0 until minOf(6, images?.length() ?: 0)).mapNotNull { index ->
            images?.optString(index)?.takeIf(::validHttps)?.let { index to it }
        }
        return gallery.distinctBy { it.second }.ifEmpty { listOfNotNull(car.optString("image").takeIf(::validHttps)?.let { 0 to it }) }
    }

    private fun showListingGallery(parent: LinearLayout, car: JSONObject): (Int) -> Unit {
        val gallery = listingPhotos(car)
        val photos = col()
        parent.addView(photos, lp(-1, -2))
        if (gallery.isEmpty()) {
            photos.addView(listingImage(null, vehicleDisplayName(car), 218))
            return {}
        }
        fun display(index: Int) {
            detailPhotoIndex = index.coerceIn(gallery.indices)
            val (slot, url) = gallery[detailPhotoIndex]
            photos.removeAllViews()
            val imageFrame = listingImage(url, vehicleDisplayName(car), 280)
            if (gallery.size > 1) imageFrame.setOnTouchListener(object : View.OnTouchListener {
                var x = 0f; var y = 0f; var horizontal = false
                override fun onTouch(v: View, event: MotionEvent): Boolean {
                    when (event.actionMasked) {
                        MotionEvent.ACTION_DOWN -> { x=event.x; y=event.y; horizontal=false; return true }
                        MotionEvent.ACTION_MOVE -> { if (kotlin.math.abs(event.x-x)>px(12) && kotlin.math.abs(event.x-x)>kotlin.math.abs(event.y-y)*1.3f) { horizontal=true; v.parent?.requestDisallowInterceptTouchEvent(true) }; return true }
                        MotionEvent.ACTION_UP -> { v.parent?.requestDisallowInterceptTouchEvent(false); if (horizontal && kotlin.math.abs(event.x-x)>=px(40)) display((detailPhotoIndex + (if(event.x<x) 1 else -1) + gallery.size)%gallery.size); return true }
                        MotionEvent.ACTION_CANCEL -> { v.parent?.requestDisallowInterceptTouchEvent(false); return true }
                    }
                    return true
                }
            })
            photos.addView(imageFrame)
            val paging = row().apply { gravity = Gravity.CENTER }
            if (gallery.size > 1) {
                paging.addView(iconButton(R.drawable.ic_arrow_left, t("prevPhoto")) {
                    detailPhotoIndex = (detailPhotoIndex + gallery.size - 1) % gallery.size
                    display(detailPhotoIndex)
                }, lp(48, 48))
            }
            paging.addView(text("${t("photoNumber")} ${detailPhotoIndex + 1} / ${gallery.size}", 13f, muted, true).apply {
                gravity = Gravity.CENTER
                accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
            }, LinearLayout.LayoutParams(0, -2, 1f))
            if (gallery.size > 1) {
                paging.addView(iconButton(R.drawable.ic_arrow_right, t("nextPhoto")) {
                    detailPhotoIndex = (detailPhotoIndex + 1) % gallery.size
                    display(detailPhotoIndex)
                }, lp(48, 48))
            }
            photos.addView(paging)
            car.optJSONObject("photoDetails")?.optJSONObject(slot.toString())?.let { entry ->
                val caption = listOf(photoKindLabel(entry.optString("kind", "other")), entry.optString("note"))
                    .filter { it.isNotBlank() }.joinToString(" · ")
                photos.addView(text(caption, 13f, muted))
                photos.addView(text(t("sellerClaims"), 11f, muted))
            }
        }
        display(detailPhotoIndex)
        return { slot ->
            val selected = gallery.indexOfFirst { it.first == slot }
            if (selected >= 0) {
                display(selected)
                photos.requestRectangleOnScreen(android.graphics.Rect(0, 0, photos.width, px(250)), false)
            }
        }
    }

    private fun showBorderless(car: JSONObject) {
        val panel = col().apply { pad(this, 16, 12) }
        val price = car.optDouble("price")
        val format = NumberFormat.getCurrencyInstance(Locale.forLanguageTag(locale)).apply { currency = java.util.Currency.getInstance("EUR") }
        panel.addView(text(t("price") + " · " + format.format(price), 17f, ink, true))
        panel.addView(text(t("borderDisclaimer"), 13f, muted))
        val keys = listOf("borderTransport", "borderCustoms", "borderTax", "borderRegistration")
        val fields = keys.map { key -> editField(panel, t(key), "", "0", true).apply {
            inputType = android.text.InputType.TYPE_CLASS_NUMBER or android.text.InputType.TYPE_NUMBER_FLAG_DECIMAL
        } }
        val result = text("", 15f, ink, true)
        panel.addView(result)
        panel.addView(actionButton("borderCalculate") {
            val values = fields.map { field -> field.text.toString().trim().replace(',', '.').let { if (it.isEmpty()) 0.0 else it.toDoubleOrNull() ?: Double.NaN } }
            val estimate = LimbaBorderless.estimate(price, values[0], values[1], values[2], values[3])
            result.text = if (estimate == null) t("borderInvalid") else listOf(
                t("customs") + ": " + format.format(estimate.customs),
                t("vat") + ": " + format.format(estimate.tax),
                t("additionalCosts") + ": " + format.format(estimate.total - price),
                t("total") + ": " + format.format(estimate.total)
            ).joinToString("\n")
        })
        dialogBuilder(R.drawable.limba_premium_borderless).setTitle(t("borderless")).setView(ScrollView(this).apply { addView(panel) }).setPositiveButton(t("cancel"), null).show()
    }

    private fun showDetailBattery(panel: LinearLayout, car: JSONObject?) {
        val battery = car?.optJSONObject("batteryReport")
        if (car?.optString("fuel") == "electric" && battery != null && battery.optDouble("health").isFinite() && battery.optDouble("health") in 0.0..100.0) {
            panel.addView(label(t("batteryReport")))
            val health = NumberFormat.getNumberInstance(Locale.forLanguageTag(locale))
                .format(battery.optDouble("health"))
            panel.addView(text("${t("batteryHealth")} · $health %", 15f, ink, true))
            panel.addView(text("${t("batteryMeasuredAt")} · ${battery.optString("measuredAt")}", 13f, muted))
            panel.addView(text("${t("batteryIssuer")} · ${battery.optString("issuer")}", 13f, muted))
            val url = battery.optString("url")
            if (validHttps(url)) {
                panel.addView(space(6))
                panel.addView(btn(t("batteryOpen"), false) {
                    runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                        .onFailure { toast(t("featureUnavailable")) }
                })
            }
        }
    }

    private fun showVehiclePassport(parent: LinearLayout, car: JSONObject?, selectPhoto: ((Int) -> Unit)? = null, includeBattery: Boolean = true) {
        val panel=col(paper).apply {setPadding(px(16),px(14),px(16),px(14));background=c(paper,15,border)}
        panel.addView(text("✦ "+t("vehiclePass"),20f,ink,true))
        panel.addView(space(5));panel.addView(text(t("sellerClaims"),12f,muted))
        for((key,value) in listOf(
            t("serviceHistory") to car?.optString("serviceHistory").orEmpty(),
            t("tuningDetails") to car?.optString("modificationNotes").orEmpty(),
            t("documentNotes") to car?.optString("documentNotes").orEmpty()
        )){
            panel.addView(space(11));panel.addView(text(key,12f,muted,true))
            panel.addView(text(value.ifBlank {t("noInfo")},14f,ink))
        }
        if (car != null && selectPhoto != null) {
            val details = car.optJSONObject("photoDetails")
            val labelled = listingPhotos(car).mapNotNull { (index, _) ->
                details?.optJSONObject(index.toString())?.let { index to it }
            }
            if (labelled.isNotEmpty()) {
                panel.addView(label(t("photoDetails")))
                for ((index, item) in labelled) {
                    val caption = listOf(photoKindLabel(item.optString("kind", "other")), item.optString("note"))
                        .filter { it.isNotBlank() }.joinToString(" · ")
                    panel.addView(btn(caption, false) { selectPhoto(index) })
                    panel.addView(space(6))
                }
            }
        }
        if (includeBattery) showDetailBattery(panel,car)
        if (car != null && cloudUser?.isEmailVerified == true && !car.optBoolean("isDemo") && !car.optBoolean("isPreview") && car.optString("id").isNotBlank()) {
            panel.addView(btn("Limba Vehicle Pass+", false) { showVehiclePassPlus(car.optString("id")) })
            panel.addView(actionButton("sellerReviewTitle",false){showSellerReviews(car.optString("id"))})
        }
        parent.addView(panel,lp(-1,-2))
    }
    private fun renderPerformance() {
        val main=container();toolbar(main,t("performance"),{navigate("home")})
        val content=col(mist).apply{setPadding(px(17),px(22),px(17),px(22))}
        content.addView(text("LIMBA PERFORMANCE",24f,orange,true))
        content.addView(space(6));content.addView(text(t("performanceDesc"),13f,muted));content.addView(text(t("performanceClaimNote"),12f,muted));content.addView(space(16))
        val performance = (visibleCloudCars()+previewCars.filter{matchesPreview(it)}).filter {
            it.optBoolean("performance") || it.optString("modelExtension").isNotBlank() || it.optString("modificationNotes").isNotBlank()
        }
        val visible = if (listingSearchEnabled) performance else performance.take(localResultLimit)
        for (car in visible) { content.addView(previewCard(car));content.addView(space(12)) }
        when {
            searchLoading -> content.addView(text(t("loading"), 14f, muted))
            searchFailure -> content.addView(btn(t("retrySearch"), false) { resetSearchPage(); refreshServerSearch(true) })
            searchCursor != null -> content.addView(btn(t("loadMoreResults"), false) { refreshServerSearch(true, searchCursor) })
            !listingSearchEnabled && performance.size > localResultLimit -> content.addView(btn(t("loadMoreResults"), false) { localResultLimit += localResultBatch; renderPerformance() })
            performance.isEmpty() -> emptyState(content,t("noPerformance"))
        }
        body(main,content);navigation(main)
    }

    private fun renderHome() {
        val main = container()
        toolbar(main, t("carsNav"))
        val content = col()
        val hero = col().apply {
            background = GradientDrawable(GradientDrawable.Orientation.TL_BR, intArrayOf(LimbaDesign.pastel(darkMode, 1), LimbaDesign.pastel(darkMode, 3))).apply { cornerRadius = px(24).toFloat() }
            setPadding(px(19), px(18), px(19), px(18))
        }
        hero.addView(row().apply {
            addView(drawableIcon(R.drawable.limba_premium_showroom, ink, 56), lp(56, 56))
            addView(spaceHorizontal(10))
            addView(text("LIMBA SHOWROOM", 12f, orange, true), LinearLayout.LayoutParams(0, -2, 1f))
        })
        hero.addView(space(6))
        hero.addView(text(t("heroTitle1"), 25f, ink, true))
        hero.addView(space(4))
        hero.addView(text(t("heroDescription"), 14f, muted))
        content.addView(hero, lp(-1, -2).apply { setMargins(px(16), px(6), px(16), px(12)) })
        val shortcuts = row().apply { gravity = Gravity.CENTER }
        val quickRoutes = listOf(
            Triple("swipe", R.drawable.limba_premium_drive, "Limba Drive"),
            Triple("favorites", R.drawable.limba_premium_garage, t("garage")),
            Triple("performance", R.drawable.limba_premium_performance, t("performance"))
        )
        quickRoutes.forEachIndexed { index, item ->
            val tile = col().apply {
                gravity = Gravity.CENTER
                background = actionBackground(paper, border, 22)
                setPadding(px(4), px(10), px(4), px(10))
                minimumHeight = px(104)
                isFocusable = true; isClickable = true; contentDescription = item.third
                actionRole(this)
                addView(drawableIcon(item.second, ink, 60), lp(60, 60))
                addView(text(item.third, 11f, ink, true).apply { gravity = Gravity.CENTER })
                setOnClickListener { navigate(item.first) }
            }
            shortcuts.addView(tile, LinearLayout.LayoutParams(0, -2, 1f).apply { if (index > 0) marginStart = px(8) })
        }
        content.addView(shortcuts, lp(-1, -2).apply { setMargins(px(16), 0, px(16), px(12)) })
        val showcase = col(paper).apply { background = premiumSurface(); pad(this, 17, 12); elevation = px(LimbaDesign.premiumElevation(darkMode)).toFloat() }
        fun updateShowcase() {
            showcase.removeAllViews()
            val candidates = visibleCloudCars().take(8)
            val car = candidates.firstOrNull { it.optString("id") == showroomId } ?: candidates.firstOrNull()
            showcase.visibility = if (car == null) View.GONE else View.VISIBLE
            if (car == null) return
            showroomId = car.optString("id")
            showcase.addView(text("LIMBA SHOWROOM", 15f, ink, true))
            showcase.addView(previewCard(car))
            showcase.addView(actionButton("openShowroom") { openCard(car) })
            if (candidates.size > 1) showcase.addView(btn("${t("showroomNext")} · ${candidates.indexOf(car)+1}/${candidates.size}", false) {
                showroomId = candidates[(candidates.indexOf(car)+1)%candidates.size].optString("id")
                updateShowcase()
            })
        }
        val form = col(paper).apply { background = premiumSurface(); elevation = px(LimbaDesign.premiumElevation(darkMode)).toFloat(); setPadding(px(16), px(15), px(16), px(16)) }
        form.addView(text(t("carsNav"), 18f, ink, true))
        form.addView(space(7))
        val makeField = autoComplete(make, t("allMakes"), searchInventoryValues("make"),smart=true) { make = it }
        val modelField = autoComplete(model, t("allModels"), searchInventoryValues("model",make),smart=true) { model = it }
        val initialMakeCounts = searchInventoryCounts("make")
        val initialModelCounts = searchInventoryCounts("model",make)
        makeField.setAdapter(smartCatalogAdapter(initialMakeCounts.keys.toList(),initialMakeCounts))
        modelField.setAdapter(smartCatalogAdapter(initialModelCounts.keys.toList(),initialModelCounts))
        compactSearchPair(form, t("make"), makeField, t("model"), modelField)
        makeField.addTextChangedListener(object : android.text.TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                val choices = searchInventoryCounts("model",s.toString().trim())
                // Only reset the selected model after an actual make change.
                if (s.toString().trim() != make && modelField.text.isNotBlank()) modelField.setText("")
                modelField.setAdapter(smartCatalogAdapter(choices.keys.toList(),choices))
            }
            override fun afterTextChanged(s: android.text.Editable?) {}
        })
        val priceField = input(maxPrice, "€", true)
        lateinit var captureFields: () -> Unit
        val selectedCountries = countries.filter { it.first in activeCountry }.joinToString(" · ") { it.second }
        val countryField = btn(selectedCountries.ifBlank { t("allCountries") }, false) {
            captureFields(); showSearchCountries()
        }.apply { setSingleLine(true); ellipsize = android.text.TextUtils.TruncateAt.END }
        compactSearchPair(form, t("priceTo"), priceField, t("filterCountry"), countryField)
        val keywordLabel = label(t("searchTerms"))
        form.addView(keywordLabel)
        fun inventoryKeywords() = (searchInventoryValues("make") + searchInventoryValues("model") +
            searchInventoryValues("engineName")).distinct()
        val keywordField = autoComplete(keyword, t("keywordExample"), inventoryKeywords(),smart=true) { }.apply { id = View.generateViewId() }
        var inventorySignature = Triple(initialMakeCounts, initialModelCounts, inventoryKeywords())
        refreshSearchInventory = {
            val next = Triple(searchInventoryCounts("make"), searchInventoryCounts("model",makeField.text.toString().trim()), inventoryKeywords())
            if (next.first != inventorySignature.first) makeField.setAdapter(smartCatalogAdapter(next.first.keys.toList(),next.first))
            if (next.second != inventorySignature.second) modelField.setAdapter(smartCatalogAdapter(next.second.keys.toList(),next.second))
            if (next.third != inventorySignature.third) keywordField.setAdapter(smartCatalogAdapter(next.third))
            inventorySignature = next
        }
        keywordLabel.labelFor = keywordField.id
        form.addView(keywordField, lp(-1,-2))
        if (recentSmartSearches().isNotEmpty()) form.addView(actionButton("clearSearchHistory",false) {
            prefs.edit().remove(smartHistoryKey()).apply(); captureFields(); applySearch()
        })
        captureFields = {
            keyword = keywordField.text.toString().trim(); make = makeField.text.toString().trim()
            model = modelField.text.toString().trim(); maxPrice = priceField.text.toString().trim()
        }
        form.addView(space(9))
        form.addView(btn(t("showResults"), true) {
            captureFields()
            rememberSmartSearch()
            applySearch()
        })
        form.addView(space(8))
        form.addView(iconText(R.drawable.limba_filter, "${t("moreFilters")} (${activeSearchFilterCount()})", {
            captureFields(); showAdvanced()
        }))
        if (listingSearchEnabled) {
            val center = searchPlace
            form.addView(space(8))
            form.addView(btn(center?.let { "${it.name} · $radiusKm km" } ?: t("radiusSearch"), false) {
                captureFields()
                chooseLocality(null, center?.name.orEmpty()) { place ->
                    if (place == null) { searchPlace = null; applySearch() }
                    else chooseRadius(place)
                }
            })
        }
        val actions = row()
        actions.addView(btn(t("resetFilters"), false) { clearFilters(); activeCountry.clear(); persistSearchCountries(); applySearch() }, LinearLayout.LayoutParams(0, -2, 1f))
        actions.addView(spaceHorizontal(8))
        actions.addView(btn(t("saveSearch"), false) { captureFields(); saveSearch() }, LinearLayout.LayoutParams(0, -2, 1f))
        form.addView(space(8)); form.addView(actions)
        content.addView(form, lp(-1, -2).apply { setMargins(px(16), 0, px(16), px(12)) })
        content.addView(showcase, lp(-1, -2).apply { setMargins(px(16), 0, px(16), px(8)) })
        val results = col().apply { setPadding(px(17), px(17), px(17), px(20)) }
        fun refreshResults() {
            refreshSearchInventory?.invoke()
            updateShowcase()
            results.removeAllViews()
            val available = visibleCloudCars()
            val preview = previewCars.filter(::matchesPreview)
            val demo = listingAvailable()
            val total = available.size + preview.size + if (demo) 1 else 0
            val controls = row()
            controls.addView(text(t("latestCars"), 20f, ink, true), LinearLayout.LayoutParams(0, -2, 1f))
            controls.addView(btn(t("sortListings"), false) { captureFields(); chooseListingSort() }, lp(-2, -2))
            results.addView(controls)
            results.addView(space(5))
            val radiusUnavailable=!listingSearchEnabled&&searchPlace!=null
            val incomplete=radiusUnavailable||searchLoading||searchFailure||!listingsLoaded||legacySearchFailure||searchCursor!=null
            val invalid=!validSearchFilterRanges(searchFilters())
            if (!invalid&&(total>0||!incomplete)) results.addView(text("$total ${t(if(incomplete) "loadedResults" else "searchResultCount")}",12f,orange,true).apply { accessibilityLiveRegion=View.ACCESSIBILITY_LIVE_REGION_POLITE })
            if(invalid) results.addView(text(t("filterInvalid"),14f,muted))
            results.addView(text("${t("activeFilters")} (${activeSearchFilterCount()})",13f,muted,true))
             val sellerSegments = row()
            val sellerChoices = searchInventoryValues("sellerType",make,model)
            for ((value, label) in listOf("" to "allSeller", "privateSeller" to "privateSeller", "dealer" to "dealer").filter { it.first.isBlank() || it.first == sellerFilter || it.first in sellerChoices }) {
                if (sellerSegments.childCount > 0) sellerSegments.addView(spaceHorizontal(5))
                sellerSegments.addView(btn(t(label), sellerFilter == value) {
                    captureFields(); sellerFilter = value; applySearch()
                }, LinearLayout.LayoutParams(0, -2, 1f))
            }
            results.addView(sellerSegments)
            results.addView(space(9))
            showQuickCountryChips(results)
            results.addView(space(8))
            results.addView(btn("Währung: " + priceCurrency + if (fxUpdated.isNotBlank() && priceCurrency != "EUR") " · Referenzkurs" else "", false) { showCurrencyPicker() })
            if (priceCurrency != "EUR") results.addView(text("Unverbindliche Umrechnung, Inseratspreise in EUR.", 11f, muted))
            showFilterChips(results)
            results.addView(space(13))
            if (available.isEmpty() && preview.isEmpty() && !demo && (!listingsLoaded || searchLoading)) {
                loadingCards(results)
                return
            }
            val cards = available + preview
            addVehicleCards(results, if (listingSearchEnabled) cards else cards.take(localResultLimit))
            if (demo) { results.addView(carCard()); results.addView(space(12)) }
            when {
                searchLoading -> results.addView(text(t("loading"), 14f, muted))
                searchFailure -> results.addView(btn(t("retrySearch"), false) { resetSearchPage(); applySearch() })
                legacySearchFailure -> results.addView(text(t("searchLoadError"),14f,muted))
                radiusUnavailable -> results.addView(text(t("featureUnavailable"),14f,muted))
                invalid -> Unit
                !listingSearchEnabled && cards.size > localResultLimit -> results.addView(btn(t("loadMoreResults"), false) { localResultLimit += localResultBatch; refreshResults() })
                searchCursor != null -> results.addView(btn(t("loadMoreResults"), false) { refreshServerSearch(true, searchCursor) })
                total == 0 -> {
                    emptyState(results, t("emptyCars"))
                    results.addView(btn(t("resetFilters"), false) {
                        clearFilters(); activeCountry.clear(); persistSearchCountries(); applySearch()
                    })
                    results.addView(space(8))
                    results.addView(btn(t("performance"), false) {
                        clearFilters(); activeCountry.clear(); persistSearchCountries(); persistSearchState()
                        if (listingSearchEnabled) refreshServerSearch()
                        navigate("performance")
                    })
                }
            }
        }
        redrawSearchResults = ::refreshResults
        content.addView(results)
        val viewport = body(main, content)
        searchViewport = viewport
        refreshResults()
        restoreSearchScroll()
        viewport.setOnScrollChangeListener { _, _, y, _, _ ->
            if (searchViewport === viewport && !searchLoading) searchScrollY = y
        }
        navigation(main)
        if (listingSearchEnabled) refreshServerSearch()
        run {
            // Debounced native live search; do not rebuild the form or dismiss the keyboard.
            val handler = Handler(Looper.getMainLooper())
            val applyLocal = Runnable {
                if (searchViewport === viewport && screen == "home") {
                    captureFields()
                    persistSearchState()
                    if (listingSearchEnabled) refreshServerSearch() else refreshResults()
                }
            }
            for (field in listOf(keywordField, makeField, modelField, priceField)) {
                field.addTextChangedListener(object : TextWatcher {
                    override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
                    override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                        handler.removeCallbacks(applyLocal)
                        captureFields(); persistSearchState(); localResultLimit = localResultBatch
                        if (listingSearchEnabled) { resetSearchPage(); searchLoading = true; refreshResults() }
                        handler.postDelayed(applyLocal, 300)
                    }
                    override fun afterTextChanged(s: Editable?) = Unit
                })
            }
        }
    }

    private fun showQuickCountryChips(parent: LinearLayout) {
        val labelRow = row()
        labelRow.addView(text(t("filterCountry"), 14f, ink, true), LinearLayout.LayoutParams(0, -2, 1f))
        labelRow.addView(btn(t("allCountries"), false) { activeCountry.clear(); persistSearchCountries(); applySearch() })
        parent.addView(labelRow)
        val chipRow = row()
        countries.filterNot { (code) -> code == "MK" || code == "XK" }.forEach { (code, flag, name) ->
            val selected = code in activeCountry
            val chip = btn("$flag $name", selected) {
                if (code in activeCountry) activeCountry.remove(code) else activeCountry.add(code)
                persistSearchCountries(); applySearch()
            }.apply {
                minHeight = px(44)
                setSingleLine(true)
            }
            chipRow.addView(chip, lp(-2, 46))
            chipRow.addView(spaceHorizontal(6))
        }
        parent.addView(HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            addView(chipRow)
        }, lp(-1, -2))
    }
    private fun loadingCards(parent: LinearLayout) {
        parent.addView(text(t("loading"), 14f, muted).apply {
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
        })
        repeat(3) {
            val card = col(paper).apply { background = c(paper, 15, border); setPadding(px(10), px(10), px(10), px(15)) }
            fun shimmer(width: Int, height: Int): View {
                val line = View(this).apply { background = c(border, 9); importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO }
                val anim = android.animation.ObjectAnimator.ofFloat(line, "alpha", .55f, 1f)
                anim.duration = 1100L
                anim.repeatCount = android.animation.ValueAnimator.INFINITE
                anim.repeatMode = android.animation.ValueAnimator.REVERSE
                line.addOnAttachStateChangeListener(object : View.OnAttachStateChangeListener {
                    override fun onViewAttachedToWindow(view: View) { if (motionEnabled()) anim.start() else view.alpha = 1f }
                    override fun onViewDetachedFromWindow(view: View) { anim.cancel(); view.alpha = 1f }
                })
                line.layoutParams = lp(width, height)
                return line
            }
            card.addView(shimmer(-1, 154))
            card.addView(space(12)); card.addView(shimmer(150, 20))
            card.addView(space(8)); card.addView(shimmer(225, 13))
            card.addView(space(8)); card.addView(shimmer(120, 13))
            parent.addView(card); parent.addView(space(11))
        }
    }
    private fun showSearchCountries(fromSettings: Boolean = false) {
        val selected = countries.map { it.first in activeCountry }.toBooleanArray()
        dialogBuilder(R.drawable.limba_map).setTitle(t("filterCountry"))
            .setMultiChoiceItems(countries.map { "${it.second} ${countryName(it.first)}" }.toTypedArray(), selected) { _, index, checked ->
                selected[index] = checked
            }
            .setPositiveButton(t("showResults")) { _, _ ->
                activeCountry = countries.mapIndexedNotNull { index, item ->
                    item.first.takeIf { selected[index] }
                }.toMutableSet()
                persistSearchCountries()
                if (fromSettings) renderSettings() else applySearch()
            }
            .setNeutralButton(t("allCountries")) { _, _ ->
                activeCountry.clear()
                persistSearchCountries()
                if (fromSettings) renderSettings() else applySearch()
            }
            .setNegativeButton(t("cancel"), null).show()
    }

    private fun countryName(code: String): String = if (code == "XK") {
        when (locale) { "sq" -> "Kosovë"; "tr" -> "Kosova"; else -> "Kosovo" }
    } else Locale.Builder().apply { if (code.length == 2) setRegion(code) }
        .build().getDisplayCountry(Locale.forLanguageTag(locale)).ifBlank { code }

    private fun visibleCloudCars(): List<JSONObject> = if (listingSearchEnabled) searchResults.toList() else {
        val available = cloudCars.filter(::matchesCar)
        when (sortOrder) {
            "priceLow" -> available.sortedBy { it.optInt("price") }
            "priceHigh" -> available.sortedByDescending { it.optInt("price") }
            else -> available.sortedByDescending { it.optLong("createdAt") }
        }
    }

    private fun openCard(car: JSONObject) {
        val from = screen
        val owner = cloudUser?.uid
        val id = car.optString("id")
        if (backend.ready && from in listOf("home", "discover", "swipe", "performance", "favorites")) {
            backend.fetchServerListing(id) { fresh, _ ->
                if (isDestroyed || screen != from || cloudUser?.uid != owner) return@fetchServerListing
                if (fresh?.optString("status") != "active") toast(t("listingUnavailable"))
                else { activePreviewCar = fresh; openDetails(from) }
            }
        } else {
            activePreviewCar = car
            openDetails(from)
        }
    }

    private fun hydrateFavorites(uid: String?, refresh: Boolean = false) {
        favoriteCars.keys.retainAll(cloudStars)
        if (uid == null) return
        for (id in cloudStars) {
            if (!refresh && favoriteCars.containsKey(id)) continue
            backend.fetchServerListing(id) { car, _ ->
                if (isDestroyed || cloudUser?.uid != uid || id !in cloudStars) return@fetchServerListing
                if (car?.optString("status") == "active") favoriteCars[id] = car else favoriteCars.remove(id)
                if (screen == "favorites") renderFavorites()
            }
        }
    }

    private fun chooseListingSort() {
        val choices = listOf("recent" to "sortNewest", "priceLow" to "sortPriceLow", "priceHigh" to "sortPriceHigh")
        dialogBuilder(R.drawable.limba_filter).setTitle(t("sortListings"))
            .setSingleChoiceItems(choices.map { t(it.second) }.toTypedArray(), choices.indexOfFirst { it.first == sortOrder }) { dialog, index ->
                dialog.dismiss()
                sortOrder = choices[index].first
                applySearch()
            }.setNegativeButton(t("cancel"), null).show()
    }

    private fun chooseLocality(country: String?, initial: String, onSelected: (LimbaPlace?) -> Unit) {
        val panel = col().apply { pad(this, 18, 12) }
        val query = editField(panel, t("location"), initial, t("location"))
        val list = col()
        lateinit var dialog: AlertDialog
        val submit = actionButton("searchNav") {
            val term = query.text.toString().trim()
            if (term.length < 2) { query.error = t("locationSearchHint"); return@actionButton }
            list.removeAllViews()
            list.addView(text(t("loading"), 14f, muted))
            backend.lookupListingPlaces(term, country) { result ->
                if (!dialog.isShowing || query.text.toString().trim() != term) return@lookupListingPlaces
                list.removeAllViews()
                result.onSuccess { places ->
                    if (places.isEmpty()) list.addView(text(t("noLocations"), 14f, muted))
                    for (place in places) {
                        val subtitle = listOf(place.region, countryName(place.country)).filter { it.isNotBlank() }.joinToString(" · ")
                        list.addView(btn("${place.name}\n$subtitle", false) { dialog.dismiss(); onSelected(place) })
                    }
                }.onFailure { list.addView(text(t("featureUnavailable"), 14f, muted)) }
            }
        }
        panel.addView(space(8)); panel.addView(submit); panel.addView(space(8)); panel.addView(list)
        dialog = dialogBuilder(R.drawable.limba_location).setTitle(t("selectLocation"))
            .setView(ScrollView(this).apply { addView(panel) })
            .setNegativeButton(t("cancel"), null)
            .setNeutralButton(t("removeFilter")) { _, _ -> onSelected(null) }.create()
        dialog.show()
    }

    private fun chooseRadius(place: LimbaPlace) {
        val choices = listOf(25, 50, 100, 250)
        dialogBuilder(R.drawable.limba_location).setTitle("${place.name} · ${t("radiusSearch")}")
            .setSingleChoiceItems(choices.map { "$it km" }.toTypedArray(), choices.indexOf(radiusKm)) { dialog, index ->
                dialog.dismiss()
                searchPlace = place
                radiusKm = choices[index]
                applySearch()
            }.setNegativeButton(t("cancel"), null).show()
    }

    private fun resetSearchPage() {
        resetDriveSession()
        searchGeneration++
        advanceSwipeAfterPage = false
        searchLoading = false
        searchFailure = false
        searchKey = ""
        searchCursor = null
        seenSearchCursors.clear()
        searchResults.clear()
    }

    private fun refreshServerSearch(force: Boolean = false, cursor: String? = null) {
        if (!listingSearchEnabled) return
        if(!validSearchFilterRanges(searchFilters())) { resetSearchPage(); redrawSearchResults?.invoke(); return }
        val filters = searchFilters().mapValues { (key, value) -> value.trim().take(searchFilterLengths.getValue(key)) }
        val radius = searchPlace?.let { LimbaRadius(it.id, radiusKm) }
        val key = listOf(filters, activeCountry.sorted(), sortOrder, radius).toString()
        if (key != searchKey) {
            resetSearchPage()
            searchKey = key
        } else if (!force || searchLoading) return
        val requestedCursor = cursor?.takeIf { searchCursor == it }
        val generation = ++searchGeneration
        searchLoading = true
        searchFailure = false
        redrawSearchResults?.invoke()
        backend.searchListings(filters, activeCountry.toSet(), sortOrder, radius, requestedCursor) { result ->
            if (generation != searchGeneration || isDestroyed) return@searchListings
            searchLoading = false
            listingsLoaded = true
            result.onSuccess { page ->
                if (requestedCursor == null) { searchResults.clear(); seenSearchCursors.clear() }
                val seen = searchResults.associateBy { it.optString("id") }.toMutableMap()
                page.items.filter { it.optString("id").isNotBlank() && it.optString("category") == "vehicles" && it.optString("status") == "active" }.forEach { seen[it.optString("id")] = it }
                searchResults.clear(); searchResults.addAll(seen.values)
                searchCursor = page.nextCursor
                if (page.nextCursor?.let { !seenSearchCursors.add(it) } == true) { searchCursor = null; searchFailure = true }
                if (advanceSwipeAfterPage && screen == "swipe") {
                    val all=swipeCandidates();if(swipeIndex+1<all.size){if(backend.driveEnabled)all.getOrNull(swipeIndex)?.let{driveUndo.add(it.optString("id") to currentDrivePrefs().history);if(driveUndo.size>20)driveUndo.removeAt(0);recordDrive(it,"skip")};swipeIndex++;driveCurrentId=all[swipeIndex]?.optString("id")}
                }
            }.onFailure { searchFailure = true }
            advanceSwipeAfterPage = false
            if (screen == "home") {
                val target = searchScrollY
                redrawSearchResults?.invoke()
                searchViewport?.let { scroll -> scroll.post { if (searchViewport === scroll) scroll.scrollTo(0, target) } }
            } else if (screen in setOf("performance", "swipe", "discover")) render()
        }
    }

    private fun restoreSearchScroll() {
        val target = searchScrollY
        searchViewport?.let { scroll -> scroll.post { if (searchViewport === scroll && !searchLoading) scroll.scrollTo(0, target) } }
    }

    private fun applySearch() {
        localResultLimit = localResultBatch
        searchScrollY = 0
        persistSearchState()
        renderHome()
    }

    private fun activeSearchFilterCount()=searchFilters().values.count{it.isNotBlank()}+activeCountry.size+(if(searchPlace!=null)1 else 0)
    private fun showFilterChips(parent: LinearLayout) {
        val chips = row().apply { setPadding(0, px(8), 0, px(4)) }
        fun chip(caption: String, value: String, clear: () -> Unit) {
            if (value.isBlank()) return
            val title = "$caption · $value"
            chips.addView(btn("$title ×", false) { clear(); applySearch() }.apply {
                contentDescription = "${t("removeFilter")} · $title"
            }, lp(-2, 48))
            chips.addView(spaceHorizontal(6))
        }
        chip(t("make"), make) { make = ""; model = "" }
        chip(t("model"), model) { model = "" }
        chip(t("searchTerms"), keyword) { keyword = "" }
        chip(t("priceFrom"), minPrice) { minPrice = "" }
        chip(t("priceTo"), maxPrice) { maxPrice = "" }
        chip(t("yearFrom"), yearFrom) { yearFrom = "" }
        chip(t("yearTo"), yearTo) { yearTo = "" }
        chip(t("mileageFrom"), minMileage) { minMileage = "" }
        chip(t("mileageTo"), maxMileage) { maxMileage = "" }
        chip(t("powerFrom"), minPower) { minPower = "" }
        chip(t("powerTo"), maxPower) { maxPower = "" }
        chip(t("engineTerm"), engineQuery) { engineQuery = "" }
        chip(t("capacityFrom"), minCapacity) { minCapacity = "" }
        chip(t("capacityTo"), maxCapacity) { maxCapacity = "" }
        chip(t("equipmentText"),smartFilters["equipmentTerm"].orEmpty()){smartFilters.remove("equipmentTerm")}
        for((key,range) in smartSpecRanges)chip((if(range.minimum)"≥ " else "≤ ")+t(range.field),smartFilters[key].orEmpty()){smartFilters.remove(key)}
        chip(t("fuel"), t(fuel)) { fuel = "" }
        chip(t("transmission"), t(transmission)) { transmission = "" }
        chip(t("body"), t(body)) { body = "" }
        chip(t("sellerType"), t(sellerFilter)) { sellerFilter = "" }
        for(code in activeCountry.toList().sorted())chip(t("filterCountry"),countryName(code)){activeCountry.remove(code);persistSearchCountries()}
        searchPlace?.let { chip(t("radiusSearch"), "${it.name} · $radiusKm km") { searchPlace = null } }
        if (chips.childCount == 0) return
        parent.addView(HorizontalScrollView(this).apply {
            contentDescription = t("activeFilters")
            addView(chips)
        }, lp(-1, -2))
    }
    private fun spaceHorizontal(width: Int) = View(this).apply { layoutParams = lp(width, 1) }
    private fun carCard(): LinearLayout {
        val card = col(paper)
        card.background = c(paper, LimbaDesign.PremiumCardRadius, LimbaDesign.premiumEdge(darkMode))
        card.elevation = px(LimbaDesign.premiumElevation(darkMode)).toFloat()
        card.clipToOutline = true
        val picture = image(228)
        card.addView(picture, lp(-1, 228))
        val block = col().apply { setPadding(px(17), px(15), px(17), px(18)) }
        block.addView(text("Nissan GT-R R35 Black Edition", 19f, ink, true))
        block.addView(space(5))
        block.addView(text("2013   ·   49.500 km   ·   550 PS", 13f, muted))
        block.addView(space(7))
        block.addView(text("🇭🇷 Zagreb   ·   " + t("conditionUsed") + "   ·   " + t("privateSeller"), 12f, muted))
        block.addView(space(11))
        val priced = row()
        priced.addView(text(euro(68900), 25f, orange, true), LinearLayout.LayoutParams(0, -2, 1f))
        priced.addView(iconButton(R.drawable.limba_favorites, t("saveFavourites"), if (starred) orange else ink) {
            setFavorite(!starred); renderHome()
        }, lp(56, 48))
        block.addView(priced)
        block.addView(space(9))
        block.addView(iconText(R.drawable.limba_info,t("vehicleDetails"),{
            activePreviewCar=null;openDetails(if(screen == "favorites") "favorites" else "home")
        }, true))
        block.addView(space(6))
        block.addView(text(t("demoOnly"), 11f, muted))
        card.addView(block)
        return card
    }
    private fun savePreviewCars() {
        val arr = JSONArray()
        previewCars.forEach { arr.put(it) }
        prefs.edit().putString("previewCars",arr.toString()).apply()
    }
    private fun matchesPreview(x: JSONObject): Boolean =
        previewUser.isNotBlank() && x.optString("uid") == previewUser && matchesCar(x)

    private fun matchesCar(x: JSONObject): Boolean {
        if ((!listingSearchEnabled&&searchPlace!=null) || !validSearchFilterRanges(searchFilters()) || x.optString("status","active") != "active") return false
        for((field,active) in listOf("price" to (minPrice.isNotBlank()||maxPrice.isNotBlank()),"year" to (yearFrom.isNotBlank()||yearTo.isNotBlank()),"mileage" to (minMileage.isNotBlank()||maxMileage.isNotBlank()),"power" to (minPower.isNotBlank()||maxPower.isNotBlank())))if(active&&x.optString(field).toDoubleOrNull()?.isFinite()!=true)return false
        val country = x.optString("country")
        if (activeCountry.isNotEmpty() && country !in activeCountry) return false
        if (keyword.isNotBlank()) {
            val searchableText = listOf("title", "make", "model", "modelExtension", "city", "description",
                "serviceHistory", "modificationNotes", "engineName", "fuel", "transmission", "body").joinToString(" ") { x.optString(it) }
            val identity = listOf("title","make","model","modelExtension","engineName").joinToString(" ") { x.optString(it) }
            if (!smartTextMatch(keyword,searchableText,identity)) return false
        }
        if (!matchesMake(x.optString("make")) || !matchesModel(x.optString("model"))) return false
        if (maxPrice.toIntOrNull()?.let { x.optInt("price") > it } == true) return false
        if (yearFrom.toIntOrNull()?.let { x.optInt("year") < it } == true) return false
        if (maxMileage.toIntOrNull()?.let { x.optInt("mileage") > it } == true) return false
        if (minMileage.toIntOrNull()?.let { x.optInt("mileage") < it } == true) return false
        if (yearTo.toIntOrNull()?.let { x.optInt("year") > it } == true) return false
        if (minPrice.toIntOrNull()?.let { x.optInt("price") < it } == true) return false
        if (minPower.toIntOrNull()?.let { x.optInt("power") < it } == true) return false
        if (maxPower.toIntOrNull()?.let { x.optInt("power") > it } == true) return false
        if (engineQuery.isNotBlank() && !smartTextMatch(engineQuery,x.optString("engineName"))) return false
        if ((minCapacity.isNotBlank() || maxCapacity.isNotBlank()) && x.optInt("engineCapacity") == 0) return false
        if (minCapacity.toIntOrNull()?.let { x.optInt("engineCapacity") < it } == true) return false
        if (maxCapacity.toIntOrNull()?.let { x.optInt("engineCapacity") > it } == true) return false
        if (sellerFilter.isNotBlank() && sellerFilter!=x.optString("sellerType")) return false
        if (fuel.isNotBlank() && fuel != x.optString("fuel")) return false
        if (transmission.isNotBlank() && transmission != x.optString("transmission")) return false
        if (body.isNotBlank() && body != x.optString("body")) return false
        return matchesLocalSmartSpecs(x)
    }
    private fun addVehicleCards(parent: LinearLayout, cars: List<JSONObject>) {
        if (!LimbaDesign.twoColumns(resources.configuration.screenWidthDp, resources.configuration.fontScale)) {
            cars.forEach { parent.addView(previewCard(it)); parent.addView(space(12)) }
            return
        }
        cars.chunked(2).forEach { pair ->
            val line = row().apply { gravity = Gravity.TOP }
            line.addView(previewCard(pair[0]), LinearLayout.LayoutParams(0, -2, 1f))
            line.addView(spaceHorizontal(12))
            line.addView(if (pair.size == 2) previewCard(pair[1]) else View(this), LinearLayout.LayoutParams(0, -2, 1f))
            parent.addView(line); parent.addView(space(12))
        }
    }
    private fun quickCompare(car: JSONObject) {
        val id = car.optString("id")
        fun refreshCompare() { if (screen == "details") syncDetailActions() else render() }
        if (id in quickCompareIds) { quickCompareIds.remove(id); quickCompareGeneration++; refreshCompare(); return }
        if (quickCompareIds.size >= 4) { toast(t("compareLimit")); return }
        quickCompareIds.add(id); refreshCompare()
        if (quickCompareIds.size < 2) { toast(t("comparePick")); return }
        openFreshComparison(quickCompareIds.toList())
    }

    private fun openFreshComparison(ids: List<String>) {
        val selected = ids.distinct().take(4)
        if (selected.size < 2) { toast(t("comparePick")); return }
        val generation = ++quickCompareGeneration
        val uid = cloudUser?.uid
        val from = screen
        val loaded = mutableListOf<JSONObject>()
        fun current() = !isDestroyed && !isFinishing && generation == quickCompareGeneration && cloudUser?.uid == uid && screen == from
        fun next(index: Int) {
            if (!current()) return
            if (index == selected.size) { showGarageComparison(loaded, selected); return }
            backend.fetchServerListing(selected[index]) { car, _ ->
                if (!current()) return@fetchServerListing
                if (car == null || car.optString("status") != "active" || car.optString("id") != selected[index]) {
                    toast(t("listingUnavailable")); return@fetchServerListing
                }
                loaded.add(car); next(index + 1)
            }
        }
        next(0)
    }

    private fun cardGallery(car: JSONObject, live: Boolean, liked: Boolean, open: () -> Unit, favorite: () -> Unit): FrameLayout {
        val gallery = if (live) listingPhotos(car).map { it.second }.distinct().take(6) else emptyList()
        val frame = FrameLayout(this).apply { background = c(navy, 18); clipToOutline = true }
        val photo = ImageView(this).apply {
            scaleType = ImageView.ScaleType.CENTER_CROP
            contentDescription = vehicleDisplayName(car)
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        }
        frame.addView(drawableIcon(R.drawable.limba_car, paper, 78), fp(78, 78, Gravity.CENTER))
        frame.addView(photo, fp())
        var index = 0
        val count = text("", 12f, Color.WHITE, true).apply {
            background = c(0xee17263e.toInt(), 12); pad(this, 9, 5)
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_YES
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
            visibility = if (gallery.isEmpty()) View.GONE else View.VISIBLE
        }
        fun display() {
            if (gallery.isEmpty()) return
            loadListingPhoto(gallery[index], photo)
            count.text = "${t("photoNumber")} ${index + 1} / ${gallery.size}"
        }
        fun step(delta: Int) {
            if (gallery.size < 2) return
            index = (index + delta + gallery.size) % gallery.size
            display()
        }
        frame.addView(count, fp(-2, -2, Gravity.BOTTOM or Gravity.START).apply { setMargins(px(10),0,0,px(10)) })
        val heart = iconButton(R.drawable.limba_favorites, t("saveFavourites"), if (liked) orange else ink,
            if (liked) selectedSurface else paper, favorite).apply { isSelected = liked }
        frame.addView(heart, fp(48,48,Gravity.TOP or Gravity.END).apply { setMargins(0,px(10),px(10),0) })
        if (gallery.size > 1) {
            frame.addView(iconButton(R.drawable.ic_arrow_left, t("prevPhoto")) { step(-1) }, fp(48,48,Gravity.CENTER_VERTICAL or Gravity.START))
            frame.addView(iconButton(R.drawable.ic_arrow_right, t("nextPhoto")) { step(1) }, fp(48,48,Gravity.CENTER_VERTICAL or Gravity.END))
        }
        frame.isFocusable = true
        frame.contentDescription = vehicleDisplayName(car)
        frame.setOnClickListener { open() }
        frame.setOnTouchListener(object : View.OnTouchListener {
            var x = 0f; var y = 0f; var horizontal = false
            override fun onTouch(v: View, e: MotionEvent): Boolean {
                when (e.actionMasked) {
                    MotionEvent.ACTION_DOWN -> { x=e.x; y=e.y; horizontal=false; return true }
                    MotionEvent.ACTION_MOVE -> {
                        if (gallery.size > 1 && kotlin.math.abs(e.x-x)>px(12) && kotlin.math.abs(e.x-x)>kotlin.math.abs(e.y-y)*1.3f) {
                            horizontal=true; v.parent?.requestDisallowInterceptTouchEvent(true)
                        }
                        return true
                    }
                    MotionEvent.ACTION_UP -> {
                        v.parent?.requestDisallowInterceptTouchEvent(false)
                        if (horizontal && kotlin.math.abs(e.x-x)>=px(40)) step(if(e.x<x) 1 else -1)
                        else if(kotlin.math.abs(e.x-x)<px(12)&&kotlin.math.abs(e.y-y)<px(12))v.performClick()
                        return true
                    }
                    MotionEvent.ACTION_CANCEL -> {v.parent?.requestDisallowInterceptTouchEvent(false);return true}
                }
                return true
            }
        })
        display()
        return frame
    }

    private fun previewCard(car: JSONObject): LinearLayout {
        val id = car.optString("id")
        val live = previewCars.none { it.optString("id") == id }
        val liked = if (live) id in cloudStars else id in previewStars
        val open = { openCard(car) }
        val isPerformance = screen == "performance"
        val cardBackground = if (isPerformance && darkMode) 0xff1b2935.toInt() else paper
        val foreground = if (isPerformance && darkMode) onAccent else ink
        val subdued = if (isPerformance && darkMode) 0xffc6d4dd.toInt() else muted
        val view = col(cardBackground).apply { background = c(cardBackground, LimbaDesign.PremiumCardRadius, if (isPerformance && darkMode) 0xff456276.toInt() else LimbaDesign.premiumEdge(darkMode)); clipToOutline = true; elevation = px(LimbaDesign.premiumElevation(darkMode)).toFloat() }
        val favorite = {
            if (live && cloudUser == null) showAccount()
            else if (live) backend.toggleFavorite(id, !liked) { error -> if (error != null) toast(error) }
            else {
                if (liked) previewStars.remove(id) else previewStars.add(id)
                prefs.edit().putStringSet("previewStars", previewStars.toSet()).apply()
                render()
            }
        }
        view.addView(cardGallery(car, live, liked, open, favorite), lp(-1, 236))
        val content = col().apply { pad(this, 16, 14) }
        val priceRow = row()
        priceRow.addView(text(if (car.optDouble("price").isFinite() && car.optDouble("price") > 0) euro(car.optInt("price")) else t("noInfo"),
            26f, if (isPerformance && darkMode) 0xffffcc75.toInt() else orange, true), LinearLayout.LayoutParams(0, -2, 1f))
        val now = System.currentTimeMillis()
        val created = car.optLong("createdAt")
        val real = live && car.optString("status") == "active" && !car.optBoolean("isDemo") && !car.optBoolean("isPreview") && !id.startsWith("demo-")
        if (isNewCard(created, now, real))
            content.addView(text(t("cardNewListing"), 12f, orange, true))
        val previous = dashboardNotices.firstOrNull { notice ->
            notice.optString("kind") == "priceDrop" && cardPriceDrop(real, car.optDouble("price"), notice.optDouble("previousPrice"), notice.optDouble("price"), notice.optString("listingId") == id)
        }?.optInt("previousPrice")
        if (previous != null) content.addView(text(t("priceDrop") + " · " + t("pricePrevious") + " " + euro(previous), 12f, orange, true))
        content.addView(priceRow)
        content.addView(text(vehicleDisplayName(car), 19f, foreground, true))
        content.addView(space(5))
        val specs = mutableListOf<String>()
        if (car.optInt("year") > 0) specs.add(car.optString("year"))
        if (car.has("mileage") && !car.isNull("mileage") && car.optDouble("mileage").isFinite() && car.optDouble("mileage") >= 0)
            specs.add(number(car.optInt("mileage")) + " km")
        if (car.optInt("power") > 0) specs.add(car.optString("power") + " " + t("powerUnit"))
        if (car.optString("fuel") in setOf("petrol","diesel","hybrid","electric")) specs.add(t(car.optString("fuel")))
        if (car.optString("transmission") in setOf("automatic","manual")) specs.add(t(car.optString("transmission")))
        if (car.optString("condition") in setOf("new","used")) specs.add(t(if (car.optString("condition") == "new") "conditionNew" else "conditionUsed"))
        if (specs.isNotEmpty()) content.addView(text(specs.joinToString(" · "), 13f, subdued))
        val country = car.optString("country")
        val countryFlag = countries.firstOrNull { it.first == country }?.second ?: "🌐"
        val location = "$countryFlag ${car.optString("city")} · ${countryName(country)}"
        val seller = if (live) car.optString("sellerType").takeIf { it in setOf("privateSeller","dealer") }?.let(::t) ?: t("noInfo") else t("previewOnly")
        content.addView(text("$location · $seller", 13f, subdued))
        if (real) content.addView(text(t("sellerClaims"), 11f, subdued))
        if (real && car.optString("sellerType") == "dealer" && car.optString("uid").isNotBlank() && car.optString("uid") != cloudUser?.uid) {
            lateinit var verify: TextView
            verify = btn(t("dealerProfile"), false) {
                val uid = cloudUser?.uid
                backend.getDealerProfile(car.optString("uid")) { result ->
                    if (!isDestroyed && verify.isAttachedToWindow && cloudUser?.uid == uid) {
                        verify.text = if (result.getOrNull()?.published == true) t("dealerApprovedByLimba") else t("dealerProfileUnavailable")
                    }
                }
            }
            content.addView(verify)
        }
        car.optDouble("distanceKm").takeIf { it.isFinite() }?.let { distance ->
            val formatted = NumberFormat.getNumberInstance(Locale.forLanguageTag(locale)).format(distance)
            content.addView(text("$formatted km ${t("radiusAirDistance")}", 13f, subdued))
        }
        val customsStatus = car.optString("customsStatus").takeIf { country == car.optString("customsCountry") }
        val customs = when (customsStatus) {
            "cleared" -> permissionText("Im Inseratsland verzollt", "Cleared in the listing country")
            "importRequired" -> permissionText("Einfuhr im Inseratsland nötig", "Import required in the listing country")
            else -> permissionText("Zollstatus unbekannt", "Customs status unknown")
        }
        content.addView(text(customs, 11f, subdued))
        if (isPerformance) {
            val notes = (car.optString("modificationNotes") + " " + car.optString("modelExtension")).lowercase(Locale.ROOT)
            val indexedTags = jsonStrings(car.optJSONArray("tuningBadges"))
            val tags = mutableListOf<String>()
            if ("stage1" in indexedTags || notes.contains("stage 1")) tags.add("Stage 1")
            if ("stage2" in indexedTags || notes.contains("stage 2")) tags.add("Stage 2")
            if ("suspension" in indexedTags || notes.contains("gewindefahrwerk") || notes.contains("coilover")) tags.add("Gewindefahrwerk")
            if ("exhaust" in indexedTags || notes.contains("abgasanlage") || notes.contains("exhaust")) tags.add("Abgasanlage")
            if (tags.isNotEmpty()) {
                val tuning = row()
                tags.take(3).forEach { tag ->
                    tuning.addView(text(tag, 10f, if (darkMode) 0xffffcc75.toInt() else orange, true).apply {
                        background = c(if (darkMode) 0xff473522.toInt() else selectedSurface, 12)
                        setPadding(px(7), px(6), px(7), px(6))
                    })
                    tuning.addView(spaceHorizontal(6))
                }
                content.addView(space(7)); content.addView(tuning)
            }
        }
        content.addView(space(9))
        content.addView(iconText(R.drawable.limba_info, t("vehicleProfile"), open))
        if (real && backend.ready) content.addView(btn(t("compare"), false) { quickCompare(car) }.apply { isSelected = id in quickCompareIds; if (isSelected) background = c(selectedSurface, 16, orange) })
        view.addView(content)
        return view
    }
    private fun emptyState(parent: LinearLayout, msg: String) {
        val box = col(paper).apply { gravity = Gravity.CENTER; setPadding(px(18), px(38), px(18), px(38)); background = c(paper, 15, border) }
        box.addView(drawableIcon(R.drawable.limba_search, orange, 36), lp(36, 36))
        box.addView(text(msg, 14f, muted).apply { gravity = Gravity.CENTER })
        parent.addView(box)
    }

    private fun showAdvanced() {
        val panel=col().apply{setPadding(px(15),px(5),px(15),px(15))}
        fun group(key:String):LinearLayout {
            val shell=col(paper).apply{background=premiumSurface(16);pad(this,10,6)}
            val inner=col().apply{visibility=if(key in expandedFilterGroups)View.VISIBLE else View.GONE}
            lateinit var header:TextView
            fun update(){val open=inner.visibility==View.VISIBLE;header.text=(if(open)"▾ " else "▸ ")+t(key);header.contentDescription=header.text}
            header=btn(t(key),false){if(inner.visibility==View.VISIBLE){inner.visibility=View.GONE;expandedFilterGroups.remove(key)}else{inner.visibility=View.VISIBLE;expandedFilterGroups.add(key)};update()}
            update();shell.addView(header,lp(-1,-2));shell.addView(inner);panel.addView(shell);panel.addView(space(8));return inner
        }
        val vehicleGroup=group("filterGroupVehicle");val priceGroup=group("filterGroupPrice");val engineGroup=group("filterGroupEngine")
        var fuelDraft=fuel;var transDraft=transmission;var bodyDraft=body;var sellerDraft=sellerFilter
        picker(engineGroup,t("fuel"),availableSearchChoices("fuel",listOf("" to t("allFuel"),"petrol" to t("petrol"),"diesel" to t("diesel"),"hybrid" to t("hybrid"),"electric" to t("electric"))),fuelDraft){fuelDraft=it}
        picker(engineGroup,t("transmission"),availableSearchChoices("transmission",listOf("" to t("allTransmission"),"automatic" to t("automatic"),"manual" to t("manual"))),transDraft){transDraft=it}
        picker(vehicleGroup,t("body"),availableSearchChoices("body",listOf("" to t("allBody"),"suv" to t("suv"),"sedan" to t("sedan"),"wagon" to t("wagon"),"hatchback" to t("hatchback"),"coupe" to t("coupe"))),bodyDraft){bodyDraft=it}
        picker(priceGroup,t("sellerType"),availableSearchChoices("sellerType",listOf("" to t("allSeller"),"privateSeller" to t("privateSeller"),"dealer" to t("dealer"))),sellerDraft){sellerDraft=it}
        val mileageStart=editField(vehicleGroup,t("mileageFrom"),minMileage,t("minKm"),true)
        val mileageEnd=editField(vehicleGroup,t("mileageTo"),maxMileage,"km",true)
        val yearStart=editField(vehicleGroup,t("yearFrom"),yearFrom,"2013",true)
        val yearEnd=editField(vehicleGroup,t("yearTo"),yearTo,"2020",true)
        val priceStart=editField(priceGroup,t("priceFrom"),minPrice,"€",true)
        val hpStart=editField(engineGroup,t("powerFrom"),minPower,t("minHp"),true)
        val hpEnd=editField(engineGroup,t("powerTo"),maxPower,t("maxHp"),true)
        val motorLabel=label(t("engineTerm"));engineGroup.addView(motorLabel)
        val motor=autoComplete(engineQuery,t("engineInfo"),searchInventoryValues("engineName",make,model),smart=true){}.apply { id=View.generateViewId() }
        motorLabel.labelFor=motor.id;engineGroup.addView(motor,lp(-1,-2))
        val capacityStart=editField(engineGroup,t("capacityFrom"),minCapacity,"cm³",true)
        val capacityEnd=editField(engineGroup,t("capacityTo"),maxCapacity,"cm³",true)
        val smartInputs=mutableMapOf<String,EditText>()
        if(smartSpecUiEnabled()) {
            val efficiencyGroup=group("filterGroupEfficiency")
            smartInputs["equipmentTerm"]=editField(efficiencyGroup,t("equipmentText"),smartFilters["equipmentTerm"].orEmpty(),"")
            for((key,range) in smartSpecRanges)smartInputs[key]=editField(efficiencyGroup,(if(range.minimum)"≥ " else "≤ ")+t(range.field),smartFilters[key].orEmpty(),"").apply {
                inputType=android.text.InputType.TYPE_CLASS_NUMBER or android.text.InputType.TYPE_NUMBER_FLAG_DECIMAL
            }
        }
        panel.addView(space(9))
        val scroll=ScrollView(this).apply{addView(panel)}
        val dialog=dialogBuilder(R.drawable.limba_filter).setTitle(t("moreFilters")).setView(scroll)
            .setPositiveButton(t("showResults"),null)
            .setNegativeButton(t("cancel"),null).create()
        dialog.show()
        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                val candidate=searchFilters().toMutableMap()
                for((key,field) in mapOf("mileageFrom" to mileageStart,"mileageTo" to mileageEnd,"yearFrom" to yearStart,"yearTo" to yearEnd,"priceFrom" to priceStart,"powerFrom" to hpStart,"powerTo" to hpEnd,"capacityFrom" to capacityStart,"capacityTo" to capacityEnd)+smartInputs)candidate[key]=field.text.toString().trim()
                if(!validSearchFilterRanges(candidate)){toast(t("filterInvalid"));return@setOnClickListener}
                fuel=fuelDraft;transmission=transDraft;body=bodyDraft;sellerFilter=sellerDraft
                minMileage=mileageStart.text.toString().trim()
                maxMileage=mileageEnd.text.toString().trim()
                yearFrom=yearStart.text.toString().trim()
                yearTo=yearEnd.text.toString().trim()
                minPrice=priceStart.text.toString().trim()
                minPower=hpStart.text.toString().trim()
                maxPower=hpEnd.text.toString().trim()
                engineQuery=motor.text.toString().trim()
                minCapacity=capacityStart.text.toString().trim()
                maxCapacity=capacityEnd.text.toString().trim()
                for((key,field) in smartInputs)smartFilters[key]=field.text.toString().trim().take(searchFilterLengths.getValue(key))
                dialog.dismiss();applySearch()
            }
    }
    private fun clearFilters() { smartFilters.clear();keyword="";make="";model="";maxPrice="";yearFrom="";maxMileage="";fuel="";transmission="";body="";minMileage="";yearTo="";minPrice="";minPower="";maxPower="";engineQuery="";minCapacity="";maxCapacity="";sellerFilter=""; searchPlace = null; sortOrder = "recent" }
    private fun searchName(filters: JSONObject): String = listOf("make", "model", "keyword")
        .map { filters.optString(it).trim() }.filter { it.isNotBlank() }.joinToString(" ").take(120)
        .ifBlank { t("yourSavedSearch") }

    private fun jsonStrings(array: JSONArray?): List<String> = (0 until (array?.length() ?: 0)).mapNotNull { i ->
        array?.optString(i)?.takeIf { it.isNotBlank() }
    }

    private fun canonicalSearch(item: JSONObject): JSONObject {
        val current = item.optJSONObject("filters")
        val filters = JSONObject()
        for ((key, limit) in searchFilterLengths) {
            val raw = current?.optString(key) ?: item.optString(legacySearchFields[key] ?: key)
            if(key !in smartSpecFilterKeys||raw.isNotBlank())filters.put(key, raw.trim().take(limit))
        }
        val selected = jsonStrings(item.optJSONArray("countries")).toSet().sorted()
        return JSONObject().put("name", item.optString("name").trim().take(120).ifBlank { searchName(filters) })
            .put("filters", filters).put("countries", JSONArray(selected)).apply {
                item.optJSONObject("radius")?.let { stored ->
                    val id = stored.optString("placeId")
                    val km = stored.optInt("km")
                    if (validStoredRadius(id, km)) {
                        put("radius", JSONObject().put("placeId", id).put("km", km))
                    }
                }
            }
    }

    private fun savedSearchStorageKey()=cloudUser?.uid?.let{"searches:$it"}?:previewUser.takeIf{it.isNotBlank()}?.let{"searches:preview:$it"}?:"searches:guest"
    private fun savedSearchesOnDevice(): JSONArray = runCatching { JSONArray(prefs.getString(savedSearchStorageKey(), "[]")) }
        .getOrElse { JSONArray() }

    private fun searchFilters(): Map<String, String> = mapOf(
            "keyword" to keyword, "make" to make, "model" to model, "priceTo" to maxPrice, "yearFrom" to yearFrom,
            "mileageTo" to maxMileage, "fuel" to fuel, "transmission" to transmission, "body" to body,
            "sellerType" to sellerFilter, "priceFrom" to minPrice, "yearTo" to yearTo, "mileageFrom" to minMileage,
            "powerFrom" to minPower, "powerTo" to maxPower, "engineTerm" to engineQuery,
            "capacityFrom" to minCapacity, "capacityTo" to maxCapacity
        ) + smartFilters.filterValues { it.isNotBlank() }

    private fun currentSearch(): JSONObject = JSONObject()
        .put("filters", JSONObject(searchFilters())).put("countries", JSONArray(activeCountry.toList())).apply {
            searchPlace?.let { put("radius", JSONObject().put("placeId", it.id).put("km", radiusKm)) }
        }

    private fun searchPreferenceKey(uid: String?) = "listingSearch:${uid ?: "guest"}"
    private fun smartHistoryKey() = "smartSearchHistory:" + (cloudUser?.uid ?: previewUser.takeIf { it.isNotBlank() }?.let { "preview:$it" } ?: "guest")
    private fun recentSmartSearches(): List<String> = runCatching { jsonStrings(JSONArray(prefs.getString(smartHistoryKey(), "[]"))) }.getOrDefault(emptyList())
    private fun rememberSmartSearch() { if (keyword.isNotBlank()) prefs.edit().putString(smartHistoryKey(),JSONArray(smartSearchHistory(recentSmartSearches(),keyword)).toString()).apply() }

    private fun persistSearchState() {
        val snapshot = currentSearch().put("sort", sortOrder)
        searchPlace?.let { snapshot.put("placeName", it.name).put("placeCountry", it.country).put("placeRegion", it.region) }
        prefs.edit().putString(searchPreferenceKey(cloudUser?.uid), snapshot.toString()).apply()
    }

    private fun restoreSearchState(uid: String?) {
        clearFilters()
        val snapshot = runCatching { JSONObject(prefs.getString(searchPreferenceKey(uid), null) ?: "{}") }.getOrDefault(JSONObject())
        val storedFilters = snapshot.optJSONObject("filters") ?: JSONObject()
        val cleanFilters = JSONObject()
        for ((field, limit) in searchFilterLengths) cleanFilters.put(field, (storedFilters.opt(field) as? String).orEmpty().trim().take(limit))
        useSearchFilters(cleanFilters)
        sortOrder = snapshot.optString("sort", "recent").takeIf { it in setOf("recent", "priceLow", "priceHigh") } ?: "recent"
        radiusKm = 50
        snapshot.optJSONObject("radius")?.takeIf { validStoredRadius(it.optString("placeId"), it.optInt("km")) }?.let { value ->
            searchPlace = LimbaPlace(value.optString("placeId"), snapshot.optString("placeName"),
                snapshot.optString("placeCountry"), snapshot.optString("placeRegion"))
            radiusKm = value.optInt("km", 50)
        }
    }

    private fun saveSearch() {
        if(!validSearchFilterRanges(searchFilters())){toast(t("filterInvalid"));return}
        persistSearchState()
        val search = canonicalSearch(currentSearch())
        val storageKey=savedSearchStorageKey()
        val owner=cloudUser?.uid
        fun keepLocally() {
            if(storageKey!=savedSearchStorageKey())return
            val saved = savedSearchesOnDevice()
            val alreadySaved = (0 until saved.length()).mapNotNull(saved::optJSONObject)
                .any { backend.sameSavedSearch(canonicalSearch(it), search) }
            if (!alreadySaved) {
                val next=JSONArray().put(search)
                for(i in 0 until minOf(saved.length(),19))saved.optJSONObject(i)?.let{next.put(it)}
                prefs.edit().putString(storageKey,next.toString()).apply()
            }
        }
        if (cloudUser != null && previewUser.isBlank()) {
            backend.saveSearch(search) { error ->
                if(cloudUser?.uid!=owner||storageKey!=savedSearchStorageKey())return@saveSearch
                if (error == null) toast(t("searchTitleSaved"))
                else {
                    keepLocally()
                    toast("${t("searchTitleSaved")} · ${t("filterLocalOnly")}")
                }
            }
        } else {
            keepLocally()
            toast(t("searchTitleSaved"))
        }
    }

    private fun useSearchFilters(filters: JSONObject) {
        smartFilters.clear();for(key in smartSpecFilterKeys)filters.optString(key).takeIf{it.isNotBlank()}?.let{smartFilters[key]=it}
        keyword = filters.optString("keyword"); make = filters.optString("make"); model = filters.optString("model")
        maxPrice = filters.optString("priceTo"); yearFrom = filters.optString("yearFrom"); maxMileage = filters.optString("mileageTo")
        fuel = filters.optString("fuel"); transmission = filters.optString("transmission"); body = filters.optString("body")
        minMileage = filters.optString("mileageFrom"); yearTo = filters.optString("yearTo"); minPrice = filters.optString("priceFrom")
        minPower = filters.optString("powerFrom"); maxPower = filters.optString("powerTo"); engineQuery = filters.optString("engineTerm")
        minCapacity = filters.optString("capacityFrom"); maxCapacity = filters.optString("capacityTo"); sellerFilter = filters.optString("sellerType")
    }

    private fun applySavedSearch(item: JSONObject) {
        useSearchFilters(item.getJSONObject("filters"))
        sortOrder="recent"
        searchPlace = item.optJSONObject("radius")?.let { value ->
            radiusKm = value.optInt("km", 50)
            LimbaPlace(value.optString("placeId"), t("radiusSearch"), "", "")
        }
        activeCountry = jsonStrings(item.optJSONArray("countries")).toMutableSet()
        persistSearchCountries()
        persistSearchState()
        searchScrollY = 0
        navigate("home")
    }
    private fun setFavorite(value: Boolean) { starred = value; prefs.edit().putBoolean("favorite", value).apply() }
    private fun openDetails(from: String) {
        if (from == "home") searchViewport?.let { searchScrollY = it.scrollY }
        backFromDetail = from
        detailPhotoIndex = 0
        val car = activePreviewCar
        recordDrive(car,if(from=="swipe")"interest" else "view")
        if (dashboardPersonal() && car?.optString("status") == "active") {
            val id = car.optString("id")
            if (id.isNotBlank() && !id.startsWith("demo-") && !car.optBoolean("isPreview") && !car.optBoolean("isDemo")) {
                dashboardRecent.remove(id); dashboardRecent.add(0, id)
                while (dashboardRecent.size > 20) dashboardRecent.removeAt(dashboardRecent.lastIndex)
            }
        }
        if (cloudUser != null && car?.optString("sellerType") == "dealer") {
            backend.recordDealerListingView(car.optString("id"))
        }
        navigate("details")
    }

    private fun savedComparisonIds(): List<String> {
        val uid = cloudUser?.uid ?: return emptyList()
        return runCatching {
            val raw = JSONArray(prefs.getString("comparison:$uid", "[]"))
            comparisonIds((0 until raw.length()).map { i -> raw.opt(i) })
        }.getOrDefault(emptyList())
    }

    private fun showGarageComparison(cars: List<JSONObject>, ids: Collection<String> = compareVehicleIds) {
        val pair = ids.distinct().mapNotNull { id -> cars.firstOrNull { it.optString("id") == id } }
        if (pair.size !in 2..4) { toast(t("comparePick")); return }
        val owner = cloudUser?.uid
        val panel = col().apply { pad(this,12,8) }
        val filter = CheckBox(this).apply { text = t("compareDifferences"); setTextColor(ink) }
        panel.addView(filter)
        val table = col()
        val horizontal = HorizontalScrollView(this).apply { isFillViewport = true; addView(table) }
        panel.addView(horizontal)
        val head = row(navy).apply { pad(this,8,8) }
        head.addView(text("",12f,onAccent),lp(130,-2))
        pair.forEach { head.addView(text(vehicleDisplayName(it),13f,onAccent,true),lp(150,-2)) }
        table.addView(head)
        val fields = listOf(
            "price" to "price", "make" to "make", "model" to "model", "firstReg" to "year", "compareAge" to "year", "mileage" to "mileage",
            "power" to "power", "fuel" to "fuel", "transmission" to "transmission", "engineName" to "engineName", "engineCapacity" to "engineCapacity",
            "consumptionL100km" to "consumptionL100km", "electricConsumptionKwh100km" to "electricConsumptionKwh100km",
            "electricRangeKm" to "electricRangeKm", "batteryCapacityKwh" to "batteryCapacityKwh", "equipmentText" to "equipmentText",
            "compareWarranty" to "warrantyStatus", "condition" to "condition", "accidentStatus" to "accidentStatus", "conditionNote" to "conditionNote",
            "sellerType" to "sellerType", "filterCountry" to "country", "city" to "city", "serviceHistory" to "serviceHistory", "tuningDetails" to "modificationNotes", "documentNotes" to "documentNotes"
        )
        val numeric = setOf("price","year","mileage","power","engineCapacity","consumptionL100km","electricConsumptionKwh100km","electricRangeKm","batteryCapacityKwh")
        val graph = setOf("price","mileage","power","consumptionL100km","electricConsumptionKwh100km","electricRangeKm","batteryCapacityKwh")
        val rows = mutableListOf<Pair<View,Boolean>>()
        fields.forEachIndexed { idx, (title,key) ->
            val line = row(if (idx % 2 == 0) paper else mist).apply { pad(this,8,8) }
            line.addView(text(t(title),12f,muted,true),lp(130,-2))
            val values = pair.map { car ->
                val raw = car.opt(key)
                if (key in numeric) (raw as? Number)?.toDouble()?.takeIf { it.isFinite() && it >= (if (key == "mileage") 0.0 else 0.001) && it <= 100000000.0 && (key != "year" || it in 1886.0..(java.util.Calendar.getInstance().get(java.util.Calendar.YEAR)+1).toDouble()) && when(key) { "consumptionL100km" -> it in 0.1..100.0; "electricConsumptionKwh100km" -> it in 0.1..200.0; "batteryCapacityKwh" -> it in 0.1..500.0; "electricRangeKm" -> it in 1.0..2000.0; else -> true } }
                else (raw as? String)?.trim()?.takeIf { it.isNotEmpty() && (key != "warrantyStatus" || it in listOf("yes","no")) }
            }
            val differs = comparisonDiffers(values)
            val maximum = values.filterIsInstance<Double>().maxOrNull() ?: 0.0
            values.forEach { raw ->
                val value = when {
                    raw == null -> t("noInfo")
                    raw is Double -> when(key) {
                        "price" -> euro(raw.toInt())
                        "year" -> if (title == "compareAge") (java.util.Calendar.getInstance().get(java.util.Calendar.YEAR)-raw.toInt()).coerceAtLeast(0).toString() else raw.toInt().toString()
                        "mileage" -> number(raw.toInt())+" km"
                        "engineCapacity" -> number(raw.toInt())+" cm³"
                        "power" -> number(raw.toInt())+" PS"
                        else -> NumberFormat.getNumberInstance(Locale.forLanguageTag(locale)).format(raw)
                    }
                    key == "warrantyStatus" -> t(if(raw == "yes") "officialYes" else "officialNo")
                    key in setOf("fuel","transmission","condition","accidentStatus","sellerType") -> t(raw.toString())
                    else -> raw.toString()
                }
                val cell = col().apply { pad(this,6,2) }
                if (differs) cell.background = c(selectedSurface,8)
                cell.addView(text(value,13f,ink,differs))
                if (key in graph && raw is Double && maximum > 0) {
                    cell.addView(ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
                        max = 1000; progress = (raw/maximum*1000).toInt().coerceIn(0,1000); contentDescription = t(title)+": "+value
                    },lp(-1,8))
                }
                line.addView(cell,lp(150,-2))
            }
            table.addView(line); rows.add(line to differs)
        }
        val noDifferences = text(t("compareNoDifferences"),13f,muted).apply { visibility = View.GONE }
        panel.addView(noDifferences)
        filter.setOnCheckedChangeListener { _, checked ->
            rows.forEach { (view,differs) -> view.visibility = if (checked && !differs) View.GONE else View.VISIBLE }
            noDifferences.visibility = if (checked && rows.none { it.second }) View.VISIBLE else View.GONE
        }
        panel.addView(text(t("sellerClaims"),12f,muted))
        panel.addView(text(t("compareScenario"),12f,muted))
        val valueTargets = mutableListOf<Pair<JSONObject, LinearLayout>>()
        val costRow = row().apply { gravity = Gravity.TOP }
        panel.addView(HorizontalScrollView(this).apply { addView(costRow) })
        pair.forEach { car ->
            val card = col(paper).apply { pad(this,10,8); background = c(paper,12,border) }
            card.addView(text(vehicleDisplayName(car),15f,ink,true))
            val value = col(); card.addView(value); valueTargets.add(car to value)
            card.addView(label(t("compareMaintenance")))
            val energy = editField(card,t("compareEnergyCost"),"","",true)
            val other = editField(card,t("compareOtherCost"),"","",true)
            val annual = text("",14f,ink,true)
            card.addView(actionButton("borderCalculate",false) {
                val amounts = listOf(energy,other).map { it.text.toString().trim().replace(',','.').toDoubleOrNull() }
                val total = comparisonAnnualCost(amounts[0],amounts[1])
                annual.text = if (total != null) NumberFormat.getCurrencyInstance(Locale.forLanguageTag(locale)).apply { currency = java.util.Currency.getInstance("EUR") }.format(total) else t("borderInvalid")
            })
            card.addView(annual)
            listOf(Triple("consumptionL100km","compareFuelRate",100.0),Triple("electricConsumptionKwh100km","compareElectricRate",200.0)).forEach { (key,rateKey,limit) ->
                val consumption = (car.opt(key) as? Number)?.toDouble()
                if (consumption != null && consumption.isFinite() && consumption in 0.1..limit) {
                    card.addView(label(t(key)+": "+NumberFormat.getNumberInstance(Locale.forLanguageTag(locale)).format(consumption)))
                    val fields = listOf("compareAnnualDistance",rateKey,"compareOtherCost").map { field ->
                        editField(card,t(field),"","",true).apply { inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL }
                    }
                    val cost = text("",14f,ink,true)
                    card.addView(actionButton("borderCalculate",false) {
                        val values = fields.map { it.text.toString().trim().replace(',','.').toDoubleOrNull() }
                        val total = comparisonConsumptionCost(consumption,values[0],values[1],values[2])
                        cost.text = if(total == null) t("borderInvalid") else NumberFormat.getCurrencyInstance(Locale.forLanguageTag(locale)).apply { currency = java.util.Currency.getInstance("EUR") }.format(total)
                    })
                    card.addView(cost)
                }
            }
            card.addView(label(t("compareImport")))
            card.addView(text(t("borderDisclaimer"),12f,muted))
            val importFields = listOf("borderTransport","borderCustoms","borderTax","borderRegistration").map { key ->
                editField(card,t(key),"","",true).apply { inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL }
            }
            val importResult = text("",14f,ink,true)
            card.addView(actionButton("borderCalculate",false) {
                val values = importFields.map { it.text.toString().trim().replace(',','.').toDoubleOrNull() ?: Double.NaN }
                val estimate = LimbaBorderless.estimate(car.optDouble("price"),values[0],values[1],values[2],values[3])
                val format = NumberFormat.getCurrencyInstance(Locale.forLanguageTag(locale)).apply { currency = java.util.Currency.getInstance("EUR") }
                importResult.text = if (estimate == null) t("borderInvalid") else t("borderTotal")+": "+format.format(estimate.total)
            })
            card.addView(importResult)
            costRow.addView(card,lp(240,-2).apply { marginEnd = px(8) })
        }
        if (owner != null && pair.all { it.optString("status") == "active" && !it.optString("id").startsWith("demo-") }) {
            panel.addView(text(t("compareLocal"),12f,muted))
            panel.addView(actionButton("compareSave",false) {
                if (cloudUser?.uid == owner) {
                    val ok = prefs.edit().putString("comparison:$owner",JSONArray(pair.map { it.optString("id") }).toString()).commit()
                    toast(t(if (ok) "compareSaved" else "featureUnavailable"))
                }
            })
        }
        panel.addView(actionButton("clearCompare",false) { compareVehicleIds.clear(); quickCompareIds.clear(); quickCompareGeneration++; comparisonDialog?.dismiss(); if (screen == "details") syncDetailActions() else render() })
        comparisonDialog?.dismiss()
        val dialog = dialogBuilder(R.drawable.limba_premium_comparison).setTitle(t("compare")+" ("+pair.size+"/4)").setView(ScrollView(this).apply { addView(panel) }).setPositiveButton(t("cancel"),null).show()
        comparisonDialog = dialog
        dialog.setOnDismissListener { if (comparisonDialog === dialog) comparisonDialog = null }
        if (backend.ready) backend.readLimbaValueAvailability { available ->
            if (dialog.isShowing && cloudUser?.uid == owner && available) valueTargets.forEach { (car,target) ->
                target.addView(text(t("valueDisclaimer"),12f,muted))
                val result = col()
                lateinit var button: TextView
                button = actionButton("valueCheck",false) {
                    if (dialog.isShowing && cloudUser?.uid == owner) {
                        if (cloudUser?.isEmailVerified != true) { toast(t("valueSignIn")) }
                        else {
                            button.isEnabled = false
                            loadComparisonValue(car,result,{ dialog.isShowing && cloudUser?.uid == owner }) { button.isEnabled = true }
                        }
                    }
                }
                target.addView(button); target.addView(result)
            }
        }
    }
    private fun renderFavorites() {
        val main=container();toolbar(main,t("garage"))
        val content=col().apply{setPadding(px(17),px(20),px(17),px(20))}
        content.addView(text(t("garage"),23f,ink,true))
        content.addView(space(7));content.addView(text(t("garageDesc"),13f,muted));content.addView(space(16))
        val cars=mutableListOf<JSONObject>()
        cars.addAll(cloudStars.mapNotNull(favoriteCars::get))
        cars.addAll(previewCars.filter{it.optString("id") in previewStars && matchesPreview(it)})
        if(starred && BuildConfig.DEBUG && !backend.ready)cars.add(JSONObject().put("id","demo-nissan-gtr")
            .put("title","Nissan GT-R R35 Black Edition").put("make","Nissan").put("model","GT-R")
            .put("price",68900).put("year",2013).put("mileage",49500).put("power",550)
            .put("fuel","petrol").put("transmission","automatic"))
        // Selection also includes active market vehicles outside the favorites list.
        val missing=if(cloudUser!=null)cloudStars.filter{id->cars.none{it.optString("id")==id}} else emptyList()
        if(cars.isEmpty()&&missing.isEmpty())emptyState(content,t("noGarage"))
        for(id in missing){
            val owner=cloudUser?.uid
            val item=col(paper).apply{pad(this,14,10);background=c(paper,14,border)}
            item.addView(label(t("listingUnavailable")+" · "+id.takeLast(8)))
            lateinit var remove:TextView
            remove=actionButton("delete",false){if(cloudUser?.uid==owner&&owner!=null){remove.isEnabled=false;backend.toggleFavorite(id,false){error->if(cloudUser?.uid==owner&&screen=="favorites"){remove.isEnabled=true;if(error!=null)toast(t("featureUnavailable"))}}}}
            item.addView(remove);content.addView(item)
        }
        for(car in cars){
            if(car.optString("id")=="demo-nissan-gtr")content.addView(carCard())
            else content.addView(previewCard(car))
            val id=car.optString("id")
            val check=CheckBox(this).apply{
                text=t("compare");textSize=13f;setTextColor(ink)
                isChecked=id in compareVehicleIds
                minHeight=px(45)
                setOnCheckedChangeListener {button,checked->
                    quickCompareGeneration++
                    if(checked){
                        if(compareVehicleIds.size>=4){button.isChecked=false;toast(t("compareLimit"))}
                        else compareVehicleIds.add(id)
                    } else compareVehicleIds.remove(id)
                }
            }
            content.addView(check);content.addView(space(12))
        }
        if(cars.isNotEmpty() || compareVehicleIds.isNotEmpty()){
            content.addView(btn(t("compare"),true){if(backend.ready)openFreshComparison(compareVehicleIds.toList())else showGarageComparison(cars)})
            content.addView(space(7))
            content.addView(actionButton("clearCompare",false){compareVehicleIds.clear();renderFavorites()})
        }
        if (cloudUser != null) {
            content.addView(actionButton("compareLoad",false) { val ids = savedComparisonIds(); if (ids.size < 2) toast(t("compareEmptySaved")) else openFreshComparison(ids) })
            content.addView(actionButton("compareDeleteSaved",false) { cloudUser?.uid?.let { uid -> prefs.edit().remove("comparison:$uid").apply(); toast(t("compareDeleteSaved")) } })
        }
        body(main,content);navigation(main)
    }
    private fun renderSavedSearches() {
        val main = container()
        toolbar(main, t("yourSavedSearch"), { navigate("home") })
        val content = col().apply { pad(this, 17, 20) }
        content.addView(text("Limba Radar", 22f, ink, true))
        content.addView(label(t(if(backend.radarDigestEnabled) "radarDigestIntro" else "radarIntro")))
        val radarOwner = cloudUser?.uid
        val radarEnableControls = mutableListOf<TextView>()
        content.addView(space(12))
        val production = cloudUser != null && previewUser.isBlank()
        if (production) {
            content.addView(iconText(R.drawable.limba_notifications, t("notifications"), { navigate("notifications") }))
            content.addView(space(14))
        }
        val local = savedSearchesOnDevice()
        val rows = ((if (production) cloudSearches else emptyList()) +
            (0 until local.length()).mapNotNull(local::optJSONObject)).map(::canonicalSearch).toMutableList()
        for (alert in searchAlerts.filter { production }) {
            if (rows.none { backend.sameSavedSearch(it, alert) }) rows.add(canonicalSearch(alert))
        }
        val displayed = mutableListOf<JSONObject>()
        for (item in rows) {
            if (displayed.any { backend.sameSavedSearch(it, item) }) continue
            displayed.add(item)
            val cell = col(paper).apply { pad(this, 14, 12); background = c(paper, 14, border) }
            cell.addView(text(item.optString("name"), 16f, ink, true))
            cell.addView(space(6))
            cell.addView(btn(t("showResults"), false) { applySavedSearch(item) })
            val savedInCloud=production&&cloudSearches.any{backend.sameSavedSearch(it,item)}
            val savedLocally=(0 until local.length()).mapNotNull(local::optJSONObject).any{backend.sameSavedSearch(canonicalSearch(it),item)}
            if(savedLocally&&!savedInCloud)cell.addView(label(t("filterLocalOnly")))
            if(savedInCloud||savedLocally)cell.addView(actionButton("delete",false){
                val key=savedSearchStorageKey();val uid=cloudUser?.uid
                fun removeLocal(){
                    if(key!=savedSearchStorageKey()||uid!=cloudUser?.uid)return
                    val existing=savedSearchesOnDevice();val remaining=JSONArray()
                    for(i in 0 until existing.length())existing.optJSONObject(i)?.takeUnless{backend.sameSavedSearch(canonicalSearch(it),item)}?.let{remaining.put(it)}
                    prefs.edit().putString(key,remaining.toString()).apply()
                    if(screen=="searches")renderSavedSearches()
                }
                if(savedInCloud)backend.removeSavedSearch(item){error->
                    if(key!=savedSearchStorageKey()||uid!=cloudUser?.uid)return@removeSavedSearch
                    if(error==null){cloudSearches=cloudSearches.filterNot{backend.sameSavedSearch(it,item)};removeLocal()}else toast(t("featureUnavailable"))
                }else removeLocal()
            })
            if (production) {
                val activeAlert = searchAlerts.firstOrNull { backend.sameSavedSearch(item, it) }
                val enabled = activeAlert != null
                val status = when {
                    searchAlertsLoadFailed -> "featureUnavailable"
                    !searchAlertsLoaded -> "loading"
                    activeAlert?.optBoolean("paused")==true -> "radarPaused"
                    enabled -> "searchAlertOn"
                    else -> "searchAlertOff"
                }
                cell.addView(label(t(status)))
                lateinit var toggle: TextView
                toggle = btn(t(if (enabled) "searchAlertDisable" else "searchAlertEnable"), false) {
                    if (requireOnlineAccount(verified = true) != null) {
                        val owner = cloudUser?.uid
                        toggle.isEnabled = false
                        val radius = item.optJSONObject("radius")?.let { LimbaRadius(it.getString("placeId"), it.getInt("km")) }
                        backend.setSavedSearchAlert(item.optString("name"), item.getJSONObject("filters"),
                            jsonStrings(item.optJSONArray("countries")), !enabled, radius) { error ->
                            if (cloudUser?.uid != owner) return@setSavedSearchAlert
                            toggle.isEnabled = true
                            if (error != null) toast(t("featureUnavailable"))
                        }
                    }
                }
                toggle.isEnabled = searchAlertsLoaded
                toggle.alpha = if (searchAlertsLoaded) 1f else .55f
                cell.addView(toggle)
                if (activeAlert != null && searchAlertsLoaded) {
                    val priceEnabled = activeAlert.optBoolean("priceDrops", false)
                    lateinit var priceToggle: TextView
                    priceToggle = btn(t(if(priceEnabled) "radarPriceOff" else "radarPriceOn"), false) {
                        val owner = cloudUser?.uid
                        if (requireOnlineAccount(verified = true) != null && owner != null) {
                            priceToggle.isEnabled = false
                            toggle.isEnabled = false
                            val radius = item.optJSONObject("radius")?.let { LimbaRadius(it.getString("placeId"), it.getInt("km")) }
                            backend.setSavedSearchAlert(item.optString("name"), item.getJSONObject("filters"),
                                jsonStrings(item.optJSONArray("countries")), true, radius, priceDrops = !priceEnabled) { error ->
                                if (cloudUser?.uid != owner) return@setSavedSearchAlert
                                priceToggle.isEnabled = true
                                toggle.isEnabled = true
                                toast(t(if (error != null) "featureUnavailable" else if(priceEnabled) "radarPriceDisabled" else "radarPriceEnabled"))
                            }
                        }
                    }
                    if (!priceEnabled) { priceToggle.isEnabled = false; radarEnableControls.add(priceToggle) }
                    cell.addView(priceToggle)
                    val paused=activeAlert.optBoolean("paused",false)
                    lateinit var pause:TextView
                    pause=btn(t(if(paused) "radarResume" else "radarPause"),false){
                        val owner=cloudUser?.uid
                        if(owner!=null&&requireOnlineAccount(verified=true)!=null){
                            pause.isEnabled=false
                            val radius=item.optJSONObject("radius")?.let{LimbaRadius(it.getString("placeId"),it.getInt("km"))}
                            backend.setSavedSearchAlert(item.optString("name"),item.getJSONObject("filters"),jsonStrings(item.optJSONArray("countries")),true,radius,paused=!paused){error->
                                if(cloudUser?.uid==owner&&screen=="searches"){pause.isEnabled=true;toast(t(if(error!=null)"featureUnavailable" else if(paused)"radarResumed" else "radarPaused"))}
                            }
                        }
                    };cell.addView(pause)
                    val intervals = listOf(0,60,1440)
                    val labels = (if(backend.radarDigestEnabled)listOf("radarImmediate","radarDigestHourly","radarDigestDaily") else listOf("radarImmediate","radarHourly","radarDaily")).map { t(it) }
                    val intervalIndex = intervals.indexOf(activeAlert.optInt("intervalMinutes",0)).coerceAtLeast(0)
                    lateinit var frequency: TextView
                    frequency = btn(t("radarFrequency") + ": " + labels[intervalIndex], false) {
                        val owner = cloudUser?.uid
                        if (owner != null && requireOnlineAccount(verified = true) != null) {
                            dialogBuilder(R.drawable.limba_premium_radar).setTitle(t("radarFrequency")).setSingleChoiceItems(labels.toTypedArray(),intervalIndex) { dialog, index ->
                                dialog.dismiss()
                                if (cloudUser?.uid == owner && screen == "searches") {
                                    frequency.isEnabled=false
                                    val radius=item.optJSONObject("radius")?.let { LimbaRadius(it.getString("placeId"),it.getInt("km")) }
                                    backend.setSavedSearchAlert(item.optString("name"),item.getJSONObject("filters"),jsonStrings(item.optJSONArray("countries")),true,radius,intervalMinutes=intervals[index]) { error ->
                                        if (cloudUser?.uid == owner && screen == "searches") {
                                            frequency.isEnabled=true
                                            toast(t(if(error==null) "radarFrequencySaved" else "featureUnavailable"))
                                        }
                                    }
                                }
                            }.setNegativeButton(t("cancel"),null).show()
                        }
                    }
                    cell.addView(frequency)
                    if(backend.radarEditingEnabled)cell.addView(actionButton("radarEdit",false){
                        val owner=cloudUser?.uid
                        if(owner!=null&&requireOnlineAccount(verified=true)!=null){
                            val target=canonicalSearch(currentSearch()).put("name",item.optString("name"))
                            val fields=target.getJSONObject("filters")
                            val details=fields.keys().asSequence().map{it to fields.optString(it)}.filter{it.second.isNotBlank()}.map{t(it.first)+": "+it.second}.toMutableList()
                            val countries=jsonStrings(target.optJSONArray("countries"))
                            if(countries.isNotEmpty())details.add(countries.joinToString(", "))
                            target.optJSONObject("radius")?.let{details.add(it.optString("placeId")+" · "+it.optInt("km")+" km")}
                            val name=input(item.optString("name"),t("radarEditName")).apply{filters=arrayOf(android.text.InputFilter.LengthFilter(120))}
                            val dialog=dialogBuilder(R.drawable.limba_premium_radar).setTitle(t("radarEdit")).setMessage(t("radarEditPrompt")+"\n\n"+details.joinToString(" · "))
                                .setView(name).setNegativeButton(t("cancel"),null).setPositiveButton(t("saveChanges"),null).create()
                            dialog.setOnShowListener{
                                dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener{
                                    val newName=name.text.toString().trim()
                                    if(newName.isBlank()||owner!=cloudUser?.uid||screen!="searches")return@setOnClickListener
                                    val confirm=dialog.getButton(AlertDialog.BUTTON_POSITIVE);confirm.isEnabled=false
                                    backend.replaceRadar(item,target.put("name",newName),activeAlert.optString("id")){error->
                                        if(owner!=cloudUser?.uid||screen!="searches"||!dialog.isShowing)return@replaceRadar
                                        if(error==null){dialog.dismiss();toast(t("radarEdited"))}
                                        else{confirm.isEnabled=true;toast(t("featureUnavailable"))}
                                    }
                                }
                            };dialog.show()
                        }
                    })
                }
            }
            content.addView(cell)
            content.addView(space(9))
        }
        if (displayed.isEmpty()) emptyState(content, t("noSearches"))
        body(main, content)
        navigation(main)
        if (radarOwner != null && radarEnableControls.isNotEmpty()) backend.readRadarPriceAvailability { available ->
            if (cloudUser?.uid == radarOwner && screen == "searches") radarEnableControls.filter { it.isAttachedToWindow }.forEach {
                it.isEnabled = available
                if (!available) it.text = t("radarPriceOn") + " · " + t("featureUnavailable")
            }
        }
    }

    private fun requireOnlineAccount(verified: Boolean = false): com.google.firebase.auth.FirebaseUser? {
        if (!backend.ready || previewUser.isNotBlank()) {
            toast(t("featureUnavailable"))
            return null
        }
        val user = cloudUser
        if (user == null || (verified && !user.isEmailVerified)) {
            if (user != null) toast(t("verifiedRequired"))
            showAccount()
            return null
        }
        return user
    }

    private fun shortDate(timestamp: Long): String = if (timestamp > 0L)
        java.text.DateFormat.getDateInstance(java.text.DateFormat.MEDIUM, Locale.forLanguageTag(locale))
            .format(java.util.Date(timestamp)) else ""

    private fun showLimbaValue(car:JSONObject){
        if(cloudUser?.isEmailVerified!=true){toast(t("valueSignIn"));return}
        val owner=cloudUser?.uid?:return
        val content=col().apply{pad(this,18,12)}
        content.addView(label(t("valueDisclaimer")))
        val result=col();content.addView(result);result.addView(label(t("loading")))
        val dialog=dialogBuilder(R.drawable.limba_premium_value).setTitle("Limba Value").setView(ScrollView(this).apply{addView(content)}).setPositiveButton(t("cancel"),null).show()
        loadComparisonValue(car,result,{dialog.isShowing&&cloudUser?.uid==owner}) {}
    }

    private fun loadComparisonValue(car: JSONObject, result: LinearLayout, current: () -> Boolean, completed: () -> Unit) {
        result.removeAllViews()
        result.addView(label(t("loading")))
        backend.getLimbaValue(car.optString("id")){row->
            if(!current())return@getLimbaValue
            completed()
            result.removeAllViews()
            fun line(value:String){result.addView(label(value))}
            if(row==null||row.optString("source")!="limba-asking-prices"||row.optLong("asOf")<=0||row.optInt("count",-1) !in 0..80){line(t("featureUnavailable"));return@getLimbaValue}
            val count=row.optInt("count")
            if(row.optString("status")=="insufficient"){
                line(t("valueInsufficient"));line(t("valueSample")+": "+count);line(t("valueUpdated")+": "+shortDate(row.optLong("asOf")));return@getLimbaValue
            }
            val low=row.optInt("lower");val high=row.optInt("upper");val median=row.optInt("median");val ask=row.optInt("listingPrice")
            val expected=if(ask<low)"below" else if(ask>high)"above" else "typical"
            val category=when(row.optString("classification")){"below"->"valueBelow";"typical"->"valueTypical";"above"->"valueAbove";else->null}
            val quality=when(row.optString("quality")){"moderate"->"valueModerate";"limited"->"valueLimited";else->null}
            val scope=when(row.optString("scope")){"regional"->"valueRegional";"national"->"valueNational";else->null}
            if(row.optString("status")!="ok"||count<6||low !in 1..999999999||median !in low..999999999||high !in median..999999999||category==null||quality==null||scope==null||
               row.optLong("oldestAt")<=0||row.optLong("newestAt")<row.optLong("oldestAt")||row.optLong("newestAt")>row.optLong("asOf")||row.optLong("asOf")-row.optLong("oldestAt")>90L*86400000||ask !in 1..999999999||row.optString("classification")!=expected||row.optString("country") !in listOf("AL","TR","GR","RS","SI","XK","MK","HR","BA","ME","BG","RO")){
                line(t("featureUnavailable"));return@getLimbaValue
            }
            result.addView(text(t(category),20f,ink,true))
            line(t("valueRange")+": "+euro(low)+" – "+euro(high));line(t("valueMedian")+": "+euro(median))
            line(t("valueSample")+": "+count+" · "+t(scope)+" ("+row.optString("country")+")");line(t("valueQuality")+": "+t(quality))
            line(t("valueUpdated")+": "+shortDate(row.optLong("asOf")))
            line(t("valueDates")+": "+shortDate(row.optLong("oldestAt"))+" – "+shortDate(row.optLong("newestAt")))
            if(row.optBoolean("truncated"))line(t("valueCapped"))
            line(t("valueMethod"))
        }
    }

    private fun showVehiclePriceAlert(car: JSONObject) {
        val owner=requireOnlineAccount(verified=true)?.uid?:return
        val id=car.optString("id")
        val content=col().apply{pad(this,18,12)}
        content.addView(text(t("loading"),14f,muted))
        val dialog=dialogBuilder(R.drawable.limba_premium_radar).setTitle(t("priceAlertVehicle")).setView(ScrollView(this).apply{addView(content)})
            .setNegativeButton(t("cancel"),null).show()
        backend.readVehiclePriceAlert(id){config,saved,available,error->
            if(!dialog.isShowing||cloudUser?.uid!=owner)return@readVehiclePriceAlert
            content.removeAllViews()
            if(error!=null||!saved||(!available&&config==null)){
                content.addView(label(t(if(error!=null||!available&&saved)"featureUnavailable" else "priceSaveFirst")));return@readVehiclePriceAlert
            }
            content.addView(label(t("priceMasterConsent")))
            val enabled=CheckBox(this).apply{text=t("priceDrop");setTextColor(ink);isChecked=config?.optBoolean("enabled")==true}
            val target=input(config?.optInt("targetPrice",0)?.takeIf{it>0}?.toString().orEmpty(),t("priceTarget"),true)
            val percent=input(config?.optInt("minPercent",0)?.takeIf{it>0}?.toString().orEmpty(),t("pricePercent"),true)
            val again=CheckBox(this).apply{text=t("priceAvailableAgain");setTextColor(ink);isChecked=config?.optBoolean("availableAgain")==true}
            content.addView(enabled);content.addView(label(t("priceTarget")));content.addView(target);content.addView(label(t("pricePercent")));content.addView(percent);content.addView(again)
            lateinit var save:TextView
            save=btn(t("priceSaveAlert"),true){
                val raw=target.text.toString().trim();val pct=percent.text.toString().trim()
                val price=raw.toIntOrNull();val reduction=pct.toIntOrNull()
                if(cloudUser?.uid!=owner||!dialog.isShowing)return@btn
                if((raw.isNotEmpty()&&(price==null||price !in 1..999999999))||(pct.isNotEmpty()&&(reduction==null||reduction !in 1..100))){toast(t("filterInvalid"));return@btn}
                if(!available&&(enabled.isChecked||again.isChecked)){toast(t("featureUnavailable"));return@btn}
                save.isEnabled=false
                backend.saveVehiclePriceAlert(id,enabled.isChecked,price,reduction,again.isChecked){failure->
                    if(cloudUser?.uid==owner&&dialog.isShowing){save.isEnabled=true;toast(t(if(failure==null)"priceAlertSaved" else "featureUnavailable"));if(failure==null)dialog.dismiss()}
                }
            };content.addView(save)
        }
    }

    private fun showPriceHistory(car: JSONObject) {
        val content = col().apply { pad(this, 18, 12) }
        content.addView(text(t("loading"), 14f, muted))
        val dialog = dialogBuilder(R.drawable.limba_premium_value).setTitle(t("priceHistory"))
            .setView(ScrollView(this).apply { addView(content) }).setPositiveButton(t("cancel"), null).show()
        backend.listPriceHistory(car.optString("id")) { events, error ->
            if (!dialog.isShowing) return@listPriceHistory
            content.removeAllViews()
            if (error != null || events.isEmpty()) {
                content.addView(text(t(if (error != null) "featureUnavailable" else "priceHistoryEmpty"), 14f, muted))
            }
            val points=events.mapNotNull{e->val time=e.optLong("changedAt");val value=e.optLong("price");if(time>0&&value in 1..999999999L)time to value else null}.sortedBy{it.first}
            val geometry=recordedPriceChart(points)
            if(geometry.isNotEmpty()){
                val low=points.minOf{it.second};val high=points.maxOf{it.second}
                content.addView(label(t("priceTrend")+" · "+euro(low.toInt())+" – "+euro(high.toInt())))
                content.addView(object:View(this){
                    init{contentDescription=t("priceTrend");importantForAccessibility=View.IMPORTANT_FOR_ACCESSIBILITY_YES}
                    override fun onDraw(canvas:android.graphics.Canvas){
                        super.onDraw(canvas);val paint=android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply{color=orange;strokeWidth=px(2).toFloat()}
                        val margin=px(10).toFloat();val dx=(width-2*margin).coerceAtLeast(1f);val dy=(height-2*margin).coerceAtLeast(1f)
                        var last:Pair<Float,Float>?=null
                        for(point in geometry){val x=margin+dx*point.x;val y=margin+dy*point.y;last?.let{canvas.drawLine(it.first,it.second,x,y,paint)};canvas.drawCircle(x,y,px(2).toFloat(),paint);last=x to y}
                    }
                },lp(-1,120))
            }
            for (event in events) {
                content.addView(text(shortDate(event.optLong("changedAt")), 12f, muted))
                content.addView(text(euro(event.optInt("price")), 18f, ink, true))
                if (!event.isNull("previousPrice")) {
                    val previous = event.optInt("previousPrice")
                    val delta = event.optInt("price") - previous
                    val change = if (delta == 0) "" else " · ${if (delta > 0) "+" else "−"}${euro(kotlin.math.abs(delta))}"
                    content.addView(text("${t("pricePrevious")} · ${euro(previous)}$change", 13f, muted))
                }
                content.addView(space(12))
            }
        }
    }

    private fun renderNotifications() {
        val main = container()
        toolbar(main, t("notifications"), { navigate("home") })
        val content = col().apply { pad(this, 17, 20) }
        content.addView(text(t("notifications"), 23f, ink, true))
        if (cloudUser != null) content.addView(btn(t("pushSettings"), false) { navigate("settings") })
        val alertUid = cloudUser?.uid
        if (alertUid != null && cloudUser?.isEmailVerified == true) {
            val control = CheckBox(this).apply { text = "${t("priceDrop")} · ${t("notifications")}"; setTextColor(ink); isEnabled = false }
            content.addView(control)
            backend.readPriceAlertPreference { enabled, available, error ->
                if (screen != "notifications" || cloudUser?.uid != alertUid || !control.isAttachedToWindow) return@readPriceAlertPreference
                if (error != null) { toast(t("featureUnavailable")); return@readPriceAlertPreference }
                var saved = enabled
                if (!available) control.text = "${control.text} · ${t("featureUnavailable")}"
                control.isChecked = saved; control.isEnabled = available || saved
                control.setOnClickListener {
                    val requested = control.isChecked; control.isEnabled = false
                    backend.writePriceAlertPreference(requested) { failure ->
                        if (screen == "notifications" && cloudUser?.uid == alertUid && control.isAttachedToWindow) {
                            if (failure == null) saved = requested else toast(t("featureUnavailable"))
                            control.isChecked = saved; control.isEnabled = available || saved
                        }
                    }
                }
            }
        }
        content.addView(space(14))
        val list = col()
        content.addView(list)
        body(main, content)
        navigation(main)
        if (cloudUser == null || previewUser.isNotBlank()) {
            list.addView(actionButton("accountLogin") { showAccount() })
            return
        }
        list.addView(text(t("loading"), 14f, muted))
        val owner = cloudUser?.uid ?: return
        var latest = emptyList<JSONObject>()
        var latestCursor: com.google.firebase.firestore.DocumentSnapshot? = null
        var latestError: String? = null
        var historical = false
        var busy = false
        var epoch = 0
        fun current() = screen == "notifications" && list.isAttachedToWindow && cloudUser?.uid == owner && backend.auth?.currentUser?.uid == owner
        fun draw(notifications: List<JSONObject>, cursor: com.google.firebase.firestore.DocumentSnapshot?, error: String?) {
            if (!current()) return
            val drawnEpoch=epoch
            list.removeAllViews()
            if (error != null || notifications.isEmpty()) {
                emptyState(list, t(if (error != null) "featureUnavailable" else "notificationsEmpty"))
            }
            val groups=notifications.groupBy{if(it.optBoolean("radarDigest")&&it.optString("radarBatchId").isNotBlank())"batch:"+it.optString("radarBatchId") else "single:"+it.optString("id")}
            for ((group,items) in groups) {
                if(group.startsWith("batch:"))list.addView(text(t("radarDigestBatch")+" · "+items.first().optString("searchName"),16f,ink,true))
                for(item in items){
                val read = item.optBoolean("read")
                val listing = item.optString("listingId")
                val title = item.optString("listingTitle").ifBlank { t("vehicleProfile") }
                val panel = col(paper).apply {
                    background = c(paper, 14, if (read) border else orange)
                    pad(this, 14, 12)
                }
                panel.addView(text(title, 17f, ink, true))
                val notice = if (item.optString("kind") == "priceDrop") "${t("priceDrop")}: ${euro(item.optInt("previousPrice"))} → ${euro(item.optInt("price"))}" else if(item.optString("kind")=="availableAgain") t("priceAvailableAgain") else item.optString("searchName")
                panel.addView(text(listOf(notice, shortDate(item.optLong("createdAt")))
                    .filter { it.isNotBlank() }.joinToString(" · "), 13f, muted))
                panel.addView(space(8))
                panel.addView(btn(t("vehicleDetails"), false) {
                    if (!read) backend.markNotificationRead(item.optString("id")) { error ->
                        if (error != null) toast(t("featureUnavailable"))
                    }
                    backend.fetchListing(listing) { car, _ ->
                        if (current()) {
                            if (car == null) toast(t("listingUnavailable"))
                            else { activePreviewCar = car; openDetails("notifications") }
                        }
                    }
                })
                if (!read) {
                    panel.addView(space(6))
                    panel.addView(btn(t("notificationRead"), false) {
                        backend.markNotificationRead(item.optString("id")) { error ->
                            if (current()) {
                                if (error != null) toast(t("featureUnavailable"))
                                else if (historical && !busy && epoch==drawnEpoch) { item.put("read",true); draw(notifications,cursor,null) }
                            }
                        }
                    })
                }
                list.addView(panel)
                list.addView(space(8))
                }
            }
            if (historical) list.addView(btn(t("notifications"), false) {
                epoch++;historical=false;busy=false
                draw(latest,latestCursor,latestError)
            })
            if (cursor != null) list.addView(btn(t("chatOlder"), false) {
                if (!current() || busy) return@btn
                busy=true
                val request=++epoch
                draw(notifications,cursor,error)
                backend.fetchOlderNotificationPage(owner,cursor) { rows,next,failure ->
                    if (!current() || request != epoch) return@fetchOlderNotificationPage
                    busy=false
                    if(failure!=null){toast(t("featureUnavailable"));draw(if(historical)notifications else latest,if(historical)cursor else latestCursor,if(historical)error else latestError)}
                    else {historical=true;draw(rows,next,null)}
                }
            }.apply { isEnabled = !busy })
        }
        screenRegistration = backend.watchNotificationPage { rows,cursor,error ->
            if (!current()) return@watchNotificationPage
            latest=rows;latestCursor=cursor;latestError=error
            if(!historical && !busy)draw(latest,latestCursor,latestError)
        }
    }

    private fun renderMessages() {
        val main = container()
        toolbar(main, t("messages"), { navigate("home") })
        val content = col().apply { pad(this, 17, 20) }
        content.addView(text(t("messages"), 23f, ink, true))
        content.addView(space(14))
        val list = col()
        content.addView(list)
        body(main, content)
        navigation(main)
        if (cloudUser == null || previewUser.isNotBlank()) {
            list.addView(actionButton("accountLogin") { showAccount() })
            return
        }
        list.addView(text(t("loading"), 14f, muted))
        screenRegistration = backend.watchThreads { threads, error ->
            if (screen != "messages" || !list.isAttachedToWindow) return@watchThreads
            list.removeAllViews()
            if (error != null || threads.isEmpty()) {
                emptyState(list, t(if (error != null) "featureUnavailable" else "chatEmpty"))
            }
            for (thread in threads) {
                val title = thread.optString("listingTitle").ifBlank { t("messages") }
                val panel = col(paper).apply { pad(this, 14, 12); background = c(paper, 14, border) }
                val self = cloudUser?.uid
                val readKey = if (self == thread.optString("buyerUid")) "buyerReadSequence" else "sellerReadSequence"
                val unread = thread.optString("lastSenderUid").let { it.isNotBlank() && it != self } && thread.optLong("messageSequence") > thread.optLong(readKey)
                panel.addView(text(title + if (unread) " · ${t("chatUnread")}" else "", 16f, ink, true))
                val last = thread.optString("lastMessage")
                if (last.isNotBlank()) panel.addView(text(last, 13f, muted).apply { maxLines = 2 })
                panel.addView(text(shortDate(thread.optLong("updatedAt")), 12f, muted))
                panel.addView(space(8))
                panel.addView(btn(t("messages"), false) { showConversation(thread.optString("id"), title) })
                list.addView(panel)
                list.addView(space(8))
            }
        }
    }

    private fun startSellerChat(car: JSONObject) {
        val user = cloudUser
        if (user == null || !user.isEmailVerified) {
            if (!backend.ready) { toast(t("featureUnavailable")); return }
            pendingContact = car.optString("id")
            pendingContactUid = user?.uid
            if (user != null) toast(t("verifiedRequired"))
            showFirebaseAccount(contact = true)
            return
        }
        if (openingSellerChat) return
        val id = car.optString("id")
        openingSellerChat = true
        backend.startListingChat(id) { threadId, error ->
            openingSellerChat = false
            if (!isFinishing && screen == "details" && activePreviewCar?.optString("id") == id && cloudUser?.uid == user.uid) {
                if (threadId == null || error != null) toast(t("featureUnavailable"))
                else showConversation(threadId, vehicleDisplayName(car))
            }
        }
    }

    private fun clearPendingContact() {
        pendingContact = null
        pendingContactUid = null
        resumeContactInProgress = false
    }

    private fun resumeSellerContact() {
        val id = pendingContact ?: return
        val user = cloudUser ?: return
        val boundUid = pendingContactUid
        if (boundUid != null && boundUid != user.uid) { clearPendingContact(); return }
        pendingContactUid = user.uid
        if (!user.isEmailVerified || resumeContactInProgress) return
        resumeContactInProgress = true
        backend.fetchListing(id) { fresh, _ ->
            if (isDestroyed || pendingContact != id || cloudUser?.uid != user.uid) return@fetchListing
            clearPendingContact()
            if (fresh?.optString("status") != "active" || fresh.optString("uid") == user.uid) {
                toast(t("listingUnavailable"))
                return@fetchListing
            }
            activePreviewCar = fresh
            if (screen != "details") openDetails(screen) else renderDetails()
            startSellerChat(fresh)
        }
    }

    private fun showConversation(threadId: String, title: String) {
        val user = requireOnlineAccount() ?: return
        conversationDialog?.dismiss()
        val content = col().apply { pad(this, 16, 8) }
        val feed = col()
        val viewport = ScrollView(this).apply {
            isFillViewport = true
            addView(feed)
        }
        val searchLabel = t("chatSearchLoaded")
        val search = editField(content, searchLabel, "", searchLabel).apply {
            filters = arrayOf(android.text.InputFilter.LengthFilter(120))
            inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
            imeOptions = android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING
            importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO
            isSaveEnabled = false
            isEnabled = false
        }
        val matches = text("", 13f, muted).apply {
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
            visibility = View.GONE
        }
        content.addView(matches)
        val language = Locale.forLanguageTag(locale)
        fun fold(value: String) = java.text.Normalizer.normalize(value, java.text.Normalizer.Form.NFC).lowercase(language)
        val olderButton = actionButton("chatOlder", false) {}.apply { visibility = View.GONE }
        content.addView(olderButton)
        content.addView(viewport, lp(-1, 188))
        feed.addView(text(t("loading"), 14f, muted))
        val status = text("", 13f, muted).apply { visibility = View.GONE }
        content.addView(status)
        val composer = editField(content, t("chatMessage"), "", t("chatMessage")).apply {
            setSingleLine(false)
            maxLines = 4
            filters = arrayOf(android.text.InputFilter.LengthFilter(2000))
        }
        val shortcuts = row()
        val quick = listOf("chatAvailableQuestion", "chatTestDriveQuestion").map { key ->
            val value = t(key)
            btn(value, false) {
                val next = if (composer.length() == 0) value else composer.text.toString() + "\n" + value
                if (next.length <= 2000) {
                    composer.setText(next)
                    composer.setSelection(next.length)
                }
                composer.requestFocus()
            }.also {
                shortcuts.addView(it, LinearLayout.LayoutParams(0, -2, 1f))
            }
        }
        content.addView(space(6))
        content.addView(shortcuts)
        val controls = row()
        content.addView(space(6))
        content.addView(controls)
        val dialog = dialogBuilder(R.drawable.limba_messages).setTitle(title)
            .setView(ScrollView(this).apply { addView(content) }).setPositiveButton(t("chatSend"), null)
            .setNegativeButton(t("chatBack"), null).create()
        var thread: JSONObject? = null
        var pendingMessage: Pair<String, String>? = null
        var sending = false
        var changingBlock = false
        var listenerFailed = false
        val block = btn(t("chatBlock"), false) {}
        val report = btn(t("chatReport"), false) { showChatReport(threadId) }
        controls.addView(block, LinearLayout.LayoutParams(0, -2, 1f))
        controls.addView(spaceHorizontal(8))
        controls.addView(report, LinearLayout.LayoutParams(0, -2, 1f))
        val reviewButton=actionButton("sellerReviewTitle",false){showReviewChat(threadId)}
        content.addView(reviewButton)
        fun syncControls() {
            val blockedBy = jsonStrings(thread?.optJSONArray("blockedBy"))
            val blocked = blockedBy.isNotEmpty()
            val writable = thread != null && user.isEmailVerified && !listenerFailed
            val enabled = writable && !blocked && !sending
            val statusText = when {
                listenerFailed -> t("featureUnavailable")
                !user.isEmailVerified -> t("verifiedRequired")
                blocked -> t("chatBlocked")
                else -> ""
            }
            status.text = statusText
            status.visibility = if (statusText.isBlank()) View.GONE else View.VISIBLE
            composer.isEnabled = enabled
            quick.forEach { it.isEnabled = enabled }
            dialog.getButton(AlertDialog.BUTTON_POSITIVE)?.isEnabled = enabled
            block.text = t(if (user.uid in blockedBy) "chatUnblock" else "chatBlock")
            block.isEnabled = writable && !changingBlock
            report.isEnabled = writable
            reviewButton.isEnabled=writable
        }
        val history = linkedMapOf<String, JSONObject>()
        var cursor: String? = null
        var exhausted = false
        var loadingOlder = false
        var requestedRead = 0L
        var messagesFailed = false
        fun orderedMessages() = history.values.sortedWith(compareBy<JSONObject> { it.optLong("createdAtSeconds") }.thenBy { it.optInt("createdAtNanos") }.thenBy { it.optString("id") })
        fun acknowledgeVisibleMessages() {
        if (search.text.isNotBlank() || matches.visibility == View.VISIBLE) return
        if (dialog.isShowing && cloudUser?.uid == user.uid && dialog.window?.decorView?.hasWindowFocus() == true && user.isEmailVerified && !messagesFailed && !listenerFailed && thread != null && feed.height - viewport.scrollY - viewport.height < px(45)) {
            val received = orderedMessages().lastOrNull { it.optString("senderUid") != user.uid && it.optBoolean("serverConfirmed") && it.optLong("sequence") > 0 }
            val seq = received?.optLong("sequence") ?: 0L
            val readKey = if (user.uid == thread?.optString("buyerUid")) "buyerReadSequence" else "sellerReadSequence"
            if (received != null && seq > maxOf(requestedRead, thread?.optLong(readKey) ?: 0L)) {
                requestedRead = seq
                backend.markListingChatRead(threadId, received.optString("id")) { error -> if (error != null && requestedRead == seq) requestedRead = 0L }
            }
        }
        }
        viewport.setOnScrollChangeListener { _, _, _, _, _ -> acknowledgeVisibleMessages() }
        fun renderFeed(preserve: Boolean = false, filtering: Boolean = false) {
            if (!dialog.isShowing || cloudUser?.uid != user.uid) return
            val priorHeight = feed.height
            val priorY = viewport.scrollY
            val nearBottom = priorHeight - priorY - viewport.height < px(45)
            feed.removeAllViews()
            val available = !messagesFailed && !listenerFailed && thread != null
            search.isEnabled = available
            val query = fold(search.text.toString().trim())
            val rows = if (available) orderedMessages().filter {
                query.isEmpty() || fold(it.optString("text")).contains(query)
            } else emptyList()
            matches.visibility = if (available && query.isNotEmpty()) View.VISIBLE else View.GONE
            matches.text = if (available) "${rows.size} / ${history.size}" else ""
            if (messagesFailed || listenerFailed || history.isEmpty()) {
                feed.addView(text(t(if (messagesFailed || listenerFailed) "featureUnavailable" else "chatEmpty"), 14f, muted))
            } else for (message in rows) {
                val own = user.uid == message.optString("senderUid")
                val align = row().apply { gravity = if (own) Gravity.END else Gravity.START }
                val ownBubble = if (darkMode) Color.rgb(28, 57, 87) else Color.rgb(226, 241, 255)
                val bubble = col(if (own) ownBubble else mist).apply { pad(this, 12, 8) }
                bubble.addView(text(message.optString("text"), 14f, ink))
                val readKey = if (user.uid == thread?.optString("buyerUid")) "sellerReadSequence" else "buyerReadSequence"
                val seq = message.optLong("sequence")
                val receipt = if (own && seq > 0) " · " + t(if ((thread?.optLong(readKey) ?: 0L) >= seq) "chatRead" else "chatSent") else ""
                val date = shortDate(message.optLong("createdAt")) + receipt
                if (date.isNotBlank()) bubble.addView(text(date, 11f, muted))
                align.addView(bubble, lp(-2, -2)); feed.addView(align); feed.addView(space(7))
            }
            olderButton.visibility = if (cursor != null && !exhausted && history.size < 1000 && !messagesFailed && !listenerFailed) View.VISIBLE else View.GONE
            olderButton.isEnabled = !loadingOlder
            viewport.post {
                if (!dialog.isShowing || cloudUser?.uid != user.uid) return@post
                if (filtering) viewport.scrollTo(0, if (query.isEmpty()) feed.height else 0)
                else if (preserve) viewport.scrollTo(0, priorY + feed.height - priorHeight)
                else if (nearBottom && query.isEmpty()) viewport.scrollTo(0, feed.height)
                acknowledgeVisibleMessages()
            }
        }
        val refreshSearch = Runnable { renderFeed(filtering = true) }
        search.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) = Unit
            override fun afterTextChanged(s: Editable?) {
                search.removeCallbacks(refreshSearch)
                search.postDelayed(refreshSearch, 180L)
            }
        })
        olderButton.setOnClickListener {
            val before = cursor ?: return@setOnClickListener
            if (loadingOlder || exhausted) return@setOnClickListener
            loadingOlder = true; olderButton.isEnabled = false
            backend.olderMessages(threadId, before) { rows, error ->
                if (!dialog.isShowing || cloudUser?.uid != user.uid) return@olderMessages
                loadingOlder = false; olderButton.isEnabled = true
                if (listenerFailed || messagesFailed || thread == null) return@olderMessages
                if (error != null) toast(t("featureUnavailable")) else {
                    rows.forEach { history[it.optString("id")] = it }
                    if (rows.isNotEmpty()) cursor = rows.first().optString("id")
                    exhausted = rows.size < 50
                    renderFeed(true)
                }
            }
        }
        val registrations = mutableListOf<ListenerRegistration>()
        dialog.setOnDismissListener {
            search.removeCallbacks(refreshSearch)
            registrations.forEach { it.remove() }
            if (conversationDialog === dialog) conversationDialog = null
        }
        dialog.setOnShowListener {
            dialog.window?.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
            val send = dialog.getButton(AlertDialog.BUTTON_POSITIVE)
            send.setOnClickListener {
                val message = composer.text.toString().trim()
                if (message.isBlank() || sending) return@setOnClickListener
                val id = pendingMessage?.takeIf { it.first == message }?.second ?: UUID.randomUUID().toString()
                pendingMessage = message to id
                sending = true
                syncControls()
                backend.sendListingMessage(threadId, message, id) { error ->
                    if (dialog.isShowing) {
                        sending = false
                        if (error == null) { pendingMessage = null; composer.text.clear() }
                        else toast(t("featureUnavailable"))
                        syncControls()
                    }
                }
            }
            block.setOnClickListener {
                val blocked = user.uid in jsonStrings(thread?.optJSONArray("blockedBy"))
                changingBlock = true
                syncControls()
                backend.setListingChatBlocked(threadId, !blocked) { error ->
                    if (dialog.isShowing) {
                        changingBlock = false
                        if (error != null) toast(t("featureUnavailable"))
                        syncControls()
                    }
                }
            }
            syncControls()
            backend.watchThread(threadId) { value, error ->
                if (dialog.isShowing && cloudUser?.uid == user.uid) {
                    thread = value
                    listenerFailed = error != null || value == null
                    if (listenerFailed) { history.clear(); cursor = null; search.text.clear() }
                    syncControls()
                    renderFeed()
                }
            }?.let(registrations::add)
            backend.watchMessages(threadId) { messages, error ->
                if (!dialog.isShowing || cloudUser?.uid != user.uid) return@watchMessages
                messagesFailed = error != null
                if (messagesFailed || listenerFailed) { history.clear(); cursor = null; search.text.clear() } else {
                    messages.forEach { history[it.optString("id")] = it }
                    if (cursor == null && messages.isNotEmpty() && messages.all { it.optBoolean("serverConfirmed") }) {
                        cursor = messages.first().optString("id"); exhausted = messages.size < 50
                    }
                    if (history.size > 1050) {
                        orderedMessages().take(history.size - 1000).forEach { history.remove(it.optString("id")) }
                        cursor = orderedMessages().firstOrNull()?.optString("id"); exhausted = false
                    }
                }
                renderFeed()
            }?.let(registrations::add)
        }
        conversationDialog = dialog
        dialog.show()
    }

    private fun sellerReviewStatus(value:String)=t(when(value){"pending"->"sellerReviewPending";"published"->"sellerReviewPublished";"hidden"->"sellerReviewHidden";else->"adminEmpty"})
    private fun showReviewChat(threadId:String){
        val uid=cloudUser?.uid?:return
        val generation=++adminGeneration
        backend.adminCall(uid,"limbaSellerReview",mapOf("action" to "chat","threadId" to threadId)){result->
            if(!adminCurrent(uid,generation))return@adminCall
            if(result==null){toast(t("featureUnavailable"));return@adminCall}
            val panel=col().apply{pad(this,16,12)}
            panel.addView(text(t("sellerReviewCommunication"),13f,muted))
            val review=result.optJSONObject("review")
            if(review!=null){
                panel.addView(text(review.optInt("rating").toString()+"/5 · "+sellerReviewStatus(review.optString("state")),14f,ink,true))
                panel.addView(text(review.optString("text"),14f,ink))
                if(!review.isNull("reply"))panel.addView(text(t("sellerReviewReply")+": "+review.optString("reply")+" · "+sellerReviewStatus(review.optString("replyState")),14f,ink))
            }
            val submit=result.optBoolean("canSubmit");val reply=result.optBoolean("canReply")
            val builder=dialogBuilder(R.drawable.limba_premium_trust).setTitle(t("sellerReviewTitle")).setView(ScrollView(this).apply{addView(panel)}).setNegativeButton(t("cancel"),null)
            var rating:EditText?=null;var body:EditText?=null
            if(submit||reply){
                if(submit)rating=editField(panel,t("sellerReviewScore"),"5","",true)
                body=editField(panel,t(if(submit)"sellerReviewText" else "sellerReviewReply"),"","").apply{filters=arrayOf(android.text.InputFilter.LengthFilter(500))}
                builder.setPositiveButton(t(if(submit)"sellerReviewSubmit" else "sellerReviewReply"),null)
            }else if(review==null)panel.addView(text(t("adminEmpty"),14f,muted))
            val dialog=builder.create();adminDialog=dialog
            result.optJSONObject("appeal")?.let{appeal->
                val status=when(appeal.optString("state")){"pending"->"appealPending";"approved"->"sellerReviewPublished";"rejected"->"appealRejected";else->null}
                if(status!=null)panel.addView(text(t(status),14f,muted))
                if(!appeal.isNull("decisionReason"))panel.addView(text(appeal.optString("decisionReason"),14f,ink))
            }
            result.optJSONObject("replyAppeal")?.let{appeal->
                val status=when(appeal.optString("state")){"pending"->"appealPending";"approved"->"sellerReviewPublished";"rejected"->"appealRejected";else->null}
                if(status!=null)panel.addView(text(t("sellerReviewReply")+" · "+t(status),14f,muted))
                if(!appeal.isNull("decisionReason"))panel.addView(text(appeal.optString("decisionReason"),14f,ink))
            }
            if(result.optBoolean("canAppealReply")&&review!=null){
                panel.addView(actionButton("appealSubmit",false){
                    if(adminCurrent(uid,generation)&&dialog.isShowing){
                        dialog.dismiss()
                        nativeAdminAction(uid,"limbaSellerReview",mapOf("action" to "appealReply","reviewId" to review.optString("id"),"revision" to review.optInt("revision")),true){showReviewChat(threadId)}
                    }
                })
            }
            if(result.optBoolean("canAppeal")&&review!=null){
                panel.addView(actionButton("appealSubmit",false){
                    if(adminCurrent(uid,generation)&&dialog.isShowing){
                        dialog.dismiss()
                        nativeAdminAction(uid,"limbaSellerReview",mapOf("action" to "appeal","reviewId" to review.optString("id"),"revision" to review.optInt("revision")),true){showReviewChat(threadId)}
                    }
                })
            }
            if(result.optBoolean("canWithdraw")&&review!=null){
                panel.addView(actionButton("sellerReviewWithdraw",false){
                    if(adminCurrent(uid,generation)&&dialog.isShowing){
                        dialogBuilder(R.drawable.limba_premium_trust).setTitle(t("sellerReviewWithdraw")).setNegativeButton(t("cancel"),null)
                            .setPositiveButton(t("sellerReviewWithdraw")){_,_->
                                if(adminCurrent(uid,generation)&&dialog.isShowing){
                                    backend.adminCall(uid,"limbaSellerReview",mapOf("action" to "withdraw","reviewId" to review.optString("id"),"revision" to review.optInt("revision"))){outcome->
                                        if(adminCurrent(uid,generation)&&dialog.isShowing){if(outcome==null)toast(t("featureUnavailable")) else{dialog.dismiss();showReviewChat(threadId)}}
                                    }
                                }
                            }.show()
                    }
                })
            }
            dialog.setOnShowListener{
                dialog.getButton(AlertDialog.BUTTON_POSITIVE)?.setOnClickListener{
                    if(!adminCurrent(uid,generation))return@setOnClickListener
                    val words=body?.text?.toString()?.trim().orEmpty();val score=rating?.text?.toString()?.toIntOrNull()
                    if(words.isBlank()||(submit&&(score==null||score !in 1..5))){toast(t("featureUnavailable"));return@setOnClickListener}
                    val args=if(submit)mapOf<String,Any>("action" to "submit","threadId" to threadId,"rating" to (score?:0),"text" to words)else mapOf<String,Any>("action" to "reply","reviewId" to (review?.optString("id")?:""),"revision" to (review?.optInt("revision")?:0),"text" to words)
                    val save=dialog.getButton(AlertDialog.BUTTON_POSITIVE);save.isEnabled=false
                    backend.adminCall(uid,"limbaSellerReview",args){outcome->if(adminCurrent(uid,generation)&&dialog.isShowing){if(outcome==null){save.isEnabled=true;toast(t("featureUnavailable"))}else{dialog.dismiss();showReviewChat(threadId)}}}
                }
            };dialog.show()
        }
    }
    private fun showSellerReviews(listingId:String,cursor:String?=null){
        val uid=cloudUser?.uid?:return;val generation=++adminGeneration
        val args=mutableMapOf<String,Any>("action" to "list","listingId" to listingId);if(cursor!=null)args["cursor"]=cursor
        backend.adminCall(uid,"limbaSellerReview",args){result->
            if(!adminCurrent(uid,generation))return@adminCall
            if(result==null){toast(t("featureUnavailable"));return@adminCall}
            val panel=col().apply{pad(this,16,12)};panel.addView(text(t("sellerReviewCommunication"),13f,muted))
            val dialog=dialogBuilder(R.drawable.limba_premium_trust).setTitle(t("sellerReviewTitle")).setView(ScrollView(this).apply{addView(panel)}).setNegativeButton(t("cancel"),null).create()
            val items=result.optJSONArray("items")
            if(items==null||items.length()==0)panel.addView(text(t("adminEmpty"),14f,muted))
            if(items!=null)for(i in 0 until items.length()){
                val row=items.optJSONObject(i)?:continue
                panel.addView(text(row.optInt("rating").toString()+"/5 · "+row.optString("text"),14f,ink))
                if(!row.isNull("reply"))panel.addView(text(t("sellerReviewReply")+": "+row.optString("reply"),13f,muted))
                panel.addView(actionButton("chatReport",false){if(adminCurrent(uid,generation)){dialog.dismiss();nativeAdminAction(uid,"limbaSellerReview",mapOf("action" to "report","reviewId" to row.optString("id")),true){showSellerReviews(listingId,cursor)}}})
            }
            if(!result.isNull("next"))panel.addView(btn(t("adminMore"),false){if(adminCurrent(uid,generation)){dialog.dismiss();showSellerReviews(listingId,result.optString("next"))}})
            adminDialog=dialog;dialog.show()
        }
    }
    private fun showReviewQueue(uid:String,queue:String,cursor:String?=null){
        val generation=++adminGeneration;val args=mutableMapOf<String,Any>("action" to "queue","queue" to queue);if(cursor!=null)args["cursor"]=cursor
        backend.adminCall(uid,"limbaSellerReview",args){result->
            if(!adminCurrent(uid,generation))return@adminCall
            if(result==null){toast(t("featureUnavailable"));return@adminCall}
            val panel=col().apply{pad(this,16,12)}
            val dialog=dialogBuilder(R.drawable.limba_premium_trust).setTitle(t(if(queue=="reports")"sellerReviewReports" else "sellerReviewTitle")).setView(ScrollView(this).apply{addView(panel)}).setNegativeButton(t("cancel"),null).create()
            val items=result.optJSONArray("items")
            if(items==null||items.length()==0)panel.addView(text(t("adminEmpty"),14f,muted))
            if(items!=null)for(i in 0 until items.length()){
                val item=items.optJSONObject(i)?:continue;val row=if(queue=="reports")item.optJSONObject("review")?:continue else item
                panel.addView(text(t("sellerReviewCommunication")+" · "+row.optInt("rating")+"/5",13f,muted))
                panel.addView(text(row.optString("text"),14f,ink))
                if(!row.isNull("reply"))panel.addView(text(t("sellerReviewReply")+": "+row.optString("reply"),14f,ink))
                if(queue=="reports")panel.addView(text(item.optString("reason"),14f,muted))
                if(queue=="reviews"&&row.optJSONObject("appeal")?.optString("state")=="pending"){
                    panel.addView(text(t("appealPending")+" · "+row.optJSONObject("appeal")?.optString("reason").orEmpty(),14f,muted))
                }
                if(queue=="reviews"&&row.optJSONObject("replyAppeal")?.optString("state")=="pending"){
                    panel.addView(text(t("sellerReviewReply")+" · "+t("appealPending")+" · "+row.optJSONObject("replyAppeal")?.optString("reason").orEmpty(),14f,muted))
                }
                val options=when{queue=="reviews"&&row.optBoolean("canDecideReplyAppeal")->listOf("sellerReviewPublish" to "publishReply","sellerReviewHide" to "hideReply");queue=="reviews"&&row.optBoolean("canDecideAppeal")->listOf("sellerReviewPublish" to "publish","sellerReviewHide" to "hide");queue=="reports"&&item.optString("state")=="pending"->listOf("adminDismiss" to "dismiss","sellerReviewHide" to "hide");queue=="reviews"&&row.optString("state")=="pending"->listOf("sellerReviewPublish" to "publish","sellerReviewHide" to "hide");queue=="reviews"&&row.optString("state")=="published"&&row.optString("replyState")=="pending"->listOf("sellerReviewPublish" to "publishReply","sellerReviewHide" to "hideReply");else->emptyList()}
                for((key,decision) in options)panel.addView(btn(t(key),false){if(adminCurrent(uid,generation)){dialog.dismiss();nativeAdminAction(uid,"limbaSellerReview",mapOf("action" to if(queue=="reports")"resolve" else if(row.optBoolean("canDecideReplyAppeal"))"decideReplyAppeal" else if(row.optBoolean("canDecideAppeal"))"decideAppeal" else "moderate",(if(queue=="reports")"reportId" else "reviewId") to item.optString("id"),"revision" to row.optInt("revision"),"decision" to decision),true){showReviewQueue(uid,queue,cursor)}}})
            }
            if(!result.isNull("next"))panel.addView(btn(t("adminMore"),false){if(adminCurrent(uid,generation)){dialog.dismiss();showReviewQueue(uid,queue,result.optString("next"))}})
            adminDialog=dialog;dialog.show()
        }
    }

    private fun showChatReport(threadId: String) {
        val container = col().apply { pad(this, 16, 8) }
        val reason = editField(container, t("chatReportReason"), "", t("chatReportReason")).apply {
            filters = arrayOf(android.text.InputFilter.LengthFilter(500))
        }
        val dialog = dialogBuilder(R.drawable.limba_security).setTitle(t("chatReport")).setView(container)
            .setPositiveButton(t("chatReport"), null).setNegativeButton(t("cancel"), null).create()
        dialog.setOnShowListener {
            val submit = dialog.getButton(AlertDialog.BUTTON_POSITIVE)
            submit.setOnClickListener {
                val details = reason.text.toString().trim()
                if (details.isBlank()) { reason.error = t("requiredFields"); return@setOnClickListener }
                submit.isEnabled = false
                backend.reportListingChat(threadId, details) { error ->
                    if (dialog.isShowing) {
                        if (error == null) { dialog.dismiss(); toast(t("chatReported")) }
                        else { submit.isEnabled = true; toast(t("featureUnavailable")) }
                    }
                }
            }
        }
        dialog.show()
    }

    private fun persistSearchCountries() {
        val valid = countries.map { it.first }.toSet()
        val selected = activeCountry.filter { it in valid }.toSet()
        val user = cloudUser?.takeIf { previewUser.isBlank() }
        val storageKey = if (user == null) "countries" else "countries:" + user.uid
        prefs.edit().putStringSet(storageKey, selected).apply()
        if (user != null) backend.saveCountries(selected) { error ->
            if (error != null) toast(error)
        }
    }

    private fun renderSettings() {
        val main=container();toolbar(main,t("settings"),{goBack()})
        val content=col().apply { pad(this,16,16) }
        val user=cloudUser
        val categoryViews=mutableMapOf<String,Pair<TextView,LinearLayout>>()
        val categoryLabels=mutableMapOf<String,String>()
        fun category(key:String,vararg related:String,build:(LinearLayout)->Unit) {
            val label=(listOf(key)+related).joinToString(" · "){t(it)}
            categoryLabels[key]=label
            val shell=col(paper).apply { background=premiumSurface(20);pad(this,12,6) }
            val inner=col().apply { pad(this,3,8) }
            build(inner)
            fun expanded()=key in expandedPreferences
            val header=btn(label,false) {
                val wasExpanded=expanded()
                expandedPreferences.clear()
                if(!wasExpanded)expandedPreferences.add(key)
                categoryViews.forEach { (id, views) ->
                    val (control,body)=views
                    val active=id in expandedPreferences
                    body.visibility=if(active)View.VISIBLE else View.GONE
                    control.text=categoryLabels.getValue(id)+(if(active) "  −" else "  +")
                    control.isSelected=active
                    control.contentDescription=control.text
                }
            }.apply {
                text=label+(if(expanded()) "  −" else "  +")
                isSelected=expanded();minimumHeight=px(56)
                gravity=Gravity.CENTER_VERTICAL or Gravity.START
            }
            actionIcon(header, key)
            categoryViews[key]=header to inner
            shell.addView(header,lp(-1,-2));shell.addView(inner,lp(-1,-2))
            inner.visibility=if(expanded())View.VISIBLE else View.GONE
            content.addView(shell);content.addView(space(10))
        }
        category("prefAccount"){panel->
            panel.addView(text(user?.displayName?.takeIf{it.isNotBlank()}?:user?.email?:t("profileGuest"),16f,ink,true))
            if(user!=null)panel.addView(text(t(if(user.isEmailVerified)"verifiedBadge" else "notVerified"),13f,muted))
            panel.addView(actionButton(if(user==null)"accountLogin" else "manageAccount",false){showAccount()})
        }
        category("prefDesign","prefLanguage","prefCurrency"){panel->
            picker(panel,t("appearance"),listOf("system" to t("themeSystem"),"light" to t("themeLight"),"dark" to t("themeDark")),
                prefs.getString("appearance","light").orEmpty()){preference->
                if(preference!=prefs.getString("appearance","light")){
                    prefs.edit().putString("appearance",preference).apply();updateBarAppearance();renderSettings()
                }
            }
            panel.addView(space(12));panel.addView(text(t("prefLanguage"),16f,ink,true))
            val spinner=Spinner(this).apply {background=c(paper,12,border);contentDescription=t("language")}
            spinner.adapter=ArrayAdapter(fieldTheme(),android.R.layout.simple_spinner_dropdown_item,codes.map{messages.optJSONObject(it)?.optString("displayName")?:it})
            spinner.setSelection(codes.indexOf(locale).coerceAtLeast(0))
            spinner.onItemSelectedListener=object:android.widget.AdapterView.OnItemSelectedListener{
                override fun onNothingSelected(parent:android.widget.AdapterView<*>?){}
                override fun onItemSelected(parent:android.widget.AdapterView<*>?,view:View?,position:Int,id:Long){
                    val selected=codes[position]
                    if(selected!=locale){locale=selected;prefs.edit().putString("language",selected).apply();LimbaPush.sync(this@MainActivity,backend,locale);renderSettings()}
                }
            }
            panel.addView(spinner,lp(-1,52))
            panel.addView(space(12));panel.addView(actionIcon(btn(t("prefCurrency")+" · "+priceCurrency,false){showCurrencyPicker()}, "prefCurrency"))
            if(priceCurrency!="EUR")panel.addView(text(if(fxUpdated.isNotBlank())fxUpdated else t("loading"),12f,muted))
        }
        category("prefCountries"){panel->
            panel.addView(text(activeCountry.map(::countryName).joinToString(" · ").ifBlank{t("allCountries")},13f,muted))
            panel.addView(actionButton("filterCountry",false){showSearchCountries(fromSettings=true)})
            panel.addView(space(8));panel.addView(actionButton("yourSavedSearch",false){navigate("searches")})
        }
        category("prefNotifications"){panel->
            panel.addView(actionButton("messages",false){if(requireOnlineAccount()!=null)navigate("messages")})
            panel.addView(space(6));panel.addView(actionButton("notifications",false){if(requireOnlineAccount()!=null)navigate("notifications")})
            panel.addView(space(6));panel.addView(actionButton("yourSavedSearch",false){navigate("searches")})
            panel.addView(space(10));panel.addView(text(t("pushSettings"),16f,ink,true))
            when {
                user==null -> panel.addView(actionButton("accountLogin",false){showAccount()})
                !user.isEmailVerified -> panel.addView(actionButton("verifiedRequired",false){showAccount()})
                else -> showPushSettings(panel)
            }
        }
        category("prefPrivacy","prefSecurity"){panel->
            user?.uid?.let{uid->
                panel.addView(CheckBox(this).apply {
                    text=t("homePersonalize");setTextColor(ink);isChecked=dashboardPersonal();minimumHeight=px(48);gravity=Gravity.CENTER_VERTICAL or Gravity.START
                    setOnCheckedChangeListener{_,checked->if(cloudUser?.uid==uid){prefs.edit().putBoolean("homePersonal:$uid",checked).apply();if(!checked)dashboardRecent.clear()}}
                })
                if(backend.driveEnabled)panel.addView(actionButton("driveSettings",false){showDriveSettings()})
                panel.addView(actionButton("privacyTitle",false){if(cloudUser?.uid==uid)showPrivacyAccount()})
            }
            panel.addView(actionButton("privacyInfo",false){dialogBuilder(R.drawable.limba_security).setTitle(t("privacyInfo")).setMessage(t("privacySummary")).setPositiveButton(android.R.string.ok,null).show()})

        }
        if(user!=null)category("prefDealers"){panel->
            panel.addView(text(dealerStatusLabel(),14f,ink,true))
            if(dealerApplication?.optString("status")=="approved"){
                panel.addView(actionButton("dealerPublicProfile",false){editDealerProfile()})
                panel.addView(space(6));panel.addView(actionButton("dealerStatistics",false){showDealerStatistics()})
                panel.addView(space(6));panel.addView(actionButton("dealerMediaTitle",false){showDealerMediaEditor()})
            }else panel.addView(actionButton("manageAccount",false){showAccount()})
        }
        if(user!=null && profileAdminAllowed())category("prefAdministration"){panel->
            panel.addView(actionButton("adminConsole",false){if(profileAdminAllowed()&&cloudUser?.uid==user.uid)showNativeAdmin(user.uid)})
        }
        category("prefApp","prefHelp","prefChangelog"){panel->
            panel.addView(text("Limba Auto · "+BuildConfig.VERSION_NAME+" · "+BuildConfig.VERSION_CODE,15f,ink,true))
            panel.addView(text("Vehicle data by VehiclesDB (vehiclesdb.com) · CC BY 4.0",12f,muted))
            panel.addView(btn("Sources & licenses",false){openHttpUrl("https://github.com/raiirajet/Luma/blob/main/docs/VEHICLESDB_ATTRIBUTION.md")})
            panel.addView(space(12));panel.addView(actionButton("helpWebsite",false){openHttpUrl("https://limba-auto.web.app/")})
            panel.addView(actionButton("prefChangelog",false){openHttpUrl("https://github.com/raiirajet/Luma/blob/main/CHANGELOG.md")})
        }
        val viewport=body(main,content);settingsViewport=viewport
        val position=settingsScrollY
        viewport.post { if(settingsViewport===viewport)viewport.scrollTo(0,position) }
        viewport.setOnScrollChangeListener { _,_,y,_,_->if(settingsViewport===viewport)settingsScrollY=y }
        navigation(main)
    }

    private fun renderDiscover() {
        val main = container()
        toolbar(main, t("homeNav"))
        val content = col().apply { pad(this, 16, 12) }
        val personal = dashboardPersonal()
        val real = (if (listingSearchEnabled) searchResults else cloudCars).filter {
            it.optString("status") == "active" && it.optString("category") == "vehicles" &&
                it.optString("id").isNotBlank() && !it.optString("id").startsWith("demo-") &&
                !it.optBoolean("isDemo") && !it.optBoolean("isPreview") && it.optDouble("price").isFinite() && it.optDouble("price") > 0
        }.distinctBy { it.optString("id") }
        val newest = real.filter { it.optLong("createdAt") > 0 }.sortedByDescending { it.optLong("createdAt") }.take(6)
        val hero = col(paper).apply { background = premiumSurface(); pad(this, 18, 16); elevation = px(LimbaDesign.premiumElevation(darkMode)).toFloat() }
        val welcome = row()
        welcome.addView(text(t("homeWelcome"), 24f, ink, true), LinearLayout.LayoutParams(0, -2, 1f))
        if (cloudUser != null) welcome.addView(iconButton(R.drawable.limba_profile, t("accountNav")) { navigate("account") }, lp(48, 48))
        hero.addView(welcome)
        if (personal) cloudUser?.displayName?.trim()?.take(70)?.takeIf { it.isNotBlank() }?.let { hero.addView(text(it, 15f, muted)) }
        val query = input(dashboardQueryDraft ?: keyword, t("searchTerms"))
        query.addTextChangedListener(object : android.text.TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) { dashboardQueryDraft = s?.toString()?.take(100) }
            override fun afterTextChanged(s: android.text.Editable?) {}
        })
        hero.addView(query)
        hero.addView(space(8))
        hero.addView(actionButton("searchNav") {
            keyword = query.text.toString().trim().take(100)
            dashboardQueryDraft = null
            searchScrollY = 0; persistSearchState(); resetSearchPage(); navigate("home")
        })
        content.addView(hero)
        content.addView(space(12))
        fun tile(name: String, glyph: String, action: () -> Unit): View = col().apply {
            gravity = Gravity.CENTER; minimumHeight = px(110); pad(this, 7, 10)
            background = android.graphics.drawable.RippleDrawable(ColorStateList.valueOf(if (darkMode) 0x337ab9ff else 0x22b74410), premiumSurface(22), c(Color.WHITE, 22))
            elevation = px(2).toFloat()
            isClickable = true; isFocusable = true; contentDescription = name; actionRole(this)
            addView(ImageView(this@MainActivity).apply {
                val resource = LimbaExperienceIcons.brandedResource(glyph)
                if (resource != null) setImageResource(resource) else setImageDrawable(LimbaExperienceIcons.drawable(glyph))
                scaleType = ImageView.ScaleType.FIT_CENTER
                importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            }, lp(64, 64))
            addView(text(name, 12f, ink, true).apply { gravity = Gravity.CENTER; importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO })
            setOnClickListener { action() }
        }
        val tiles = mutableListOf<Pair<String, Pair<String, () -> Unit>>>(
            t("openShowroom") to ("showroom" to { navigate("home") }),
            "Limba Drive" to ("drive" to { navigate("swipe") }),
            t("garage") to ("garage" to { navigate("favorites") }),
            t("performance") to ("performance" to { navigate("performance") })
        )
        if (newest.isNotEmpty()) tiles.add("Limba Borderless" to ("borderless" to {
            dialogBuilder(R.drawable.limba_premium_borderless).setTitle(t("borderless")).setItems(newest.map { vehicleDisplayName(it) }.toTypedArray()) { _, index ->
                backend.fetchServerListing(newest[index].optString("id")) { car, _ ->
                    if (!isDestroyed && screen == "discover") {
                        if (car?.optString("status") == "active") showBorderless(car) else toast(t("listingUnavailable"))
                    }
                }
            }.setNegativeButton(t("cancel"), null).show()
        }))
        tiles.chunked(2).forEach { items ->
            val line = row()
            items.forEachIndexed { i, item ->
                line.addView(tile(item.first, item.second.first, item.second.second),
                    LinearLayout.LayoutParams(0, -2, 1f).apply { if (i > 0) marginStart = px(8) })
            }
            if (items.size == 1) line.addView(View(this), LinearLayout.LayoutParams(0, 1, 1f))
            content.addView(line); content.addView(space(8))
        }
        fun cars(title: String, items: List<JSONObject>) {
            if (items.isEmpty()) return
            content.addView(space(14)); content.addView(text(title, 18f, ink, true))
            addVehicleCards(content, items.take(6))
        }
        if (personal) {
            content.addView(btn(t("notifications") + if (unreadNotificationCount > 0) " · $unreadNotificationCount" else "", false) { navigate("notifications") })
            content.addView(btn(t("messages") + if (unreadChatCount > 0) " · $unreadChatCount" else "", false) { navigate("messages") })
            content.addView(brandedButton(btn(t("homeRadar"), false) { navigate("searches") }, "radar"))
            if (cloudSearches.isNotEmpty()) {
                content.addView(space(12)); content.addView(text(t("yourSavedSearch"), 18f, ink, true))
                cloudSearches.take(5).forEach { saved ->
                    content.addView(btn(saved.optString("name").ifBlank { t("yourSavedSearch") }, false) { applySavedSearch(saved) })
                }
                cloudSearches.mapNotNull { it.optJSONObject("filters")?.optString("body") }
                    .filter { it in setOf("suv","sedan","wagon","hatchback","coupe") }.distinct().forEach { category ->
                        content.addView(btn(t(category), false) {
                            body = category; searchScrollY = 0; persistSearchState(); resetSearchPage(); navigate("home")
                        })
                    }
            }
            val byId = real.associateBy { it.optString("id") }
            cars(t("homeRecent"), dashboardRecent.mapNotNull(byId::get))
            val matches = real.filter { car -> cloudSearches.any { saved ->
                val filters = saved.optJSONObject("filters") ?: return@any false
                val fields = listOf("make","body","fuel").filter { filters.optString(it).isNotBlank() }
                val countries = jsonStrings(saved.optJSONArray("countries"))
                fields.isNotEmpty() && fields.all { filters.optString(it).trim().equals(car.optString(it).trim(), true) } &&
                    (countries.isEmpty() || car.optString("country") in countries)
            } }.sortedByDescending { it.optLong("createdAt") }
            cars(t("homeMatches"), matches)
            cars(t("priceDrop"), real.filter { car ->
                car.optString("id") in cloudStars && dashboardNotices.any { notice ->
                    notice.optString("kind") == "priceDrop" && notice.optString("listingId") == car.optString("id") &&
                        notice.optDouble("price") == car.optDouble("price") && notice.optDouble("previousPrice") > car.optDouble("price")
                }
            })
        }
        if(backend.driveEnabled&&cloudUser!=null){val ranked=rankDrive(real).filter{it.reasons.isNotEmpty()&&!it.seen}.take(6);if(ranked.isNotEmpty()){content.addView(text(t("driveSample"),12f,muted));val byId=real.associateBy{it.optString("id")};ranked.forEach{r->byId[r.car.id]?.let{car->content.addView(text(r.reasons.joinToString(" · "){t(it)},12f,muted));addVehicleCards(content,listOf(car))}}}}
        if (newest.isNotEmpty()) content.addView(text(t("homeAvailable"), 12f, muted))
        cars(t("homeNew"), newest)
        if (newest.isEmpty()) {
            content.addView(text(t(if (searchLoading || !listingsLoaded) "loading" else if (searchFailure) "searchLoadError" else "emptyCars"), 14f, muted))
            content.addView(btn(t("searchNav"), false) { navigate("home") })
        }
        val viewport = body(main, content)
        dashboardViewport = viewport
        val target = dashboardScrollY
        viewport.post { if (dashboardViewport === viewport) viewport.scrollTo(0, target) }
        viewport.setOnScrollChangeListener { _, _, y, _, _ -> if (dashboardViewport === viewport) dashboardScrollY = y }
        navigation(main)
    }

    private var aiDialog: AlertDialog? = null
    private fun showLimbaAi(listingId:String? = null) {
        val owner=cloudUser?.uid ?: return
        if(!backend.aiEnabled||cloudUser?.isEmailVerified!=true){toast(t("featureUnavailable"));return}
        val panel=col().apply{pad(this,16,12)}
        panel.addView(text(t("aiBounded"),13f,muted))
        val source=activePreviewCar?.takeIf{it.optString("id")==listingId&&it.optString("uid")==owner}?.optString("description")?.trim().orEmpty()
        val canEdit=backend.aiTextEnabled&&listingId!=null&&source.length in 15..1500
        val modes=listOf("search" to "aiSearch","facts" to "aiFacts","equipment" to "aiEquipment","compare" to "aiEngineCompare","glossary" to "aiGlossary","draft" to "aiDraft","inspection" to "aiInspection","decision" to "aiDecision")+(if(canEdit)listOf("translate" to "aiTranslate","improve" to "aiImprove")else emptyList())
        val mode=Spinner(this).apply{adapter=ArrayAdapter(this@MainActivity,android.R.layout.simple_spinner_dropdown_item,modes.map{t(it.second)});setSelection(if(listingId==null)0 else 1)}
        panel.addView(mode)
        val prompt=editField(panel,t("aiPrompt"),"","").apply{filters=arrayOf(android.text.InputFilter.LengthFilter(400))}
        val languages=releaseMessages.keys().asSequence().toList()
        panel.addView(label(t("aiLanguage")))
        val language=Spinner(this).apply{adapter=ArrayAdapter(this@MainActivity,android.R.layout.simple_spinner_dropdown_item,languages);setSelection(languages.indexOf(locale).coerceAtLeast(0))}
        panel.addView(language)
        val consent=CheckBox(this).apply{text=t("aiConsent");visibility=if(backend.aiModelEnabled)View.VISIBLE else View.GONE;setTextColor(ink)}
        panel.addView(consent)
        val sourceBox=col().apply{visibility=View.GONE;addView(label(t("vehicleDescription")));addView(text(source,13f,ink).apply{setTextIsSelectable(true)})}
        val textConsent=CheckBox(this).apply{text=t("aiTextConsent");setTextColor(ink)}
        sourceBox.addView(textConsent);panel.addView(sourceBox)
        mode.onItemSelectedListener=object:AdapterView.OnItemSelectedListener{
            override fun onNothingSelected(parent:AdapterView<*>?){}
            override fun onItemSelected(parent:AdapterView<*>?,view:View?,position:Int,id:Long){val editing=modes[position].first in listOf("translate","improve");sourceBox.visibility=if(editing)View.VISIBLE else View.GONE;textConsent.isChecked=false;consent.isChecked=false;consent.isEnabled=modes[position].first=="search";prompt.isEnabled=modes[position].first in listOf("search","facts");prompt.setText("");prompt.hint=if(modes[position].first=="facts")t("aiQuestion")else t("aiPrompt")}
        }
        val result=col();lateinit var dialog:AlertDialog
        lateinit var submit:TextView
        fun current()=dialog.isShowing&&!isDestroyed&&cloudUser?.uid==owner&&backend.aiEnabled
        submit=actionButton("aiReview"){
            if(current()){
                val selected=modes[mode.selectedItemPosition].first
                val lang=languages[language.selectedItemPosition]
                fun translated(key:String):String=releaseMessages.optJSONObject(lang)?.optString(key)?.takeIf{it.isNotBlank()}?:messages.optJSONObject(lang)?.optString(key)?.takeIf{it.isNotBlank()}?:t(key)
                val compareIds=if(selected=="compare")comparisonIds(quickCompareIds.toList())else emptyList()
                if(selected=="compare"&&compareIds.size<2){toast(t("aiPickCompare"))}
                else if(selected in listOf("draft","facts","equipment")&&listingId==null){toast(t("aiChooseListing"))}
                else if(selected in listOf("translate","improve")){
                    if(!canEdit||listingId==null||!textConsent.isChecked||!backend.aiTextEnabled){toast(t("aiTextConsent"))}
                    else{
                        submit.isEnabled=false;mode.isEnabled=false;language.isEnabled=false;textConsent.isEnabled=false;result.removeAllViews();result.addView(label(t("loading")))
                        backend.runLimbaAiText(selected,listingId,source,lang){data->
                            if(!current())return@runLimbaAiText
                            submit.isEnabled=true;mode.isEnabled=true;language.isEnabled=true;textConsent.isEnabled=true;textConsent.isChecked=false;result.removeAllViews()
                            val draft=data?.optString("draft").orEmpty()
                            if(!backend.aiTextEnabled||data?.optString("source")!="owner-listing-text"||data.optString("mode")!=selected||data.optString("locale")!=lang||!data.optBoolean("reviewRequired")||draft.length !in 15..2500){result.addView(label(t("featureUnavailable")));return@runLimbaAiText}
                            result.addView(text(translated("aiTextReview"),13f,muted));result.addView(text(draft,14f,ink).apply{setTextIsSelectable(true)})
                        }
                    }
                }
                else {
                    submit.isEnabled=false;result.removeAllViews();result.addView(label(t("loading")))
                    mode.isEnabled=false;language.isEnabled=false;consent.isEnabled=false
                    backend.runLimbaAi(selected,if(selected in listOf("search","facts"))prompt.text.toString() else "",listingId,selected=="search"&&consent.isChecked&&backend.aiModelEnabled,compareIds){data->
                        if(!current())return@runLimbaAi
                        submit.isEnabled=true;mode.isEnabled=true;language.isEnabled=true;consent.isEnabled=true;result.removeAllViews()
                        fun line(value:String){result.addView(text(value,14f,ink).apply{setTextIsSelectable(true)})}
                        val checks=setOf("aiCheckService","aiCheckDrive","aiCheckEngine","aiCheckCosts","aiGlossaryPower","aiGlossaryBattery","aiGlossaryConsumption","aiGlossaryAWD")
                        val items=data?.optJSONArray("items")
                        val advice=data?.optJSONArray("advice")
                        if(data==null||data.optString("source")!="limba-listings"||data.optString("mode")!=selected||items==null||items.length()>12||advice==null||(0 until advice.length()).any{advice.optString(it) !in checks}){line(t("featureUnavailable"));return@runLimbaAi}
                        line(translated(if(selected=="glossary")"aiGlossarySource" else "aiSource"))
                        if(selected=="search"){
                            line(translated("aiPartial"));line(translated("aiSample"))
                            val filters=data.optJSONObject("filters")?:JSONObject()
                            val allowed=setOf("body","fuel","transmission","make","priceFrom","priceTo","mileageFrom","mileageTo","equipmentTerm","consumptionTo","electricConsumptionTo","batteryCapacityFrom","powerFrom","powerTo","capacityFrom","capacityTo")
                            if(filters.keys().asSequence().any{it !in allowed||filters.opt(it) !is String}){line(t("featureUnavailable"));return@runLimbaAi}
                            for(key in filters.keys())line(translated(key)+": "+filters.optString(key))
                            if(filters.length()>0)result.addView(btn(translated("aiApply"),false){if(current()){useSearchFilters(filters);persistSearchState();dialog.dismiss();navigate("home")}})
                            if(items.length()==0)line(translated("aiNoResults"))
                            for(i in 0 until items.length()){
                                val item=items.optJSONObject(i)?:continue
                                val id=item.optString("id")
                                if(!id.matches(Regex("[A-Za-z0-9_-]{1,128}")))continue
                                val fact=item.optJSONObject("facts")?:continue
                                result.addView(btn(fact.optString("make")+" "+fact.optString("model")+" · "+(if(fact.optInt("price")>0)euro(fact.optInt("price"))else t("noInfo")),false){
                                    backend.fetchServerListing(id){car,_->if(current()&&car?.optString("status")=="active"){dialog.dismiss();activePreviewCar=car;openDetails(screen)}}
                                })
                            }
                        }else if(selected=="compare"){
                            if(items.length()!=compareIds.size||(0 until items.length()).any{items.optJSONObject(it)?.optString("id")!=compareIds[it]}){line(t("featureUnavailable"));return@runLimbaAi}
                            for(i in 0 until items.length()){
                                val facts=items.optJSONObject(i)?.optJSONObject("facts")?:continue
                                result.addView(text(facts.optString("make")+" "+facts.optString("model"),17f,ink,true))
                                for(key in listOf("engineName","engineCapacity","power","fuel","transmission","equipmentText","consumptionL100km","electricConsumptionKwh100km","electricRangeKm","batteryCapacityKwh")){val raw=facts.opt(key);val value=if(raw is String||raw is Number){if(key in listOf("fuel","transmission"))translated(raw.toString())else raw.toString()}else t("noInfo");line(translated(key)+": "+value)}
                            }
                            for(i in 0 until advice.length())line(translated(advice.optString(i)))
                        }else{
                            val facts=data.optJSONObject("facts")?:JSONObject()
                            val keys=listOf("make","model","engineName","equipmentText","fuel","transmission","body","condition","accidentStatus","warrantyStatus","price","year","mileage","power","engineCapacity","consumptionL100km","electricConsumptionKwh100km","batteryCapacityKwh","electricRangeKm")
                            val lines=mutableListOf<String>()
                            for(key in keys){
                                val raw=facts.opt(key)
                                if(raw !is String&&raw !is Number)continue
                                val display=when(key){"price"->euro(facts.optInt(key));"fuel","transmission","body","condition"->translated(raw.toString());"warrantyStatus","accidentStatus"->translated(when(raw){"yes"->"officialYes";"no"->"officialNo";else->"officialUnknown"});else->raw.toString()}
                                lines.add(translated(when(key){"year"->"firstReg";"warrantyStatus"->"compareWarranty";else->key})+": "+display)
                            }
                            if(lines.isNotEmpty())line(lines.joinToString("\n")) else if(selected=="facts")line(translated("aiNoFact"))
                            if(selected=="draft")line(translated("aiDraftReview"))
                            for(i in 0 until advice.length())line(translated(advice.optString(i)))
                        }
                    }
                }
            }
        }
        panel.addView(submit);panel.addView(result)
        aiDialog?.dismiss();dialog=dialogBuilder(R.drawable.limba_premium_ai_assistant).setTitle("Limba AI · "+t("aiTitle")).setView(ScrollView(this).apply{addView(panel)}).setPositiveButton(t("cancel"),null).show()
        aiDialog=dialog
        dialog.setOnDismissListener{if(aiDialog===dialog)aiDialog=null}
    }

    private fun renderAccount() {
        val main=container();toolbar(main,t("accountNav"))
        val content=col().apply {pad(this,16,16)}
        content.addView(text(t("profileDashboard"),24f,ink,true));content.addView(space(12))
        val user=cloudUser
        val local=BuildConfig.DEBUG&&!backend.ready&&previewUser.isNotBlank()
        val hero=col(paper).apply {background=premiumSurface();pad(this,18,16)}
        val identity=row().apply{gravity=Gravity.CENTER_VERTICAL}
        identity.addView(drawableIcon(R.drawable.limba_profile,ink,64),lp(64,64))
        identity.addView(spaceHorizontal(12))
        val details=col()
        val name=user?.displayName?.trim()?.takeIf{it.isNotBlank()}?:user?.email?:if(local)previewUser else t("profileGuest")
        details.addView(text(name,20f,ink,true))
        if(user!=null){
            if(name!=user.email&&!user.email.isNullOrBlank())details.addView(text(user.email.orEmpty(),14f,muted))
            details.addView(text(t(if(user.isEmailVerified)"verifiedBadge" else "notVerified"),13f,muted))
            details.addView(text(dealerStatusLabel(),13f,muted))
        }else if(local)details.addView(text(t("previewNotSynced"),13f,muted))
        identity.addView(details,LinearLayout.LayoutParams(0,-2,1f));hero.addView(identity)
        hero.addView(space(10));hero.addView(actionButton(if(user==null&&!local)"accountLogin" else "manageAccount"){showAccount()})
        content.addView(hero);content.addView(space(12))
        if(user!=null||local)content.addView(text(t("profileLoaded"),12f,muted))
        fun group(title:String,items:List<Pair<String,()->Unit>>) {
            val panel=col(paper).apply {background=premiumSurface(18);pad(this,12,10)}
            panel.addView(text(title,14f,muted,true));panel.addView(space(6))
            items.forEachIndexed { index,(key,action) ->
                if(index>0)panel.addView(space(6))
                val tile=btn(t(key),false,action).apply {
                    minimumHeight=px(56);gravity=Gravity.CENTER_VERTICAL or Gravity.START
                }
                actionIcon(tile, key)
                if(key in setOf("myAds","favoritesNav","yourSavedSearch","messages","notifications"))profileCounters[key]=tile
                panel.addView(tile,lp(-1,-2))
            }
            content.addView(panel);content.addView(space(12))
        }
        group(t("myAds"),listOf(
            "myAds" to {navigate("mine")},"favoritesNav" to {navigate("favorites")},
            "yourSavedSearch" to {navigate("searches")}
        ))
        group("Limba Connect",listOf(
            "messages" to {if(requireOnlineAccount()!=null)navigate("messages")},
            "notifications" to {if(requireOnlineAccount()!=null)navigate("notifications")}
        ))
        refreshProfileCounters()
        val experiences=col(paper).apply{background=premiumSurface(18);pad(this,12,10)}
        experiences.addView(text("Limba",14f,muted,true));experiences.addView(space(6))
        experiences.addView(brandedButton(btn("Limba Drive",false){navigate("swipe")}.apply{gravity=Gravity.CENTER_VERTICAL or Gravity.START}, "drive"))
        experiences.addView(space(6));experiences.addView(brandedButton(btn(t("performance"),false){navigate("performance")}.apply{gravity=Gravity.CENTER_VERTICAL or Gravity.START}, "performance"))
        if(user?.isEmailVerified==true&&backend.aiEnabled){
            experiences.addView(space(6));experiences.addView(brandedButton(btn("Limba AI · "+t("aiTitle"),false){showLimbaAi()}.apply{gravity=Gravity.CENTER_VERTICAL or Gravity.START}, "ai_assistant"))
        }
        content.addView(experiences);content.addView(space(12))
        content.addView(actionButton("settings",false){navigate("settings")}.apply{gravity=Gravity.CENTER_VERTICAL or Gravity.START;minimumHeight=px(56)})
        body(main,content);navigation(main)
    }

    private fun updateBarAppearance() {
        root.setBackgroundColor(mist)
        window.statusBarColor = mist
        window.navigationBarColor = mist
        @Suppress("DEPRECATION")
        val flags = window.decorView.systemUiVisibility
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = if (darkMode)
            flags and (View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR).inv()
        else flags or View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        if (Build.VERSION.SDK_INT >= 30) {
            val mask = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
            window.insetsController?.setSystemBarsAppearance(if (darkMode) 0 else mask, mask)
        }
    }

    private fun driveCar(car:JSONObject)=DriveCar(car.optString("id"),car.optString("make"),car.optString("model"),car.optString("body"),car.optString("fuel"),car.optString("country"),car.optString("status")=="active"&&car.optString("category")=="vehicles"&&!car.optBoolean("isDemo")&&!car.optBoolean("isPreview"))
    private fun readDrivePrefs(uid:String?=cloudUser?.uid):DrivePrefs{
        if(uid==null)return DrivePrefs()
        return runCatching{
            val raw=JSONObject(prefs.getString("drivePreferences:$uid","{}")?:"{}")
            val a=raw.optJSONArray("history")?:JSONArray()
            val rows=(0 until minOf(a.length(),100)).mapNotNull{i->a.optJSONObject(i)?.let{DriveEvent(it.optString("id"),it.optString("kind"),it.optLong("at",-1))}}
            normalizeDrivePrefs(DrivePrefs(raw.optBoolean("favorites"),raw.optBoolean("searches"),raw.optBoolean("swipes"),rows),System.currentTimeMillis())
        }.getOrDefault(DrivePrefs())
    }
    private fun drivePrefsJson(p:DrivePrefs)=JSONObject().put("favorites",p.favorites).put("searches",p.searches).put("swipes",p.swipes).put("history",JSONArray().apply{p.history.forEach{put(JSONObject().put("id",it.id).put("kind",it.kind).put("at",it.at))}})
    private fun writeDrivePrefs(uid:String,p:DrivePrefs):Boolean{
        if(cloudUser?.uid!=uid)return false
        return prefs.edit().putString("drivePreferences:$uid",drivePrefsJson(normalizeDrivePrefs(p,System.currentTimeMillis())).toString()).commit()
    }
    private fun currentDrivePrefs()=if(backend.driveEnabled)readDrivePrefs()else DrivePrefs()
    private fun resetDriveSession(){driveOrder=emptyList();driveUndo.clear();driveCurrentId=null;driveContext="";swipeIndex=0;advanceSwipeAfterPage=false}
    private fun recordDrive(car:JSONObject?,kind:String){
        val uid=cloudUser?.uid?:return
        if(!backend.driveEnabled||car==null)return
        val p=readDrivePrefs(uid)
        if(p.swipes)writeDrivePrefs(uid,driveRecord(p,driveCar(car),kind,System.currentTimeMillis()))
    }
    private fun rankDrive(cars:List<JSONObject>):List<DriveRank>{
        val search=cloudSearches.mapNotNull{s->s.optJSONObject("filters")?.let{DriveSearch(it.optString("make"),it.optString("body"),it.optString("fuel"),jsonStrings(s.optJSONArray("countries")).toSet(),model=it.optString("model"))}}
        return driveRank(cars.map(::driveCar),currentDrivePrefs(),cloudStars,search,(favoriteCars.values+cars).map(::driveCar),System.currentTimeMillis())
    }
    private fun showDriveSettings(){
        val uid=cloudUser?.uid?:return
        if(!backend.driveEnabled)return
        val content=col().apply{pad(this,16,12)}
        content.addView(text(t("driveConsent"),14f,ink,true))
        content.addView(text(t("driveHistory"),13f,muted));content.addView(text(t("driveNoPaid"),13f,muted))
        val p=readDrivePrefs(uid)
        val checks=listOf(CheckBox(this).apply{text=t("driveFavorites");isChecked=p.favorites},CheckBox(this).apply{text=t("driveSearches");isChecked=p.searches},CheckBox(this).apply{text=t("driveSwipes");isChecked=p.swipes})
        var updating=false
        checks.forEach{box->box.setTextColor(ink);content.addView(box);box.setOnCheckedChangeListener{_,_->if(!updating&&cloudUser?.uid==uid&&backend.driveEnabled){
            val next=readDrivePrefs(uid).copy(favorites=checks[0].isChecked,searches=checks[1].isChecked,swipes=checks[2].isChecked)
            if(!writeDrivePrefs(uid,next)){toast(t("featureUnavailable"));updating=true;val old=readDrivePrefs(uid);checks[0].isChecked=old.favorites;checks[1].isChecked=old.searches;checks[2].isChecked=old.swipes;updating=false}
            resetDriveSession();render()
        }}}
        content.addView(actionButton("driveReset",false){if(cloudUser?.uid==uid&&backend.driveEnabled){
            if(writeDrivePrefs(uid,DrivePrefs())){updating=true;checks.forEach{it.isChecked=false};updating=false;resetDriveSession();render();toast(t("driveResetDone"))}else toast(t("featureUnavailable"))
        }})
        driveSettingsDialog?.dismiss();val dialog=dialogBuilder(R.drawable.limba_premium_drive).setTitle(t("driveSettings")).setView(ScrollView(this).apply{addView(content)}).setPositiveButton(android.R.string.ok,null).show();driveSettingsDialog=dialog;dialog.setOnDismissListener{if(driveSettingsDialog===dialog)driveSettingsDialog=null}
    }
    private fun moveDrive(all:List<JSONObject?>,target:Int,kind:String){
        if(target !in all.indices||target==swipeIndex)return
        if(backend.driveEnabled){all.getOrNull(swipeIndex)?.let{driveUndo.add(it.optString("id") to currentDrivePrefs().history);if(driveUndo.size>20)driveUndo.removeAt(0);recordDrive(it,kind)}}
        driveCurrentId=all[target]?.optString("id");swipeIndex=target;renderSwipe()
    }
    private fun undoDrive(){
        if(!backend.driveEnabled)return
        val all=swipeCandidates()
        while(driveUndo.isNotEmpty()){
            val last=driveUndo.removeAt(driveUndo.lastIndex);val index=all.indexOfFirst{it?.optString("id")==last.first}
            if(index<0)continue
            val uid=cloudUser?.uid;val p=currentDrivePrefs()
            if(uid!=null&&p.swipes)writeDrivePrefs(uid,p.copy(history=listOfNotNull(last.second.firstOrNull{it.id==last.first})+p.history.filter{it.id!=last.first}))
            advanceSwipeAfterPage=false;driveCurrentId=last.first;swipeIndex=index;renderSwipe();return
        }
        renderSwipe()
    }
    private fun similarDrive(all:List<JSONObject?>,current:JSONObject?){
        val target=if(backend.driveEnabled&&current!=null)all.indices.filter{it!=swipeIndex&&all[it]!=null&&driveSimilarity(driveCar(current),driveCar(all[it]!!))>=3}.sortedWith(compareBy<Int>{driveRows[all[it]?.optString("id")]?.seen==true}.thenByDescending{driveSimilarity(driveCar(current),driveCar(all[it]!!))}).firstOrNull()
            else all.indices.firstOrNull{it!=swipeIndex&&all[it]?.optString("make")== (current?.optString("make")?:"Nissan")}
        if(target!=null){if(backend.driveEnabled)toast(t("driveSimilarReason"));moveDrive(all,target,"interest")}else toast(t("noSimilar"))
    }
    private fun swipeCandidates(): List<JSONObject?> {
        if(backend.driveEnabled&&previewUser.isBlank()){
            val pool=visibleCloudCars();val p=currentDrivePrefs();val context=listOf(cloudUser?.uid,searchKey,p.favorites,p.searches,p.swipes).joinToString("|")
            if(context!=driveContext){resetDriveSession();driveContext=context}
            val ranked=rankDrive(pool);driveRows=ranked.associateBy{it.car.id};driveOrder=driveDeck(driveOrder,ranked.map{it.car.id})
            val byId=pool.associateBy{it.optString("id")};return driveOrder.mapNotNull(byId::get)
        }
        driveRows=emptyMap()
        val cars=(visibleCloudCars() + previewCars.filter { matchesPreview(it) })
            .map { it as JSONObject? }.toMutableList()
        if (listingAvailable()) cars.add(null) // null identifies the built-in Nissan GT-R sample
        return cars
    }
    private fun nextSwipeVehicle() {
        val all=swipeCandidates()
        if (swipeIndex + 1 < all.size) { moveDrive(all,swipeIndex+1,"skip") }
        else if (searchLoading) toast(t("loading"))
        else if (searchFailure) { resetSearchPage(); refreshServerSearch(true) }
        else if (searchCursor != null) { advanceSwipeAfterPage = true; refreshServerSearch(true, searchCursor) }
        else toast(t("onlyCar"))
    }
    private fun renderSwipe() {
        screenRegistration?.remove()
        screenRegistration = null
        root.removeAllViews();root.setBackgroundColor(navy)
        val all=swipeCandidates()
        if (all.isEmpty()) {
            val empty=col().apply {gravity=Gravity.CENTER;setPadding(px(20),px(20),px(20),px(20))}
            empty.addView(text(if (searchLoading || !listingsLoaded) t("loading") else if (searchFailure) t("retrySearch") else if (searchCursor != null) t("loadMoreResults") else t("emptyCars"),20f,onAccent,true))
            if (!searchLoading && (searchFailure || searchCursor != null)) empty.addView(btn(t(if (searchFailure) "retrySearch" else "loadMoreResults"), false) { nextSwipeVehicle() })
            empty.addView(space(20));empty.addView(btn(t("backToMarket"),true){navigate("home")})
            root.addView(empty,fp())
            return
        }
        if(backend.driveEnabled&&driveCurrentId!=null){val index=all.indexOfFirst{it?.optString("id")==driveCurrentId};if(index>=0)swipeIndex=index else {driveCurrentId=null;swipeIndex=0}}
        swipeIndex=swipeIndex.coerceIn(0,all.size-1)
        val current=all[swipeIndex];driveCurrentId=current?.optString("id")
        val photos = current?.let { listingPhotos(it).map { photo -> photo.second }.distinct().take(6) }.orEmpty()
        val currentId = current?.optString("id")
        if (drivePhotoId != currentId) { drivePhotoId = currentId; drivePhotoIndex = 0 }
        drivePhotoIndex = drivePhotoIndex.coerceIn(0, maxOf(0, photos.size-1))
        val full=FrameLayout(this)
        root.addView(full,fp())
        val placeholder=if(current==null) image() else FrameLayout(this).apply {
            setBackgroundColor(navy)
            if(photos.isNotEmpty()) {
                val photo=ImageView(this@MainActivity).apply { scaleType=ImageView.ScaleType.CENTER_CROP }
                addView(photo,fp())
                loadListingPhoto(photos[drivePhotoIndex], photo)
            } else addView(drawableIcon(R.drawable.limba_car,paper,170),fp(170,170,Gravity.CENTER))
        }
        full.addView(placeholder,fp())
        fun details() {
            if (current == null) { activePreviewCar = null; openDetails("swipe") }
            else openCard(current)
        }
        placeholder.setOnTouchListener(object:View.OnTouchListener {
            var x=0f;var y=0f
            override fun onTouch(v:View,event:MotionEvent):Boolean {
                when(event.actionMasked){
                    MotionEvent.ACTION_DOWN->{x=event.x;y=event.y;return true}
                    MotionEvent.ACTION_UP->{
                        val dx=event.x-x;val dy=event.y-y
                        if(kotlin.math.max(kotlin.math.abs(dx),kotlin.math.abs(dy))<px(52)){details();return true}
                        if(kotlin.math.abs(dx)>kotlin.math.abs(dy)) {
                            if(dx<0){nextSwipeVehicle()}else details()
                        }else{
                            if(dy<0)details() else {
                                similarDrive(all,current)
                            }
                        }
                        return true
                    }
                    MotionEvent.ACTION_CANCEL->return true
                }
                return true
            }
        })
        full.addView(View(this).apply {background=gradient();isClickable=false},fp())
        val top=row().apply {setPadding(px(16),px(12),px(16),0)}
        top.addView(iconButton(R.drawable.limba_info,t("learnSwipeAgain"),paper,0x99213449.toInt()) {
            showSwipeTutorial()
        },lp(48,48))
        if (photos.isNotEmpty()) {
            if (photos.size > 1) top.addView(iconButton(R.drawable.ic_arrow_left,t("prevPhoto")) {
                drivePhotoIndex = (drivePhotoIndex + photos.size-1) % photos.size; renderSwipe()
            },lp(48,48))
            top.addView(text("${drivePhotoIndex+1}/${photos.size}",12f,Color.WHITE,true).apply { gravity=Gravity.CENTER; background=c(0xee17263e.toInt(),12) }, LinearLayout.LayoutParams(0,px(48),1f))
            if (photos.size > 1) top.addView(iconButton(R.drawable.ic_arrow_right,t("nextPhoto")) {
                drivePhotoIndex = (drivePhotoIndex+1) % photos.size; renderSwipe()
            },lp(48,48))
        } else top.addView(View(this),LinearLayout.LayoutParams(0,1,1f))
        top.addView(iconButton(R.drawable.limba_home,t("backToMarket"),paper,0x99213449.toInt()) {
            navigate("home")
        },lp(48,48))
        full.addView(top,fp(-1,-2,Gravity.TOP))
        val overlay=col().apply {setPadding(px(19),px(14),px(19),px(24)); background = premiumSurface(); elevation = px(6).toFloat() }
        val live=current!=null && current.optString("id") !in previewCars.map{it.optString("id")}
        overlay.addView(text((if(live)t("carsNav")else t("previewOnly")).uppercase()+"  ·  "+(swipeIndex+1)+"/"+all.size,11f,orange,true))
        overlay.addView(space(7))
        val title=if(current==null)"Nissan GT-R R35 Black Edition"else vehicleDisplayName(current)
        overlay.addView(text(title,27f,ink,true));overlay.addView(space(5))
        overlay.addView(text(euro(current?.optInt("price")?:68900),26f,orange,true));overlay.addView(space(5))
        val info=if(current==null)"2013 · 49.500 km · 550 PS · 🇭🇷 Zagreb"
           else current.optString("year")+" · "+number(current.optInt("mileage"))+" km · "+current.optString("power")+" PS · "+current.optString("city")
        overlay.addView(text(info,13f,muted));overlay.addView(space(16))
        val liked=if(current==null)starred else if(live)current.optString("id") in cloudStars else current.optString("id") in previewStars
        val buttons=row().apply { gravity=Gravity.CENTER }
        val next=btn("✕",false) {
            nextSwipeVehicle()
        }.apply { background=c(0xff833a49.toInt(),29);setTextColor(paper);textSize=23f;contentDescription=t("swipeNext") }
        buttons.addView(next,lp(52,52));buttons.addView(spaceHorizontal(9))
        val favorite=iconButton(R.drawable.limba_favorites,t("saveFavourites"),paper,0xffa54d77.toInt()){
            if(current==null)setFavorite(!starred)else {
                val id=current.optString("id")
                if(live){
                    if(cloudUser==null)showAccount()
                    else backend.toggleFavorite(id,id !in cloudStars){err->if(err!=null)toast(err)}
                }else{
                    if(id in previewStars)previewStars.remove(id)else previewStars.add(id)
                    prefs.edit().putStringSet("previewStars",previewStars.toSet()).apply()
                }
            }
            renderSwipe()
        }.apply { background=c(if(liked)0xffba5a81.toInt() else 0xffa54d77.toInt(),29) }
        buttons.addView(favorite,lp(52,52));buttons.addView(spaceHorizontal(9))
        buttons.addView(iconButton(R.drawable.limba_info,t("swipeDetails"),paper,0xff255977.toInt()){
            details()
        }.apply {background=c(0xff255977.toInt(),29)},lp(52,52));buttons.addView(spaceHorizontal(9))
        buttons.addView(btn("⚡",false) {
            similarDrive(all,current)
        }.apply {background=c(0xffa16d21.toInt(),29);setTextColor(paper);textSize=22f;contentDescription=t("swipeSimilar")},lp(52,52))
        overlay.addView(buttons)
        if(backend.driveEnabled){
            val rec=current?.optString("id")?.let{driveRows[it]};if(rec!=null)overlay.addView(text((if(rec.seen)t("driveSeen")+" · " else "")+(if(rec.reasons.isEmpty())t("driveReasonNeutral")else rec.reasons.joinToString(" · "){t(it)}),12f,muted))
            val controls=row();controls.addView(actionButton("driveUndo",false){undoDrive()}.apply{isEnabled=driveUndo.isNotEmpty()},LinearLayout.LayoutParams(0,-2,1f));if(cloudUser!=null)controls.addView(actionButton("driveSettings",false){showDriveSettings()},LinearLayout.LayoutParams(0,-2,1f));overlay.addView(controls)
        }
        if (current != null && live && current.optString("status") == "active" && backend.ready)
            overlay.addView(btn(t("compare"), false) { quickCompare(current) }.apply { isSelected = current.optString("id") in quickCompareIds; if (isSelected) background = c(selectedSurface, 16, orange) })
        full.addView(overlay,fp(-1,-2,Gravity.BOTTOM).apply { setMargins(px(12), 0, px(12), px(12)) })
        if(!swipeSeen)root.post {if(screen=="swipe"&&!swipeSeen)showSwipeTutorial()}
    }

    private fun showSwipeTutorial() {
        if (screen != "swipe" || swipeGuideView?.parent != null) return
        val mask = FrameLayout(this).apply {
            setBackgroundColor(0x99051c2c.toInt())
            isClickable = true
        }
        swipeGuideView = mask
        val tutorial = col(paper).apply {
            setPadding(px(17),px(18),px(17),px(16))
            background=c(paper,20)
            elevation=px(14).toFloat()
        }
        tutorial.addView(text("LIMBA DRIVE",12f,orange,true))
        tutorial.addView(space(5))
        tutorial.addView(text(t("swipeTeach"),19f,ink,true))
        tutorial.addView(space(9))
        val hints=listOf(
            Triple(R.drawable.ic_arrow_left,"swipeNext","swipeNextSub"),
            Triple(R.drawable.ic_arrow_right,"swipeOpen","swipeOpenSub"),
            Triple(R.drawable.ic_arrow_up,"swipeDetails","swipeDetailsSub"),
            Triple(R.drawable.ic_arrow_down,"swipeSimilar","swipeSimilarSub")
        )
        hints.forEachIndexed { index,(drawable,title,subtitle) ->
            val line=row().apply {setPadding(px(8),px(5),px(8),px(5));background=c(paper,10)}
            line.addView(drawableIcon(drawable,orange,28),lp(28,28))
            line.addView(spaceHorizontal(12))
            line.addView(text(t(title)+" · "+t(subtitle),12f,ink,true))
            tutorial.addView(line,lp(-1,50));tutorial.addView(space(5))
            android.animation.ObjectAnimator.ofFloat(line,"translationY",0f,-px(7).toFloat(),0f).apply {
                duration=900;startDelay=index*140L;start()
            }
        }
        fun closeGuide() {
            swipeSeen=true
            prefs.edit().putBoolean("swipeSeen",true).apply()
            root.removeView(mask)
            swipeGuideView=null
        }
        tutorial.addView(space(4))
        tutorial.addView(btn(t("swipeStart"),true){closeGuide()})
        tutorial.addView(space(6))
        tutorial.addView(actionButton("backToCar",false){closeGuide()})
        val pos=fp(-1,-2,Gravity.CENTER).apply {setMargins(px(14),px(8),px(14),px(8))}
        mask.addView(tutorial,pos)
        mask.setOnClickListener { closeGuide() }
        root.addView(mask,fp())
    }

    private fun syncDetailActions() {
        val car = activePreviewCar ?: return
        val id = car.optString("id")
        val live = previewCars.none { it.optString("id") == id }
        detailFavoriteControl?.apply {
            isSelected = if (live) id in cloudStars else id in previewStars
            background = c(if (isSelected) selectedSurface else paper, 16, if (isSelected) orange else border)
            contentDescription = t("saveFavourites")
        }
        detailCompareControl?.apply {
            isSelected = id in quickCompareIds
            background = c(if (isSelected) selectedSurface else paper, 16, if (isSelected) orange else border)
        }
    }

    private fun renderPreviewDetails() {
        val car = activePreviewCar ?: return
        val id = car.optString("id")
        val main = container()
        toolbar(main, t("vehicleProfile"), { activePreviewCar=null; goBack() })
        val content = col().apply { pad(this, 16, 12) }
        val live = previewCars.none { it.optString("id") == id }
        val active = car.optString("status") == "active"
        val owner = cloudUser?.uid != null && cloudUser?.uid == car.optString("uid")
        val capabilities = detailActionEligibility(active, live, owner, backend.ready, car.optString("uid").isNotBlank() && !id.startsWith("demo-"))
        val publicLive = capabilities.share
        fun value(key: String) = (car.opt(key) as? String)?.trim().orEmpty()
        fun numeric(key: String, min: Double, max: Double = Double.MAX_VALUE): Double? =
            knownDetailNumber(car.opt(key),min,max)
        fun choice(key: String, options: Set<String>) = value(key).takeIf { it in options }?.let(::t).orEmpty()
        fun section(title: String): LinearLayout = col(paper).apply {
            background = premiumSurface(22); pad(this, 14, 14)
            addView(text(title, 20f, ink, true).apply { if (android.os.Build.VERSION.SDK_INT >= 28) isAccessibilityHeading = true })
            addView(space(9))
        }
        fun addSection(panel: LinearLayout) { content.addView(space(12)); content.addView(panel, lp(-1,-2)) }
        fun facts(panel: LinearLayout, entries: List<Pair<String,String>>) {
            val rows = entries.filter { it.second.isNotBlank() }
            if (rows.isEmpty()) { panel.addView(text(t("noInfo"),14f,muted)); return }
            val columns = if (resources.configuration.screenWidthDp >= 360 && resources.configuration.fontScale <= 1.25f) 2 else 1
            rows.chunked(columns).forEach { group ->
                val line = row().apply { gravity = Gravity.TOP }
                group.forEachIndexed { i, (label, value) ->
                    if (i > 0) line.addView(spaceHorizontal(8))
                    val tile = col().apply { background=c(mist,12,border); pad(this,10,10)
                        addView(text(label,12f,muted)); addView(text(value,15f,ink,true)) }
                    line.addView(tile,LinearLayout.LayoutParams(0,-2,1f))
                }
                if(group.size<columns) {line.addView(spaceHorizontal(8));line.addView(View(this),LinearLayout.LayoutParams(0,1,1f))}
                panel.addView(line);panel.addView(space(7))
            }
        }
        fun integer(key: String, min: Double, max: Double, unit: String = "") =
            numeric(key,min,max)?.let { (if(key=="year") it.toInt().toString() else number(it.toInt()))+unit }.orEmpty()
        val seller = choice("sellerType",setOf("dealer","privateSeller")).ifBlank { t("noInfo") }
        val country = value("country")
        val location = listOf(value("city"), country.takeIf{it.isNotBlank()}?.let(::countryName).orEmpty()).filter{it.isNotBlank()}.joinToString(" · ")
        val countryFlag = countries.firstOrNull{it.first==country}?.second.orEmpty()
        val overview = section(t("detailOverview"))
        overview.addView(text(vehicleDisplayName(car),25f,ink,true))
        overview.addView(text(numeric("price",1.0,999999999.0)?.let { euro(it.toInt()) } ?: t("noInfo"),28f,orange,true))
        overview.addView(text(listOf("$countryFlag $location".trim(),seller).filter{it.isNotBlank()}.joinToString(" · "),13f,muted))
        if (!live) overview.addView(text(t("previewNotSynced"),12f,muted))
        if (isNewCard(car.optLong("createdAt"),System.currentTimeMillis(),publicLive)) overview.addView(text(t("cardNewListing"),12f,orange,true))
        dashboardNotices.firstOrNull { it.optString("kind")=="priceDrop" && cardPriceDrop(publicLive,car.optDouble("price"),it.optDouble("previousPrice"),it.optDouble("price"),it.optString("listingId")==id) }?.let {
            overview.addView(text(t("priceDrop")+" · "+t("pricePrevious")+" "+euro(it.optInt("previousPrice")),12f,orange,true))
        }
        overview.addView(space(9))
        facts(overview,listOf(t("firstReg") to integer("year",1950.0,2100.0),t("mileage") to integer("mileage",0.0,1500000.0," km"),t("power") to integer("power",1.0,2000.0," "+t("powerUnit"))))
        val selectPhoto = showListingGallery(overview,car)
        content.addView(overview)
        val specs = section(t("technicalData"))
        facts(specs,listOf(
            t("make") to value("make"),t("model") to value("model"),t("modelExtension") to value("modelExtension"),
            t("firstReg") to integer("year",1950.0,2100.0),t("engineName") to value("engineName"),
            t("power") to integer("power",1.0,2000.0," "+t("powerUnit")),t("engineCapacity") to integer("engineCapacity",1.0,12000.0," cm³"),
            t("fuel") to choice("fuel",setOf("petrol","diesel","hybrid","electric")),t("transmission") to choice("transmission",setOf("manual","automatic")),
            t("body") to choice("body",setOf("suv","sedan","wagon","hatchback","coupe"))
        ))
        val extraFacts=(if(car.optString("warrantyStatus") in listOf("yes","no")) listOf((t("compareWarranty")+" · "+t("sellerClaims")) to t(if(car.optString("warrantyStatus")=="yes")"officialYes" else "officialNo")) else emptyList()) + smartSpecRanges.values.mapNotNull{range->numeric(range.field,range.min,range.max)?.let{t(range.field) to it.toString()}} + listOf(t("equipmentText") to value("equipmentText")).filter{it.second.isNotBlank()}
        if(extraFacts.isNotEmpty())facts(specs,extraFacts)
        specs.addView(text(t("sellerClaims"),12f,muted))
        showDetailBattery(specs,car)
        val history = section(t("detailConditionHistory"))
        facts(history,listOf(t("mileage") to integer("mileage",0.0,1500000.0," km"),
            t("carCondition") to when(value("condition")) {"new"->t("conditionNew");"used"->t("conditionUsed");else->t("noInfo")},
            t("accidentCar") to t(when(value("accidentStatus")){"yes"->"accidentYes";"no"->"accidentNo";else->"accidentUnknown"}),
            t("conditionShort") to value("conditionNote")))
        showVehiclePassport(history,car,selectPhoto,includeBattery=false)
        if(live && backend.ready) {
            history.addView(actionButton("priceHistory",false){showPriceHistory(car)})
            if(!car.optBoolean("isDemo")&&!car.optBoolean("isPreview")&&!car.optString("id").startsWith("demo-")){
                val owner=cloudUser?.uid
                backend.readLimbaValueAvailability{available->
                    if(available&&cloudUser?.uid==owner&&history.isAttachedToWindow)history.addView(brandedButton(btn("Limba Value",false){showLimbaValue(car)}, "value"))
                }
            }
            if(cloudUser?.isEmailVerified==true && car.optString("uid")!=cloudUser?.uid) history.addView(actionButton("priceAlertVehicle",false){showVehiclePriceAlert(car)})
        }
        val description = section(t("vehicleDescription"))
        description.addView(text(value("description").ifBlank { t("noInfo") },14f,ink))
        val sellerPanel = section(t("detailSeller"))
        val sellerHeader = row().apply { gravity=Gravity.CENTER_VERTICAL }
        val avatar = drawableIcon(R.drawable.limba_profile,ink,48)
        sellerHeader.addView(avatar,lp(48,48))
        sellerHeader.addView(spaceHorizontal(10))
        val sellerText = col()
        sellerText.addView(text(seller,16f,ink,true))
        sellerText.addView(text(location,13f,muted))
        sellerText.addView(text(t("sellerClaims"),12f,muted))
        sellerHeader.addView(sellerText,LinearLayout.LayoutParams(0,-2,1f))
        sellerPanel.addView(sellerHeader)
        if(publicLive && car.optString("sellerType")=="dealer") {
            val dealerUid = car.optString("uid")
            val viewer = cloudUser?.uid
            val dealerButton = btn(t("dealerPublicProfile"), false) { showPublicDealer(dealerUid) }
            dealerButton.visibility = View.GONE
            sellerPanel.addView(dealerButton)
            fun current() = !isDestroyed && screen=="details" && activePreviewCar?.optString("id")==id && cloudUser?.uid==viewer
            backend.getDealerProfile(dealerUid) { result ->
                if (!current()) return@getDealerProfile
                val profile = result.getOrNull()?.takeIf { it.published && (viewer != dealerUid || dealerApplication?.optString("status")=="approved") }
                if(profile != null) {
                    sellerText.addView(text(profile.companyName,16f,ink,true))
                    sellerText.addView(text(t("dealerApprovedByLimba"),12f,orange,true))
                    dealerButton.visibility = View.VISIBLE
                    dealerButton.text = t("dealerStock")
                    backend.getDealerMedia(dealerUid) { media ->
                        if (current() && sellerHeader.isAttachedToWindow) dealerMediaImage(media.getOrNull()?.get("logo").orEmpty(),t("dealerLogo"))?.let { logo ->
                            sellerHeader.removeView(avatar); sellerHeader.addView(logo,0,lp(56,56))
                        }
                    }
                }
            }
        }
        if(publicLive) sellerPanel.addView(actionButton("shareCar",false){shareListing(id)})
        val email=value("contactEmail")
        if(publicLive && !owner && android.util.Patterns.EMAIL_ADDRESS.matcher(email).matches()) sellerPanel.addView(actionButton("askSeller",false) {
            runCatching { startActivity(Intent(Intent.ACTION_SENDTO,Uri.parse("mailto:"+Uri.encode(email)))) }.onFailure{toast(t("featureUnavailable"))}
        })
        val borderless = section(t("borderless"))
        val customs = value("customsStatus").takeIf { country==value("customsCountry") }
        borderless.addView(text(t(when(customs){"cleared"->"customsCleared";"importRequired"->"customsRequired";else->"customsUnknown"}),13f,muted))
        if(numeric("price",1.0)!=null) borderless.addView(actionButton("borderless",false){showBorderless(car)})
        if(capabilities.report) sellerPanel.addView(actionButton("reportCar",false) {
            if(cloudUser==null) showAccount()
            else if(cloudUser?.isEmailVerified!=true) toast(t("verifiedRequired"))
            else dialogBuilder(R.drawable.limba_security).setTitle(t("reportCar")).setItems(arrayOf(t("reportFraud"),t("reportDuplicate"),t("reportInappropriate"),t("reportOther"))) { _,choice ->
                backend.report(id,listOf("fraud","duplicate","inappropriate","other")[choice]) { error -> toast(error ?: t("reportSent")) }
            }.show()
        })
        lateinit var scroll: ScrollView
        val links = listOf(t("detailOverview") to overview,t("technicalData") to specs,t("detailConditionHistory") to history,t("detailSeller") to sellerPanel)
        links.chunked(2).forEach { group ->
            val line=row()
            group.forEachIndexed { i,(title,target) ->
                if(i>0) line.addView(spaceHorizontal(8))
                line.addView(btn(title,false){scroll.scrollTo(0,target.top)},LinearLayout.LayoutParams(0,-2,1f))
            }
            content.addView(space(8));content.addView(line)
        }
        addSection(specs);addSection(history);addSection(description);addSection(sellerPanel);addSection(borderless)
        content.addView(space(12))
        content.addView(actionButton("backToListing",false){activePreviewCar=null;goBack()})
        scroll=body(main,content)
        val actions=col(paper).apply { background=premiumSurface(20);pad(this,12,8) }
        if(live&&cloudUser?.isEmailVerified==true&&backend.aiEnabled)actions.addView(btn("Limba AI",false){showLimbaAi(id)})
        if(capabilities.message) actions.addView(actionButton("sellerMessage"){startSellerChat(car)})
        val actionRow=row()
        if(capabilities.save) {
            detailFavoriteControl=actionButton("saveFavourites",false) {
                if (live) {
                    val uid = cloudUser?.uid
                    if(uid==null)showAccount()
                    else backend.toggleFavorite(id,id !in cloudStars) { error ->
                        if(!isDestroyed && cloudUser?.uid==uid && activePreviewCar?.optString("id")==id) {
                            if(error!=null)toast(error) else syncDetailActions()
                        }
                    }
                } else {
                    if(id in previewStars)previewStars.remove(id) else previewStars.add(id)
                    prefs.edit().putStringSet("previewStars",previewStars.toSet()).apply();syncDetailActions()
                }
            }
            actionRow.addView(detailFavoriteControl,LinearLayout.LayoutParams(0,-2,1f))
        }
        if(capabilities.compare) {
            if(actionRow.childCount>0)actionRow.addView(spaceHorizontal(8))
            detailCompareControl=actionButton("compare",false){quickCompare(car)}
            actionRow.addView(detailCompareControl,LinearLayout.LayoutParams(0,-2,1f))
        }
        if(actionRow.childCount>0) {actions.addView(space(6));actions.addView(actionRow)}

        if(actions.childCount>0)main.addView(actions,lp(-1,-2).apply{setMargins(px(10),px(4),px(10),px(8))})
        syncDetailActions()
    }
    private fun renderDetails() {
        if(activePreviewCar!=null){renderPreviewDetails();return}
        if(!BuildConfig.DEBUG || backend.ready){navigate("home");return}
        val main=container();toolbar(main,"NISSAN GT-R",{navigate(backFromDetail)})
        val content=col()
        content.addView(image(280),lp(-1,280))
        val info=col().apply {setPadding(px(19),px(22),px(19),px(25))}
        info.addView(text(t("demoOnly"),11f,orange,true))
        info.addView(space(8))
        info.addView(text("Nissan GT-R R35 Black Edition",26f,ink,true))
        info.addView(space(9));info.addView(text(euro(68900),28f,orange,true))
        info.addView(space(7));val locationRow = row()
        locationRow.addView(drawableIcon(R.drawable.limba_location, orange, 20), lp(20, 20))
        locationRow.addView(spaceHorizontal(5))
        locationRow.addView(text("🇭🇷 Zagreb · "+t("conditionUsed"),13f,muted))
        info.addView(locationRow)
        info.addView(space(17))
        info.addView(space(12));info.addView(text(t("detailOverview"),16f,muted,true));info.addView(space(12))
        info.addView(text(t("technicalData"),22f,ink,true));info.addView(space(13))
        val specs=listOf(
            t("make") to "Nissan", t("model") to "GT-R R35",
            t("firstReg") to "2013", t("mileage") to "49.500 km",
            t("power") to "550 PS",t("fuel") to t("petrol"),
            t("transmission") to t("automatic"),t("body") to t("coupe"),
            t("engine") to "3.8 l V6 Biturbo VR38DETT",t("drive") to t("awd"),
            t("color") to t("black"),t("accidentCar") to t("accidentUnknown"),t("seats") to t("fourSeats")
        )
        specs.forEachIndexed { ix,(k,v)->
            val ln=row(if(ix%2==0)paper else mist)
            ln.setPadding(px(12),px(10),px(12),px(10))
            ln.addView(text(k,13f,muted),LinearLayout.LayoutParams(0,-2,1f))
            ln.addView(text(v,13f,ink,true),LinearLayout.LayoutParams(0,-2,1.25f))
            info.addView(ln)
        }
        info.addView(space(22));val descriptionRow = row()
        descriptionRow.addView(drawableIcon(R.drawable.limba_info, orange, 24), lp(24,24))
        descriptionRow.addView(spaceHorizontal(8))
        descriptionRow.addView(text(t("vehicleDescription"),22f,ink,true))
        info.addView(descriptionRow);info.addView(space(10))
        info.addView(text(t("description"),14f,ink).apply {setLineSpacing(px(5).toFloat(),1f)})
        info.addView(space(20))
        info.addView(text(t("detailConditionHistory"),22f,ink,true));info.addView(space(8))
        showVehiclePassport(info,null)
        info.addView(space(15))
        info.addView(btn(t("photoCredit")+" Joshua Spence · CC BY-SA 4.0",false) {
            startActivity(Intent(Intent.ACTION_VIEW,Uri.parse("https://commons.wikimedia.org/wiki/File:Nissan_GT-R_R35_Black_Edition.JPG")))
        })
        info.addView(space(10))
        info.addView(btn(if(backFromDetail=="swipe")t("backToSwipe")else t("backToListing"),true){goBack()})
        content.addView(info);body(main,content)
        val actions=row(paper).apply { background=premiumSurface(20);pad(this,12,8) }
        actions.addView(actionButton("saveFavourites",false){setFavorite(!starred);renderDetails()}.apply{isSelected=starred},LinearLayout.LayoutParams(0,-2,1f))
        actions.addView(spaceHorizontal(8))
        actions.addView(actionButton("shareCar",false){shareWebsite()},LinearLayout.LayoutParams(0,-2,1f))
        main.addView(actions,lp(-1,-2))
    }
    private fun shareWebsite() {
        val i=Intent(Intent.ACTION_SEND).apply {type="text/plain";putExtra(Intent.EXTRA_TEXT,"Limba Auto · https://limba-auto.web.app/")}
        startActivity(Intent.createChooser(i,t("shareCar")))
    }

    private fun shareListing(id: String) {
        if (id.isBlank() || '/' in id) return
        val url = "https://limba-auto.web.app/inserat/${Uri.encode(id)}"
        val share = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_TEXT, url)
        }
        startActivity(Intent.createChooser(share, t("shareCar")))
    }

    private fun openHttpUrl(url: String) {
        if (!validHttps(url)) return
        try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
        catch (_: ActivityNotFoundException) { toast(t("featureUnavailable")) }
    }

    private fun editDealerProfile() {
        val user = cloudUser ?: return
        val application = dealerApplication?.takeIf { it.optString("status") == "approved" } ?: return
        backend.getDealerProfile(user.uid) { result ->
            if (isDestroyed || cloudUser?.uid != user.uid) return@getDealerProfile
            if (result.isFailure) { toast(t("featureUnavailable")); return@getDealerProfile }
            val profile = result.getOrNull()
            val panel = col().apply { pad(this, 18, 12) }
            val company = application.optString("companyName")
            panel.addView(text(company, 18f, ink, true))
            var country = profile?.country ?: (activeCountry.singleOrNull() ?: countries.first().first)
            picker(panel, t("country"), countries.map { it.first to "${it.second} ${countryName(it.first)}" }, country) { country = it }
            val city = editField(panel, t("location"), profile?.city.orEmpty(), t("location"))
            city.filters = arrayOf(android.text.InputFilter.LengthFilter(90))
            val website = editField(panel, t("dealerWebsite"), profile?.website.orEmpty(), "https://")
            website.filters = arrayOf(android.text.InputFilter.LengthFilter(400))
            website.inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
            val published = CheckBox(this).apply {
                text = t("dealerPublishProfile")
                setTextColor(ink)
                isChecked = profile?.published == true
            }
            panel.addView(published)
            val dialog = dialogBuilder(R.drawable.limba_premium_dealer).setTitle(t("dealerPublicProfile"))
                .setView(ScrollView(this).apply { addView(panel) })
                .setPositiveButton(t("saveChanges"), null).setNegativeButton(t("cancel"), null).create()
            dialog.setOnShowListener {
                val save = dialog.getButton(AlertDialog.BUTTON_POSITIVE)
                save.setOnClickListener {
                    val town = city.text.toString().trim()
                    val url = website.text.toString().trim()
                    if (town.isBlank()) { city.error = t("requiredFields"); return@setOnClickListener }
                    if (url.isNotEmpty() && !validHttps(url)) { website.error = t("requiredFields"); return@setOnClickListener }
                    save.isEnabled = false
                    backend.saveDealerProfile(LimbaDealerProfile(user.uid, company, country, town, url, published.isChecked)) { saved ->
                        if (dialog.isShowing) {
                            save.isEnabled = true
                            if (saved.isSuccess) dialog.dismiss() else toast(t("featureUnavailable"))
                        }
                    }
                }
            }
            dialog.show()
        }
    }

    private fun showPublicDealer(uid: String) {
        val viewerUid = cloudUser?.uid
        val from = screen
        backend.getDealerProfile(uid) { result ->
            if (isDestroyed || viewerUid != cloudUser?.uid || screen != from) return@getDealerProfile
            val profile = result.getOrNull()?.takeIf { it.published && (viewerUid != uid || dealerApplication?.optString("status") == "approved") }
            if (profile == null) { toast(t("featureUnavailable")); return@getDealerProfile }
            val panel = col().apply { pad(this, 16, 12) }
            panel.addView(text(t("dealerApprovedByLimba"), 13f, orange, true))
            panel.addView(text("${profile.city} · ${countryName(profile.country)}", 14f, muted))
            if (profile.website.isNotBlank() && validHttps(profile.website)) {
                panel.addView(btn(t("dealerWebsite"), false) { openHttpUrl(profile.website) })
            }
            panel.addView(space(12))
            val listings = col()
            panel.addView(listings)
            val dialog = dialogBuilder(R.drawable.limba_premium_dealer).setTitle(profile.companyName)
                .setView(ScrollView(this).apply { addView(panel) }).setPositiveButton(t("cancel"), null).create()
            var anyListings = false
            fun load(cursor: String?) {
                val progress = text(t("loading"), 14f, muted)
                listings.addView(progress)
                backend.getDealerStock(uid, cursor) { page ->
                    if (!dialog.isShowing) return@getDealerStock
                    listings.removeView(progress)
                    page.onSuccess { resultPage ->
                        for (car in resultPage.items) {
                            anyListings = true
                            listings.addView(btn("${vehicleDisplayName(car)} · ${euro(car.optInt("price"))}", false) {
                                dialog.dismiss()
                                backend.fetchServerListing(car.optString("id")) { fresh, _ ->
                                    if (isDestroyed || viewerUid != cloudUser?.uid || screen != from) return@fetchServerListing
                                    if (fresh?.optString("status") != "active") toast(t("listingUnavailable"))
                                    else if (screen == "details") { activePreviewCar = fresh; detailPhotoIndex = 0; renderDetails() }
                                    else openCard(fresh)
                                }
                            })
                            listings.addView(space(6))
                        }
                        resultPage.nextCursor?.let { next ->
                            lateinit var more: TextView
                            more = btn(t("loadMoreResults"), false) { listings.removeView(more); load(next) }
                            listings.addView(more)
                        }
                        if (!anyListings && resultPage.nextCursor == null) emptyState(listings, t("emptyCars"))
                    }.onFailure { listings.addView(btn(t("retrySearch"), false) { listings.removeViewAt(listings.childCount - 1); load(cursor) }) }
                }
            }
            dialog.show()
            val viewer = cloudUser?.uid
            backend.getDealerMedia(uid) { media ->
                if (!dialog.isShowing || isDestroyed || cloudUser?.uid != viewer) return@getDealerMedia
                media.getOrNull()?.let { values ->
                    val images = col()
                    LimbaMediaPolicy.dealerSlots.forEachIndexed { i, slot ->
                        dealerMediaImage(values[slot].orEmpty(), if (i == 0) t("dealerLogo") else "${t("dealerPhoto")} $i")?.let { images.addView(it) }
                    }
                    if (images.childCount > 0) panel.addView(images, 0)
                }
            }
            load(null)
        }
    }

    private fun showDealerStatistics() {
        val panel = col().apply { pad(this, 18, 12) }
        val data = col()
        var request = 0
        lateinit var dialog: AlertDialog
        fun load(days: Int) {
            val generation = ++request
            data.removeAllViews(); data.addView(text(t("loading"), 14f, muted))
            backend.getDealerStatistics(days) { result ->
                if (!dialog.isShowing || generation != request) return@getDealerStatistics
                data.removeAllViews()
                val stats = result.getOrNull()
                if (stats == null) data.addView(text(t("featureUnavailable"), 14f, muted))
                else {
                    data.addView(text("${t("dealerViews")} · ${number(stats.views)}", 18f, ink, true))
                    data.addView(text("${t("dealerInquiries")} · ${number(stats.inquiries)}", 18f, ink, true))
                    data.addView(text(t("dealerStatsDefinition"), 13f, muted))
                    if (stats.daily.isNotEmpty()) {
                        data.addView(text(t("dealerDaily") + " (UTC)", 15f, ink, true))
                        stats.daily.forEach { day -> data.addView(text("${day.date} · ${t("dealerViews")}: ${number(day.views)} · ${t("dealerInquiries")}: ${number(day.inquiries)}", 12f, muted)) }
                    }
                }
            }
        }
        val periods = row()
        for (days in listOf(7, 30)) {
            periods.addView(btn("$days ${t("daysLabel")}", false) { load(days) }, LinearLayout.LayoutParams(0, -2, 1f))
        }
        panel.addView(periods); panel.addView(space(8)); panel.addView(data)
        dialog = dialogBuilder(R.drawable.limba_premium_performance).setTitle(t("dealerStatistics")).setView(ScrollView(this).apply { addView(panel) }).setPositiveButton(t("cancel"), null).create()
        dialog.show()
        load(7)
        val uid = cloudUser?.uid ?: return
        backend.adminCall(uid, "getDealerPackage", emptyMap()) { result ->
            if (!dialog.isShowing || cloudUser?.uid != uid) return@adminCall
            val plan = result?.optJSONObject("package") ?: return@adminCall
            if (!plan.optBoolean("customStatisticsWindow") || plan.optLong("expiresAt") <= System.currentTimeMillis()) return@adminCall
            panel.addView(text(t("dealerPackages") + ": " + plan.optString("name") + " · " + java.text.DateFormat.getDateInstance().format(java.util.Date(plan.optLong("expiresAt"))), 13f, muted), 1)
            panel.addView(btn(t("dealerCustomStatistics"), false) {
                if (dialog.isShowing && cloudUser?.uid == uid) dialogBuilder(R.drawable.limba_premium_performance).setTitle(t("dealerCustomStatistics"))
                    .setItems((1..30).map { "$it ${t("daysLabel")}" }.toTypedArray()) { _, selected ->
                        if (dialog.isShowing && cloudUser?.uid == uid) load(selected + 1)
                    }.setNegativeButton(t("cancel"), null).show()
            }, 2)
        }
    }
    private fun hashPassword(password: String, salt: String): String {
        val key=PBEKeySpec(password.toCharArray(),salt.toByteArray(Charsets.UTF_8),120000,256)
        val raw=SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(key).encoded
        return raw.joinToString("") { "%02x".format(it.toInt() and 255) }
    }
    private fun showAccount() {
        if (backend.ready) { showFirebaseAccount(); return }
        if (!BuildConfig.DEBUG) { showBackendInfo(); return }
        if(previewUser.isNotBlank()) {
            dialogBuilder(R.drawable.limba_profile).setTitle(t("accountLogin")+" · "+previewUser)
                .setMessage(t("previewMode")+"\n"+t("previewNotSynced"))
                .setPositiveButton(t("signOut")){_,_->previewUser="";prefs.edit().remove("previewUser").apply();render()}
                .setNegativeButton(t("cancelPreview"),null).show()
            return
        }
        val body=col().apply {setPadding(px(15),px(10),px(15),px(6))}
        val username=editField(body,t("usernameOrEmail"),"","")
        val password=editField(body,t("password"),"","")
        password.inputType=InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        dialogBuilder(R.drawable.limba_profile).setTitle(t("accountLogin"))
            .setMessage(t("previewNotSynced"))
            .setView(body)
            .setPositiveButton(t("login"),null)
            .setNeutralButton(t("localRegister")){_,_->showRegister()}
            .setNegativeButton(t("cancelPreview"),null)
            .create().also{dlg->
                dlg.setOnShowListener { dlg.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                    val name=username.text.toString().trim().lowercase(Locale.ROOT)
                    val pass=password.text.toString()
                    val account = JSONObject(prefs.getString("previewAccounts", "{}") ?: "{}").optJSONObject(name)
                    val valid = name != "limba" && account != null && MessageDigest.isEqual(
                        hashPassword(pass, account.optString("salt")).toByteArray(),
                        account.optString("hash").toByteArray()
                    )
                    if(!valid)toast(t("loginInvalid")) else {
                        previewUser=name;prefs.edit().putString("previewUser",name).apply();dlg.dismiss();render();toast(t("welcomePreview"))
                    }
                } }
                dlg.show()
            }
    }

    private fun submitDealerAfterVerification() {
        if (cloudUser?.isEmailVerified != true || dealerApplication?.optString("status") != "verificationRequired" ||
            submittingDealerApplication) return
        submittingDealerApplication = true
        backend.submitVerifiedDealerApplication { submittingDealerApplication = false }
    }

    private fun showFirebaseAccount(contact: Boolean = false) {
        val user = cloudUser
        if (user != null) {
            backend.mayReviewDealers { reviewer ->
                if (cloudUser?.uid != user.uid || isFinishing || isDestroyed) return@mayReviewDealers
                val status = dealerApplication?.optString("status")
                val label = t(when (status) {
                    "verificationRequired" -> "dealerVerificationRequired"
                    "pending" -> "dealerPending"
                    "approved" -> "dealerApproved"
                    "rejected" -> "dealerRejected"
                    "revoked" -> "dealerRevoked"
                    else -> "privateSeller"
                })
                val actions = mutableListOf<Pair<String, () -> Unit>>(
                    "myAds" to { navigate("mine") },
                    "messages" to { navigate("messages") },
                    "notifications" to { navigate("notifications") },
                )
                if (!user.isEmailVerified) {
                    actions.add("refreshVerification" to {
                        backend.refreshVerification { verified ->
                            if (verified) { submitDealerAfterVerification(); resumeSellerContact() }
                            toast(t(if (verified) "verifiedBadge" else "notVerified"))
                            render()
                        }
                    })
                    actions.add("sendVerification" to { backend.sendVerification { error -> toast(error ?: t("checkEmail")) } })
                }
                if (status == null || status == "rejected") actions.add("dealerApply" to ::showDealerApplication)
                if (reviewer) actions.add("dealerReview" to ::showDealerReview)
                actions.add("signOut" to { clearPendingContact(); LimbaPush.signOut(this, backend) })
                dialogBuilder(R.drawable.limba_profile).setTitle("${user.email ?: "Limba"}\n$label")
                    .setItems(actions.map { t(it.first) }.toTypedArray()) { _, chosen -> actions[chosen].second() }
                    .setNegativeButton(t("cancel")) { _, _ -> if (contact) clearPendingContact() }
                    .setOnCancelListener { if (contact) clearPendingContact() }.show()
            }
            return
        }
        dialogBuilder(R.drawable.limba_profile).setTitle(t("accountLogin"))
            .setItems(arrayOf(t("login"),t("register"),t("forgotPassword"))) { _,which ->
                when(which){
                    0->showFirebaseAuthForm("login", contact)
                    1->showFirebaseAuthForm("register", contact)
                    2->{ if (contact) clearPendingContact(); showFirebaseAuthForm("reset") }
                }
            }.setNegativeButton(t("cancel")) { _, _ -> if (contact) clearPendingContact() }
            .setOnCancelListener { if (contact) clearPendingContact() }.show()
    }
    private fun beginPrivacyExport(uid: String) {
        if (privacyExportBusy || privacyPickerOpen || cloudUser?.uid != uid || backend.auth?.currentUser?.uid != uid) return
        val generation = ++privacyExportGeneration
        privacyExportBusy = true
        privacyExportUid = uid
        val current = { !isDestroyed && !isFinishing && privacyExportGeneration == generation && cloudUser?.uid == uid && backend.auth?.currentUser?.uid == uid }
        toast(permissionText("Datenexport wird erstellt …", "Preparing data export …"))
        Thread {
            val metadata = runCatching {
                draftPhotoStore.exportSnapshot(uid)?.let { snapshot ->
                    try {
                        JSONObject().put("draftId",snapshot.draftId).put("savedAt",snapshot.savedAt)
                            .put("expiresAt",snapshot.expiresAt).put("photoCount",snapshot.photos.size)
                            .put("photosIncluded",false)
                    } finally { snapshot.photos.forEach { it.fill(0) } }
                } ?: JSONObject.NULL
            }.getOrElse { JSONObject().put("status","unavailable").put("photosIncluded",false) }
            runOnUiThread {
                if (!current()) return@runOnUiThread
                LimbaPrivacyExport(current, { args, complete -> backend.exportPersonalDataPage(uid, args, complete) }, savedComparisonIds(), drivePrefsJson(readDrivePrefs(uid)), metadata) result@{ result ->
            if (!current()) return@result
            privacyExportBusy = false
            val bytes = result.getOrNull()
            if (bytes == null) {
                clearPrivacyExport()
                toast(permissionText("Export fehlgeschlagen. Bitte ggf. neu anmelden.", "Export failed. Sign in again if needed."))
                return@result
            }
            privacyExportBytes = bytes
            privacyPickerOpen = true
            try {
                startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "application/json"
                    putExtra(Intent.EXTRA_TITLE, "limba-personal-data.json")
                }, privacyExportRequest)
            } catch (_: Exception) {
                privacyPickerOpen = false
                clearPrivacyExport(); toast(t("featureUnavailable"))
            }
                }.start()
            }
        }.start()
    }

    private fun beginLocalPhotoExport(uid: String) {
        if (privacyExportBusy || privacyPickerOpen || cloudUser?.uid != uid || backend.auth?.currentUser?.uid != uid) return
        val generation=++privacyExportGeneration
        privacyExportBusy=true
        val current={ !isDestroyed && !isFinishing && privacyExportGeneration==generation && cloudUser?.uid==uid && backend.auth?.currentUser?.uid==uid }
        Thread {
            val snapshot=runCatching{draftPhotoStore.exportSnapshot(uid)}.getOrNull()
            val count=snapshot?.photos?.size ?: 0
            val draftId=snapshot?.draftId
            val savedAt=snapshot?.savedAt
            snapshot?.photos?.forEach{it.fill(0)}
            runOnUiThread {
                if(!current())return@runOnUiThread
                privacyExportBusy=false
                if(count==0){toast(t("draftPhotoMissing"));return@runOnUiThread}
                dialogBuilder(R.drawable.limba_premium_export).setTitle(t("privacyLocalPhotoExport")).setItems(Array(count){i->t("photoNumber")+" "+(i+1)+" · JPEG"}) { _, index ->
                    if(current()&&!privacyExportBusy&&!privacyPickerOpen){
                        privacyExportBusy=true
                        Thread {
                            val fresh=runCatching{draftPhotoStore.exportSnapshot(uid)}.getOrNull()
                            val bytes=if(fresh?.draftId==draftId&&fresh?.savedAt==savedAt)fresh?.photos?.getOrNull(index) else null
                            fresh?.photos?.forEach{if(it!==bytes)it.fill(0)}
                            runOnUiThread {
                                if(!current()){bytes?.fill(0);return@runOnUiThread}
                                privacyExportBusy=false
                                if(bytes==null){toast(t("draftPhotoMissing"));return@runOnUiThread}
                                privacyExportUid=uid;privacyExportBytes=bytes;privacyPickerOpen=true
                                try{
                                    startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT).apply{
                                        addCategory(Intent.CATEGORY_OPENABLE)
                                        type="image/jpeg"
                                        putExtra(Intent.EXTRA_TITLE,"limba-draft-photo-"+(index+1)+".jpg")
                                    },privacyExportRequest)
                                }catch(_:Exception){privacyPickerOpen=false;clearPrivacyExport();toast(t("featureUnavailable"))}
                            }
                        }.start()
                    }
                }.setNegativeButton(t("cancel"),null).show()
            }
        }.start()
    }

    private fun showAccountAppeal(uid:String){
        val generation=++adminGeneration
        backend.adminCall(uid,"limbaAccountAppeal",mapOf("action" to "status")) { result ->
            if(!adminCurrent(uid,generation))return@adminCall
            if(result==null){toast(t("featureUnavailable"));return@adminCall}
            val appeal=result.optJSONObject("appeal")
            val key=when(appeal?.optString("status")){"pending","in_review"->"appealPending";"rejected"->"appealRejected";"lifted"->"appealLifted";else->"appealNone"}
            val builder=dialogBuilder(R.drawable.limba_premium_trust).setTitle(t("appealTitle")).setMessage(listOf(t(key),appeal?.optString("decisionReason")?.takeUnless{it=="null"||it.isBlank()}).filterNotNull().joinToString(" · ")).setNegativeButton(t("cancel"),null)
            if(result.optBoolean("canSubmit"))builder.setPositiveButton(t("appealSubmit")){_,_->if(adminCurrent(uid,generation))nativeAdminAction(uid,"limbaAccountAppeal",mapOf("action" to "submit"),true){showAccountAppeal(uid)}}
            adminDialog=builder.show()
        }
    }

    private fun showPrivacyAccount() {
        val uid = cloudUser?.uid ?: return
        val title = t("privacyTitle")
        val choices = mutableListOf(t("privacyExport"),t("privacyRequest"),t("privacyStatus"),t("privacyWeb"),t("privacyLocalPhotoExport"),"Limba Trust",t("appealTitle"))
        if(profileAdminAllowed())choices.add(t("adminConsole"))
        fun request(submit: Boolean) {
            backend.privacyDeletionStatus(submit) { status, _ ->
                if (isFinishing || isDestroyed || cloudUser?.uid != uid) return@privacyDeletionStatus
                if (submit && status in setOf("pending","in_review","approved","processing","completed")) {prefs.edit().remove("comparison:$uid").remove("drivePreferences:$uid").apply();draftPhotoStore.clear(uid);clearPrivacyExport();resetDriveSession()}
                val label = when (status) {
                    "pending" -> permissionText("Eingegangen", "Submitted")
                    "in_review" -> permissionText("In Bearbeitung", "Under review")
                    "approved" -> permissionText("Freigegeben – Ausführung ausstehend", "Approved – execution pending")
                    "processing" -> permissionText("Wird bearbeitet", "Processing")
                    "completed" -> permissionText("Abgeschlossen (Demo)", "Completed (demo)")
                    "none" -> permissionText("Kein Antrag", "No request")
                    else -> permissionText("Aktion fehlgeschlagen. Bitte ggf. neu anmelden.", "Action failed. Sign in again if needed.")
                }
                dialogBuilder().setTitle(title).setMessage(label).setPositiveButton(android.R.string.ok, null).show()
            }
        }
        dialogBuilder().setTitle(title).setItems(choices.toTypedArray()) { _, index ->
            if (cloudUser?.uid == uid) when (index) {
                0 -> dialogBuilder().setTitle(title).setMessage(permissionText(
                    "Der Export enthält persönliche Daten. Bewahre die Datei sicher auf. Bitte wähle danach bewusst den Speicherort aus.",
                    "The export contains personal data. Keep the file safe and deliberately choose its destination."))
                    .setPositiveButton(android.R.string.ok) { _, _ -> beginPrivacyExport(uid) }
                    .setNegativeButton(t("cancel"), null).show()
                1 -> dialogBuilder().setTitle(title).setMessage(permissionText(
                    "Der Antrag wird geprüft. Das Konto wird nicht sofort gelöscht. Möchtest du ihn einreichen?",
                    "The request will be reviewed. Your account is not deleted immediately. Submit it?"))
                    .setPositiveButton(android.R.string.ok) { _, _ -> if (cloudUser?.uid == uid) request(true) }
                    .setNegativeButton(t("cancel"), null).show()
                2 -> request(false)
                3 -> openHttpUrl("https://limba-auto.web.app/")
                4 -> beginLocalPhotoExport(uid)
                5 -> showTrustStatus(uid)
                6 -> showAccountAppeal(uid)
                7 -> if(profileAdminAllowed())showNativeAdmin(uid)
                else -> Unit
            }
        }.setNegativeButton(t("cancel"), null).show()
    }

    private fun showTrustStatus(uid: String) {
        val dialog = dialogBuilder(R.drawable.limba_premium_trust).setTitle("Limba Trust").setMessage(t("loading"))
            .setPositiveButton(android.R.string.ok, null)
            .setNeutralButton(t("trustManage"), null).create()
        adminDialog = dialog
        dialog.show()
        dialog.getButton(AlertDialog.BUTTON_NEUTRAL).isEnabled = false
        backend.getTrustStatus(uid) { result ->
            if (isDestroyed || isFinishing || cloudUser?.uid != uid || !dialog.isShowing) {
                if (dialog.isShowing) dialog.dismiss()
                return@getTrustStatus
            }
            val checks = result?.optJSONObject("checks")
            val kinds = listOf("email" to "trustEmail","phone" to "trustPhone","identity" to "trustIdentity",
                "company" to "trustCompany","dealer" to "trustDealer","ownership" to "trustOwnership","documents" to "trustDocuments")
            val states = mapOf("not_checked" to "trustNotChecked","pending" to "trustPending","in_review" to "trustReview",
                "confirmed" to "trustConfirmed","rejected" to "trustRejected","expired" to "trustExpired","revoked" to "trustRevoked")
            if (checks == null || kinds.any { !states.containsKey(checks.optString(it.first)) }) {
                dialog.setMessage(t("featureUnavailable"))
            } else {
                dialog.setMessage(kinds.joinToString("\n") { (key,label) ->
                    t(label) + ": " + t(states.getValue(checks.optString(key)))
                } + "\n\n" + t("trustDisclaimer"))
                if (result?.optBoolean("reviewEnabled") == true || result?.optBoolean("vehicleDocumentReviewer") == true) {
                    dialog.getButton(AlertDialog.BUTTON_NEUTRAL).apply {
                        isEnabled = true
                        setOnClickListener { if (cloudUser?.uid == uid) { dialog.dismiss(); val actions=mutableListOf<Pair<String,()->Unit>>(); if(result.optBoolean("reviewEnabled"))actions.add(t("trustManage") to {showTrustManage(uid,checks)});if(result.optBoolean("canReview"))actions.add(t("trustQueue") to {showTrustQueue(uid)});if(result.optBoolean("vehicleDocumentReviewer"))actions.add(t("documentReviewTitle") to {showVehicleDocumentQueue(uid)});adminDialog=dialogBuilder(R.drawable.limba_premium_trust).setTitle("Limba Trust").setItems(actions.map{it.first}.toTypedArray()){_,i->if(cloudUser?.uid==uid)actions[i].second()}.setNegativeButton(t("cancel"),null).show() } }
                    }
                }
            }
        }
    }

    private fun showTrustManage(uid: String, checks: JSONObject) {
        if (cloudUser?.uid != uid || mediaBusy || mediaPickerOpen) return
        val kinds = listOf("identity" to "trustIdentity", "company" to "trustCompany")
        val dialog = dialogBuilder(R.drawable.limba_premium_trust).setTitle("Limba Trust")
            .setItems(kinds.map { t(it.second) }.toTypedArray()) { _, index ->
                if (cloudUser?.uid == uid) {
                    val kind = kinds[index].first
                    val withdraw = checks.optString(kind) in setOf("pending", "in_review", "confirmed")
                    val label = t(if (withdraw) "trustWithdraw" else "trustSubmit")
                    val confirm = dialogBuilder().setTitle(label)
                        .setMessage(t(if (withdraw) "trustWithdraw" else "trustConsent"))
                        .setNegativeButton(t("cancel"), null)
                        .setPositiveButton(label) { _, _ ->
                            if (cloudUser?.uid == uid && !mediaBusy && !mediaPickerOpen) {
                                clearMediaAction()
                                val generation = mediaGeneration
                                fun submit(uri: Uri?) {
                                    if (!mediaAccountValid(uid, generation)) return
                                    mediaBusy = true
                                    val fields = if (withdraw) mapOf<String, Any>("action" to "withdraw", "kind" to kind)
                                        else mapOf<String, Any>("action" to "submit", "kind" to kind, "consent" to true)
                                    backend.trustReviewAction(uid, fields, uri) { result ->
                                        if (mediaAccountValid(uid, generation)) {
                                            mediaBusy = false
                                            if (result.isSuccess) showTrustStatus(uid) else toast(t("featureUnavailable"))
                                        }
                                    }
                                }
                                if (withdraw) submit(null) else chooseManagedPhoto { uri -> submit(uri) }
                            }
                        }.create()
                    adminDialog = confirm
                    confirm.show()
                }
            }.setNegativeButton(t("cancel"), null).create()
        adminDialog = dialog
        dialog.show()
    }

    private val passTypes = listOf("identification","ownership","service","maintenance","repair","invoice","inspection","accident","damage","warranty","battery","modification","equipment")
    private val passLabels = listOf("passIdentification","trustOwnership","passService","compareMaintenance","passRepair","passInvoice","passInspection","passAccident","photoDamage","compareWarranty","batteryReport","passModification","equipmentText")

    private fun privateImage(value: JSONObject): android.graphics.Bitmap? = runCatching {
        require(value.optString("mime") == "image/jpeg")
        val encoded = value.optString("base64")
        require(encoded.length in 1..550000)
        val bytes = android.util.Base64.decode(encoded, android.util.Base64.DEFAULT)
        try { android.graphics.BitmapFactory.decodeByteArray(bytes,0,bytes.size) ?: error("Invalid image") } finally { bytes.fill(0) }
    }.getOrNull()

    private fun showTrustQueue(uid: String, cursor: String? = null) {
        val generation = ++adminGeneration
        val args = mutableMapOf<String,Any>("action" to "queue");cursor?.let{args["cursor"]=it}
        backend.trustReviewAction(uid,args) { result ->
            if (!adminCurrent(uid,generation)) return@trustReviewAction
            val payload=result.getOrNull() ?: run { toast(t("featureUnavailable"));return@trustReviewAction }
            val items=payload.optJSONArray("items") ?: return@trustReviewAction
            val rows=(0 until items.length()).mapNotNull{items.optJSONObject(it)}.filter{it.optString("kind") in setOf("identity","company")}
            val names=rows.map{t(if(it.optString("kind")=="identity")"trustIdentity" else "trustCompany")+" · "+it.optString("id").take(8)}.toMutableList()
            val next=payload.optString("next").takeIf{!payload.isNull("next")&&it.isNotBlank()}
            if(next!=null)names.add(t("trustNext"))
            if(names.isEmpty()){toast(t("adminEmpty"));return@trustReviewAction}
            adminDialog=dialogBuilder(R.drawable.limba_premium_trust).setTitle(t("trustQueue")).setItems(names.toTypedArray()){_,i->
                if(adminCurrent(uid,generation)){if(i==rows.size)showTrustQueue(uid,next) else showTrustReviewOptions(uid,rows[i],cursor)}
            }.setNegativeButton(t("cancel"),null).show()
        }
    }

    private fun showTrustReviewOptions(uid:String,row:JSONObject,cursor:String?) {
        if(row.optBoolean("reassignCandidate") != true){showTrustReviewCase(uid,row,cursor);return}
        val generation=++adminGeneration
        adminDialog=dialogBuilder(R.drawable.limba_premium_trust).setTitle("Limba Trust").setItems(arrayOf(t(if(row.optBoolean("canRevoke"))"trustRevoke" else "trustView"),t("trustReassign"))){_,choice->
            if(adminCurrent(uid,generation)){
                if(choice==0)showTrustReviewCase(uid,row,cursor) else showTrustReassignment(uid,row,cursor)
            }
        }.setNegativeButton(t("cancel"),null).show()
    }

    private fun showTrustReassignment(uid:String,row:JSONObject,cursor:String?) {
        val generation=++adminGeneration
        val panel=col();val reason=editField(panel,t("trustReason"),"","")
        reason.filters=arrayOf(android.text.InputFilter.LengthFilter(300))
        val dialog=dialogBuilder(R.drawable.limba_premium_trust).setTitle(t("trustReassign")).setView(panel)
            .setNegativeButton(t("cancel"),null).setPositiveButton(t("trustReassign"),null).create()
        adminDialog=dialog
        dialog.setOnShowListener{
            dialog.window?.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
            val submit=dialog.getButton(AlertDialog.BUTTON_POSITIVE)
            submit.setOnClickListener{
                if(adminCurrent(uid,generation)&&reason.text.toString().isNotBlank()){
                    submit.isEnabled=false
                    backend.trustReviewAction(uid,mapOf("action" to "reassign","caseId" to row.optString("id"),"attempt" to row.optString("attempt"),"reason" to reason.text.toString())){result->
                        if(adminCurrent(uid,generation)&&dialog.isShowing){
                            if(result.isSuccess){dialog.dismiss();showTrustQueue(uid,cursor)}
                            else{submit.isEnabled=true;toast(t("featureUnavailable"))}
                        }
                    }
                }
            }
        }
        dialog.show()
    }

    private fun showTrustReviewCase(uid:String,row:JSONObject,cursor:String?) {
        val generation=++adminGeneration
        val base=mapOf<String,Any>("caseId" to row.optString("id"),"attempt" to row.optString("attempt"))
        fun render(bitmap:android.graphics.Bitmap?) {
            if(!adminCurrent(uid,generation)){bitmap?.recycle();return}
            val panel=col();val reason=editField(panel,t("trustReason"),"","");reason.filters=arrayOf(android.text.InputFilter.LengthFilter(300))
            val revoke=row.optBoolean("canRevoke")
            val check=CheckBox(this).apply{text=t("trustAttest");setTextColor(ink)}
            if(bitmap!=null){panel.addView(ImageView(this).apply{setImageBitmap(bitmap);adjustViewBounds=true},lp(-1,px(240)));panel.addView(check)}
            val dialog=dialogBuilder(R.drawable.limba_premium_trust).setTitle("Limba Trust").setView(panel).setNegativeButton(t("cancel"),null)
                .setPositiveButton(t(if(revoke)"trustRevoke" else "trustConfirmed"),null)
                .apply{if(!revoke)setNeutralButton(t("trustRejected"),null)}.create()
            adminDialog=dialog;dialog.setOnDismissListener{bitmap?.recycle()}
            dialog.setOnShowListener{
                dialog.window?.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
                fun decide(decision:String){
                    if(!adminCurrent(uid,generation)||reason.text.toString().isBlank()||decision=="confirmed"&&!check.isChecked)return
                    val args=base+mapOf("action" to (if(revoke)"revoke" else "decide"),"decision" to decision,"reason" to reason.text.toString(),"checksCompleted" to check.isChecked)
                    dialog.getButton(AlertDialog.BUTTON_POSITIVE).isEnabled=false
                    dialog.getButton(AlertDialog.BUTTON_NEUTRAL)?.isEnabled=false
                    backend.trustReviewAction(uid,args){result->if(adminCurrent(uid,generation)&&dialog.isShowing){dialog.dismiss();if(result.isSuccess)showTrustQueue(uid,cursor) else toast(t("featureUnavailable"))}}
                }
                dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener{decide(if(revoke)"revoked" else "confirmed")}
                if(!revoke)dialog.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener{decide("rejected")}
            };dialog.show()
        }
        if(row.optBoolean("canRevoke"))render(null) else backend.trustReviewAction(uid,base+("action" to "view")){result->
            if(adminCurrent(uid,generation)){val image=result.getOrNull()?.let{privateImage(it)};if(image!=null)render(image) else toast(t("featureUnavailable"))}
        }
    }

    private fun privateDocumentPages(value:JSONObject):List<android.graphics.Bitmap>? {
        val pages=value.optJSONArray("pages")
        if(pages==null)return privateImage(value)?.let{listOf(it)}
        if(value.optString("mime")!="image/jpeg"||!value.isNull("base64")||pages.length() !in 1..3||value.optInt("pageCount")!=pages.length())return null
        val encoded=(0 until pages.length()).map{pages.opt(it) as? String ?: return null}
        if(encoded.any{it.isEmpty()||it.length>550000}||encoded.sumOf{it.length}>1050000)return null
        val images=mutableListOf<android.graphics.Bitmap>()
        for(page in encoded){
            val image=privateImage(JSONObject().put("mime","image/jpeg").put("base64",page))
            if(image==null){images.forEach{it.recycle()};return null}
            images.add(image)
        }
        return images
    }

    private val documentReviewLabels=mapOf("not_requested" to "trustNotChecked","pending" to "trustPending","in_review" to "trustReview","reviewed" to "documentReviewed","rejected" to "trustRejected","expired" to "trustExpired","withdrawn" to "trustRevoked","revoked" to "trustRevoked")

    private fun showVehicleDocumentQueue(uid:String,cursor:String?=null){
        val generation=++adminGeneration
        val args=mutableMapOf<String,Any>("action" to "queue");cursor?.let{args["cursor"]=it}
        backend.vehicleDocumentReviewAction(uid,args){result->
            if(!adminCurrent(uid,generation))return@vehicleDocumentReviewAction
            val payload=result.getOrNull()?:run{toast(t("featureUnavailable"));return@vehicleDocumentReviewAction}
            val items=payload.optJSONArray("items")?:return@vehicleDocumentReviewAction
            val rows=(0 until items.length()).mapNotNull{items.optJSONObject(it)}.filter{documentReviewLabels.containsKey(it.optString("status"))}
            val names=rows.map{t(documentReviewLabels.getValue(it.optString("status")))+" · "+it.optString("entryId").take(8)}.toMutableList()
            val next=payload.optString("next").takeIf{!payload.isNull("next")&&it.isNotBlank()}
            if(next!=null)names.add(t("trustNext"))
            if(names.isEmpty()){toast(t("adminEmpty"));return@vehicleDocumentReviewAction}
            adminDialog=dialogBuilder(R.drawable.limba_premium_trust).setTitle(t("documentReviewTitle")).setItems(names.toTypedArray()){_,i->
                if(adminCurrent(uid,generation)){if(i==rows.size)showVehicleDocumentQueue(uid,next) else showVehicleDocumentOptions(uid,rows[i],cursor)}
            }.setNegativeButton(t("cancel"),null).show()
        }
    }

    private fun showVehicleDocumentOptions(uid:String,row:JSONObject,cursor:String?){
        if(!row.optBoolean("canReassign")){showVehicleDocumentCase(uid,row,cursor);return}
        val generation=++adminGeneration
        adminDialog=dialogBuilder(R.drawable.limba_premium_trust).setTitle(t("documentReviewTitle")).setItems(arrayOf(t("trustView"),t("trustReassign"))){_,i->
            if(adminCurrent(uid,generation)){
                if(i==0)showVehicleDocumentCase(uid,row,cursor) else {
                    val panel=col();val reason=editField(panel,t("trustReason"),"","");reason.filters=arrayOf(android.text.InputFilter.LengthFilter(300))
                    val dialog=dialogBuilder(R.drawable.limba_premium_trust).setTitle(t("trustReassign")).setView(panel).setNegativeButton(t("cancel"),null).setPositiveButton(t("trustReassign"),null).create()
                    adminDialog=dialog;dialog.setOnShowListener{
                        dialog.window?.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
                        val submit=dialog.getButton(AlertDialog.BUTTON_POSITIVE)
                        submit.setOnClickListener{
                            if(adminCurrent(uid,generation)&&reason.text.toString().isNotBlank()){
                                submit.isEnabled=false
                                backend.vehicleDocumentReviewAction(uid,mapOf("action" to "reassign","entryId" to row.optString("entryId"),"attempt" to row.optString("attempt"),"reason" to reason.text.toString())){result->
                                    if(adminCurrent(uid,generation)&&dialog.isShowing){dialog.dismiss();if(result.isSuccess)showVehicleDocumentQueue(uid,cursor) else toast(t("featureUnavailable"))}
                                }
                            }
                        }
                    };dialog.show()
                }
            }
        }.setNegativeButton(t("cancel"),null).show()
    }

    private fun showVehicleDocumentCase(uid:String,row:JSONObject,cursor:String?){
        val generation=++adminGeneration
        val base=mapOf<String,Any>("entryId" to row.optString("entryId"),"attempt" to row.optString("attempt"))
        val revoke=row.optBoolean("canRevoke")
        fun render(bitmaps:List<android.graphics.Bitmap>,context:JSONObject?){
            if(!adminCurrent(uid,generation)){bitmaps.forEach{it.recycle()};return}
            val panel=col();panel.addView(text(t("documentReviewNote"),13f,muted))
            if(context!=null)panel.addView(text(listOf("make","model","date","mileage","vin","notes").map{context.optString(it).takeIf{v->v!="null"}.orEmpty()}.filter{it.isNotBlank()}.joinToString(" · "),14f,ink))
            val images=bitmaps.mapIndexed{i,bitmap->
                panel.addView(text(t("passEvidence")+" "+(i+1)+"/"+bitmaps.size,13f,muted))
                ImageView(this).apply{adjustViewBounds=true;setImageBitmap(bitmap);contentDescription=t("passEvidence")+" "+(i+1)+"/"+bitmaps.size;panel.addView(this,lp(-1,-2))}
            }
            val reason=editField(panel,t("trustReason"),"","");reason.filters=arrayOf(android.text.InputFilter.LengthFilter(300))
            val check=CheckBox(this).apply{text=t("trustAttest");setTextColor(ink)}
            if(!revoke)panel.addView(check)
            val dialog=dialogBuilder(R.drawable.limba_premium_trust).setTitle(t("documentReviewTitle")).setView(ScrollView(this).apply{addView(panel)}).setNegativeButton(t("cancel"),null)
                .setPositiveButton(t(if(revoke)"trustRevoke" else "documentReviewed"),null).apply{if(!revoke)setNeutralButton(t("trustRejected"),null)}.create()
            adminDialog=dialog;dialog.setOnDismissListener{images.forEach{it.setImageDrawable(null)};bitmaps.forEach{it.recycle()};if(adminDialog===dialog)adminDialog=null}
            dialog.setOnShowListener{
                dialog.window?.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
                fun decide(decision:String){
                    if(!adminCurrent(uid,generation)||reason.text.toString().isBlank()||decision=="reviewed"&&!check.isChecked)return
                    val args=base+mapOf("action" to (if(revoke)"revoke" else "decide"),"reason" to reason.text.toString())+(if(revoke)emptyMap() else mapOf("decision" to decision,"checksCompleted" to check.isChecked))
                    dialog.getButton(AlertDialog.BUTTON_POSITIVE).isEnabled=false;dialog.getButton(AlertDialog.BUTTON_NEUTRAL)?.isEnabled=false
                    backend.vehicleDocumentReviewAction(uid,args){result->if(adminCurrent(uid,generation)&&dialog.isShowing){dialog.dismiss();if(result.isSuccess)showVehicleDocumentQueue(uid,cursor) else toast(t("featureUnavailable"))}}
                }
                dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener{decide(if(revoke)"revoked" else "reviewed")}
                if(!revoke)dialog.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener{decide("rejected")}
            };dialog.show()
        }
        if(revoke)render(emptyList(),null) else backend.vehicleDocumentReviewAction(uid,base+mapOf("action" to "view","acceptMultiPage" to true)){result->
            if(adminCurrent(uid,generation)){val value=result.getOrNull();val bitmaps=value?.let{privateDocumentPages(it)};if(bitmaps!=null)render(bitmaps,value?.optJSONObject("context")) else toast(t("featureUnavailable"))}
        }
    }

    private fun showVehiclePassPlus(id:String) {
        val uid=cloudUser?.uid?:return
        val generation=++adminGeneration
        backend.vehiclePassAction(uid,mapOf("action" to "list","listingId" to id,"acceptMultiPage" to true)){result->
            if(!adminCurrent(uid,generation))return@vehiclePassAction
            val payload=result.getOrNull()?:run{toast(t("featureUnavailable"));return@vehiclePassAction}
            val rows=payload.optJSONArray("entries")?:return@vehiclePassAction
            val panel=col().apply{pad(this,16,12)}
            panel.addView(text(t("passPrivateNote"),13f,muted))
            panel.addView(text(t("adminAccountId")+": "+uid,13f,muted))
            fun act(action:String,entry:String,extra:Map<String,Any> = emptyMap()){
                backend.vehiclePassAction(uid,mapOf("action" to action,"listingId" to id,"entryId" to entry)+extra){r->
                    if(adminCurrent(uid,generation)){adminDialog?.dismiss();if(r.isSuccess)showVehiclePassPlus(id) else toast(t("featureUnavailable"))}
                }
            }
            for(i in 0 until rows.length()){
                val row=rows.optJSONObject(i)?:continue
                val pos=passTypes.indexOf(row.optString("kind"));if(pos<0)continue
                val entry=row.optString("id")
                panel.addView(text(listOf(t(passLabels[pos]),row.optString("date"),if(row.isNull("mileage"))"" else row.optString("mileage")+" km",t(if(row.optString("status")=="document_filed")"passFiled" else "passSeller")).filter{it.isNotBlank()}.joinToString(" · "),14f,ink))
                if(payload.optBoolean("owner"))panel.addView(text(listOf(row.optString("notes"),row.optString("vin"),t(if(row.optBoolean("public"))"passPublic" else "passPrivate")).filter{it.isNotBlank()}.joinToString(" · "),13f,muted))
                if(row.optBoolean("canRead"))panel.addView(actionButton("trustView",false){
                    backend.vehiclePassAction(uid,mapOf("action" to "read","listingId" to id,"entryId" to entry,"acceptMultiPage" to true)){r->
                        if(adminCurrent(uid,generation)&&adminDialog?.isShowing==true){
                            val bitmaps=r.getOrNull()?.let{privateDocumentPages(it)}
                            if(bitmaps==null)toast(t("featureUnavailable")) else{
                                adminDialog?.dismiss()
                                val pages=col();val views=bitmaps.mapIndexed{i,bitmap->
                                    pages.addView(text(t("passEvidence")+" "+(i+1)+"/"+bitmaps.size,13f,muted))
                                    ImageView(this).apply{setImageBitmap(bitmap);adjustViewBounds=true;contentDescription=t("passEvidence")+" "+(i+1)+"/"+bitmaps.size;pages.addView(this,lp(-1,-2))}
                                }
                                val view=dialogBuilder(R.drawable.limba_premium_vehicle_pass).setTitle("Limba Vehicle Pass+").setView(ScrollView(this).apply{addView(pages)}).setPositiveButton(android.R.string.ok,null).create()
                                view.setOnDismissListener{views.forEach{it.setImageDrawable(null)};bitmaps.forEach{it.recycle()};if(adminDialog===view)adminDialog=null};adminDialog=view;view.show();view.window?.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
                            }
                        }
                    }
                })
                if(payload.optBoolean("owner")){
                    val review=row.optString("documentReview")
                    documentReviewLabels[review]?.let{label->
                        panel.addView(text(t("documentReviewTitle")+": "+t(label)+" · "+t("documentReviewNote"),13f,muted))
                        val pending=review in setOf("pending","in_review","reviewed")
                        if(pending||row.optBoolean("canRead"))panel.addView(btn(t(if(pending)"trustWithdraw" else "trustSubmit"),false){
                            dialogBuilder().setMessage(t(if(pending)"trustWithdraw" else "documentReviewConsent")).setNegativeButton(t("cancel"),null).setPositiveButton(android.R.string.ok){_,_->
                                if(adminCurrent(uid,generation))backend.vehicleDocumentReviewAction(uid,mapOf<String,Any>("action" to (if(pending)"withdraw" else "request"),"entryId" to entry)+(if(pending)emptyMap() else mapOf("consent" to true))){r->
                                    if(adminCurrent(uid,generation)){adminDialog?.dismiss();if(r.isSuccess)showVehiclePassPlus(id) else toast(t("featureUnavailable"))}
                                }
                            }.show()
                        })
                    }
                    if(row.optBoolean("canRead")){
                        panel.addView(actionButton("passShare",false){
                            val form=col();val recipient=editField(form,t("passRecipient"),"","");recipient.filters=arrayOf(android.text.InputFilter.LengthFilter(128))
                            form.addView(text(t("passShareConsent"),12f,muted))
                            adminDialog?.dismiss()
                            adminDialog=dialogBuilder(R.drawable.limba_premium_share).setTitle(t("passShare")).setView(form).setPositiveButton(t("passShare")){_,_->if(adminCurrent(uid,generation))act("share",entry,mapOf("recipientUid" to recipient.text.toString().trim(),"consent" to true))}.setNegativeButton(t("cancel"),null).show()
                        })
                        panel.addView(actionButton("passUnshare",false){act("unshare",entry)})
                    }
                    panel.addView(actionButton("passRemove",false){dialogBuilder().setMessage(t("passRemove")).setPositiveButton(android.R.string.ok){_,_->if(adminCurrent(uid,generation))act("remove",entry)}.setNegativeButton(t("cancel"),null).show()})
                }
            }
            if(payload.optBoolean("owner"))panel.addView(btn(t("passAdd"),true){adminDialog?.dismiss();showPassAdd(uid,id)})
            val passDialog=dialogBuilder(R.drawable.limba_premium_vehicle_pass).setTitle("Limba Vehicle Pass+").setView(ScrollView(this).apply{addView(panel)}).setNegativeButton(t("cancel"),null).create()
            adminDialog=passDialog;passDialog.setOnDismissListener{if(adminDialog===passDialog)adminDialog=null};passDialog.show();passDialog.window?.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
        }
    }

    private fun showPassAdd(uid:String,id:String){
        if(cloudUser?.uid!=uid||mediaBusy||mediaPickerOpen)return
        val panel=col().apply{pad(this,16,12)}
        val kind=Spinner(this).apply{adapter=ArrayAdapter(this@MainActivity,android.R.layout.simple_spinner_dropdown_item,passLabels.map{t(it)})}
        panel.addView(kind)
        val date=editField(panel,t("passDate"),java.time.LocalDate.now().toString(),"YYYY-MM-DD")
        val km=editField(panel,t("passMileage"),"","")
        val notes=editField(panel,t("passNotes"),"","");notes.filters=arrayOf(android.text.InputFilter.LengthFilter(500))
        val vin=editField(panel,t("passVin"),"","");vin.filters=arrayOf(android.text.InputFilter.LengthFilter(17))
        val pub=CheckBox(this).apply{text=t("passPublic");setTextColor(ink)};panel.addView(pub)
        val evidence=CheckBox(this).apply{text=t("passEvidence");setTextColor(ink)};panel.addView(evidence)
        val addDialog=dialogBuilder(R.drawable.limba_premium_vehicle_pass).setTitle(t("passAdd")).setView(ScrollView(this).apply{addView(panel)}).setNegativeButton(t("cancel"),null).setPositiveButton(t("passAdd")){_,_->
            if(cloudUser?.uid==uid&&!mediaBusy&&!mediaPickerOpen){
                val fields=mutableMapOf<String,Any>("action" to "add","listingId" to id,"kind" to passTypes[kind.selectedItemPosition],"date" to date.text.toString(),"notes" to notes.text.toString(),"vin" to vin.text.toString().trim().uppercase(java.util.Locale.ROOT),"public" to pub.isChecked)
                if(km.text.isNotBlank()){val value=km.text.toString().toIntOrNull();if(value==null){toast(t("featureUnavailable"));return@setPositiveButton};fields["mileage"]=value}
                clearMediaAction();val generation=mediaGeneration
                fun submit(uri:Uri?){
                    if(!mediaAccountValid(uid,generation))return
                    mediaBusy=true;if(uri!=null)fields["consent"]=true
                    backend.vehiclePassAction(uid,fields,uri){r->if(mediaAccountValid(uid,generation)){mediaBusy=false;if(r.isSuccess)showVehiclePassPlus(id) else toast(t("featureUnavailable"))}}
                }
                if(evidence.isChecked)dialogBuilder().setMessage(t("passEvidenceConsent")).setPositiveButton(android.R.string.ok){_,_->if(mediaAccountValid(uid,generation))chooseManagedPhoto{uri->submit(uri)}}.setNegativeButton(t("cancel"),null).show() else submit(null)
            }
        }.create()
        adminDialog=addDialog;addDialog.show();addDialog.window?.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
    }

    private fun adminCurrent(uid: String, generation: Int): Boolean =
        !isDestroyed && !isFinishing && cloudUser?.uid == uid && backend.auth?.currentUser?.uid == uid && adminGeneration == generation

    private fun showNativeAdmin(uid: String) {
        val generation = ++adminGeneration
        backend.adminCall(uid, "getPrivacyRoles", emptyMap()) { roles ->
            if (!adminCurrent(uid, generation)) return@adminCall
            val choices = mutableListOf<Pair<String, String>>()
            if (roles?.optBoolean("moderator") == true) choices.addAll(listOf(
                "adminAccounts" to "accounts", "adminAccountLookup" to "lookup", "adminRestrictions" to "restrictions",
                "adminListingReports" to "listingReports", "adminChatReports" to "chatReports", "appealTitle" to "accountAppeals", "sellerReviewTitle" to "sellerReviews", "sellerReviewReports" to "sellerReviewReports"))
            if (roles?.optBoolean("dealerAdmin") == true) choices.addAll(listOf("dealerReview" to "dealers", "dealerPackages" to "packages", "dealerPackageAssignments" to "packageAssignments"))
            if (roles?.optBoolean("privacyAdmin") == true) choices.add("privacyRequest" to "deletion")
            if (choices.isEmpty()) { toast(t("featureUnavailable")); return@adminCall }
            choices.add("adminAudit" to "audit")
            adminDialog = dialogBuilder(R.drawable.limba_premium_admin).setTitle(t("adminConsole"))
                .setItems(choices.map { t(it.first) }.toTypedArray()) { _, i ->
                    if (adminCurrent(uid, generation)) {
                        val (label, queue) = choices[i]
                        if (queue == "lookup") nativeAccountLookup(uid) else if(queue=="sellerReviews"||queue=="sellerReviewReports")showReviewQueue(uid,if(queue=="sellerReviews")"reviews" else "reports") else nativeAdminPage(uid, queue, label)
                    }
                }.setNegativeButton(t("cancel"), null).show()
        }
    }

    private fun nativeAccountLookup(uid: String) {
        val generation = ++adminGeneration
        val form = col().apply { setPadding(px(16), px(8), px(16), px(8)) }
        val account = editField(form, t("adminAccountId"), "", "")
        account.filters = arrayOf(android.text.InputFilter.LengthFilter(128))
        val dialog = dialogBuilder(R.drawable.limba_premium_admin).setTitle(t("adminAccountLookup")).setView(form)
            .setPositiveButton(t("adminAccountLookup"), null).setNegativeButton(t("cancel"), null).create()
        adminDialog = dialog
        dialog.setOnShowListener {
            val submit = dialog.getButton(AlertDialog.BUTTON_POSITIVE)
            submit.setOnClickListener {
                val target = account.text.toString().trim()
                if (!target.matches(Regex("[A-Za-z0-9_-]{1,128}")) || !adminCurrent(uid, generation)) return@setOnClickListener
                submit.isEnabled = false
                backend.adminCall(uid, "lookupAdminAccount", mapOf("uid" to target)) { row ->
                    if (!adminCurrent(uid, generation) || !dialog.isShowing) return@adminCall
                    submit.isEnabled = true
                    if (row == null) { toast(t("featureUnavailable")); return@adminCall }
                    dialog.dismiss()
                    nativeAccountDetails(uid, target, row)
                }
            }
        }
        dialog.show()
    }

    private fun nativeAccountSummary(row: JSONObject): String = listOf(
        "adminAccountVerified" to "emailVerified", "adminAccountDisabled" to "disabled",
        "adminAccountRestricted" to "restricted", "adminDeletionLock" to "deletion"
    ).joinToString(" · ") { (label, key) -> t(label) + ": " + (if (row.optBoolean(key)) "✓" else "–") } +
        " · " + t("adminDealerStatus") + ": " + row.optString("dealerStatus", "–")

    private fun nativeAccountDetails(uid: String, target: String, row: JSONObject) {
        val generation = ++adminGeneration
        val builder = dialogBuilder(R.drawable.limba_premium_admin).setTitle(target).setMessage(nativeAccountSummary(row))
            .setNegativeButton(t("cancel"), null)
        if (target != uid && !row.optBoolean("deletion")) builder.setPositiveButton(t(if (row.optBoolean("restricted")) "adminLift" else "adminRestrict")) { _, _ ->
            if (adminCurrent(uid, generation)) nativeAdminAction(uid, "restrictAccount", mapOf("uid" to target, "active" to !row.optBoolean("restricted")), true) { showNativeAdmin(uid) }
        }
        adminDialog = builder.show()
    }

    private fun nativeAdminPage(uid: String, queue: String, titleKey: String, cursor: String? = null) {
        val generation = ++adminGeneration
        val content = col().apply { setPadding(px(16), px(8), px(16), px(8)) }
        content.addView(text(t("loading"), 14f, muted))
        val dialog = dialogBuilder().setTitle(t(titleKey)).setView(ScrollView(this).apply { addView(content) })
            .setNegativeButton(t("cancel"), null).setNeutralButton(t("adminConsole")) { _, _ -> if (adminCurrent(uid, generation)) showNativeAdmin(uid) }.show()
        adminDialog = dialog
        val args = mutableMapOf<String, Any>("queue" to queue)
        if (cursor != null) args["cursor"] = cursor
        backend.adminCall(uid, "listAdminCases", args) { result ->
            if (!adminCurrent(uid, generation) || !dialog.isShowing) return@adminCall
            content.removeAllViews()
            val items = result?.optJSONArray("items")
            if (items == null) { content.addView(text(t("featureUnavailable"), 14f, muted)); return@adminCall }
            if (items.length() == 0) content.addView(text(t("adminEmpty"), 14f, muted))
            for (i in 0 until items.length()) {
                val item = items.optJSONObject(i) ?: continue
                val id = item.optString("id"); val row = item.optJSONObject("data") ?: continue
                val status = row.optString("status")
                val review = if (row.isNull("reviewStatus")) "" else row.optString("reviewStatus")
                val summary = when(queue) {
                    "accounts" -> nativeAccountSummary(row)
                    "packages" -> row.optString("name") + " · " + (if (row.optBoolean("active")) "✓" else "–")
                    "packageAssignments" -> row.optString("packageId") + " · " + java.text.DateFormat.getDateInstance().format(java.util.Date(row.optLong("expiresAt")))
                    "restrictions" -> listOf(t("adminAccountRestricted") + ": " + row.optBoolean("active"), t("adminDeletionLock") + ": " + row.optBoolean("deletion"), if (row.optJSONObject("proposal") != null) t("adminPendingDecision") else "").joinToString(" · ")
                    else -> listOf("companyName", "status", "reviewStatus", "listingId", "threadId", "reporterUid", "reason", "actor", "action", "target", "createdAt").mapNotNull { key -> if (row.isNull(key)) null else row.optString(key).takeIf { it.isNotBlank() } }.joinToString(" · ")
                }
                content.addView(text(id, 14f, ink, true)); content.addView(text(summary, 13f, muted))
                val risk = row.optJSONArray("riskHints")
                if (risk != null) {
                    val allowed = setOf("riskLowPrice", "riskPriceChange", "riskDuplicateListing", "riskSamePhoto", "riskPayment", "riskLink", "riskSpam", "riskSameBytes", "riskVisualPhoto", "riskUploadBurst", "riskListingBurst", "riskCrossAccountDuplicate", "riskListedDomain")
                    val hints = (0 until risk.length()).map { risk.optString(it) }.filter { it in allowed }
                    if (hints.isNotEmpty()) content.addView(text(t("riskNotice") + ": " + hints.joinToString(" · ") { t(it) }, 13f, muted))
                }
                if (row.optString("revocationProposalId").isNotBlank()) content.addView(text(t("adminPendingDecision"), 13f, muted))
                fun action(label: String, name: String, body: Map<String, Any>, reason: Boolean = true) {
                    content.addView(btn(t(label), false) {
                        if (adminCurrent(uid, generation)) { dialog.dismiss(); nativeAdminAction(uid, name, body, reason) { nativeAdminPage(uid, queue, titleKey, cursor) } }
                    })
                }
                when (queue) {
                    "packages" -> if (row.optBoolean("active")) action("dealerPackageRetire", "saveDealerPackage", mapOf("packageId" to id, "active" to false))
                    "packageAssignments" -> if (id != uid) action("dealerPackageRemove", "assignDealerPackage", mapOf("uid" to id, "remove" to true))
                    "accounts" -> if (id != uid && !row.optBoolean("deletion")) action(if (row.optBoolean("restricted")) "adminLift" else "adminRestrict", "restrictAccount", mapOf("uid" to id, "active" to !row.optBoolean("restricted")))
                    "restrictions" -> if (id != uid && !row.optBoolean("deletion")) action(if (row.optBoolean("active")) "adminLift" else "adminRestrict", "restrictAccount", mapOf("uid" to id, "active" to !row.optBoolean("active")))
                    "dealers" -> if (id != uid) when (status) {
                        "pending" -> { action("dealerApprove", "reviewDealer", mapOf("uid" to id, "decision" to "approved")); action("dealerReject", "reviewDealer", mapOf("uid" to id, "decision" to "rejected")) }
                        "approved" -> {
                            val proposal = row.optString("revocationProposalId")
                            action(if (proposal.isBlank()) "dealerRevoke" else "adminSecondApproval", "revokeDealer", if (proposal.isBlank()) mapOf("uid" to id) else mapOf("uid" to id, "proposalId" to proposal))
                        }
                        else -> Unit
                    }
                    "deletion" -> if (id != uid) when(status) {
                        "pending" -> action("adminReview", "reviewDeletion", mapOf("uid" to id), false)
                        "in_review" -> action("adminSecondApproval", "approveDeletion", mapOf("uid" to id), false)
                        else -> Unit
                    }
                    "accountAppeals" -> if(status in setOf("pending","in_review")&&id!=uid){
                        action("appealReject","limbaAccountAppeal",mapOf("action" to "reject","uid" to id,"generation" to row.optString("generation")))
                        action("adminLift","limbaAccountAppeal",mapOf("action" to "accept","uid" to id,"generation" to row.optString("generation")))
                    }
                    "listingReports", "chatReports" -> if (review.isBlank()) {
                        if (queue == "listingReports") action("adminHold", "reviewReport", mapOf("queue" to queue, "id" to id, "action" to "hold"))
                        action("adminDismiss", "reviewReport", mapOf("queue" to queue, "id" to id, "action" to "dismiss"))
                    } else if (queue == "listingReports" && review == "held" && row.optString("listingId").isNotBlank()) action("adminRelease", "releaseListingHold", mapOf("listingId" to row.optString("listingId")))
                }
                content.addView(space(12))
            }
            if (queue in setOf("packages", "packageAssignments")) content.addView(btn(t(if (queue == "packages") "dealerPackageCreate" else "dealerPackageAssign"), false) {
                if (adminCurrent(uid, generation)) { dialog.dismiss(); nativePackageForm(uid, queue, titleKey) }
            })
            val next = if (result == null || result.isNull("next")) null else result.optString("next").takeIf { it.isNotBlank() && it != cursor }
            if (next != null) content.addView(btn(t("adminMore"), false) { if (adminCurrent(uid, generation)) { dialog.dismiss(); nativeAdminPage(uid, queue, titleKey, next) } })
        }
    }

    private fun nativePackageForm(uid: String, queue: String, titleKey: String) {
        val generation = ++adminGeneration
        val create = queue == "packages"
        val form = col().apply { setPadding(px(16), px(8), px(16), px(8)) }
        val target = if (!create) editField(form, t("adminAccountId"), "", "") else null
        val id = editField(form, t("dealerPackageId"), "", "")
        val name = if (create) editField(form, t("dealerPackageName"), "", "") else null
        val duration = if (!create) editField(form, t("dealerPackageDuration"), "", "", true) else null
        val reason = editField(form, t("adminDecisionReason"), "", "")
        val dialog = dialogBuilder(R.drawable.limba_premium_dealer).setTitle(t(if (create) "dealerPackageCreate" else "dealerPackageAssign"))
            .setView(ScrollView(this).apply { addView(form) }).setPositiveButton(t("saveChanges"), null).setNegativeButton(t("cancel"), null).create()
        adminDialog = dialog
        dialog.setOnShowListener {
            val button = dialog.getButton(AlertDialog.BUTTON_POSITIVE)
            button.setOnClickListener {
                if (!adminCurrent(uid, generation)) return@setOnClickListener
                val packageId = id.text.toString().trim()
                val why = reason.text.toString().trim()
                if (!packageId.matches(Regex("[A-Za-z0-9_-]{1,128}")) || why.isBlank() || why.length > 500) { toast(t("adminDecisionReason")); return@setOnClickListener }
                val args = mutableMapOf<String, Any>("packageId" to packageId, "reason" to why)
                if (create) {
                    val title = name?.text?.toString()?.trim().orEmpty()
                    if (title.isBlank() || title.length > 80) { toast(t("dealerPackageName")); return@setOnClickListener }
                    args["name"] = title; args["active"] = true
                } else {
                    val account = target?.text?.toString()?.trim().orEmpty()
                    val days = duration?.text?.toString()?.toIntOrNull()
                    if (!account.matches(Regex("[A-Za-z0-9_-]{1,128}")) || days == null || days !in 1..365) { toast(t("dealerPackageDuration")); return@setOnClickListener }
                    args["uid"] = account; args["durationDays"] = days
                }
                button.isEnabled = false
                backend.adminCall(uid, if (create) "saveDealerPackage" else "assignDealerPackage", args) { result ->
                    if (!adminCurrent(uid, generation) || !dialog.isShowing) return@adminCall
                    if (result == null) { button.isEnabled = true; toast(t("featureUnavailable")); return@adminCall }
                    dialog.dismiss(); toast(t("adminUpdated")); nativeAdminPage(uid, queue, titleKey)
                }
            }
        }
        dialog.show()
    }

    private fun nativeAdminAction(uid: String, name: String, args: Map<String, Any>, requiresReason: Boolean, reload: () -> Unit) {
        val generation = ++adminGeneration
        val form = col().apply { setPadding(px(16), px(8), px(16), px(8)) }
        form.addView(text(args.values.joinToString(" · "), 14f, ink))
        val field = if (requiresReason) editField(form, t("adminDecisionReason"), "", "").apply { filters = arrayOf(android.text.InputFilter.LengthFilter(500)) } else null
        val dialog = dialogBuilder(R.drawable.limba_premium_admin).setTitle(t("adminConfirm")).setView(form).setPositiveButton(t("saveChanges"), null).setNegativeButton(t("cancel"), null).create()
        adminDialog = dialog
        dialog.setOnShowListener {
            val save = dialog.getButton(AlertDialog.BUTTON_POSITIVE)
            save.setOnClickListener {
                if (!adminCurrent(uid, generation)) return@setOnClickListener
                val reason = field?.text?.toString()?.trim().orEmpty()
                if (requiresReason && reason.isBlank()) { field?.error = t("adminDecisionReason"); return@setOnClickListener }
                save.isEnabled = false
                backend.adminCall(uid, name, if (requiresReason) args + ("reason" to reason) else args) { result ->
                    if (!adminCurrent(uid, generation) || !dialog.isShowing) return@adminCall
                    if (result == null) { save.isEnabled = true; toast(t("featureUnavailable")); return@adminCall }
                    dialog.dismiss(); toast(t(if (result.optBoolean("pendingApproval")) "adminPendingDecision" else "adminUpdated")); reload()
                }
            }
        }
        dialog.show()
    }

    private fun showDealerApplication() {
        val form = col().apply { setPadding(px(18), px(9), px(18), px(9)) }
        val company = editField(form, t("dealerCompany"), dealerApplication?.optString("companyName").orEmpty(), "")
        company.filters = arrayOf(android.text.InputFilter.LengthFilter(120))
        val dialog = dialogBuilder(R.drawable.limba_premium_dealer).setTitle(t("dealerApply")).setView(form)
            .setPositiveButton(t("dealerSend"), null).setNegativeButton(t("cancel"), null).create()
        dialog.setOnShowListener {
            val submit = dialog.getButton(AlertDialog.BUTTON_POSITIVE)
            submit.setOnClickListener {
                val name = company.text.toString().trim()
                if (name.length < 2) {
                    company.error = t("dealerCompany")
                    return@setOnClickListener
                }
                submit.isEnabled = false
                backend.saveDealerApplication(name) { error ->
                    submit.isEnabled = true
                    if (error == null) {
                        dialog.dismiss()
                        toast(t(if (cloudUser?.isEmailVerified == true) "dealerPending" else "dealerVerificationRequired"))
                    } else toast(t("dealerSaveError"))
                }
            }
        }
        dialog.show()
    }

    private fun showDealerReview() {
        backend.pendingDealers { rows, error ->
            if (isFinishing || isDestroyed) return@pendingDealers
            val dialog = dialogBuilder(R.drawable.limba_premium_dealer).setTitle(t("dealerReview")).setNegativeButton(t("cancel"), null)
            if (error != null || rows.isEmpty()) {
                dialog.setMessage(t(if (error == null) "dealerQueueEmpty" else "dealerLoadError")).show()
                return@pendingDealers
            }
            val choices = rows.map { it.optString("companyName") + "\n" + it.optString("email") }.toTypedArray()
            dialog.setItems(choices) { _, selected ->
                val application = rows[selected]
                if (application.optString("id") == cloudUser?.uid) { toast(t("dealerNoOwnReview")); return@setItems }
                fun review(approved: Boolean) {
                    val reviewer = cloudUser?.uid ?: return
                    val form = col().apply { setPadding(px(16), px(8), px(16), px(8)) }
                    val reason = editField(form, t("adminDecisionReason"), "", "")
                    val confirm = dialogBuilder(R.drawable.limba_premium_admin).setTitle(t("adminDecisionReason")).setView(form)
                        .setPositiveButton(t("saveChanges"), null).setNegativeButton(t("cancel"), null).create()
                    confirm.setOnShowListener {
                        val save = confirm.getButton(AlertDialog.BUTTON_POSITIVE)
                        save.setOnClickListener {
                            val value = reason.text.toString().trim()
                            if (value.isEmpty() || value.length > 500 || cloudUser?.uid != reviewer) return@setOnClickListener
                            save.isEnabled = false
                            backend.reviewDealer(application.optString("id"), approved, value) { saveError ->
                                if (isFinishing || isDestroyed || cloudUser?.uid != reviewer) return@reviewDealer
                                if (saveError != null) { toast(t("dealerSaveError")); save.isEnabled = true }
                                else { confirm.dismiss(); showDealerReview() }
                            }
                        }
                    }
                    confirm.show()
                }
                dialogBuilder(R.drawable.limba_premium_dealer).setTitle(application.optString("companyName"))
                    .setMessage(application.optString("email"))
                    .setPositiveButton(t("dealerApprove")) { _, _ -> review(true) }
                    .setNeutralButton(t("dealerReject")) { _, _ -> review(false) }
                    .setNegativeButton(t("cancel"), null).show()
            }.show()
        }
    }

    private fun showFirebaseAuthForm(mode: String, contact: Boolean = false) {
        val layout=col().apply { setPadding(px(16),px(8),px(16),px(8)) }
        val email=editField(layout,t("email"),"","name@example.com")
        email.inputType=InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
        val password=if(mode!="reset")editField(layout,t("password"),"","")else null
        password?.inputType=InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        val confirm=if(mode=="register")editField(layout,t("confirmPassword"),"","")else null
        confirm?.inputType=InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        val accountType = if (mode == "register") {
            layout.addView(label(t("accountType")))
            Spinner(this).apply {
                background = c(if (darkMode) paper else mist, 16, border)
                contentDescription = t("accountType")
                adapter = ArrayAdapter(fieldTheme(), android.R.layout.simple_spinner_dropdown_item,
                    listOf(t("privateSeller"), t("dealer")))
                layout.addView(this, lp(-1, 48))
            }
        } else null
        val companySection = col()
        val company = if (accountType != null) {
            layout.addView(companySection)
            companySection.visibility = View.GONE
            val field = editField(companySection, t("dealerCompany"), "", "")
            field.filters = arrayOf(android.text.InputFilter.LengthFilter(120))
            accountType.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
                override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
                    companySection.visibility = if (position == 1) View.VISIBLE else View.GONE
                }

                override fun onNothingSelected(parent: AdapterView<*>?) {
                    companySection.visibility = View.GONE
                }
            }
            field
        } else null
        val title=when(mode){"register"->t("register");"reset"->t("forgotPassword");else->t("login")}
        dialogBuilder().setTitle(title).setView(layout)
            .setPositiveButton(title, null).setNegativeButton(t("cancel")) { _, _ -> if (contact) clearPendingContact() }
            .setOnCancelListener { if (contact) clearPendingContact() }.create().also { dialog ->
                dialog.setOnShowListener {
                    val positive=dialog.getButton(AlertDialog.BUTTON_POSITIVE)
                    positive.setOnClickListener {
                        val address=email.text.toString().trim()
                        val pass=password?.text?.toString() ?: ""
                        if(!android.util.Patterns.EMAIL_ADDRESS.matcher(address).matches()) {
                            toast(t("requiredFields"));return@setOnClickListener
                        }
                        if(mode=="register" && pass.length<8) {
                            toast(t("minPassword"));return@setOnClickListener
                        }
                        if(mode=="login" && pass.isEmpty()) {
                            toast(t("requiredFields"));return@setOnClickListener
                        }
                        if(mode=="register" && pass != confirm?.text.toString()) {
                            toast(t("passwordsMismatch"));return@setOnClickListener
                        }
                        val dealerName = if (accountType?.selectedItemPosition == 1) company?.text?.toString()?.trim().orEmpty() else null
                        if (dealerName != null && dealerName.length < 2) {
                            company?.error = t("dealerCompany")
                            return@setOnClickListener
                        }
                        positive.isEnabled=false
                        val done:(String?)->Unit={ error ->
                            positive.isEnabled=true
                            if(error!=null)toast(error)else{
                                dialog.dismiss();toast(if(mode=="register"||mode=="reset")t("checkEmail") else t("login"))
                            }
                        }
                        when(mode){
                            "register"->backend.register(address,pass,dealerName,done)
                            "reset"->backend.resetPassword(address,done)
                            else->backend.signIn(address,pass,done)
                        }
                    }
                }
                dialog.show()
            }
    }
    private fun showRegister() {
        val layout=col().apply {setPadding(px(16),px(8),px(16),px(6))}
        val username=editField(layout,t("username"),"", "3–32")
        val pass=editField(layout,t("password"),"",t("minPassword"))
        val confirm=editField(layout,t("confirmPassword"),"","")
        pass.inputType=InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        confirm.inputType=InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        dialogBuilder(R.drawable.limba_profile).setTitle(t("localRegister")).setMessage(t("previewNotSynced"))
            .setView(layout).setPositiveButton(t("register"),null).setNegativeButton(t("cancelPreview"),null)
            .create().also{dlg->
                dlg.setOnShowListener { dlg.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                    val name=username.text.toString().trim().lowercase(Locale.ROOT)
                    val password=pass.text.toString()
                    val all=JSONObject(prefs.getString("previewAccounts","{}")?:"{}")
                    when {
                        !name.matches(Regex("[a-z0-9._-]{3,32}"))||name=="limba" ->toast(t("requiredFields"))
                        password.length<6 ->toast(t("minPassword"))
                        password!=confirm.text.toString() ->toast(t("passwordsMismatch"))
                        all.has(name) ->toast(t("accountExists"))
                        else->{
                            val salt=ByteArray(16).also { SecureRandom().nextBytes(it) }.joinToString(""){ "%02x".format(it.toInt() and 255) }
                            all.put(name,JSONObject().put("salt",salt).put("hash",hashPassword(password,salt)))
                            prefs.edit().putString("previewAccounts",all.toString()).putString("previewUser",name).apply()
                            previewUser=name;dlg.dismiss();render();toast(t("previewRegistered"))
                        }
                    }
                } }
                dlg.show()
            }
    }
    private fun passportField(parent: LinearLayout, heading: String, value: String, maxChars: Int): EditText {
        parent.addView(label(heading))
        val field = EditText(this).apply {
            setText(value); textSize = 14f; minLines = 2; maxLines = 4
            setTextColor(ink); setHintTextColor(muted)
            hint = t("sellerClaims")
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_MULTI_LINE
            filters = arrayOf(android.text.InputFilter.LengthFilter(maxChars))
            setPadding(px(12),px(9),px(12),px(9))
            background = c(if (darkMode) paper else mist, 16, border)
        }
        parent.addView(field, lp(-1, 83))
        return field
    }

    private fun draftStorageKey(uid: String) = "listingDraft:$uid"

    private fun saveDraftOnDevice(draft: DraftSession) {
        prefs.edit().putString(draftStorageKey(draft.uid), JSONObject().put("draftId", draft.id)
            .put("revision", draft.revision).put("fields", draft.fields).put("dirty", draft.dirty).put("step", wizardResumeStep(draft.step)).toString()).apply()
    }

    private fun readLocalDraft(uid: String): DraftSession? = runCatching {
        val data = JSONObject(prefs.getString(draftStorageKey(uid), null) ?: return null)
        DraftSession(uid, data.getString("draftId"), data.getLong("revision"), data.getJSONObject("fields"), data.optBoolean("dirty"), wizardResumeStep(data.optInt("step")))
    }.getOrNull()

    private fun remoteDraft(uid: String, data: JSONObject?): DraftSession? = data?.takeIf { it.optString("state") == "open" }?.let {
        DraftSession(uid, it.getString("draftId"), it.getLong("revision"), it.getJSONObject("fields"), false)
    }

    private fun showCarForm(existing: JSONObject? = null) {
        val isPreview = previewUser.isNotBlank()
        if(!isPreview && cloudUser==null){showAccount();return}
        if(!isPreview && cloudUser?.isEmailVerified!=true){
            toast(t("verifiedRequired"));showAccount();return
        }
        if (openingDraft || listingEditor?.isShowing == true) return
        val user = cloudUser
        if (existing != null || isPreview || user == null) {
            renderCarForm(existing, null)
            return
        }
        val uid = user.uid
        openingDraft = true
        backend.readListingDraft { data, error ->
            openingDraft = false
            if (isDestroyed || uid != cloudUser?.uid) return@readListingDraft
            val local = readLocalDraft(uid)
            val cloud = remoteDraft(uid, data)
            when {
                cloud != null && local?.dirty == true && (cloud.id != local.id || cloud.revision != local.revision) -> {
                    chooseDraftConflict {
                        val chosen = if (it) cloud.copy(fields = local.fields, dirty = true) else cloud
                        saveDraftOnDevice(chosen)
                        renderCarForm(null, chosen)
                    }
                }
                cloud != null -> renderCarForm(null, local?.takeIf { it.dirty } ?: cloud.copy(step = local?.takeIf { it.id==cloud.id }?.step ?: 0))
                error != null && local != null -> renderCarForm(null, local)
                local?.dirty == true && local.revision == 0L && data?.optString("draftId") != local.id -> renderCarForm(null, local)
                else -> {
                    if (data != null || error == null) {prefs.edit().remove(draftStorageKey(uid)).apply();draftPhotoStore.clear(uid)}
                    renderCarForm(null, DraftSession(uid, UUID.randomUUID().toString(), 0, JSONObject(), false))
                }
            }
        }
    }

    private fun chooseDraftConflict(result: (Boolean) -> Unit) {
        dialogBuilder(R.drawable.limba_premium_edit).setTitle(t("draftConflict")).setMessage(t("draftConflictHelp"))
            .setPositiveButton(t("draftUseDevice")) { _, _ -> result(true) }
            .setNeutralButton(t("draftUseCloud")) { _, _ -> result(false) }
            .setNegativeButton(t("cancel"), null).show()
    }

    private fun renderCarForm(existing: JSONObject?, draft: DraftSession?) {
        val isPreview = previewUser.isNotBlank()
        val initial = existing ?: draft?.fields
        val content = col().apply { pad(this, 18, 6) }
        val stageLabel = text(t("vehicleProfile"), 14f, orange, true).apply {
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
            if (Build.VERSION.SDK_INT >= 28) isAccessibilityHeading = true
        }
        content.addView(stageLabel)
        val draftStatus = text("", 13f, muted).apply { accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE }
        if (draft != null) content.addView(draftStatus)
        val categoryStage = col()
        val vehicleStage = col()
        val technicalStage = col()
        val equipmentStage = col()
        val historyStage = col()
        val photosStage = col()
        val priceStage = col()
        val locationStage = col()
        val previewStage = col()
        val publishStage = col()
        val uploadProgress = android.widget.ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            visibility = View.GONE; contentDescription = t("photoNumber")
        }
        val uploadStatus = text("", 14f, muted).apply {
            visibility = View.GONE
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
        }
        val stages = listOf(categoryStage, vehicleStage, technicalStage, equipmentStage, historyStage, photosStage, priceStage, locationStage, previewStage, publishStage)
        val steps = (1..10).map { "wizardStep$it" }
        val wizard = existing == null
        var step = draft?.step?.let(::wizardResumeStep) ?: 0
        var reached = step
        val progress = android.widget.ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal).apply { max=10; contentDescription=t("vehicleProfile") }
        val stepControls = mutableListOf<TextView>()
        val jumpRows = col()
        if(wizard){content.addView(progress,lp(-1,12));content.addView(jumpRows);content.addView(text(t("wizardRequired"),12f,muted))}
        val col = vehicleStage
        content.addView(space(8))
        for (stage in stages) content.addView(stage)
        categoryStage.addView(text(t("vehicleProfile"),16f,ink,true))
        locationStage.addView(text(t("wizardContact"),13f,muted))
        publishStage.addView(text(t("wizardConfirm"),18f,ink,true))
        publishStage.addView(uploadProgress, lp(-1, -2))
        publishStage.addView(uploadStatus)
        val makeList=mutableListOf<String>()
        brands.optJSONArray("makes")?.let {arr->for(i in 0 until arr.length())makeList.add(arr.optString(i))}
        val makeLabel = label(t("make")+" *")
        col.addView(makeLabel)
        val makeField=autoComplete(initial?.optString("make")?:"",t("make"),makeList) { }.apply { id = View.generateViewId() }
        makeLabel.labelFor = makeField.id
        col.addView(makeField,lp(-1,-2))
        val modelLabel = label(t("model")+" *")
        col.addView(modelLabel)
        val initialModels=mutableListOf<String>()
        brands.optJSONObject("models")?.optJSONArray(canonicalBrand(makeField.text.toString()))?.let { arr ->
            for(i in 0 until arr.length())initialModels.add(arr.optString(i))
        }
        val modelField=autoComplete(initial?.optString("model")?:"",t("model"),initialModels){}.apply { id = View.generateViewId() }
        modelLabel.labelFor = modelField.id
        col.addView(modelField,lp(-1,-2))
        val extension=editField(col,t("modelExtension"),initial?.optString("modelExtension")?:"",t("modelExtensionHint"))
        makeField.addTextChangedListener(object:android.text.TextWatcher {
            override fun beforeTextChanged(s:CharSequence?,start:Int,count:Int,after:Int){}
            override fun onTextChanged(s:CharSequence?,start:Int,before:Int,count:Int){
                val arr=brands.optJSONObject("models")?.optJSONArray(canonicalBrand(s.toString()))
                val choices=mutableListOf<String>();if(arr!=null)for(i in 0 until arr.length())choices.add(arr.optString(i))
                modelField.setAdapter(ArrayAdapter(fieldTheme(),android.R.layout.simple_dropdown_item_1line,choices))
            }
            override fun afterTextChanged(s:android.text.Editable?){}
        })
        val year=editField(technicalStage,t("firstReg")+" *",initial?.optString("year")?:"","2013",true)
        val mileage=editField(technicalStage,t("mileage")+" *",initial?.optString("mileage")?:"","km",true)
        val power=editField(technicalStage,t("power")+" *",initial?.optString("power")?:"","PS",true)
        val engineName=editField(technicalStage,t("engineName"),initial?.optString("engineName")?:"",t("engineInfo"))
        val engineCapacity=editField(technicalStage,t("engineCapacity"),initial?.optString("engineCapacity")?.takeUnless{it=="null"}?:"","cm³",true)
        technicalStage.addView(actionButton("engineReferenceTitle",false){
            val key=canonicalBrand(makeField.text.toString()).trim().lowercase(java.util.Locale.ROOT)+"|"+modelField.text.toString().trim().lowercase(java.util.Locale.ROOT)
            val y=year.text.toString().trim().toIntOrNull()
            val variants=brands.optJSONObject("engineReference")?.optJSONArray(key)
            val results=mutableListOf<String>()
            if(y!=null && y in 1984..2027 && variants!=null)for(i in 0 until variants.length()){
                val row=variants.optJSONArray(i)?:continue;val years=row.optJSONArray(3)?:continue
                if((0 until years.length()).none{years.optInt(it)==y})continue
                results.add(listOf(row.optString(0).takeIf{it.isNotBlank()}?.plus(" L"),row.optString(1).takeIf{it.isNotBlank()}?.plus(" cyl"),row.optString(2)).filterNotNull().joinToString(" · "))
            }
            val eea=runCatching {
                val snapshot=JSONObject(assets.open("eea-engine-reference.json").bufferedReader().use{it.readText()})
                val source=snapshot.getJSONObject("source")
                require(snapshot.optInt("schemaVersion")==1 && source.optString("authority")=="EEA" && source.optString("status")=="final" && Regex("[a-f0-9]{64}").matches(source.optString("sha256")) && y!=null && source.optInt("registrationYear")==y)
                fun eeaKey(value:String)=value.trim().replace(Regex("\\s+")," ").lowercase(java.util.Locale.ROOT)
                val make=eeaKey(canonicalBrand(makeField.text.toString()));val model=eeaKey(modelField.text.toString())
                val rows=snapshot.getJSONArray("models")
                val matches=mutableListOf<String>()
                for(i in 0 until rows.length()){
                    val item=rows.optJSONObject(i)?:continue
                    if(item.optString("make")!=make || item.optString("model")!=model)continue
                    val entries=item.optJSONArray("variants")?:continue
                    for(j in 0 until entries.length()){
                        val v=entries.optJSONObject(j)?:continue
                        fun checked(name:String,max:Int):Int? {
                            if(v.isNull(name))return null
                            val n=v.opt(name) as? Number ?: throw IllegalArgumentException("Invalid reference")
                            require(n.toDouble()==n.toInt().toDouble() && n.toInt() in 1..max);return n.toInt()
                        }
                        val capacity=checked("capacityCm3",12000);val power=checked("powerKw",2000);val fuel=v.optString("fuelSource")
                        if((capacity!=null||power!=null)&&fuel.isNotBlank()&&fuel.length<=120)matches.add(listOfNotNull(capacity?.let{"$it cm³"},power?.let{"$it kW"},fuel).joinToString(" · "))
                    }
                    break
                }
                if(matches.isEmpty())"" else "\n\n"+t("eeaReferenceTitle")+" "+y+"\n"+matches.joinToString("\n")+"\n"+t("eeaReferenceNote")
            }.getOrDefault("")
            dialogBuilder(R.drawable.limba_car).setTitle(t("engineReferenceTitle")).setMessage((if(results.isEmpty())t("engineReferenceEmpty") else results.joinToString("\n"))+"\n\n"+t("engineReferenceNote")+eea).setPositiveButton(android.R.string.ok,null).show()
        })
        val optionalSpecInputs=mutableMapOf<String,EditText>()
        if(smartSpecUiEnabled()) {
            optionalSpecInputs["equipmentText"]=editField(equipmentStage,t("equipmentText"),initial?.optString("equipmentText").orEmpty(),"")
            for(range in smartSpecRanges.values)optionalSpecInputs[range.field]=editField(technicalStage,t(range.field),initial?.optString(range.field)?.takeUnless{it=="null"}.orEmpty(),"").apply {
                inputType=android.text.InputType.TYPE_CLASS_NUMBER or android.text.InputType.TYPE_NUMBER_FLAG_DECIMAL
            }
        }
        val price=editField(priceStage,t("price")+" *",initial?.optString("price")?:"","€",true)
        val city=editField(locationStage,t("location")+" *",initial?.optString("city")?:"",t("location"))
        var locationId = initial?.optString("placeId").orEmpty()
        var locationCity = initial?.optString("city").orEmpty()
        var locationCountry = initial?.optString("country").orEmpty()
        fun spinner(label:String,values:List<Pair<String,String>>, section: LinearLayout = col):Spinner {
            section.addView(this.label(label));return Spinner(this).apply {
                adapter=ArrayAdapter(fieldTheme(),android.R.layout.simple_spinner_dropdown_item,values.map{it.second})
                background=c(paper,12,border);section.addView(this,lp(-1,51));tag=values.map { it.first }
            }
        }
        val country=spinner(t("country"),countries.map { it.first to "${it.second} ${countryName(it.first)}" }, locationStage)
        initial?.let {country.setSelection(countries.indexOfFirst{c->c.first==it.optString("country")}.coerceAtLeast(0))}
        if (listingSearchEnabled) locationStage.addView(btn(t("selectLocation"), false) {
            val code = countries[country.selectedItemPosition].first
            chooseLocality(code, city.text.toString().trim()) { place ->
                locationId = place?.id.orEmpty()
                if (place != null) {
                    locationCity = place.name
                    locationCountry = place.country
                    city.setText(place.name)
                }
            }
        })
        fun knownPlaceId(): String = locationId.takeIf {
            city.text.toString().trim() == locationCity && countries[country.selectedItemPosition].first == locationCountry
        }.orEmpty()
        val fuels=listOf("petrol","diesel","hybrid","electric")
        val fuel=spinner(t("fuel"),fuels.map { it to t(it) },technicalStage)
        initial?.let {fuel.setSelection(fuels.indexOf(it.optString("fuel")).coerceAtLeast(0))}
        val gearbox=listOf("manual","automatic")
        val trans=spinner(t("transmission"),gearbox.map { it to t(it) },technicalStage)
        initial?.let {trans.setSelection(gearbox.indexOf(it.optString("transmission")).coerceAtLeast(0))}
        val bodies=listOf("suv","sedan","wagon","hatchback","coupe")
        val body=spinner(t("body"),bodies.map { it to t(it) },categoryStage)
        initial?.let {body.setSelection(bodies.indexOf(it.optString("body")).coerceAtLeast(0))}
        val conditions=listOf("used","new")
        val condition=spinner(t("carCondition"),conditions.map { it to t(if(it=="used")"conditionUsed"else "conditionNew") },historyStage)
        initial?.let {condition.setSelection(conditions.indexOf(it.optString("condition")).coerceAtLeast(0))}
        val warrantyValues = listOf("unknown","yes","no")
        val warranty = if(backend.warrantyEnabled || previewUser.isNotBlank()) spinner(t("compareWarranty")+" · "+t("sellerClaims"),warrantyValues.map { it to t(when(it){"yes"->"officialYes";"no"->"officialNo";else->"officialUnknown"}) },historyStage).apply { setSelection(warrantyValues.indexOf(initial?.optString("warrantyStatus")).coerceAtLeast(0)) } else null
        val accidents=listOf("unknown","no","yes")
        val accident=spinner(t("accidentCar"),accidents.map { it to t(if(it=="unknown")"accidentUnknown"else if(it=="yes")"accidentYes"else "accidentNo") },historyStage)
        initial?.let {accident.setSelection(accidents.indexOf(it.optString("accidentStatus")).coerceAtLeast(0))}
        val note=editField(historyStage,t("conditionShort"),initial?.optString("conditionNote")?:"",t("conditionShortHint"))
        historyStage.addView(text(t("vehiclePass"),19f,ink,true))
        historyStage.addView(text(t("sellerClaims"),12f,muted))
        val service=passportField(historyStage,t("serviceHistory"),initial?.optString("serviceHistory")?:"",500)
        val mods=passportField(equipmentStage,t("tuningDetails"),initial?.optString("modificationNotes")?:"",500)
        val docs=passportField(historyStage,t("documentNotes"),initial?.optString("documentNotes")?:"",240)
        val report = existing?.optJSONObject("batteryReport")
        val batteryGroup = col().apply { visibility = if (fuel.selectedItemPosition == fuels.indexOf("electric")) View.VISIBLE else View.GONE }
        batteryGroup.addView(label(t("batteryReport")))
        val batteryHealth = editField(batteryGroup, t("batteryHealth"), report?.optString("health") ?: initial?.optString("batteryHealth").orEmpty(), "%").apply {
            inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL
        }
        val batteryDate = editField(batteryGroup, t("batteryMeasuredAt"), report?.optString("measuredAt") ?: initial?.optString("batteryMeasuredAt").orEmpty(), "YYYY-MM-DD")
        val batteryIssuer = editField(batteryGroup, t("batteryIssuer"), report?.optString("issuer") ?: initial?.optString("batteryIssuer").orEmpty(), t("batteryIssuer"))
        val batteryUrl = editField(batteryGroup, t("batteryUrl"), report?.optString("url") ?: initial?.optString("batteryUrl").orEmpty(), "https://").apply {
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
        }
        technicalStage.addView(batteryGroup)
        fuel.onItemSelectedListener = object : android.widget.AdapterView.OnItemSelectedListener {
            override fun onNothingSelected(parent: android.widget.AdapterView<*>?) {}
            override fun onItemSelected(parent: android.widget.AdapterView<*>?, view: View?, position: Int, id: Long) {
                batteryGroup.visibility = if (fuels[position] == "electric") View.VISIBLE else View.GONE
            }
        }
        val approvedDealer = dealerApplication?.optString("status") == "approved"
        val sellerTypes = if (approvedDealer) listOf("privateSeller", "dealer") else listOf("privateSeller")
        val customsValues=listOf("unknown","cleared","importRequired")
        val customs=spinner(t("customsInListingCountry"),listOf("unknown" to t("customsUnknown"),"cleared" to t("customsCleared"),"importRequired" to t("customsRequired")),priceStage)
        val initialCustoms=initial?.optString("customsStatus").orEmpty().takeIf { existing==null || existing.optString("customsCountry")==existing.optString("country") }
        customs.setSelection(customsValues.indexOf(initialCustoms).coerceAtLeast(0))
        val seller=spinner(t("sellerType"),sellerTypes.map { it to t(it) }, priceStage)
        seller.setSelection(initial?.takeIf { it.has("sellerType") }?.let { sellerTypes.indexOf(it.optString("sellerType")).coerceAtLeast(0) }
            ?: if (approvedDealer) 1 else 0)
        if (!approvedDealer && !isPreview) priceStage.addView(text(t("dealerListingHint"), 13f, muted))
        equipmentStage.addView(label(t("vehicleDescription")+" *"))
        val desc=EditText(this).apply { setTextColor(ink);minLines=3;maxLines=6;setPadding(px(13),px(10),px(13),px(10));background=c(paper,12,border) }
        desc.setText(initial?.optString("description") ?: "")
        equipmentStage.addView(desc,lp(-1,110))
        val photoControls = col()
        val photoFields = linkedMapOf<Int, Pair<Spinner, EditText>>()
        val categories = listOf("") + photoKinds
        var renderedPhotoSources = emptyList<String>()
        fun showPhotoFields(slots: List<Pair<Int, String>>, initial: JSONObject?) {
            photoFields.clear()
            photoControls.removeAllViews()
            renderedPhotoSources = slots.map { it.second }
            for ((slot, source) in slots) {
                val value = initial?.optJSONObject(slot.toString())
                photoControls.addView(label("${t("photoNumber")} ${slot + 1}" + if (slot == 0) " · " + t("photoCover") else ""))
                photoControls.addView(ImageView(this).apply {
                    scaleType = ImageView.ScaleType.CENTER_CROP
                    contentDescription = "${t("photoNumber")} ${slot + 1}"
                    if (existing == null) {
                        com.bumptech.glide.Glide.with(this@MainActivity).load(Uri.parse(source))
                            .diskCacheStrategy(com.bumptech.glide.load.engine.DiskCacheStrategy.NONE)
                            .skipMemoryCache(true).centerCrop().into(this)
                    } else loadListingPhoto(source, this)
                }, lp(-1, 108))
                val type = Spinner(this).apply {
                    background = c(if (darkMode) paper else mist, 16, border)
                    contentDescription = t("photoDetails")
                    adapter = ArrayAdapter(fieldTheme(), android.R.layout.simple_spinner_dropdown_item,
                        categories.map { if (it.isBlank()) t("noInfo") else photoKindLabel(it) })
                    setSelection(categories.indexOf(value?.optString("kind").orEmpty()).coerceAtLeast(0))
                }
                photoControls.addView(space(6))
                photoControls.addView(type, lp(-1, 48))
                val caption = editField(photoControls, t("photoNote"), value?.optString("note").orEmpty(), t("photoNote"))
                caption.filters = arrayOf(android.text.InputFilter.LengthFilter(160))
                photoFields[slot] = type to caption
                if (existing == null && !isPreview) {
                    val actions = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
                    fun move(delta: Int) {
                        val target = slot + delta
                        if (slot !in pickedImages.indices || target !in pickedImages.indices) return
                        java.util.Collections.swap(pickedImages, slot, target)
                        updatePickedPhotos()
                    }
                    val up = btn("↑", false) { move(-1) }.apply {
                        contentDescription = t("photoMoveUp") + " " + (slot + 1)
                        isEnabled = slot > 0
                    }
                    val down = btn("↓", false) { move(1) }.apply {
                        contentDescription = t("photoMoveDown") + " " + (slot + 1)
                        isEnabled = slot < pickedImages.lastIndex
                    }
                    val remove = btn(t("removeCompanyPhoto"), false) {
                        if (slot in pickedImages.indices) { pickedImages.removeAt(slot); updatePickedPhotos() }
                    }
                    actions.addView(up, LinearLayout.LayoutParams(0, -2, 1f))
                    actions.addView(down, LinearLayout.LayoutParams(0, -2, 1f))
                    actions.addView(remove, LinearLayout.LayoutParams(0, -2, 3f))
                    photoControls.addView(actions)
                    val uri = Uri.parse(source)
                    val uid = cloudUser?.uid
                    val renderer = renderPickedPhotoFields
                    fun current(): Boolean = !isDestroyed && !isFinishing && cloudUser?.uid == uid &&
                        backend.auth?.currentUser?.uid == uid && renderer != null && renderer === renderPickedPhotoFields &&
                        photoControls.isShown && uri in pickedImages
                    val quality = text("", 12f, muted)
                    photoControls.addView(quality)
                    Thread {
                        val dims = runCatching {
                            val bounds = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
                            contentResolver.openInputStream(uri)?.use { android.graphics.BitmapFactory.decodeStream(it, null, bounds) }
                            bounds.outWidth to bounds.outHeight
                        }.getOrDefault(0 to 0)
                        runOnUiThread {
                            if (quality.isAttachedToWindow && current()) quality.text = when {
                                dims.first <= 0 || dims.second <= 0 -> t("photoProcessingFailed")
                                dims.first < 640 || dims.second < 480 -> t("photoLowResolution")
                                else -> ""
                            }
                        }
                    }.start()
                    photoControls.addView(btn(t("replacePhoto"), false) {
                        chooseManagedPhoto { replacement ->
                            if (current() && replacement !in pickedImages) {
                                pickedImages[pickedImages.indexOf(uri)] = replacement
                                updatePickedPhotos()
                            }
                        }
                    })
                    var editingPhoto = false
                    fun transform(operation: String,margins:IntArray?=null) {
                        if (editingPhoto || !current()) return
                        editingPhoto = true
                        quality.text = t("loading")
                        Thread {
                            var temp: File? = null
                            val processed = runCatching {
                                val bytes = backend.prepareListingPhoto(uri, operation, margins)
                                try {
                                    val directory = File(cacheDir, "listing-photos").apply { mkdirs() }
                                    File.createTempFile("vehicle-edit-", ".jpg", directory).also { file ->
                                        temp = file
                                        file.writeBytes(bytes)
                                    }
                                } finally { bytes.fill(0) }
                            }
                            runOnUiThread {
                                editingPhoto = false
                                val file = processed.getOrNull()
                                if (file == null || !current()) {
                                    temp?.delete()
                                    if (current()) quality.text = t("photoProcessingFailed")
                                } else {
                                    val replacement = runCatching { FileProvider.getUriForFile(this@MainActivity, "$packageName.listing-photos", file) }.getOrNull()
                                    if (replacement == null) { file.delete(); quality.text = t("photoProcessingFailed") }
                                    else {
                                        stagedCameraFiles.add(file)
                                        pickedImages[pickedImages.indexOf(uri)] = replacement
                                        renderedPhotoSources = renderedPhotoSources.map { if (it == source) replacement.toString() else it }
                                        updatePickedPhotos()
                                    }
                                }
                            }
                        }.start()
                    }
                    photoControls.addView(btn(t("photoRotate"), false) { transform("rotate") })
                    photoControls.addView(btn(t("photoCrop"), false) {
                        if(!editingPhoto && current()){
                            editingPhoto=true
                            Thread {
                                val bitmap=runCatching{
                                    val bytes=backend.prepareListingPhoto(uri,"none")
                                    try{BitmapFactory.decodeByteArray(bytes,0,bytes.size) ?: error("Invalid image")}finally{bytes.fill(0)}
                                }.getOrNull()
                                runOnUiThread {
                                    if(bitmap==null||!current()){
                                        bitmap?.recycle();editingPhoto=false
                                        if(current())quality.text=t("photoProcessingFailed")
                                    }else{
                                        val margins=IntArray(4)
                                        val layout=LinearLayout(this@MainActivity).apply{orientation=LinearLayout.VERTICAL;setPadding(16,8,16,8)}
                                        val preview=object:View(this@MainActivity){
                                            override fun onDraw(canvas:android.graphics.Canvas){
                                                super.onDraw(canvas)
                                                if(bitmap.isRecycled||width<=0||height<=0)return
                                                val crop=freeListingPhotoCropBounds(bitmap.width,bitmap.height,margins)
                                                val scale=minOf(width.toFloat()/crop.width,height.toFloat()/crop.height)
                                                val w=crop.width*scale;val h=crop.height*scale
                                                canvas.drawBitmap(bitmap,android.graphics.Rect(crop.x,crop.y,crop.x+crop.width,crop.y+crop.height),android.graphics.RectF((width-w)/2,(height-h)/2,(width+w)/2,(height+h)/2),android.graphics.Paint(android.graphics.Paint.FILTER_BITMAP_FLAG))
                                            }
                                        }.apply{contentDescription=t("photoCrop")}
                                        layout.addView(preview,LinearLayout.LayoutParams(-1,(180*resources.displayMetrics.density).toInt()))
                                        listOf("photoCropLeft","photoCropTop","photoCropRight","photoCropBottom").forEachIndexed{i,key->
                                            val label=text(t(key)+" 0%",13f,muted)
                                            layout.addView(label)
                                            val slider=android.widget.SeekBar(this@MainActivity).apply{max=95;contentDescription=t(key)}
                                            slider.setOnSeekBarChangeListener(object:android.widget.SeekBar.OnSeekBarChangeListener{
                                                override fun onProgressChanged(bar:android.widget.SeekBar,value:Int,fromUser:Boolean){
                                                    val bounded=minOf(value,95-margins[(i+2)%4])
                                                    if(value!=bounded){bar.progress=bounded;return}
                                                    margins[i]=bounded;label.text=t(key)+" "+bounded+"%";preview.invalidate()
                                                }
                                                override fun onStartTrackingTouch(bar:android.widget.SeekBar){}
                                                override fun onStopTrackingTouch(bar:android.widget.SeekBar){}
                                            })
                                            layout.addView(slider)
                                        }
                                        val scroll=ScrollView(this@MainActivity).apply{addView(layout)}
                                        var confirmed=false
                                        val dialog=dialogBuilder(R.drawable.limba_camera).setTitle(t("photoCrop")).setView(scroll)
                                            .setNegativeButton(t("cancel"),null)
                                            .setPositiveButton(t("saveChanges")){_,_->confirmed=true}.create()
                                        dialog.setOnDismissListener{
                                            bitmap.recycle();editingPhoto=false
                                            if(confirmed&&current())transform("freeCrop",margins.copyOf())
                                        }
                                        dialog.show()
                                    }
                                }
                            }.start()
                        }
                    })
                }
            }
        }
        if(!isPreview && existing==null){
            clearPickedPhotos()
            photosStage.addView(space(12))
            photoDraftOwner=draft?.uid
            photosStage.addView(text(t(if(draft!=null&&backend.draftPhotoLocalEnabled)"draftPhotoDeviceInfo" else "draftPhotosLocal"), 13f, muted))
            photosStage.addView(text(t("photoGuide"), 13f, muted))
            photosStage.addView(btn(t("choosePhoto"), false) { pickListingPhotos() })
            if(backend.scanEnabled)photosStage.addView(brandedButton(btn("Limba Scan",false){openLocalScan()}, "scan"))
            photosStage.addView(btn(permissionText("Foto aufnehmen", "Take photo"), false) { requestListingCamera() })
            photosStage.addView(btn(permissionText("Fotoauswahl löschen", "Clear selected photos"), false) {
                clearPickedPhotos()
                updatePickedPhotos()
            })
            if(draft!=null&&backend.draftPhotoLocalEnabled){
                val storageStatus=text("",13f,muted).apply{accessibilityLiveRegion=View.ACCESSIBILITY_LIVE_REGION_POLITE}
                fun current(generation:Long,id:String)=!isDestroyed&&backend.auth?.currentUser?.uid==draft.uid&&photoDraftOwner==draft.uid&&photoDraftGeneration==generation&&draft.id==id&&backend.draftPhotoLocalEnabled
                val keep=actionButton("draftPhotoKeep",false){
                    val id=draft.id;val generation=photoDraftGeneration;val selection=pickedImages.toList()
                    if(selection.isEmpty()||!current(generation,id))return@actionButton
                    storageStatus.text=t("loading")
                    Thread{
                        val bytes=mutableListOf<ByteArray>()
                        val success=runCatching{
                            for(uri in selection){check(current(generation,id));bytes.add(backend.prepareListingPhoto(uri,"none"))}
                            draftPhotoStore.save(draft.uid,id,bytes){current(generation,id)}
                        }.getOrDefault(false)
                        bytes.forEach{it.fill(0)}
                        runOnUiThread{if(current(generation,id)&&storageStatus.isAttachedToWindow)storageStatus.text=t(if(success)"draftSaved" else "featureUnavailable")}
                    }.start()
                }
                val load=actionButton("draftPhotoRestore",false){
                    val id=draft.id;val generation=photoDraftGeneration
                    if(pickedImages.isNotEmpty()||!current(generation,id))return@actionButton
                    storageStatus.text=t("loading")
                    Thread{
                        val temp=mutableListOf<File>()
                        val success=runCatching{
                            val bytes=draftPhotoStore.load(draft.uid,id)?:return@runCatching false
                            try{
                                val directory=File(cacheDir,"listing-photos").apply{mkdirs()}
                                for(photo in bytes){check(current(generation,id));val file=File.createTempFile("vehicle-draft-view-",".jpg",directory);temp.add(file);file.writeBytes(photo)}
                            }finally{bytes.forEach{it.fill(0)}}
                            true
                        }.getOrDefault(false)
                        runOnUiThread{
                            if(success&&current(generation,id)&&pickedImages.isEmpty()&&storageStatus.isAttachedToWindow){
                                val uris=runCatching{temp.map{FileProvider.getUriForFile(this@MainActivity,"$packageName.listing-photos",it)}}.getOrNull()
                                if(uris!=null){stagedCameraFiles.addAll(temp);pickedImages.addAll(uris);updatePickedPhotos(false);storageStatus.text=t("draftSaved")}
                                else{temp.forEach{it.delete()};storageStatus.text=t("featureUnavailable")}
                            }else{temp.forEach{it.delete()};if(current(generation,id)&&storageStatus.isAttachedToWindow)storageStatus.text=t("draftPhotoMissing")}
                        }
                    }.start()
                }
                photosStage.addView(keep);photosStage.addView(load)
                photosStage.addView(actionButton("draftPhotoDelete",false){photoDraftGeneration++;draftPhotoStore.clear(draft.uid);storageStatus.text=t("draftDiscarded")})
                photosStage.addView(storageStatus)
            }
            pickedImagesLabel=text("0 / 6",12f,muted)
            photosStage.addView(pickedImagesLabel)
            renderPickedPhotoFields = {
                val bySource = mutableMapOf<String, JSONObject>()
                for ((slot, fields) in photoFields) {
                    val source = renderedPhotoSources.getOrNull(slot) ?: continue
                    val kind = categories[fields.first.selectedItemPosition.coerceIn(categories.indices)]
                    bySource[source] = JSONObject().put("kind", kind).put("note", fields.second.text.toString())
                }
                val current = JSONObject()
                pickedImages.forEachIndexed { index, uri -> bySource[uri.toString()]?.let { current.put(index.toString(), it) } }
                showPhotoFields(pickedImages.mapIndexed { index, uri -> index to uri.toString() }, current)
            }
        } else if (!isPreview && existing != null) {
            showPhotoFields(listingPhotos(existing), existing.optJSONObject("photoDetails"))
        }
        photosStage.addView(photoControls)
        val scroll=ScrollView(this);scroll.addView(content)
        val autosaveHandler = Handler(Looper.getMainLooper())
        var savingDraft = false
        var editorClosed = false
        var stopAutosave = false
        var pendingPublish: (() -> Unit)? = null
        lateinit var editor: AlertDialog
        val textFields = listOf(
            Triple("make", makeField, 35), Triple("model", modelField, 65), Triple("modelExtension", extension, 40),
            Triple("year", year, 4), Triple("mileage", mileage, 12), Triple("power", power, 10),
            Triple("engineName", engineName, 80), Triple("engineCapacity", engineCapacity, 10),
            Triple("price", price, 12), Triple("city", city, 90), Triple("conditionNote", note, 240),
            Triple("description", desc, 3000), Triple("serviceHistory", service, 500), Triple("modificationNotes", mods, 500),
            Triple("documentNotes", docs, 240), Triple("batteryHealth", batteryHealth, 16),
            Triple("batteryMeasuredAt", batteryDate, 10), Triple("batteryIssuer", batteryIssuer, 120), Triple("batteryUrl", batteryUrl, 500)
        ) + optionalSpecInputs.map { (key,field) -> Triple(key,field,if(key=="equipmentText")500 else 10) }
        fun currentDraftFields(): JSONObject = JSONObject().apply {
            val selectedFuel = fuels[fuel.selectedItemPosition]
            for ((key, edit, limit) in textFields) {
                if (selectedFuel == "electric" || key=="batteryCapacityKwh" || !key.startsWith("battery")) put(key, edit.text.toString().trim().take(limit))
            }
            put("country", countries[country.selectedItemPosition].first)
            put("fuel", selectedFuel)
            put("transmission", gearbox[trans.selectedItemPosition])
            put("body", bodies[body.selectedItemPosition])
            put("condition", conditions[condition.selectedItemPosition])
            put("accidentStatus", accidents[accident.selectedItemPosition])
            warranty?.let { put("warrantyStatus",warrantyValues[it.selectedItemPosition]) }
            put("sellerType", sellerTypes[seller.selectedItemPosition])
            put("customsStatus",customsValues[customs.selectedItemPosition])
            knownPlaceId().takeIf { it.isNotEmpty() }?.let { put("placeId", it) }
        }
        fun captureDraftFields() {
            if (draft == null || stopAutosave || backend.auth?.currentUser?.uid != draft.uid) return
            val current = currentDraftFields()
            val names = current.keys().asSequence().toSet() + draft.fields.keys().asSequence().toSet()
            if (names.all { current.optString(it) == draft.fields.optString(it) }) return
            draft.fields = current
            draft.dirty = true
            saveDraftOnDevice(draft)
        }
        fun flushDraft() {
            if (draft == null || stopAutosave || backend.auth?.currentUser?.uid != draft.uid || savingDraft) return
            if (!draft.dirty) {
                val publish = pendingPublish
                pendingPublish = null
                publish?.invoke()
                return
            }
            savingDraft = true
            draftStatus.text = t("draftSaving")
            val snapshot = draft.fields
            backend.saveListingDraft(draft.id, draft.revision, snapshot) { revision, error ->
                savingDraft = false
                if (stopAutosave || cloudUser?.uid != draft.uid || isDestroyed) return@saveListingDraft
                if (revision == null || error != null) {
                    pendingPublish = null
                    draftStatus.text = t("draftDeviceOnly")
                    if (!editorClosed && error.orEmpty().contains("another device", ignoreCase = true)) {
                        backend.readListingDraft { latest, _ ->
                            if (!editor.isShowing || cloudUser?.uid != draft.uid) return@readListingDraft
                            val cloud = remoteDraft(draft.uid, latest)
                            if (cloud != null) {
                                chooseDraftConflict { useLocal ->
                                    if (useLocal) {
                                        draft.id = cloud.id
                                        draft.revision = cloud.revision
                                        saveDraftOnDevice(draft)
                                        flushDraft()
                                    } else {
                                        stopAutosave = true
                                        saveDraftOnDevice(cloud)
                                        editor.dismiss()
                                        renderCarForm(null, cloud)
                                    }
                                }
                            } else if (latest != null && latest.optString("draftId") == draft.id) {
                                stopAutosave = true
                                prefs.edit().remove(draftStorageKey(draft.uid)).apply()
                                draftPhotoStore.clear(draft.uid)
                                editor.dismiss()
                                toast(t(if (latest.optString("state") == "published") "carPublished" else "draftDiscarded"))
                            }
                        }
                    }
                } else {
                    draft.revision = revision
                    draft.dirty = draft.fields !== snapshot
                    draftStatus.text = t("draftSaved")
                    saveDraftOnDevice(draft)
                    if (draft.dirty || pendingPublish != null) flushDraft()
                }
            }
        }
        val autosave = Runnable { flushDraft() }
        fun scheduleDraftSave() {
            if (editorClosed || stopAutosave) return
            reached=minOf(reached,step);stepControls.forEachIndexed { index,control -> control.isEnabled=index<=reached&&index<8 }
            if(draft==null)return
            captureDraftFields()
            autosaveHandler.removeCallbacks(autosave)
            autosaveHandler.postDelayed(autosave, 800)
        }
        fun showStep(dialog: AlertDialog) {
            stages.forEachIndexed { index, stage ->
                stage.visibility = if ((wizard && index == step) || (!wizard && index < 8)) View.VISIBLE else View.GONE
            }
            stageLabel.text = if (wizard) "${step + 1} / 10 · ${t(steps[step])}" else t("vehicleProfile")
            progress.setProgress(step+1, motionEnabled())
            reached=maxOf(reached,step)
            draft?.let { it.step=wizardResumeStep(step);saveDraftOnDevice(it) }
            stepControls.forEachIndexed { index,control -> control.isEnabled=index<=reached && index<8;control.isSelected=index==step }
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).text = when {
                wizard && step < 9 -> t("draftNext")
                isPreview -> t("savePreviewCar")
                existing != null -> t("editAd")
                else -> t("publish")
            }
            dialog.getButton(AlertDialog.BUTTON_NEGATIVE).text = t(if (wizard && step > 0) "draftBack" else "cancel")
            dialog.getButton(AlertDialog.BUTTON_NEUTRAL).visibility = if (draft != null && step == 0) View.VISIBLE else View.GONE
            scroll.scrollTo(0, 0)
        }
        fun validStage(index:Int):Boolean {
            fun integer(field:EditText,min:Int,max:Int)=wizardValidInteger(field.text.toString(),min,max)
            if(index==2 && smartSpecRanges.values.any{range->optionalSpecInputs[range.field]?.text?.toString()?.trim()?.let{it.isNotBlank()&&smartSpecNumber(it,range.min,range.max)==null}==true})return false
            if(index==3 && (optionalSpecInputs["equipmentText"]?.text?.length?:0)>500)return false
            return when(index){
                1 -> canonicalBrand(makeField.text.toString()).length in 2..35 && modelField.text.toString().trim().length in 1..65 && extension.text.toString().trim().length<=40
                2 -> integer(year,1950,java.util.Calendar.getInstance().get(java.util.Calendar.YEAR)+1) && integer(mileage,0,1500000) && integer(power,1,2000) && (engineCapacity.text.isBlank()||integer(engineCapacity,0,12000)) && engineName.text.length<=80
                3 -> desc.text.toString().trim().length in 15..3000 && mods.text.length<=500
                4 -> note.text.length<=240 && service.text.length<=500 && docs.text.length<=240
                5 -> isPreview || pickedImages.isNotEmpty()
                6 -> integer(price,1,999999999)
                7 -> city.text.toString().trim().length in 1..90
                else -> true
            }
        }
        if(wizard){
            for(index in 0 until step)if(!validStage(index)){step=index;break}
            reached=step
            (0..9).chunked(5).forEach { group ->
                val line=row()
                group.forEach { index ->
                    val control=btn((index+1).toString(),false) {
                        if(!stopAutosave && pendingPublish==null && index<=reached && index<8 && (0 until index).all(::validStage)){step=index;showStep(editor)}
                    }.apply { contentDescription="${index+1} · ${t(steps[index])}";minimumHeight=px(48) }
                    stepControls.add(control);line.addView(control,LinearLayout.LayoutParams(0,-2,1f))
                }
                jumpRows.addView(line)
            }
        }
        dialogBuilder(R.drawable.limba_add_car).setTitle(t("vehicleProfile")).setView(scroll)
            .setPositiveButton(if(isPreview)t("savePreviewCar")else if(existing!=null)t("editAd")else t("publish"),null)
            .setNegativeButton(t("cancel"),null).setNeutralButton(t("draftDiscard"), null)
            .create().also{dlg->
                editor = dlg
                listingEditor = dlg
                dlg.setOnDismissListener {
                    if (listingEditor === dlg) listingEditor = null
                    editorClosed = true
                    autosaveHandler.removeCallbacks(autosave)
                    if (!stopAutosave) { captureDraftFields(); flushDraft() }
                    renderPickedPhotoFields = null
                    pickedImagesLabel = null
                    photoDraftOwner=null
                    clearPickedPhotos()
                }
                dlg.setOnShowListener {
                    showStep(dlg)
                    draftStatus.text = t(if (draft?.dirty == true) "draftDeviceOnly" else if (draft?.revision != 0L) "draftSaved" else "draftPrivate")
                    for ((_, field) in textFields) field.addTextChangedListener(object : TextWatcher {
                        override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
                        override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) { scheduleDraftSave() }
                        override fun afterTextChanged(s: Editable?) = Unit
                    })
                    for (choice in listOfNotNull(fuel, trans, body, condition, accident, country, seller, customs, warranty)) {
                        val previous = choice.onItemSelectedListener
                        var selected = choice.selectedItemPosition
                        choice.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
                            override fun onNothingSelected(parent: AdapterView<*>?) { previous?.onNothingSelected(parent) }
                            override fun onItemSelected(parent: AdapterView<*>?, view: View?, position: Int, id: Long) {
                                previous?.onItemSelected(parent, view, position, id)
                                if (position != selected) { selected = position; if(choice===country)customs.setSelection(0);scheduleDraftSave() }
                            }
                        }
                    }
                    dlg.getButton(AlertDialog.BUTTON_NEGATIVE).setOnClickListener {
                        if (pendingPublish!=null || stopAutosave) return@setOnClickListener
                        if (wizard && step > 0) { step--; showStep(dlg) } else dlg.dismiss()
                    }
                    dlg.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener {
                        if (draft == null || savingDraft) return@setOnClickListener
                        dialogBuilder(R.drawable.limba_premium_delete).setTitle(t("draftDiscard")).setMessage(t("draftDiscardConfirm"))
                            .setPositiveButton(t("draftDiscard")) { _, _ ->
                                stopAutosave = true
                                fun discardDone(error: String?) {
                                    if (!dlg.isShowing) return
                                    if (error != null) { stopAutosave = false; toast(t("draftConflict")) }
                                    else {
                                        prefs.edit().remove(draftStorageKey(draft.uid)).apply()
                                        draftPhotoStore.clear(draft.uid)
                                        dlg.dismiss()
                                    }
                                }
                                if (draft.revision == 0L) discardDone(null)
                                else backend.discardListingDraft(draft.id, draft.revision, ::discardDone)
                            }.setNegativeButton(t("cancel"), null).show()
                    }
                    dlg.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener {
                    if(stopAutosave || pendingPublish!=null)return@setOnClickListener
                    if(wizard && step < 7){
                        if(!validStage(step)){toast(t("wizardRequired"));return@setOnClickListener}
                        captureDraftFields();flushDraft();step++;showStep(dlg);return@setOnClickListener
                    }
                    if(wizard && step==8){step=9;showStep(dlg);return@setOnClickListener}
                    if(wizard){
                        val invalid=(0..7).firstOrNull{!validStage(it)}
                        if(invalid!=null){step=invalid;showStep(dlg);toast(t("wizardRequired"));return@setOnClickListener}
                    }
                    val mk=canonicalBrand(makeField.text.toString());val mdl=modelField.text.toString().trim()
                     val modelExtension=extension.text.toString().trim().replace(Regex("\\s+")," ")
                     val fullTitle=listOf(mk,mdl,modelExtension).filter{it.isNotBlank()}.joinToString(" ")
                    val yr=year.text.toString().toIntOrNull();val km=mileage.text.toString().toIntOrNull();val hp=power.text.toString().toIntOrNull();val eur=price.text.toString().toIntOrNull()
                    val town=city.text.toString().trim();val description=desc.text.toString().trim()
                    val ccmText=engineCapacity.text.toString().trim()
                    val ccm=ccmText.toIntOrNull()
                    if(engineName.text.length>80||(ccmText.isNotEmpty()&&(ccm==null||ccm !in 0..12000))){toast(t("requiredFields"));return@setOnClickListener}
                    if(mk.length !in 2..35||mdl.length !in 1..65||modelExtension.length>40||fullTitle.length>110||yr==null||yr !in 1950..(java.util.Calendar.getInstance().get(java.util.Calendar.YEAR)+1)||km==null||km !in 0..1500000||hp==null||hp !in 1..2000||eur==null||eur !in 1..999999999||town.isBlank()||description.length<15){toast(t("requiredFields"));return@setOnClickListener}
                    val car=JSONObject().put("id",existing?.optString("id") ?: "preview-"+System.currentTimeMillis())
                        .put("uid",if(isPreview)previewUser else cloudUser?.uid ?: "")
                        .put("make",mk).put("model",mdl).put("modelExtension",modelExtension)
                        .put("clearModelExtension",existing?.optString("modelExtension")?.isNotBlank()==true && modelExtension.isBlank())
                        .put("year",yr).put("mileage",km).put("power",hp).put("price",eur)
                        .put("engineName",engineName.text.toString().trim().take(80))
                        .put("engineCapacity",ccm ?: JSONObject.NULL)
                        .put("clearEngineName",existing?.optString("engineName")?.isNotBlank()==true && engineName.text.isBlank())
                        .put("clearEngineCapacity",existing?.has("engineCapacity")==true && !existing.isNull("engineCapacity") && ccm==null)
                        .put("city",town).put("country",countries[country.selectedItemPosition].first).put("fuel",fuels[fuel.selectedItemPosition])
                        .put("transmission",gearbox[trans.selectedItemPosition]).put("body",bodies[body.selectedItemPosition])
                        .put("condition",conditions[condition.selectedItemPosition]).put("accidentStatus",accidents[accident.selectedItemPosition])
                        .put("conditionNote",note.text.toString().trim().take(240)).put("description",description.take(3000))
                        .put("serviceHistory",service.text.toString().trim().take(500))
                        .put("modificationNotes",mods.text.toString().trim().take(500))
                        .put("documentNotes",docs.text.toString().trim().take(240))
                        .put("clearServiceHistory",existing?.optString("serviceHistory")?.isNotBlank()==true && service.text.isBlank())
                        .put("clearModificationNotes",existing?.optString("modificationNotes")?.isNotBlank()==true && mods.text.isBlank())
                        .put("clearDocumentNotes",existing?.optString("documentNotes")?.isNotBlank()==true && docs.text.isBlank())
                        .put("sellerType",sellerTypes[seller.selectedItemPosition])
                        .put("customsStatus",customsValues[customs.selectedItemPosition]).put("customsCountry",countries[country.selectedItemPosition].first)
                        .put("contactEmail","")
                    warranty?.let { car.put("warrantyStatus",warrantyValues[it.selectedItemPosition]) }
                    for((field,input) in optionalSpecInputs){
                        val raw=input.text.toString().trim()
                        if(raw.isBlank()){if(existing?.has(field)==true)car.put(field,JSONObject.NULL);continue}
                        if(field=="equipmentText"){if(raw.length>500){input.error=t("requiredFields");return@setOnClickListener};car.put(field,raw)}
                        else {val range=smartSpecRanges.values.first{it.field==field};val value=smartSpecNumber(raw,range.min,range.max);if(value==null){input.error=t("requiredFields");return@setOnClickListener};car.put(field,value)}
                    }
                    val placeId = knownPlaceId()
                    if (placeId.isNotBlank()) car.put("placeId", placeId)
                    else if (existing?.has("placeId") == true) car.put("placeId", JSONObject.NULL)
                    val photos = JSONObject()
                    for ((slot, fields) in photoFields) {
                        val category = categories[fields.first.selectedItemPosition.coerceIn(categories.indices)]
                        val caption = fields.second.text.toString().trim()
                        if (category.isNotBlank() || caption.isNotBlank()) {
                            photos.put(slot.toString(), JSONObject().put("kind", category.ifBlank { "other" }).put("note", caption))
                        }
                    }
                    if (photos.length() > 0) car.put("photoDetails", photos)
                    else if (existing?.has("photoDetails") == true) car.put("photoDetails", JSONObject.NULL)
                    val rawHealth = batteryHealth.text.toString().trim()
                    val rawDate = batteryDate.text.toString().trim()
                    val issuer = batteryIssuer.text.toString().trim()
                    val url = batteryUrl.text.toString().trim()
                    if (car.optString("fuel") == "electric" && listOf(rawHealth, rawDate, issuer, url).any { it.isNotBlank() }) {
                        val health = rawHealth.replace(',', '.').toDoubleOrNull()
                        val date = runCatching { LocalDate.parse(rawDate) }.getOrNull()
                        if (health == null || !health.isFinite() || health !in 0.0..100.0 || date == null ||
                            rawDate.length != 10 || date.isAfter(LocalDate.now()) || issuer.length !in 1..120 ||
                            url.length > 500 || (url.isNotBlank() && !validHttps(url))) {
                            toast(t("batteryInvalid")); return@setOnClickListener
                        }
                        val data = JSONObject().put("health", health).put("measuredAt", rawDate).put("issuer", issuer)
                        if (url.isNotBlank()) data.put("url", url)
                        car.put("batteryReport", data)
                    } else if (existing?.has("batteryReport") == true) {
                        car.put("batteryReport", JSONObject.NULL)
                    }
                    if (wizard && step == 7) {
                        previewStage.removeAllViews()
                        pickedImages.forEachIndexed { index, photo ->
                            val caption = photoFields[index]?.second?.text?.toString().orEmpty()
                            val photoLabel = t("photoNumber") + " " + (index + 1) + if (index == 0) " · " + t("photoCover") else ""
                            previewStage.addView(ImageView(this).apply {
                                scaleType = ImageView.ScaleType.CENTER_CROP
                                contentDescription = photoLabel
                                com.bumptech.glide.Glide.with(this@MainActivity).load(photo).diskCacheStrategy(com.bumptech.glide.load.engine.DiskCacheStrategy.NONE).skipMemoryCache(true).centerCrop().into(this)
                            }, lp(-1, 212))
                            previewStage.addView(text(listOf(photoLabel, caption).filter { it.isNotBlank() }.joinToString(" · "), 13f, muted))
                        }
                        previewStage.addView(text(fullTitle, 23f, ink, true))
                        previewStage.addView(text(euro(eur), 21f, orange, true))
                        previewStage.addView(text("$town · ${countryName(car.optString("country"))} · ${number(km)} km", 14f, muted))
                        previewStage.addView(text(description, 15f, ink))
                        previewStage.addView(text(listOf(t(car.optString("fuel")),t(car.optString("transmission")),t(car.optString("body")),hp.toString()+" "+t("powerUnit")).joinToString(" · "),14f,muted))
                        previewStage.addView(text(t("photoNumber")+" · "+pickedImages.size,13f,muted))
                        captureDraftFields(); flushDraft(); step++; showStep(dlg)
                        return@setOnClickListener
                    }
                    if (isPreview) {
                        existing?.let { previewCars.remove(it) }
                        previewCars.add(0,car);savePreviewCars();dlg.dismiss();navigate("mine")
                        toast(t("previewSaved"))
                    } else {
                        if(existing==null && pickedImages.isEmpty()) {
                            toast(t("listingPhotos"));return@setOnClickListener
                        }
                        val publish = publish@{
                            if(draft!=null && cloudUser?.uid!=draft.uid)return@publish
                            val submit = dlg.getButton(AlertDialog.BUTTON_POSITIVE)
                            val cancel = dlg.getButton(AlertDialog.BUTTON_NEGATIVE)
                            submit.isEnabled = false
                            cancel.isEnabled = false
                            stopAutosave = true
                            autosaveHandler.removeCallbacks(autosave)
                            stepControls.forEach { it.isEnabled=false }
                            dlg.setCancelable(false)
                            val done: (String?) -> Unit = { error ->
                                if (dlg.isShowing) {
                                    submit.isEnabled = true
                                    cancel.isEnabled = true
                                    uploadProgress.visibility = View.GONE
                                    uploadStatus.visibility = View.GONE
                                    dlg.setCancelable(true)
                                    if (error != null) { stopAutosave=false;showStep(dlg);toast(error) } else {
                                        stopAutosave = true
                                        draft?.let { prefs.edit().remove(draftStorageKey(it.uid)).apply();draftPhotoStore.clear(it.uid) }
                                        dlg.dismiss(); navigate("mine"); toast(t("carPublished"))
                                    }
                                }
                            }
                            if (existing != null) backend.update(car, done)
                            else {
                                val selected = pickedImages.toList()
                                submit.text = t("loading")
                                uploadProgress.max = selected.size
                                uploadProgress.progress = 0
                                uploadProgress.visibility = View.VISIBLE
                                uploadStatus.text = t("loading") + " 0 / " + selected.size
                                uploadStatus.visibility = View.VISIBLE
                                backend.publish(car, selected, draft?.id, draft?.revision ?: 0, done) { completed, total ->
                                    if (dlg.isShowing) {
                                        uploadProgress.setProgress(completed, motionEnabled())
                                        uploadStatus.text = t("loading") + " " + completed + " / " + total
                                    }
                                }
                            }
                        }
                        if (draft != null) {
                            if(pendingPublish!=null)return@setOnClickListener
                            pendingPublish = { if (dlg.isShowing) publish() }
                            captureDraftFields(); flushDraft()
                        } else publish()
                    }
                } }
                dlg.show()
            }
    }
    private fun chooseManagedPhoto(action: (Uri) -> Unit) {
        if (mediaPickerOpen || mediaBusy) return
        val picker = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "image/*"
            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("image/jpeg", "image/png", "image/webp"))
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        mediaAction = action
        mediaPickerOpen = true
        try { startActivityForResult(picker, mediaPickerRequest) }
        catch (_: ActivityNotFoundException) {
            mediaPickerOpen = false; mediaAction = null; toast(t("featureUnavailable"))
        }
    }

    private fun mediaAccountValid(uid: String, generation: Int): Boolean =
        !isDestroyed && !isFinishing && cloudUser?.uid == uid && backend.auth?.currentUser?.uid == uid && mediaGeneration == generation

    private fun showListingMediaEditor(id: String) {
        val uid = cloudUser?.uid ?: return
        if (mediaBusy || mediaPickerOpen) return
        clearMediaAction()
        val generation = mediaGeneration
        backend.mediaEnabled("photoReplacementEnabled") { enabled ->
            if (!mediaAccountValid(uid, generation)) return@mediaEnabled
            if (!enabled) { toast(t("featureUnavailable")); return@mediaEnabled }
            backend.fetchServerListing(id) { car, _ ->
                if (!mediaAccountValid(uid, generation)) return@fetchServerListing
                if (car == null || car.optString("uid") != uid) { toast(t("listingUnavailable")); return@fetchServerListing }
                val array = car.optJSONArray("images")
                val expected = (0 until (array?.length() ?: 0)).map { array!!.optString(it) }
                if (expected.size !in 1..6 || expected.any { !validHttps(it) }) { toast(t("listingUnavailable")); return@fetchServerListing }
                val panel = col().apply { pad(this, 16, 12) }
                val status = text("", 13f, muted)
                val actions = mutableListOf<View>()
                fun submit(slot: Int, operation: String, uri: Uri?, margins:List<Int>?=null) {
                    if (!mediaAccountValid(uid, generation) || mediaBusy || mediaDialog?.isShowing != true) return
                    mediaBusy = true; actions.forEach { it.isEnabled = false }; status.text = t("loading")
                    backend.changeListingPhoto(uid, id, expected, slot, operation, uri, margins) { result ->
                        if (mediaAccountValid(uid, generation)) {
                            mediaBusy = false; actions.forEach { it.isEnabled = true }
                            if (result.isSuccess) { toast(t("saved")); if (mediaDialog?.isShowing == true) showListingMediaEditor(id) }
                            else status.text = t("replacePhotoFailed")
                        }
                    }
                }
                val transforms = mutableListOf<View>()
                expected.forEachIndexed { slot, url ->
                    panel.addView(text("${t("photoNumber")} ${slot + 1}", 15f, ink, true))
                    panel.addView(listingImage(url, "${t("photoNumber")} ${slot + 1}", 140))
                    val replace = btn(t("replacePhoto"), false) { chooseManagedPhoto { submit(slot, "replace", it) } }
                    actions.add(replace); panel.addView(replace)
                    for((operation,key) in listOf("rotate" to "photoRotate","crop" to "photoCrop")){
                        val label=t(key)+(if(operation=="crop")" (4:3)" else "")
                        val transform=btn(label,false){
                            dialogBuilder().setMessage(label+"?").setNegativeButton(t("cancel"),null)
                                .setPositiveButton(t("saveChanges")){_,_->submit(slot,operation,null)}.show()
                        }.apply{visibility=View.GONE}
                        transforms.add(transform);actions.add(transform);panel.addView(transform)
                    }
                    val freeCrop=actionButton("photoCrop",false){
                        val path=backend.rulePhotoPath(url.substringBefore("&token="))
                        if(path==null||!path.startsWith("listings/$uid/$id/")||!mediaAccountValid(uid,generation)||mediaBusy){status.text=t("photoProcessingFailed");return@actionButton}
                        mediaBusy=true;actions.forEach{it.isEnabled=false};status.text=t("loading")
                        backend.readRulePhoto(path){bytes->
                            if(!mediaAccountValid(uid,generation)||mediaDialog?.isShowing!=true){bytes?.fill(0);mediaBusy=false;return@readRulePhoto}
                            if(bytes==null){mediaBusy=false;actions.forEach{it.isEnabled=true};status.text=t("photoProcessingFailed");return@readRulePhoto}
                            Thread{
                                val bitmap=runCatching{
                                    val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true}
                                    BitmapFactory.decodeByteArray(bytes,0,bytes.size,bounds)
                                    require(bounds.outWidth>0&&bounds.outHeight>0&&bounds.outWidth.toLong()*bounds.outHeight<=24000000L)
                                    var sample=1
                                    while((bounds.outWidth.toLong()+sample-1)/sample>1600||(bounds.outHeight.toLong()+sample-1)/sample>1600)sample*=2
                                    val image=BitmapFactory.decodeByteArray(bytes,0,bytes.size,BitmapFactory.Options().apply{inSampleSize=sample})?:error("Invalid image")
                                    val orientation=runCatching{android.media.ExifInterface(java.io.ByteArrayInputStream(bytes)).getAttributeInt(android.media.ExifInterface.TAG_ORIENTATION,1)}.getOrDefault(1)
                                    val matrix=android.graphics.Matrix()
                                    when(orientation){2->matrix.setScale(-1f,1f);3->matrix.setRotate(180f);4->matrix.setScale(1f,-1f);5->{matrix.setRotate(90f);matrix.postScale(-1f,1f)};6->matrix.setRotate(90f);7->{matrix.setRotate(270f);matrix.postScale(-1f,1f)};8->matrix.setRotate(270f)}
                                    if(matrix.isIdentity)image else android.graphics.Bitmap.createBitmap(image,0,0,image.width,image.height,matrix,true).also{if(it!==image)image.recycle()}
                                }.getOrNull()
                                bytes.fill(0)
                                runOnUiThread{
                                    if(bitmap==null||!mediaAccountValid(uid,generation)||mediaDialog?.isShowing!=true){bitmap?.recycle();mediaBusy=false;if(mediaAccountValid(uid,generation)){actions.forEach{it.isEnabled=true};status.text=t("photoProcessingFailed")}}
                                    else{
                                        val margins=IntArray(4);val layout=col()
                                        val preview=object:View(this@MainActivity){
                                            override fun onDraw(canvas:android.graphics.Canvas){
                                                super.onDraw(canvas);if(bitmap.isRecycled||width<=0||height<=0)return
                                                val crop=freeListingPhotoCropBounds(bitmap.width,bitmap.height,margins)
                                                val scale=minOf(width.toFloat()/crop.width,height.toFloat()/crop.height);val w=crop.width*scale;val h=crop.height*scale
                                                canvas.drawBitmap(bitmap,android.graphics.Rect(crop.x,crop.y,crop.x+crop.width,crop.y+crop.height),android.graphics.RectF((width-w)/2,(height-h)/2,(width+w)/2,(height+h)/2),android.graphics.Paint(android.graphics.Paint.FILTER_BITMAP_FLAG))
                                            }
                                        }.apply{contentDescription=t("photoCrop")}
                                        layout.addView(preview,lp(-1,180))
                                        listOf("photoCropLeft","photoCropTop","photoCropRight","photoCropBottom").forEachIndexed{i,key->
                                            val label=text(t(key)+" 0%",13f,muted);layout.addView(label)
                                            val slider=android.widget.SeekBar(this@MainActivity).apply{max=95;contentDescription=t(key)}
                                            slider.setOnSeekBarChangeListener(object:android.widget.SeekBar.OnSeekBarChangeListener{
                                                override fun onProgressChanged(bar:android.widget.SeekBar,value:Int,fromUser:Boolean){
                                                    val bounded=minOf(value,95-margins[(i+2)%4]);if(value!=bounded){bar.progress=bounded;return}
                                                    margins[i]=bounded;label.text=t(key)+" "+bounded+"%";preview.invalidate()
                                                }
                                                override fun onStartTrackingTouch(bar:android.widget.SeekBar){}
                                                override fun onStopTrackingTouch(bar:android.widget.SeekBar){}
                                            });layout.addView(slider)
                                        }
                                        var confirmed=false
                                        val cropDialog=dialogBuilder(R.drawable.limba_camera).setTitle(t("photoCrop")).setView(ScrollView(this@MainActivity).apply{addView(layout)})
                                            .setNegativeButton(t("cancel"),null).setPositiveButton(t("saveChanges")){_,_->confirmed=true}.create()
                                        cropDialog.setOnDismissListener{
                                            bitmap.recycle();mediaBusy=false
                                            if(mediaAccountValid(uid,generation)&&mediaDialog?.isShowing==true){actions.forEach{it.isEnabled=true};status.text="";if(confirmed)submit(slot,"freeCrop",null,margins.toList())}
                                        };cropDialog.show()
                                    }
                                }
                            }.start()
                        }
                    }.apply{visibility=View.GONE}
                    transforms.add(freeCrop);actions.add(freeCrop);panel.addView(freeCrop)
                    if (expected.size > 1) {
                        val remove = btn(t("removeCompanyPhoto"), false) {
                            dialogBuilder().setMessage(t("confirmPhotoRemoval")).setNegativeButton(t("cancel"), null)
                                .setPositiveButton(t("removeCompanyPhoto")) { _, _ -> submit(slot, "remove", null) }.show()
                        }
                        actions.add(remove); panel.addView(remove)
                    }
                }
                if (expected.size < 6) {
                    val add = btn(t("addListingPhoto"), false) { chooseManagedPhoto { submit(expected.size, "add", it) } }
                    actions.add(add); panel.addView(add)
                }
                panel.addView(status)
                mediaDialog = dialogBuilder(R.drawable.limba_camera).setTitle(t("listingPhotos")).setView(ScrollView(this).apply { addView(panel) })
                    .setNegativeButton(t("cancel"), null).create().also { dlg ->
                        dlg.setOnDismissListener { if (mediaDialog === dlg && !mediaBusy) { mediaAction = null; mediaGeneration++ } }
                        dlg.show()
                    }
                backend.mediaEnabled("photoTransformEnabled"){enabled->
                    if(enabled&&mediaAccountValid(uid,generation)&&mediaDialog?.isShowing==true)transforms.forEach{it.visibility=View.VISIBLE}
                }
            }
        }
    }

    private fun dealerMediaImage(value: String, label: String): ImageView? {
        if (!value.startsWith("data:image/jpeg;base64,") || value.length > 214000) return null
        val bitmap = runCatching {
            val bytes = android.util.Base64.decode(value.substringAfter(','), android.util.Base64.DEFAULT)
            val opts = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
            android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
            require(opts.outWidth in 1..640 && opts.outHeight in 1..640)
            android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        }.getOrNull() ?: return null
        return ImageView(this).apply { contentDescription = label; scaleType = ImageView.ScaleType.FIT_CENTER; setImageBitmap(bitmap); layoutParams = lp(-1, 140) }
    }

    private fun showDealerMediaEditor() {
        val uid = cloudUser?.uid ?: return
        if (mediaBusy || mediaPickerOpen || dealerApplication?.optString("status") != "approved") return
        clearMediaAction()
        val generation = mediaGeneration
        backend.mediaEnabled("dealerMediaEnabled") { enabled ->
            if (!mediaAccountValid(uid, generation)) return@mediaEnabled
            if (!enabled) { toast(t("featureUnavailable")); return@mediaEnabled }
            backend.getDealerMedia(uid) { result ->
                if (!mediaAccountValid(uid, generation)) return@getDealerMedia
                val values = result.getOrNull() ?: run { toast(t("featureUnavailable")); return@getDealerMedia }
                val panel = col().apply { pad(this, 16, 12) }
                val status = text("", 13f, muted)
                val actions = mutableListOf<View>()
                fun submit(slot: String, uri: Uri?) {
                    if (!mediaAccountValid(uid, generation) || mediaBusy || mediaDialog?.isShowing != true) return
                    mediaBusy = true; actions.forEach { it.isEnabled = false }; status.text = t("loading")
                    backend.changeDealerMedia(uid, slot, uri) { saved ->
                        if (mediaAccountValid(uid, generation)) {
                            mediaBusy = false; actions.forEach { it.isEnabled = true }
                            if (saved.isSuccess) { toast(t("saved")); if (mediaDialog?.isShowing == true) showDealerMediaEditor() }
                            else status.text = t("replacePhotoFailed")
                        }
                    }
                }
                LimbaMediaPolicy.dealerSlots.forEachIndexed { index, slot ->
                    val label = if (index == 0) t("dealerLogo") else "${t("dealerPhoto")} $index"
                    panel.addView(text(label, 15f, ink, true))
                    dealerMediaImage(values[slot].orEmpty(), label)?.let { panel.addView(it) }
                    val change = btn(t("choosePhoto"), false) { chooseManagedPhoto { submit(slot, it) } }
                    actions.add(change); panel.addView(change)
                    if (!values[slot].isNullOrBlank()) {
                        val remove = btn(t("removeCompanyPhoto"), false) {
                            dialogBuilder().setMessage(t("confirmPhotoRemoval")).setNegativeButton(t("cancel"), null)
                                .setPositiveButton(t("removeCompanyPhoto")) { _, _ -> submit(slot, null) }.show()
                        }
                        actions.add(remove); panel.addView(remove)
                    }
                }
                panel.addView(status)
                mediaDialog = dialogBuilder(R.drawable.limba_camera).setTitle(t("dealerMediaTitle")).setView(ScrollView(this).apply { addView(panel) })
                    .setNegativeButton(t("cancel"), null).create().also { dlg ->
                        dlg.setOnDismissListener { if (mediaDialog === dlg && !mediaBusy) { mediaAction = null; mediaGeneration++ } }
                        dlg.show()
                    }
            }
        }
    }

    private fun showPhotoOrder(car: JSONObject) {
        val uid = cloudUser?.uid ?: return
        val expected = listingPhotos(car).map { it.second }
        if (expected.size < 2) return
        val order = expected.indices.toMutableList()
        val content = col().apply { setPadding(px(16), px(12), px(16), px(12)) }
        fun draw() {
            content.removeAllViews()
            order.forEachIndexed { slot, index ->
                val line = row()
                val image = ImageView(this).apply { scaleType = ImageView.ScaleType.CENTER_CROP }
                loadListingPhoto(expected[index], image)
                line.addView(image, lp(80, 60))
                line.addView(text(if (slot == 0) permissionText("Titelbild", "Cover") else (slot + 1).toString(), 13f, ink), LinearLayout.LayoutParams(0, -2, 1f))
                if (slot > 0) line.addView(btn("↑", false) { java.util.Collections.swap(order, slot, slot - 1); draw() })
                if (slot < order.lastIndex) line.addView(btn("↓", false) { java.util.Collections.swap(order, slot, slot + 1); draw() })
                content.addView(line)
            }
        }
        draw()
        val scroll = ScrollView(this).apply { addView(content) }
        dialogBuilder(R.drawable.limba_camera).setTitle(permissionText("Fotos sortieren", "Reorder photos")).setView(scroll)
            .setPositiveButton(permissionText("Speichern", "Save")) { _, _ ->
                if (cloudUser?.uid == uid) backend.reorderListingPhotos(car.optString("id"), expected, order.toList()) { result ->
                    if (!isDestroyed && cloudUser?.uid == uid) toast(if (result.isSuccess) permissionText("Fotos gespeichert", "Photos saved") else permissionText("Nicht gespeichert. Bitte neu laden.", "Not saved. Reload and try again."))
                }
            }.setNegativeButton(t("cancelPreview"), null).show()
    }
    private fun renderMine() {
        val main=container();toolbar(main,t("myAds"),{navigate("home")})
        val content=col().apply {setPadding(px(19),px(30),px(19),px(30))}
        content.addView(text(t("myAds"),23f,ink,true));content.addView(space(11))
        val own=if(previewUser.isNotBlank())
            previewCars.filter { it.optString("uid")==previewUser }
            else ownCars.toList()
        if(own.isEmpty())emptyState(content,t("noOwnCars"))
        own.forEach { car ->
            content.addView(previewCard(car));content.addView(space(6))
            if(previewUser.isBlank()) {
                content.addView(text(t("statusLabel")+": "+t("status"+car.optString("status","active").replaceFirstChar{it.uppercase()}),
                    13f,muted))
                content.addView(actionButton("editAd",false) {showCarForm(car)})
                if (listingPhotos(car).isNotEmpty()) content.addView(btn(t("listingPhotos"), false) { showListingMediaEditor(car.optString("id")) })
                if (listingPhotos(car).size > 1) content.addView(btn(permissionText("Fotos sortieren", "Reorder photos"), false) { showPhotoOrder(car) })
                listOf("active","paused","sold").forEach { status ->
                    if(status!=car.optString("status")) content.addView(btn(t("status"+status.replaceFirstChar{it.uppercase()}),false){
                        backend.status(car,status){error->if(error!=null)toast(error)}
                    })
                }
            }else content.addView(actionButton("editAd",false){showCarForm(car)})
            content.addView(actionButton("removeAd",false) {
                dialogBuilder(R.drawable.limba_premium_delete).setTitle(t("removeAd")).setMessage(t("removeConfirm"))
                    .setPositiveButton(t("removeAd")){_,_->
                        if(previewUser.isNotBlank()){
                            previewCars.remove(car);savePreviewCars();renderMine()
                        } else backend.remove(car){error->if(error!=null)toast(error)}
                    }
                    .setNegativeButton(t("cancelPreview"),null).show()
            });content.addView(space(16))
        }
        if(previewUser.isNotBlank()){content.addView(space(10));content.addView(text(t("previewNotSynced"),12f,muted))}
        body(main,content);navigation(main)
    }
    private fun showBackendInfo() {
        dialogBuilder(R.drawable.limba_profile).setTitle(t("registerToSell"))
            .setMessage(t("authUnavailable"))
            .setPositiveButton("OK",null).show()
    }
    private fun permissionText(german: String, english: String) = if (locale == "de") german else english

    private fun localScanSample(uri:Uri):LimbaScan.Sample {
        val bytes=ByteArray(5*1024*1024+1)
        try {
            val total=contentResolver.openInputStream(uri)?.use{stream->
                var n=0
                while(n<bytes.size){val read=stream.read(bytes,n,bytes.size-n);if(read<0)break;require(read>0);n+=read}
                n
            }?:error("Image unavailable")
            require(total in 1 until bytes.size)
            val bounds=BitmapFactory.Options().apply{inJustDecodeBounds=true}
            BitmapFactory.decodeByteArray(bytes,0,total,bounds)
            require(bounds.outMimeType in setOf("image/jpeg","image/png","image/webp")&&bounds.outWidth>0&&bounds.outHeight>0&&bounds.outWidth.toLong()*bounds.outHeight<=40000000L)
            var sample=1
            while(maxOf(bounds.outWidth,bounds.outHeight)/sample>256)sample*=2
            val image=BitmapFactory.decodeByteArray(bytes,0,total,BitmapFactory.Options().apply{inSampleSize=sample})?:error("Invalid image")
            try{
                val thumb=android.graphics.Bitmap.createScaledBitmap(image,64,64,true)
                try {
                    val pixels=IntArray(64*64);thumb.getPixels(pixels,0,64,0,0,64,64)
                    val hash=MessageDigest.getInstance("SHA-256").apply{update(bytes,0,total)}.digest().joinToString(""){"%02x".format(it.toInt() and 255)}
                    try{return LimbaScan.pixels(pixels,bounds.outWidth,bounds.outHeight,hash)}finally{pixels.fill(0)}
                }finally{if(thumb!==image)thumb.recycle()}
            }finally{image.recycle()}
        }finally{bytes.fill(0)}
    }

    private fun openLocalScan(){
        val uid=cloudUser?.uid?:return
        val editor=listingEditor?:return
        val selection=pickedImages.toList()
        if(selection.isEmpty()||scanBusy)return
        val generation=photoDraftGeneration
        fun current()=!isDestroyed&&!isFinishing&&listingEditor===editor&&editor.isShowing&&cloudUser?.uid==uid&&backend.auth?.currentUser?.uid==uid&&photoDraftGeneration==generation&&pickedImages==selection
        scanBusy=true
        backend.mediaEnabled("limbaScanEnabled"){enabled->
            if(!enabled||!current()){scanBusy=false;return@mediaEnabled}
            toast(t("loading"))
            Thread{
                val samples=selection.map{uri->runCatching{localScanSample(uri)}.getOrNull()}
                val lines=samples.mapIndexed{i,sample->
                    val issues=sample?.issues?.toMutableList()?:mutableListOf("scanUnreadable")
                    if(sample!=null&&samples.take(i).any{it!=null&&LimbaScan.similar(sample,it)})issues.add("scanDuplicate")
                    issues
                }
                samples.forEach{sample->sample?.gray?.fill(0.0);sample?.colors?.fill(0.0)}
                runOnUiThread{
                    if(!current()){scanBusy=false;return@runOnUiThread}
                    backend.mediaEnabled("limbaScanEnabled"){stillEnabled->
                    scanBusy=false
                    if(stillEnabled&&current()){
                        val panel=col().apply{pad(this,16,12)}
                        panel.addView(text(t("scanDisclaimer"),13f,muted))
                        lines.forEachIndexed{i,issues->panel.addView(text(t("photoNumber")+" "+(i+1)+": "+if(issues.isEmpty())t("scanNoHints") else issues.joinToString(" · "){t(it)},14f,ink))}
                        panel.addView(text(t("scanManual"),14f,ink,true))
                        val chosen=mutableSetOf<String>()
                        val missing=text("",13f,muted)
                        fun refresh(){val remaining=LimbaScan.missing(chosen);missing.text=t("scanMissing")+": "+if(remaining.isEmpty())t("scanComplete")else remaining.joinToString(", "){t(it)}}
                        LimbaScan.views.forEach{key->panel.addView(CheckBox(this@MainActivity).apply{text=t(key);setTextColor(ink);setOnCheckedChangeListener{_,checked->if(checked)chosen.add(key)else chosen.remove(key);refresh()}})}
                        refresh();panel.addView(missing)
                        val dialog=dialogBuilder(R.drawable.limba_premium_scan).setTitle("Limba Scan").setView(ScrollView(this).apply{addView(panel)}).setPositiveButton(t("scanAcknowledge"),null).create()
                        adminDialog=dialog;dialog.show();dialog.window?.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE)
                    }
                    }
                }
            }.start()
        }
    }
    private var scanBusy=false

    private fun updatePickedPhotos(invalidate:Boolean=true) {
        if(invalidate){photoDraftGeneration++;photoDraftOwner?.let(draftPhotoStore::clear)}
        pickedImagesLabel?.text = "${pickedImages.size} / 6"
        renderPickedPhotoFields?.invoke()
    }

    private fun clearPickedPhotos() {
        photoDraftGeneration++
        clearListingPhotoRequest()
        pickedImages.clear()
        pendingCameraPhoto?.delete()
        pendingCameraPhoto = null
        stagedCameraFiles.forEach { it.delete() }
        stagedCameraFiles.clear()
    }

    private fun hasPhotoSpace(): Boolean {
        if (pickedImages.size < 6) return true
        toast(permissionText("Du kannst bis zu sechs Fotos auswählen.", "You can select up to six photos."))
        return false
    }

    private fun pickListingPhotos() {
        if (!hasPhotoSpace() || !bindListingPhotoRequest()) return
        val remaining = 6 - pickedImages.size
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val picker = Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*")
            if (remaining > 1) picker.putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, remaining)
            try {
                startActivityForResult(picker, pickPhotosRequest)
                return
            } catch (_: ActivityNotFoundException) {
                // Devices without the system picker can use the document selector.
            }
        }
        val documents = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            type = "image/*"
            addCategory(Intent.CATEGORY_OPENABLE)
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, remaining > 1)
        }
        try {
            startActivityForResult(documents, pickPhotosRequest)
        } catch (_: ActivityNotFoundException) {
            clearListingPhotoRequest()
            toast(t("featureUnavailable"))
        }
    }

    private fun requestListingCamera() {
        if (!hasPhotoSpace() || !bindListingPhotoRequest()) return
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            launchListingCamera()
        } else if (prefs.getBoolean("limbaCameraPermissionRequested", false) &&
            !shouldShowRequestPermissionRationale(Manifest.permission.CAMERA)) {
            dialogBuilder(R.drawable.limba_camera).setTitle(permissionText("Kamera", "Camera"))
                .setMessage(permissionText("Erlaube den Kamerazugriff in den App-Einstellungen.", "Allow camera access in app settings."))
                .setPositiveButton(t("settings")) { _, _ ->
                    startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
                }
                .setNegativeButton(t("cancel"), null).show()
        } else {
            prefs.edit().putBoolean("limbaCameraPermissionRequested", true).apply()
            requestPermissions(arrayOf(Manifest.permission.CAMERA), cameraPermissionRequest)
        }
    }

    private fun launchListingCamera() {
        if (!currentListingPhotoRequest() || !hasPhotoSpace()) return
        runCatching {
            val directory = File(cacheDir, "listing-photos").apply { mkdirs() }
            val photo = File.createTempFile("vehicle-", ".jpg", directory)
            pendingCameraPhoto = photo
            val uri = FileProvider.getUriForFile(this, "$packageName.listing-photos", photo)
            val capture = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, uri)
                clipData = ClipData.newRawUri("listing-photo", uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
            }
            startActivityForResult(capture, takePhotoRequest)
        }.onFailure {
            pendingCameraPhoto?.delete()
            pendingCameraPhoto = null
            clearListingPhotoRequest()
            toast(t("featureUnavailable"))
        }
    }

    private fun deviceNotificationsAllowed(): Boolean = getSystemService(NotificationManager::class.java).areNotificationsEnabled() &&
        (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)

    private fun showPushSettings(parent: LinearLayout) {
        val prefs = LimbaPush.preferences(this)
        val message = CheckBox(this).apply { text = t("pushMessages"); setTextColor(ink); minimumHeight=px(48); isChecked = prefs.messages }
        val matches = CheckBox(this).apply { text = t("pushSearchMatches"); setTextColor(ink); minimumHeight=px(48); isChecked = prefs.searchMatches }
        val prices = CheckBox(this).apply { text = t("pushPriceDrops"); setTextColor(ink); minimumHeight=px(48); isChecked = prefs.priceDrops }
        val change = { enable: Boolean ->
            LimbaPush.updatePreferences(this, backend, message.isChecked, matches.isChecked, locale, prices.isChecked)
            if (enable && !deviceNotificationsAllowed()) requestDeviceNotifications()
        }
        message.setOnCheckedChangeListener { _, enabled -> change(enabled) }
        matches.setOnCheckedChangeListener { _, enabled -> change(enabled) }
        prices.setOnCheckedChangeListener { _, enabled -> change(enabled) }
        parent.addView(message); parent.addView(matches); parent.addView(prices)
        parent.addView(text(permissionText("Einstellungen gelten für dieses Konto auf diesem Gerät. Zustellung erfordert Netzwerk und Systemfreigabe.", "Preferences apply to this account on this device. Delivery requires network access and system permission."), 12f, muted))
        parent.addView(btn(permissionText("Push erneut synchronisieren", "Retry push sync"), false) {
            LimbaPush.retrySync(this, backend, locale)
            toast(permissionText("Synchronisierung angefordert", "Sync requested"))
        })
        if (!deviceNotificationsAllowed() && (prefs.messages || prefs.searchMatches || prefs.priceDrops)) {
            parent.addView(text(t("pushPermissionMissing"), 13f, muted))
            parent.addView(btn(t("pushSystemSettings"), false) { requestDeviceNotifications() })
        }
    }

    private fun requestDeviceNotifications() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED &&
            (!prefs.getBoolean("limbaNotificationPermissionRequested", false) ||
                shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))) {
            prefs.edit().putBoolean("limbaNotificationPermissionRequested", true).apply()
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), notificationPermissionRequest)
        } else if (!deviceNotificationsAllowed()) {
            startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName))
        } else LimbaPush.sync(this, backend, locale)
    }

    private fun openPendingPush() {
        val current = pendingPushIntent ?: return
        val uid = cloudUser?.uid ?: return
        pendingPushIntent = null
        val target = LimbaPush.open(current, uid) ?: return
        if(target.inbox){navigate("notifications");return}
        target.threadId?.let { id ->
            navigate("messages")
            backend.checkThreadAccess(id) { allowed ->
                if (isDestroyed || cloudUser?.uid != uid || screen != "messages") return@checkThreadAccess
                if (allowed) showConversation(id, t("messages")) else toast(t("featureUnavailable"))
            }
            return
        }
        target.listingId?.let { id ->
            navigate("notifications")
            backend.fetchServerListing(id) { car, _ ->
                if (isDestroyed || cloudUser?.uid != uid || screen != "notifications") return@fetchServerListing
                if (car?.optString("status") != "active") toast(t("listingUnavailable"))
                else { activePreviewCar = car; openDetails("notifications") }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        if (::backend.isInitialized) {
            LimbaPush.sync(this, backend, locale)
            openPendingPush()
            if (screen == "settings") renderSettings()
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        pendingPushIntent = intent
        if (intent.getBooleanExtra(openNotificationsExtra, false) && cloudUser != null) navigate("notifications")
        openPendingPush()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putInt("searchScrollY", searchScrollY)
        outState.putString("pendingContact", pendingContact)
        outState.putString("pendingContactUid", pendingContactUid)
        outState.putString("screen", screen)
        outState.putStringArrayList("navigationHistory", ArrayList(navigationHistory.filter { it in limbaScreens }.takeLast(50)))
    }

    override fun onDestroy() {
        driveSettingsDialog?.dismiss();driveSettingsDialog=null
        aiDialog?.dismiss(); aiDialog = null
        comparisonDialog?.dismiss(); comparisonDialog = null
        adminGeneration++
        adminDialog?.dismiss()
        adminDialog = null
        clearMediaAction()
        clearPrivacyExport()
        searchGeneration++
        redrawSearchResults = null
        searchViewport = null
        conversationDialog?.dismiss()
        listingEditor?.dismiss()
        screenRegistration?.remove()
        stopNavigationBadges()
        searchRegistrations.forEach { it.remove() }
        countryRegistration?.remove()
        dealerRegistration?.remove()
        clearPickedPhotos()
        if (::backend.isInitialized) backend.close()
        super.onDestroy()
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        val granted = grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED
        when (requestCode) {
            cameraPermissionRequest -> if (granted && currentListingPhotoRequest()) launchListingCamera()
                else {
                    if (!granted && currentListingPhotoRequest()) toast(permissionText("Du kannst weiterhin Fotos aus der Galerie wählen.", "You can still select photos from your gallery."))
                    clearListingPhotoRequest()
                }
            notificationPermissionRequest -> {
                LimbaPush.sync(this, backend, locale)
                if (screen == "settings") renderSettings()
            }
        }
    }

    @Deprecated("Activity result API retained for compatibility with Activity base class")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        when (requestCode) {
            mediaPickerRequest -> {
                mediaPickerOpen = false
                val action = mediaAction
                mediaAction = null
                val uri = data?.data
                if (resultCode == RESULT_OK && uri != null && uri.scheme == "content" && action != null) action(uri)
            }
            privacyExportRequest -> {
                privacyPickerOpen = false
                val bytes = privacyExportBytes
                val uid = privacyExportUid
                val destination = data?.data
                privacyExportBytes = null
                clearPrivacyExport()
                if (resultCode != RESULT_OK || destination == null || bytes == null || uid == null ||
                    cloudUser?.uid != uid || backend.auth?.currentUser?.uid != uid) {
                    bytes?.fill(0)
                    if (resultCode == RESULT_OK) toast(t("featureUnavailable"))
                    return
                }
                // Only the user-selected document URI is written; nothing is cached on disk by Limba.
                Thread {
                    val success = runCatching {
                        check(backend.auth?.currentUser?.uid == uid)
                        val stream = contentResolver.openOutputStream(destination, "wt") ?: error("No output stream")
                        stream.use { it.write(bytes) }
                    }.isSuccess
                    bytes.fill(0)
                    runOnUiThread {
                        if (!isDestroyed && cloudUser?.uid == uid) toast(if (success)
                            permissionText("Export gespeichert. Datei sicher aufbewahren.", "Export saved. Keep the file safe.")
                            else permissionText("Export nicht gespeichert. Bitte prüfe den gewählten Speicherort.", "Export not saved. Check the selected destination."))
                    }
                }.start()
            }
            takePhotoRequest -> {
                val current = currentListingPhotoRequest()
                clearListingPhotoRequest()
                val photo = pendingCameraPhoto ?: return
                pendingCameraPhoto = null
                if (resultCode == RESULT_OK && current && photo.length() > 0 && hasPhotoSpace()) {
                    stagedCameraFiles.add(photo)
                    pickedImages.add(FileProvider.getUriForFile(this, "$packageName.listing-photos", photo))
                    updatePickedPhotos()
                } else photo.delete()
            }
            pickPhotosRequest -> {
                val current = currentListingPhotoRequest()
                clearListingPhotoRequest()
                if (resultCode != RESULT_OK || data == null || !current) return
                val received = data.clipData?.let { clip -> (0 until clip.itemCount).map { clip.getItemAt(it).uri } }
                    ?: listOfNotNull(data.data)
                pickedImages.addAll(received.distinct().filter { it.scheme == "content" && it !in pickedImages }.take(6 - pickedImages.size))
                updatePickedPhotos()
            }
        }
    }

    override fun onBackPressed() { goBack() }
    override fun onKeyDown(keyCode:Int,event:KeyEvent):Boolean {
        if(screen=="swipe"){
            when(keyCode){
                KeyEvent.KEYCODE_DPAD_LEFT->{nextSwipeVehicle();return true}
                KeyEvent.KEYCODE_DPAD_DOWN->{toast(t("noSimilar"));return true}
                KeyEvent.KEYCODE_DPAD_UP,KeyEvent.KEYCODE_DPAD_RIGHT->{
                    val car = swipeCandidates().getOrNull(swipeIndex)
                    if (car == null) { activePreviewCar = null; openDetails("swipe") } else openCard(car)
                    return true
                }
            }
        }
        return super.onKeyDown(keyCode,event)
    }
}
