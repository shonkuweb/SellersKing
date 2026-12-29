package com.sellersking.app.data

import android.content.Context
import android.webkit.CookieManager
import com.sellersking.app.logic.StoreLogic
import com.sellersking.app.model.AppliedCoupon
import com.sellersking.app.model.BlogPost
import com.sellersking.app.model.CartLineItem
import com.sellersking.app.model.CatalogPayload
import com.sellersking.app.model.Category
import com.sellersking.app.model.CheckoutDeliveryDetails
import com.sellersking.app.model.CheckoutSession
import com.sellersking.app.model.CoinsSettings
import com.sellersking.app.model.CustomerOrder
import com.sellersking.app.model.CustomerUser
import com.sellersking.app.model.DeliveryLocation
import com.sellersking.app.model.DeliverySettings
import com.sellersking.app.model.DiscountRule
import com.sellersking.app.model.HeroSettings
import com.sellersking.app.model.HeroSlide
import com.sellersking.app.model.OrderItemLine
import com.sellersking.app.model.Product
import com.sellersking.app.model.ProductColorOption
import com.sellersking.app.model.ProductReviewItem
import com.sellersking.app.model.ProductSizeOption
import com.sellersking.app.model.VideoItem
import com.sellersking.app.model.VideosSettings
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.util.UUID
import java.util.concurrent.TimeUnit

class PersistentCookieJar(context: Context) : CookieJar {
    private val prefs = context.getSharedPreferences("sk_cookies_prefs", Context.MODE_PRIVATE)
    private val cache = mutableMapOf<String, MutableList<Cookie>>()

    init {
        val raw = prefs.getString("cookies_json", null)
        if (!raw.isNullOrBlank()) {
            try {
                val obj = JSONObject(raw)
                val keys = obj.keys()
                while (keys.hasNext()) {
                    val host = keys.next()
                    val arr = obj.optJSONArray(host) ?: continue
                    val list = mutableListOf<Cookie>()
                    val url = HttpUrl.Builder().scheme("https").host(host).build()
                    for (i in 0 until arr.length()) {
                        Cookie.parse(url, arr.optString(i))?.let {
                            if (it.expiresAt > System.currentTimeMillis()) list.add(it)
                        }
                    }
                    if (list.isNotEmpty()) cache[host] = list
                }
            } catch (_: Exception) {
            }
        }
    }

    @Synchronized
    override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
        val hostList = cache.getOrPut(url.host) { mutableListOf() }
        for (c in cookies) {
            hostList.removeAll { it.name == c.name }
            if (c.value.isNotEmpty() && c.expiresAt > System.currentTimeMillis()) {
                hostList.add(c)
            }
        }
        persist()
        syncToWebView(url.toString(), cookies)
    }

    @Synchronized
    override fun loadForRequest(url: HttpUrl): List<Cookie> {
        val now = System.currentTimeMillis()
        val list = cache[url.host] ?: return emptyList()
        val valid = list.filter { it.expiresAt > now }
        if (valid.size != list.size) {
            cache[url.host] = valid.toMutableList()
            persist()
        }
        return valid
    }

    @Synchronized
    fun clearAll() {
        cache.clear()
        prefs.edit().remove("cookies_json").apply()
        try {
            CookieManager.getInstance().removeAllCookies(null)
            CookieManager.getInstance().flush()
        } catch (_: Exception) {
        }
    }

    private fun persist() {
        val root = JSONObject()
        for ((host, list) in cache) {
            val arr = JSONArray()
            for (c in list) arr.put(c.toString())
            root.put(host, arr)
        }
        prefs.edit().putString("cookies_json", root.toString()).apply()
    }

    private fun syncToWebView(url: String, cookies: List<Cookie>) {
        try {
            val cm = CookieManager.getInstance()
            for (c in cookies) {
                cm.setCookie(url, c.toString())
            }
            cm.flush()
        } catch (_: Exception) {
        }
    }
}

sealed class ApiResult<out T> {
    data class Success<T>(val data: T) : ApiResult<T>()
    data class Error(val message: String, val code: String? = null) : ApiResult<Nothing>()
}

class SellersKingApi(context: Context) {

    companion object {
        const val BASE_URL = "https://sellersking.in"
        private val JSON_MEDIA = "application/json; charset=utf-8".toMediaType()
    }

    private val cookieJar = PersistentCookieJar(context)
    private val appPrefs = context.getSharedPreferences("sk_store_state", Context.MODE_PRIVATE)

    val httpClient: OkHttpClient = OkHttpClient.Builder()
        .cookieJar(cookieJar)
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(25, TimeUnit.SECONDS)
        .writeTimeout(25, TimeUnit.SECONDS)
        .build()

    // --- Local Persistence (Cart, Wishlist, Location) ---

    fun loadCart(): List<CartLineItem> {
        val raw = appPrefs.getString("cart_json", null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).mapNotNull { idx ->
                val o = arr.optJSONObject(idx) ?: return@mapNotNull null
                val slug = o.optString("slug").takeIf { it.isNotBlank() } ?: return@mapNotNull null
                CartLineItem(
                    slug = slug,
                    qty = o.optInt("qty", 1).coerceIn(1, 99),
                    variant = o.optString("variant").takeIf { it.isNotBlank() },
                    color = o.optString("color").takeIf { it.isNotBlank() }
                )
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun saveCart(items: List<CartLineItem>) {
        val arr = JSONArray()
        for (item in items) {
            arr.put(JSONObject().apply {
                put("slug", item.slug)
                put("qty", item.qty)
                if (!item.variant.isNullOrBlank()) put("variant", item.variant)
                if (!item.color.isNullOrBlank()) put("color", item.color)
            })
        }
        appPrefs.edit().putString("cart_json", arr.toString()).apply()
    }

    fun loadWishlist(): Set<String> {
        return appPrefs.getStringSet("wishlist_slugs", emptySet())?.toSet() ?: emptySet()
    }

    fun saveWishlist(slugs: Set<String>) {
        appPrefs.edit().putStringSet("wishlist_slugs", slugs).apply()
    }

    fun loadLocation(): DeliveryLocation {
        return DeliveryLocation(
            state = appPrefs.getString("loc_state", "") ?: "",
            pincode = appPrefs.getString("loc_pin", "") ?: ""
        )
    }

    fun saveLocation(loc: DeliveryLocation) {
        appPrefs.edit()
            .putString("loc_state", loc.state.trim())
            .putString("loc_pin", loc.pincode.trim())
            .apply()
    }

    fun loadCheckoutDraft(): CheckoutDeliveryDetails {
        val raw = appPrefs.getString("checkout_draft_json", null) ?: return CheckoutDeliveryDetails()
        return runCatching {
            val o = JSONObject(raw)
            CheckoutDeliveryDetails(
                name = o.optString("name", ""),
                phone = o.optString("phone", ""),
                altPhone = o.optString("altPhone", ""),
                email = o.optString("email", ""),
                addressType = o.optString("addressType", "Home").ifBlank { "Home" },
                houseFlat = o.optString("houseFlat", ""),
                floorBlock = o.optString("floorBlock", ""),
                streetArea = o.optString("streetArea", ""),
                colonyLocality = o.optString("colonyLocality", ""),
                landmark = o.optString("landmark", ""),
                postOffice = o.optString("postOffice", ""),
                city = o.optString("city", ""),
                district = o.optString("district", ""),
                state = o.optString("state", ""),
                pincode = o.optString("pincode", ""),
                deliveryNotes = o.optString("deliveryNotes", "")
            )
        }.getOrElse { CheckoutDeliveryDetails() }
    }

    fun saveCheckoutDraft(draft: CheckoutDeliveryDetails) {
        val obj = JSONObject().apply {
            put("name", draft.name)
            put("phone", draft.phone)
            put("altPhone", draft.altPhone)
            put("email", draft.email)
            put("addressType", draft.addressType)
            put("houseFlat", draft.houseFlat)
            put("floorBlock", draft.floorBlock)
            put("streetArea", draft.streetArea)
            put("colonyLocality", draft.colonyLocality)
            put("landmark", draft.landmark)
            put("postOffice", draft.postOffice)
            put("city", draft.city)
            put("district", draft.district)
            put("state", draft.state)
            put("pincode", draft.pincode)
            put("deliveryNotes", draft.deliveryNotes)
        }
        appPrefs.edit().putString("checkout_draft_json", obj.toString()).apply()
    }

    // --- Live Catalog & Store Settings Fetch ---

    suspend fun fetchCatalogSnapshot(): ApiResult<CatalogPayload> = withContext(Dispatchers.IO) {
        try {
            coroutineScope {
                val prodsDef = async { getRaw("/api/products") }
                val catsDef = async { getRaw("/api/categories") }
                val heroDef = async { runCatching { getRaw("/api/store-settings/hero") }.getOrNull() }
                val delDef = async { runCatching { getRaw("/api/store-settings/delivery") }.getOrNull() }
                val coinsDef = async { runCatching { getRaw("/api/store-settings/coins") }.getOrNull() }
                val offersDef = async { runCatching { getRaw("/api/store-settings/offers") }.getOrNull() }
                val brandsDef = async { runCatching { getRaw("/api/store-settings/brands") }.getOrNull() }
                val videosDef = async { runCatching { getRaw("/api/store-settings/videos") }.getOrNull() }
                val blogsDef = async { runCatching { getRaw("/api/blogs") }.getOrNull() }
                val meDef = async { runCatching { getRaw("/api/customer/auth/me") }.getOrNull() }

                val prodsRaw = prodsDef.await()
                val catsRaw = catsDef.await()

                val products = parseProducts(JSONArray(prodsRaw))
                val categories = parseCategories(JSONArray(catsRaw))
                val hero = heroDef.await()?.let { parseHero(JSONObject(it)) } ?: HeroSettings()
                val delivery = delDef.await()?.let { parseDelivery(JSONObject(it)) } ?: DeliverySettings()
                val coins = coinsDef.await()?.let { parseCoins(JSONObject(it)) } ?: CoinsSettings()
                val discountRule = offersDef.await()?.let { parseDiscountRule(JSONObject(it)) } ?: DiscountRule()
                val brands = brandsDef.await()?.let { parseBrands(JSONObject(it)) } ?: emptyList()
                val videos = videosDef.await()?.let { parseVideos(JSONObject(it)) } ?: VideosSettings()
                val blogs = blogsDef.await()?.let { parseBlogs(it) } ?: emptyList()
                val customer = meDef.await()?.let { parseCustomerMe(JSONObject(it)) }
                val orders = if (customer != null) {
                    runCatching { parseOrders(JSONObject(getRaw("/api/customer/orders"))) }.getOrElse { emptyList() }
                } else emptyList()

                ApiResult.Success(
                    CatalogPayload(
                        products = products,
                        categories = categories,
                        brands = brands,
                        hero = hero,
                        delivery = delivery,
                        coins = coins,
                        discountRule = discountRule,
                        videos = videos,
                        blogs = blogs,
                        customer = customer,
                        orders = orders,
                        loadedAtEpochMs = System.currentTimeMillis()
                    )
                )
            }
        } catch (e: Exception) {
            ApiResult.Error(e.message ?: "Unable to connect to SellersKing store.")
        }
    }

    // --- Customer Auth & Orders ---

    suspend fun customerLogin(phone: String, password: String): ApiResult<CustomerUser> = withContext(Dispatchers.IO) {
        try {
            val cleanPhone = StoreLogic.normalizeIndianPhoneInput(phone)
            val body = JSONObject().apply {
                put("phone", cleanPhone)
                put("password", password)
            }
            val (code, raw) = postRaw("/api/customer/auth/login", body)
            val json = runCatching { JSONObject(raw) }.getOrNull()
                ?: return@withContext ApiResult.Error("Unable to reach store server (HTTP $code). Please try again.")
            if (code !in 200..299 || !json.optBoolean("success", false)) {
                return@withContext ApiResult.Error(json.optString("message", json.optString("error", "Invalid login details.")))
            }
            val user = parseCustomerObj(json.optJSONObject("customer"))
                ?: return@withContext ApiResult.Error("Unable to load customer profile.")
            ApiResult.Success(user)
        } catch (e: Exception) {
            ApiResult.Error(e.message ?: "Login request failed. Please check your internet connection.")
        }
    }

    suspend fun customerSignup(
        name: String,
        phone: String,
        email: String,
        password: String,
        confirmPassword: String,
        address: String,
        state: String,
        pincode: String
    ): ApiResult<CustomerUser> = withContext(Dispatchers.IO) {
        try {
            val cleanPhone = StoreLogic.normalizeIndianPhoneInput(phone)
            val cleanPin = pincode.filter { it.isDigit() }.take(6)
            val resolvedState = state.trim().ifBlank { StoreLogic.inferStateFromPincode(cleanPin) }
            val body = JSONObject().apply {
                put("name", name.trim())
                put("phone", cleanPhone)
                if (email.isNotBlank()) put("email", email.trim())
                put("password", password)
                put("confirmPassword", confirmPassword)
                if (address.isNotBlank()) put("address", address.trim())
                put("state", resolvedState)
                put("pincode", cleanPin)
            }
            val (code, raw) = postRaw("/api/customer/auth/signup", body)
            val json = runCatching { JSONObject(raw) }.getOrNull()
                ?: return@withContext ApiResult.Error("Unable to reach store server (HTTP $code). Please try again.")
            if (code !in 200..299 || !json.optBoolean("success", false)) {
                return@withContext ApiResult.Error(json.optString("message", json.optString("error", "Signup failed.")))
            }
            val user = parseCustomerObj(json.optJSONObject("customer"))
                ?: return@withContext ApiResult.Error("Account created; please sign in.")
            ApiResult.Success(user)
        } catch (e: Exception) {
            ApiResult.Error(e.message ?: "Signup request failed. Please check your internet connection.")
        }
    }

    suspend fun refreshCustomerAndOrders(): Pair<CustomerUser?, List<CustomerOrder>> = withContext(Dispatchers.IO) {
        val meJson = runCatching { JSONObject(getRaw("/api/customer/auth/me")) }.getOrNull()
        val user = meJson?.let { parseCustomerMe(it) }
        val orders = if (user != null) {
            runCatching { parseOrders(JSONObject(getRaw("/api/customer/orders"))) }.getOrElse { emptyList() }
        } else emptyList()
        user to orders
    }

    suspend fun customerLogout() = withContext(Dispatchers.IO) {
        runCatching { postRaw("/api/customer/auth/logout", JSONObject()) }
        cookieJar.clearAll()
    }

    suspend fun updateCustomerProfile(
        name: String,
        phone: String,
        email: String,
        address: String,
        state: String,
        pincode: String
    ): ApiResult<CustomerUser> = withContext(Dispatchers.IO) {
        try {
            val cleanPhone = StoreLogic.normalizeIndianPhoneInput(phone)
            val cleanPin = pincode.filter { it.isDigit() }.take(6)
            val resolvedState = state.trim().ifBlank { StoreLogic.inferStateFromPincode(cleanPin) }
            val body = JSONObject().apply {
                put("name", name.trim())
                put("phone", cleanPhone)
                put("email", email.trim())
                put("address", address.trim())
                put("state", resolvedState)
                put("pincode", cleanPin)
            }
            val (code, raw) = patchRaw("/api/customer/auth/me", body)
            val json = runCatching { JSONObject(raw) }.getOrNull()
                ?: return@withContext ApiResult.Error("Unable to reach store server (HTTP $code). Please try again.")
            if (code !in 200..299 || !json.optBoolean("success", false)) {
                return@withContext ApiResult.Error(json.optString("message", json.optString("error", "Unable to update profile.")))
            }
            val user = parseCustomerObj(json.optJSONObject("customer"))
                ?: return@withContext ApiResult.Error("Profile updated, please refresh.")
            ApiResult.Success(user)
        } catch (e: Exception) {
            ApiResult.Error(e.message ?: "Profile update failed. Please check your internet connection.")
        }
    }

    suspend fun changeCustomerPassword(
        currentPassword: String,
        newPassword: String,
        confirmPassword: String
    ): ApiResult<String> = withContext(Dispatchers.IO) {
        try {
            val body = JSONObject().apply {
                put("currentPassword", currentPassword)
                put("newPassword", newPassword)
                put("confirmPassword", confirmPassword)
            }
            val (code, raw) = postRaw("/api/customer/auth/change-password", body)
            val json = runCatching { JSONObject(raw) }.getOrNull()
                ?: return@withContext ApiResult.Error("Unable to reach store server (HTTP $code). Please try again.")
            if (code !in 200..299 || !json.optBoolean("success", false)) {
                return@withContext ApiResult.Error(json.optString("message", json.optString("error", "Unable to change password.")))
            }
            ApiResult.Success(json.optString("message", "Password updated successfully."))
        } catch (e: Exception) {
            ApiResult.Error(e.message ?: "Password change failed. Please check your internet connection.")
        }
    }

    suspend fun fetchCustomerOrders(): List<CustomerOrder> = withContext(Dispatchers.IO) {
        runCatching { parseOrders(JSONObject(getRaw("/api/customer/orders"))) }.getOrElse { emptyList() }
    }

    suspend fun trackOrder(trackingId: String, phone: String): ApiResult<CustomerOrder> = withContext(Dispatchers.IO) {
        try {
            val body = JSONObject().apply {
                put("trackingId", trackingId.trim())
                if (phone.isNotBlank()) put("phone", phone.trim())
            }
            val (code, raw) = postRaw("/api/customer/orders/track", body)
            val json = JSONObject(raw)
            if (code !in 200..299 || !json.optBoolean("success", false)) {
                return@withContext ApiResult.Error(json.optString("message", "Order not found."))
            }
            val orderObj = json.optJSONObject("order")
                ?: return@withContext ApiResult.Error("Invalid order payload.")
            ApiResult.Success(parseSingleOrder(orderObj))
        } catch (e: Exception) {
            ApiResult.Error(e.message ?: "Unable to track order.")
        }
    }

    // --- Coupon & Razorpay Checkout ---

    suspend fun validateCoupon(code: String): ApiResult<AppliedCoupon> = withContext(Dispatchers.IO) {
        try {
            val encoded = URLEncoder.encode(code.trim().uppercase(), "UTF-8")
            val (status, raw) = getStatusAndRaw("/api/affiliate/coupon/validate?code=$encoded")
            val json = JSONObject(raw)
            if (status !in 200..299 || !json.optBoolean("valid", false)) {
                return@withContext ApiResult.Error(json.optString("message", "Invalid coupon code."))
            }
            ApiResult.Success(
                AppliedCoupon(
                    code = json.optString("couponCode", code.trim().uppercase()),
                    discountPercent = json.optDouble("discountPercent", 5.0),
                    affiliateName = json.optString("affiliateName", "")
                )
            )
        } catch (e: Exception) {
            ApiResult.Error(e.message ?: "Unable to validate coupon.")
        }
    }

    suspend fun createCheckout(
        items: List<CartLineItem>,
        delivery: CheckoutDeliveryDetails,
        couponCode: String?,
        expectedTotalPaise: Long
    ): ApiResult<CheckoutSession> = withContext(Dispatchers.IO) {
        try {
            val checkoutToken = UUID.randomUUID().toString() + "-" + UUID.randomUUID().toString().take(8)
            val itemsArr = JSONArray()
            for (line in items) {
                itemsArr.put(JSONObject().apply {
                    put("slug", line.slug)
                    put("qty", line.qty)
                    if (!line.variant.isNullOrBlank()) put("variant", line.variant)
                    if (!line.color.isNullOrBlank()) put("color", line.color)
                })
            }
            val cleanPhone = StoreLogic.normalizeIndianPhoneInput(delivery.phone)
            val formattedAddress = StoreLogic.buildFormattedDeliveryAddress(
                addressType = delivery.addressType,
                houseFlat = delivery.houseFlat,
                floorBlock = delivery.floorBlock,
                streetArea = delivery.streetArea,
                landmark = delivery.landmark,
                city = delivery.city,
                district = delivery.district,
                state = delivery.state,
                pincode = delivery.pincode,
                altPhone = delivery.altPhone,
                deliveryNotes = delivery.deliveryNotes,
                colonyLocality = delivery.colonyLocality,
                postOffice = delivery.postOffice
            )
            val customerObj = JSONObject().apply {
                put("name", delivery.name.trim())
                put("phone", cleanPhone)
                if (delivery.email.isNotBlank()) put("email", delivery.email.trim())
                put("address", formattedAddress)
                put("state", delivery.state.trim())
                put("pincode", delivery.pincode.trim())
            }
            val body = JSONObject().apply {
                put("token", checkoutToken)
                put("items", itemsArr)
                put("customer", customerObj)
                if (!couponCode.isNullOrBlank()) put("couponCode", couponCode.trim())
                put("expectedTotal", expectedTotalPaise)
            }
            val (status, raw) = postRaw("/api/checkout/create", body)
            val json = runCatching { JSONObject(raw) }.getOrNull()
                ?: return@withContext ApiResult.Error("Unable to reach checkout server (HTTP $status). Please try again.")
            if (status !in 200..299) {
                return@withContext ApiResult.Error(
                    json.optString("error", json.optString("message", "Unable to start checkout.")),
                    json.optString("code").takeIf { it.isNotBlank() }
                )
            }
            val custJson = json.optJSONObject("customer")
            ApiResult.Success(
                CheckoutSession(
                    orderId = json.optString("orderId"),
                    orderNumber = json.optString("receipt", "SK"),
                    razorpayOrderId = json.optString("razorpayOrderId"),
                    razorpayKeyId = json.optString("keyId"),
                    amountPaise = json.optLong("amount", expectedTotalPaise),
                    currency = json.optString("currency", "INR"),
                    checkoutToken = checkoutToken,
                    customerName = custJson?.optString("name", delivery.name) ?: delivery.name,
                    customerPhone = custJson?.optString("contact", cleanPhone) ?: cleanPhone,
                    customerEmail = custJson?.optString("email", delivery.email) ?: delivery.email
                )
            )
        } catch (e: Exception) {
            ApiResult.Error(e.message ?: "Checkout creation failed.")
        }
    }

    suspend fun verifyPayment(
        session: CheckoutSession,
        razorpayOrderId: String,
        razorpayPaymentId: String,
        razorpaySignature: String
    ): ApiResult<String> = withContext(Dispatchers.IO) {
        try {
            val body = JSONObject().apply {
                put("orderId", session.orderId)
                put("token", session.checkoutToken)
                put("razorpay_order_id", razorpayOrderId)
                put("razorpay_payment_id", razorpayPaymentId)
                put("razorpay_signature", razorpaySignature)
            }
            val (status, raw) = postRaw("/api/checkout/verify", body)
            val json = JSONObject(raw)
            if (status !in 200..299 || json.optString("status") != "paid") {
                return@withContext ApiResult.Error(json.optString("error", "Payment verification pending or failed."))
            }
            val orderJson = json.optJSONObject("order")
            ApiResult.Success(orderJson?.optString("receipt") ?: session.orderNumber)
        } catch (e: Exception) {
            ApiResult.Error(e.message ?: "Payment verification failed.")
        }
    }

    // --- HTTP Helpers ---

    private fun getRaw(path: String): String {
        val req = Request.Builder()
            .url("$BASE_URL$path")
            .header("Accept", "application/json")
            .header("Cache-Control", "no-cache")
            .build()
        httpClient.newCall(req).execute().use { resp ->
            val bodyStr = resp.body?.string().orEmpty()
            if (!resp.isSuccessful) {
                throw IllegalStateException("HTTP ${resp.code} on $path")
            }
            return bodyStr
        }
    }

    private fun getStatusAndRaw(path: String): Pair<Int, String> {
        val req = Request.Builder()
            .url("$BASE_URL$path")
            .header("Accept", "application/json")
            .build()
        httpClient.newCall(req).execute().use { resp ->
            return resp.code to resp.body?.string().orEmpty()
        }
    }

    private fun postRaw(path: String, json: JSONObject): Pair<Int, String> {
        val req = Request.Builder()
            .url("$BASE_URL$path")
            .post(json.toString().toRequestBody(JSON_MEDIA))
            .header("Accept", "application/json")
            .build()
        httpClient.newCall(req).execute().use { resp ->
            return resp.code to resp.body?.string().orEmpty()
        }
    }

    private fun patchRaw(path: String, json: JSONObject): Pair<Int, String> {
        val req = Request.Builder()
            .url("$BASE_URL$path")
            .patch(json.toString().toRequestBody(JSON_MEDIA))
            .header("Accept", "application/json")
            .build()
        httpClient.newCall(req).execute().use { resp ->
            return resp.code to resp.body?.string().orEmpty()
        }
    }

    // --- JSON Parsers matching lib/ & app/api/ contracts ---

    private fun parseProducts(arr: JSONArray): List<Product> {
        val out = mutableListOf<Product>()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            val keywordsArr = o.optJSONArray("searchKeywords")
            val keywords = if (keywordsArr != null) {
                (0 until keywordsArr.length()).mapNotNull { keywordsArr.optString(it).takeIf { s -> s.isNotBlank() } }
            } else emptyList()

            val sizesArr = o.optJSONArray("sizes")
            val sizes = if (sizesArr != null) {
                (0 until sizesArr.length()).mapNotNull { idx ->
                    val s = sizesArr.optJSONObject(idx) ?: return@mapNotNull null
                    val sName = s.optString("size").takeIf { it.isNotBlank() } ?: return@mapNotNull null
                    ProductSizeOption(
                        id = s.optString("id", idx.toString()),
                        size = sName,
                        price = s.optString("price", o.optString("price", "0")),
                        inStock = s.optBoolean("inStock", true)
                    )
                }
            } else emptyList()

            val colorsArr = o.optJSONArray("colors")
            val colors = if (colorsArr != null) {
                (0 until colorsArr.length()).mapNotNull { idx ->
                    val c = colorsArr.optJSONObject(idx) ?: return@mapNotNull null
                    val cName = c.optString("name").takeIf { it.isNotBlank() } ?: return@mapNotNull null
                    val imgsArr = c.optJSONArray("images")
                    val imgsList = if (imgsArr != null) {
                        (0 until imgsArr.length()).mapNotNull { k -> imgsArr.optString(k).takeIf { u -> u.isNotBlank() && u != "null" } }
                    } else emptyList()
                    val singleImg = c.optString("image").takeIf { it.isNotBlank() && it != "null" }
                    val merged = if (imgsList.isNotEmpty()) imgsList else listOfNotNull(singleImg)
                    ProductColorOption(
                        id = c.optString("id", idx.toString()),
                        name = cName,
                        hex = c.optString("hex", "#2563EB"),
                        image = singleImg ?: merged.firstOrNull(),
                        images = merged,
                        inStock = c.optBoolean("inStock", true)
                    )
                }
            } else emptyList()

            val revArr = o.optJSONArray("productReviews")
            val revs = if (revArr != null) {
                (0 until revArr.length()).mapNotNull { idx ->
                    val r = revArr.optJSONObject(idx) ?: return@mapNotNull null
                    val rImg = r.optString("image").takeIf { it.isNotBlank() && it != "null" }
                    val rTxt = r.optString("text", "")
                    if (rImg == null && rTxt.isBlank()) null
                    else ProductReviewItem(id = r.optString("id", idx.toString()), image = rImg, text = rTxt)
                }
            } else emptyList()

            val catIdsArr = o.optJSONArray("categoryIds")
            val catIds = if (catIdsArr != null) {
                (0 until catIdsArr.length()).mapNotNull { catIdsArr.optString(it).takeIf { id -> id.isNotBlank() } }
            } else emptyList()

            val stateCharges = parseDoubleMap(o.optJSONObject("stateDeliveryCharges"))
            val pinCharges = parseDoubleMap(o.optJSONObject("pincodeDeliveryCharges"))
            val dcVal = if (o.has("deliveryCharge") && !o.isNull("deliveryCharge")) o.optDouble("deliveryCharge") else null

            out.add(
                Product(
                    id = o.optString("id"),
                    slug = o.optString("slug"),
                    title = o.optString("title"),
                    brandName = o.optString("brandName").takeIf { it.isNotBlank() && it != "null" },
                    searchKeywords = keywords,
                    price = o.optString("price", "0"),
                    oldPrice = o.optString("oldPrice").takeIf { it.isNotBlank() && it != "null" },
                    gstPercent = o.optDouble("gstPercent", 0.0),
                    rewardCoins = o.optInt("rewardCoins", 0),
                    description = o.optString("description").takeIf { it.isNotBlank() && it != "null" },
                    size = o.optString("size").takeIf { it.isNotBlank() && it != "null" },
                    sizes = sizes,
                    plantCare = o.optString("plantCare").takeIf { it.isNotBlank() && it != "null" },
                    deliveryReturns = o.optString("deliveryReturns").takeIf { it.isNotBlank() && it != "null" },
                    shippingScope = o.optString("shippingScope", "all_india"),
                    deliveryStates = o.optString("deliveryStates").takeIf { it.isNotBlank() && it != "null" },
                    deliveryPincodes = o.optString("deliveryPincodes").takeIf { it.isNotBlank() && it != "null" },
                    deliveryCharge = dcVal,
                    stateDeliveryCharges = stateCharges,
                    pincodeDeliveryCharges = pinCharges,
                    replacementInfo = o.optString("replacementInfo").takeIf { it.isNotBlank() && it != "null" },
                    deliveryInfo = o.optString("deliveryInfo").takeIf { it.isNotBlank() && it != "null" },
                    supportInfo = o.optString("supportInfo").takeIf { it.isNotBlank() && it != "null" },
                    packagingInfo = o.optString("packagingInfo").takeIf { it.isNotBlank() && it != "null" },
                    soldLast24Hours = if (o.has("soldLast24Hours") && !o.isNull("soldLast24Hours")) o.optInt("soldLast24Hours") else null,
                    demoMetrics = o.optBoolean("demoMetrics", true),
                    image = o.optString("image").takeIf { it.isNotBlank() && it != "null" },
                    image2 = o.optString("image2").takeIf { it.isNotBlank() && it != "null" },
                    rating = o.optDouble("rating", 0.0),
                    reviews = o.optInt("reviews", 0),
                    colors = colors,
                    productReviews = revs,
                    categoryId = o.optString("categoryId"),
                    categoryIds = catIds,
                    inStock = o.optBoolean("inStock", true),
                    isPublished = o.optBoolean("isPublished", true)
                )
            )
        }
        return out
    }

    private fun parseDoubleMap(obj: JSONObject?): Map<String, Double> {
        if (obj == null) return emptyMap()
        val out = mutableMapOf<String, Double>()
        val keys = obj.keys()
        while (keys.hasNext()) {
            val k = keys.next()
            val v = obj.optDouble(k, Double.NaN)
            if (!v.isNaN()) out[k] = v
        }
        return out
    }

    private fun parseCategories(arr: JSONArray): List<Category> {
        val out = mutableListOf<Category>()
        for (i in 0 until arr.length()) {
            val c = arr.optJSONObject(i) ?: continue
            out.add(
                Category(
                    id = c.optString("id"),
                    name = c.optString("name"),
                    slug = c.optString("slug"),
                    description = c.optString("description", ""),
                    icon = c.optString("icon", ""),
                    image = c.optString("image", ""),
                    parentId = c.optString("parentId").takeIf { it.isNotBlank() && it != "null" },
                    isVisible = c.optBoolean("isVisible", true),
                    isVisibleInGrid = c.optBoolean("isVisibleInGrid", true),
                    isVisibleInShopBy = c.optBoolean("isVisibleInShopBy", true),
                    isVisibleInNavbar = c.optBoolean("isVisibleInNavbar", true),
                    order = c.optInt("order", i)
                )
            )
        }
        return out.filter { it.isVisible }
    }

    private fun parseHero(obj: JSONObject): HeroSettings {
        val tickerArr = obj.optJSONArray("tickerTexts")
        val tickers = if (tickerArr != null) {
            (0 until tickerArr.length()).mapNotNull { tickerArr.optString(it).takeIf { s -> s.isNotBlank() } }
        } else emptyList()

        fun readSlides(arr: JSONArray?): List<HeroSlide> {
            if (arr == null) return emptyList()
            return (0 until arr.length()).mapNotNull { idx ->
                val s = arr.optJSONObject(idx) ?: return@mapNotNull null
                val img = s.optString("image").takeIf { it.isNotBlank() && it != "null" } ?: return@mapNotNull null
                HeroSlide(
                    id = s.optString("id", idx.toString()),
                    image = img,
                    title = s.optString("title", ""),
                    subtitle = s.optString("subtitle", ""),
                    buttonText = s.optString("buttonText", ""),
                    link = s.optString("link", "")
                )
            }
        }
        return HeroSettings(
            tickerTexts = if (tickers.isNotEmpty()) tickers else HeroSettings().tickerTexts,
            mobileSlides = readSlides(obj.optJSONArray("mobileSlides") ?: obj.optJSONArray("slides")),
            desktopSlides = readSlides(obj.optJSONArray("desktopSlides"))
        )
    }

    private fun parseDelivery(obj: JSONObject): DeliverySettings {
        return DeliverySettings(
            freeDeliveryThresholdRupees = obj.optInt("freeDeliveryThresholdRupees", 3999),
            defaultDeliveryChargeRupees = obj.optInt("defaultDeliveryChargeRupees", 40)
        )
    }

    private fun parseCoins(obj: JSONObject): CoinsSettings {
        return CoinsSettings(
            enabled = obj.optBoolean("enabled", true),
            coinValueRupees = obj.optDouble("coinValueRupees", 1.0)
        )
    }

    private fun parseDiscountRule(obj: JSONObject): DiscountRule {
        val rule = obj.optJSONObject("discountRule") ?: return DiscountRule()
        val maxDisc = if (rule.has("maxDiscount") && !rule.isNull("maxDiscount")) {
            rule.optInt("maxDiscount").takeIf { it > 0 }
        } else null
        return DiscountRule(
            enabled = rule.optBoolean("enabled", false),
            title = rule.optString("title", "Special Offer"),
            type = rule.optString("type", "percentage"),
            value = rule.optDouble("value", 10.0),
            minOrderAmount = rule.optInt("minOrderAmount", 999),
            maxDiscount = maxDisc
        )
    }

    private fun parseBrands(obj: JSONObject): List<String> {
        val arr = obj.optJSONArray("brands") ?: return emptyList()
        return (0 until arr.length()).mapNotNull { arr.optString(it).takeIf { s -> s.isNotBlank() } }
    }

    private fun parseVideos(obj: JSONObject): VideosSettings {
        val enabled = obj.optBoolean("enabled", false)
        val arr = obj.optJSONArray("videos") ?: return VideosSettings(enabled, emptyList())
        val items = (0 until arr.length()).mapNotNull { idx ->
            val v = arr.optJSONObject(idx) ?: return@mapNotNull null
            VideoItem(
                id = v.optString("id", idx.toString()),
                title = v.optString("title", "Store Highlight"),
                caption = v.optString("caption", ""),
                videoUrl = v.optString("url", v.optString("videoUrl", "")),
                posterUrl = v.optString("poster", v.optString("posterUrl", "")),
                productSlug = v.optString("productSlug").takeIf { it.isNotBlank() && it != "null" }
            )
        }
        return VideosSettings(enabled = enabled, videos = items)
    }

    private fun parseBlogs(raw: String): List<BlogPost> {
        val arr = if (raw.trim().startsWith("[")) JSONArray(raw) else JSONObject(raw).optJSONArray("blogs") ?: JSONArray()
        return (0 until arr.length()).mapNotNull { idx ->
            val b = arr.optJSONObject(idx) ?: return@mapNotNull null
            BlogPost(
                id = b.optString("id", idx.toString()),
                slug = b.optString("slug"),
                title = b.optString("title"),
                excerpt = b.optString("excerpt", ""),
                content = b.optString("content", ""),
                coverImage = b.optString("coverImage").takeIf { it.isNotBlank() && it != "null" },
                author = b.optString("author").takeIf { it.isNotBlank() && it != "null" },
                createdAt = b.optString("createdAt").takeIf { it.isNotBlank() && it != "null" }
            )
        }
    }

    private fun parseCustomerMe(obj: JSONObject): CustomerUser? {
        if (!obj.optBoolean("authenticated", false)) return null
        return parseCustomerObj(obj.optJSONObject("customer"))
    }

    private fun parseCustomerObj(c: JSONObject?): CustomerUser? {
        if (c == null) return null
        return CustomerUser(
            id = c.optString("id"),
            name = c.optString("name", ""),
            phone = c.optString("phone", ""),
            email = c.optString("email").takeIf { it.isNotBlank() && it != "null" },
            address = c.optString("address").takeIf { it.isNotBlank() && it != "null" },
            city = null,
            state = c.optString("state").takeIf { it.isNotBlank() && it != "null" },
            pincode = c.optString("pincode").takeIf { it.isNotBlank() && it != "null" },
            coins = c.optInt("coins", 0)
        )
    }

    private fun parseOrders(obj: JSONObject): List<CustomerOrder> {
        val arr = obj.optJSONArray("orders") ?: return emptyList()
        return (0 until arr.length()).mapNotNull { idx ->
            arr.optJSONObject(idx)?.let { parseSingleOrder(it) }
        }
    }

    private fun parseSingleOrder(o: JSONObject): CustomerOrder {
        val itemsArr = o.optJSONArray("items") ?: JSONArray()
        val lines = (0 until itemsArr.length()).mapNotNull { idx ->
            val l = itemsArr.optJSONObject(idx) ?: return@mapNotNull null
            OrderItemLine(
                title = l.optString("title", "Product"),
                qty = l.optInt("qty", 1),
                variant = l.optString("variant").takeIf { it.isNotBlank() && it != "null" },
                color = l.optString("color").takeIf { it.isNotBlank() && it != "null" },
                priceRupees = l.optDouble("unitAmount", 0.0) / 100.0,
                gstPercent = l.optDouble("gstPercent", 0.0)
            )
        }
        return CustomerOrder(
            id = o.optString("id"),
            orderNumber = o.optString("reference", "SK-${o.optInt("orderNumber", 1000)}"),
            status = o.optString("fulfillmentStatus", "Confirmed"),
            paymentStatus = o.optString("status", "paid"),
            totalRupees = o.optDouble("total", 0.0),
            shippingRupees = o.optDouble("shipping", 0.0),
            gstRupees = o.optDouble("totalGst", 0.0),
            discountRupees = o.optDouble("discount", 0.0),
            coinsEarned = o.optInt("coinsEarned", 0),
            couponCode = o.optString("couponCode").takeIf { it.isNotBlank() && it != "null" },
            createdAt = o.optString("createdAt", ""),
            customerName = o.optString("customerName", ""),
            customerAddress = o.optString("address", ""),
            items = lines
        )
    }
}
