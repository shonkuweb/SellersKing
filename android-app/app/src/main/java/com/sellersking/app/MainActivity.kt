package com.sellersking.app

import android.os.Bundle
import androidx.core.view.WindowCompat
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.platform.LocalDensity
import com.razorpay.Checkout
import com.razorpay.PaymentData
import com.razorpay.PaymentResultWithDataListener
import org.json.JSONObject
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material.icons.outlined.GridView
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.ShoppingCart
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import com.sellersking.app.data.ApiResult
import com.sellersking.app.data.SellersKingApi
import com.sellersking.app.logic.StoreLogic
import com.sellersking.app.model.CartLineItem
import com.sellersking.app.model.CatalogPayload
import com.sellersking.app.model.CheckoutSession
import com.sellersking.app.model.CustomerUser
import com.sellersking.app.model.DeliveryLocation
import com.sellersking.app.model.Product
import com.sellersking.app.ui.components.LocationPickerDialog
import com.sellersking.app.ui.components.StoreWebViewDialog
import com.sellersking.app.ui.components.WelcomeSplashScreen
import com.sellersking.app.ui.screens.AccountMoreScreen
import com.sellersking.app.ui.screens.CartCheckoutScreen
import com.sellersking.app.ui.screens.ExploreScreen
import com.sellersking.app.ui.screens.HomeScreen
import com.sellersking.app.ui.screens.ProductDetailScreen
import com.sellersking.app.ui.theme.BorderSlate
import com.sellersking.app.ui.theme.BrandBlue
import com.sellersking.app.ui.theme.BrandNavy
import com.sellersking.app.ui.theme.BrandSlate
import com.sellersking.app.ui.theme.CardWhite
import com.sellersking.app.ui.theme.SellersKingTheme
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity(), PaymentResultWithDataListener {
    private var pendingRzpSuccess: ((String, String, String) -> Unit)? = null
    private var pendingRzpError: ((String) -> Unit)? = null
    private var currentRzpOrderId: String = ""

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        runCatching { Checkout.preload(applicationContext) }
        @Suppress("DEPRECATION")
        window.statusBarColor = android.graphics.Color.WHITE
        @Suppress("DEPRECATION")
        window.navigationBarColor = android.graphics.Color.WHITE
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = true
            isAppearanceLightNavigationBars = true
        }
        setContent {
            SellersKingTheme {
                SellersKingApp(
                    onLaunchRazorpay = ::openNativeRazorpay
                )
            }
        }
    }

    private fun openNativeRazorpay(
        session: CheckoutSession,
        onSuccess: (orderId: String, paymentId: String, signature: String) -> Unit,
        onError: (String) -> Unit
    ) {
        pendingRzpSuccess = onSuccess
        pendingRzpError = onError
        currentRzpOrderId = session.razorpayOrderId
        try {
            val checkout = Checkout()
            checkout.setKeyID(session.razorpayKeyId)
            val options = JSONObject().apply {
                put("name", "SellersKing")
                put("description", "Order ${session.orderNumber}")
                put("order_id", session.razorpayOrderId)
                put("currency", session.currency)
                put("amount", session.amountPaise)
                put("theme", JSONObject().apply { put("color", "#2563EB") })
                put("prefill", JSONObject().apply {
                    put("name", session.customerName)
                    put("contact", session.customerPhone)
                    if (session.customerEmail.isNotBlank()) put("email", session.customerEmail)
                })
                put("retry", JSONObject().apply {
                    put("enabled", true)
                    put("max_count", 2)
                })
            }
            checkout.open(this, options)
        } catch (e: Exception) {
            pendingRzpSuccess = null
            pendingRzpError = null
            onError(e.message ?: "Unable to open Razorpay Checkout.")
        }
    }

    override fun onPaymentSuccess(razorpayPaymentId: String?, paymentData: PaymentData?) {
        val cb = pendingRzpSuccess
        val orderId = paymentData?.orderId?.takeIf { it.isNotBlank() } ?: currentRzpOrderId
        val paymentId = paymentData?.paymentId?.takeIf { it.isNotBlank() } ?: razorpayPaymentId.orEmpty()
        val signature = paymentData?.signature.orEmpty()
        pendingRzpSuccess = null
        pendingRzpError = null
        cb?.invoke(orderId, paymentId, signature)
    }

    override fun onPaymentError(code: Int, description: String?, paymentData: PaymentData?) {
        val cb = pendingRzpError
        pendingRzpSuccess = null
        pendingRzpError = null
        val message = when {
            code == Checkout.PAYMENT_CANCELED -> "Payment cancelled. Your cart is saved — you can retry anytime."
            !description.isNullOrBlank() -> runCatching {
                JSONObject(description).optJSONObject("error")?.optString("description")
                    ?.takeIf { it.isNotBlank() } ?: description
            }.getOrElse { description }
            else -> "Payment failed or could not be completed. Please try again."
        }
        cb?.invoke(message)
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SellersKingApp(
    onLaunchRazorpay: (CheckoutSession, (String, String, String) -> Unit, (String) -> Unit) -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    val api = remember { SellersKingApi(context.applicationContext) }
    val snackbarHostState = remember { SnackbarHostState() }

    var catalog by remember { mutableStateOf(CatalogPayload()) }
    var initialLoading by remember { mutableStateOf(true) }
    var showWelcome by remember { mutableStateOf(true) }
    var isRefreshing by remember { mutableStateOf(false) }
    var loadError by remember { mutableStateOf("") }

    var currentTab by remember { mutableIntStateOf(0) }
    var activeProductSlug by remember { mutableStateOf<String?>(null) }
    var exploreQuery by remember { mutableStateOf("") }
    var exploreCategoryId by remember { mutableStateOf<String?>(null) }
    var focusSearchNonce by remember { mutableIntStateOf(0) }

    var cartLines by remember { mutableStateOf(api.loadCart()) }
    var wishlist by remember { mutableStateOf(api.loadWishlist()) }
    var location by remember { mutableStateOf(api.loadLocation()) }

    var showLocationDialog by remember { mutableStateOf(false) }
    var activeWebPortal by remember { mutableStateOf<Pair<String, String>?>(null) }

    fun syncLiveCatalog(showSpinner: Boolean = false) {
        scope.launch {
            if (showSpinner && catalog.products.isEmpty()) initialLoading = true
            isRefreshing = true
            when (val res = api.fetchCatalogSnapshot()) {
                is ApiResult.Success -> {
                    catalog = res.data
                    loadError = ""
                }
                is ApiResult.Error -> {
                    if (catalog.products.isEmpty()) {
                        loadError = res.message
                    }
                }
            }
            initialLoading = false
            isRefreshing = false
        }
    }

    LaunchedEffect(Unit) {
        syncLiveCatalog(showSpinner = true)
    }

    // Automatically re-sync with live Admin/Database updates whenever user returns to app
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME && catalog.loadedAtEpochMs > 0L) {
                val ageMs = System.currentTimeMillis() - catalog.loadedAtEpochMs
                if (ageMs > 8000L) {
                    syncLiveCatalog(showSpinner = false)
                }
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    fun updateCart(next: List<CartLineItem>) {
        cartLines = next
        api.saveCart(next)
    }

    fun addProductToCart(product: Product, qty: Int, variant: String?, color: String?, navigateToCart: Boolean = false) {
        val chosenVariant = variant ?: product.sizes.firstOrNull { it.inStock }?.size
        val chosenColor = color ?: product.colors.firstOrNull { it.inStock }?.name
        val existingIdx = cartLines.indexOfFirst {
            it.slug == product.slug &&
                (it.variant ?: "") == (chosenVariant ?: "") &&
                (it.color ?: "") == (chosenColor ?: "")
        }
        val next = if (existingIdx >= 0) {
            cartLines.mapIndexed { idx, line ->
                if (idx == existingIdx) line.copy(qty = (line.qty + qty).coerceAtMost(99)) else line
            }
        } else {
            cartLines + CartLineItem(product.slug, qty.coerceIn(1, 99), chosenVariant, chosenColor)
        }
        updateCart(next)
        if (navigateToCart) {
            activeProductSlug = null
            currentTab = 2
        } else {
            scope.launch {
                snackbarHostState.showSnackbar("Added \"${product.title.take(28)}\" to cart")
            }
        }
    }

    fun toggleWishlist(slug: String) {
        val next = if (wishlist.contains(slug)) wishlist - slug else wishlist + slug
        wishlist = next
        api.saveWishlist(next)
    }

    fun onCustomerAuthenticated(user: CustomerUser) {
        catalog = catalog.copy(customer = user)
        val pin = user.pincode?.trim().orEmpty()
        val st = user.state?.trim().orEmpty().ifBlank { StoreLogic.inferStateFromPincode(pin) }
        if ((pin.isNotBlank() || st.isNotBlank()) && (location.pincode.isBlank() && location.state.isBlank())) {
            val nextLoc = DeliveryLocation(state = st, pincode = pin)
            location = nextLoc
            api.saveLocation(nextLoc)
        }
        scope.launch {
            val (freshUser, freshOrders) = api.refreshCustomerAndOrders()
            catalog = catalog.copy(
                customer = freshUser ?: user,
                orders = freshOrders
            )
        }
    }

    val activeProduct = activeProductSlug?.let { slug ->
        catalog.products.firstOrNull { it.slug == slug }
    }

    BackHandler(enabled = activeProduct != null || currentTab != 0) {
        when {
            activeProduct != null -> activeProductSlug = null
            currentTab == 1 && exploreCategoryId != null -> {
                val cur = catalog.categories.firstOrNull { it.id == exploreCategoryId }
                exploreCategoryId = cur?.parentId?.takeIf { pid -> catalog.categories.any { it.id == pid && it.isVisible } }
            }
            currentTab == 1 && exploreQuery.isNotBlank() -> exploreQuery = ""
            else -> currentTab = 0
        }
    }

    if (activeProduct != null) {
        ProductDetailScreen(
            product = activeProduct,
            allProducts = catalog.products,
            coinsSettings = catalog.coins,
            location = location,
            isWishlisted = wishlist.contains(activeProduct.slug),
            onBack = { activeProductSlug = null },
            onToggleWishlist = { toggleWishlist(activeProduct.slug) },
            onOpenProduct = { prod -> activeProductSlug = prod.slug },
            onAddToCart = { p, q, v, c -> addProductToCart(p, q, v, c, navigateToCart = false) },
            onBuyNow = { p, q, v, c -> addProductToCart(p, q, v, c, navigateToCart = true) }
        )
    } else {
        val totalCartCount = cartLines.sumOf { it.qty }
        val isImeVisible = WindowInsets.ime.getBottom(LocalDensity.current) > 0
        Scaffold(
            snackbarHost = { SnackbarHost(snackbarHostState) },
            bottomBar = {
                if (!isImeVisible) {
                    Column {
                        HorizontalDivider(color = BorderSlate, thickness = 1.dp)
                        NavigationBar(containerColor = CardWhite, tonalElevation = 0.dp) {
                            val navColors = NavigationBarItemDefaults.colors(
                                selectedIconColor = BrandBlue,
                                selectedTextColor = BrandBlue,
                                unselectedIconColor = Color(0xFF64748B),
                                unselectedTextColor = Color(0xFF64748B),
                                indicatorColor = Color(0xFFEFF6FF)
                            )
                            NavigationBarItem(
                                selected = currentTab == 0,
                                onClick = { currentTab = 0 },
                                colors = navColors,
                                icon = { Icon(if (currentTab == 0) Icons.Filled.Home else Icons.Outlined.Home, contentDescription = "Home") },
                                label = { Text("Home", fontSize = 11.5.sp, fontWeight = if (currentTab == 0) FontWeight.Bold else FontWeight.Medium, maxLines = 1, softWrap = false) }
                            )
                            NavigationBarItem(
                                selected = currentTab == 1,
                                onClick = {
                                    exploreCategoryId = null
                                    currentTab = 1
                                },
                                colors = navColors,
                                icon = { Icon(if (currentTab == 1) Icons.Filled.GridView else Icons.Outlined.GridView, contentDescription = "Categories") },
                                label = { Text("Categories", fontSize = 11.5.sp, fontWeight = if (currentTab == 1) FontWeight.Bold else FontWeight.Medium, maxLines = 1, softWrap = false) }
                            )
                            NavigationBarItem(
                                selected = currentTab == 2,
                                onClick = { currentTab = 2 },
                                colors = navColors,
                                icon = {
                                    BadgedBox(
                                        badge = {
                                            if (totalCartCount > 0) {
                                                Badge(containerColor = BrandBlue, contentColor = Color.White) {
                                                    Text(totalCartCount.toString(), fontSize = 10.sp)
                                                }
                                            }
                                        }
                                    ) {
                                        Icon(if (currentTab == 2) Icons.Filled.ShoppingCart else Icons.Outlined.ShoppingCart, contentDescription = "Cart")
                                    }
                                },
                                label = { Text("Cart", fontSize = 11.5.sp, fontWeight = if (currentTab == 2) FontWeight.Bold else FontWeight.Medium, maxLines = 1, softWrap = false) }
                            )
                            NavigationBarItem(
                                selected = currentTab == 3,
                                onClick = { currentTab = 3 },
                                colors = navColors,
                                icon = { Icon(if (currentTab == 3) Icons.Filled.Person else Icons.Outlined.Person, contentDescription = "Account") },
                                label = { Text("Account", fontSize = 11.5.sp, fontWeight = if (currentTab == 3) FontWeight.Bold else FontWeight.Medium, maxLines = 1, softWrap = false) }
                            )
                        }
                    }
                }
            }
        ) { innerPadding ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
                    .consumeWindowInsets(innerPadding)
                    .imePadding()
            ) {
                when {
                    initialLoading -> {
                        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                CircularProgressIndicator(color = BrandBlue)
                                Text("Connecting to SellersKing live catalog...", fontSize = 13.sp, color = BrandSlate)
                            }
                        }
                    }
                    loadError.isNotBlank() && catalog.products.isEmpty() -> {
                        Box(Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Text("Connection Issue", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = BrandNavy)
                                Spacer(Modifier.height(6.dp))
                                Text(loadError, fontSize = 13.sp, color = BrandSlate)
                                Spacer(Modifier.height(14.dp))
                                Button(onClick = { syncLiveCatalog(showSpinner = true) }) {
                                    Text("Retry Connection")
                                }
                            }
                        }
                    }
                    else -> when (currentTab) {
                        0 -> HomeScreen(
                            catalog = catalog,
                            location = location,
                            isRefreshing = isRefreshing,
                            wishlist = wishlist,
                            onRefresh = { syncLiveCatalog(showSpinner = false) },
                            onOpenLocationPicker = { showLocationDialog = true },
                            onOpenSearch = {
                                exploreCategoryId = null
                                focusSearchNonce++
                                currentTab = 1
                            },
                            onOpenCategories = {
                                exploreCategoryId = null
                                currentTab = 1
                            },
                            onSelectCategory = { cat ->
                                exploreCategoryId = cat.id
                                currentTab = 1
                            },
                            onOpenProduct = { prod -> activeProductSlug = prod.slug },
                            onToggleWishlist = ::toggleWishlist,
                            onQuickAddToCart = { prod -> addProductToCart(prod, 1, null, null) },
                            onOpenWebUrl = { title, url -> activeWebPortal = title to url }
                        )
                        1 -> ExploreScreen(
                            catalog = catalog,
                            location = location,
                            searchQuery = exploreQuery,
                            selectedCategoryId = exploreCategoryId,
                            wishlist = wishlist,
                            focusSearchNonce = focusSearchNonce,
                            onSearchChange = { exploreQuery = it },
                            onSelectCategoryId = { exploreCategoryId = it },
                            onRefresh = { syncLiveCatalog(showSpinner = false) },
                            onOpenProduct = { prod -> activeProductSlug = prod.slug },
                            onToggleWishlist = ::toggleWishlist,
                            onQuickAddToCart = { prod -> addProductToCart(prod, 1, null, null) }
                        )
                        2 -> CartCheckoutScreen(
                            api = api,
                            catalog = catalog,
                            cartLines = cartLines,
                            location = location,
                            customer = catalog.customer,
                            onUpdateQty = { line, nextQty ->
                                if (nextQty <= 0) {
                                    updateCart(cartLines.filterNot {
                                        it.slug == line.slug && (it.variant ?: "") == (line.variant ?: "") && (it.color ?: "") == (line.color ?: "")
                                    })
                                } else {
                                    updateCart(cartLines.map {
                                        if (it.slug == line.slug && (it.variant ?: "") == (line.variant ?: "") && (it.color ?: "") == (line.color ?: "")) {
                                            it.copy(qty = nextQty.coerceAtMost(99))
                                        } else it
                                    })
                                }
                            },
                            onRemoveLine = { line ->
                                updateCart(cartLines.filterNot {
                                    it.slug == line.slug && (it.variant ?: "") == (line.variant ?: "") && (it.color ?: "") == (line.color ?: "")
                                })
                            },
                            onOpenProduct = { prod -> activeProductSlug = prod.slug },
                            onUpdateLocation = { loc ->
                                location = loc
                                api.saveLocation(loc)
                            },
                            onLaunchRazorpay = onLaunchRazorpay,
                            onPaymentCompleted = { _ ->
                                updateCart(emptyList())
                                syncLiveCatalog(showSpinner = false)
                            },
                            onOpenExplore = {
                                exploreCategoryId = null
                                currentTab = 1
                            }
                        )
                        3 -> AccountMoreScreen(
                            api = api,
                            catalog = catalog,
                            customer = catalog.customer,
                            orders = catalog.orders,
                            wishlist = wishlist,
                            onAuthSuccess = ::onCustomerAuthenticated,
                            onLoggedOut = {
                                catalog = catalog.copy(customer = null, orders = emptyList())
                            },
                            onRefreshOrders = {
                                scope.launch {
                                    val (freshUser, freshOrders) = api.refreshCustomerAndOrders()
                                    catalog = catalog.copy(
                                        customer = freshUser ?: catalog.customer,
                                        orders = freshOrders
                                    )
                                }
                            },
                            onOpenProduct = { prod -> activeProductSlug = prod.slug },
                            onOpenWebUrl = { title, url -> activeWebPortal = title to url }
                        )
                    }
                }
            }
        }
    }

    if (showLocationDialog) {
        LocationPickerDialog(
            currentLocation = location,
            onDismiss = { showLocationDialog = false },
            onApply = { nextLoc ->
                location = nextLoc
                api.saveLocation(nextLoc)
            }
        )
    }

    if (activeWebPortal != null) {
        val (title, url) = activeWebPortal!!
        StoreWebViewDialog(
            title = title,
            initialUrl = url,
            onDismiss = {
                activeWebPortal = null
                syncLiveCatalog(showSpinner = false)
            }
        )
    }

    AnimatedVisibility(
        visible = showWelcome,
        exit = fadeOut(animationSpec = tween(450))
    ) {
        WelcomeSplashScreen(
            onFinished = { showWelcome = false }
        )
    }
}
