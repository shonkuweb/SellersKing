package com.sellersking.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.ui.platform.LocalDensity
import com.sellersking.app.ui.components.bringIntoViewOnFocus
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.Chat
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.outlined.LocalShipping
import androidx.compose.material.icons.outlined.ShoppingCart
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import coil.compose.AsyncImage
import com.sellersking.app.logic.StoreLogic
import com.sellersking.app.model.CoinsSettings
import com.sellersking.app.model.DeliveryLocation
import com.sellersking.app.model.Product
import com.sellersking.app.model.ProductReviewItem
import com.sellersking.app.ui.components.ProductCard
import com.sellersking.app.ui.components.RichDescriptionText
import com.sellersking.app.ui.components.openWhatsApp
import com.sellersking.app.ui.components.parseColorSafe
import com.sellersking.app.ui.theme.AccentAmber
import com.sellersking.app.ui.theme.BorderSlate
import com.sellersking.app.ui.theme.BrandBlue
import com.sellersking.app.ui.theme.BrandBlueDark
import com.sellersking.app.ui.theme.BrandBlueSoft
import com.sellersking.app.ui.theme.BrandNavy
import com.sellersking.app.ui.theme.BrandSlate
import com.sellersking.app.ui.theme.CardWhite
import com.sellersking.app.ui.theme.SuccessGreen
import com.sellersking.app.ui.theme.SurfaceLight
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class, ExperimentalLayoutApi::class)
@Composable
fun ProductDetailScreen(
    product: Product,
    allProducts: List<Product>,
    coinsSettings: CoinsSettings = CoinsSettings(),
    location: DeliveryLocation,
    isWishlisted: Boolean,
    onBack: () -> Unit,
    onToggleWishlist: () -> Unit,
    onOpenProduct: (Product) -> Unit,
    onAddToCart: (Product, Int, String?, String?) -> Unit,
    onBuyNow: (Product, Int, String?, String?) -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var selectedColor by remember(product.id) {
        mutableStateOf(
            product.colors.firstOrNull { it.inStock }?.name
                ?: product.colors.firstOrNull()?.name
        )
    }
    var selectedVariant by remember(product.id) {
        mutableStateOf(
            product.sizes.firstOrNull { it.inStock }?.size
                ?: product.sizes.firstOrNull()?.size
        )
    }
    var qty by remember(product.id) { mutableIntStateOf(1) }
    var pincodeInput by remember(product.id, location.pincode) { mutableStateOf(location.pincode) }
    var checkTriggeredPin by remember(product.id, location.pincode) { mutableStateOf(location.pincode) }
    var activeReview by remember { mutableStateOf<ProductReviewItem?>(null) }

    val activeColorObj = product.colors.firstOrNull { it.name == selectedColor }
    val activeSizeObj = product.sizes.firstOrNull { it.size == selectedVariant }
    val activePriceStr = activeSizeObj?.price ?: product.price
    val activePrice = activePriceStr.toDoubleOrNull() ?: 0.0
    val oldPrice = product.oldPrice?.toDoubleOrNull()
    val discount = StoreLogic.computeDiscountPercent(activePriceStr, product.oldPrice)

    val galleryImages = remember(product, selectedColor) {
        StoreLogic.buildProductGalleryImages(product, selectedColor)
    }
    val pagerState = rememberPagerState(pageCount = { maxOf(1, galleryImages.size) })

    LaunchedEffect(selectedColor, product.id) {
        pagerState.scrollToPage(0)
    }

    val deliveryCheck = remember(product, checkTriggeredPin, location.state) {
        if (checkTriggeredPin.length == 6 || location.state.isNotBlank()) {
            val inferred = if (checkTriggeredPin.length == 6) StoreLogic.inferStateFromPincode(checkTriggeredPin) else location.state
            val res = StoreLogic.isProductDeliverableToLocation(product, checkTriggeredPin, inferred)
            val fee = if (res.deliverable) StoreLogic.resolveProductDeliveryRupees(product, checkTriggeredPin, inferred) else null
            Triple(res.deliverable, res.message, fee)
        } else null
    }

    val relatedProducts = remember(allProducts, product, location) {
        allProducts.filter {
            it.id != product.id &&
                it.categoryId == product.categoryId &&
                StoreLogic.isProductVisibleToLocation(it, location)
        }.take(6)
    }

    val colorInStock = activeColorObj?.inStock != false
    val sizeInStock = activeSizeObj?.inStock != false
    val canBuy = product.inStock && colorInStock && sizeInStock && (deliveryCheck?.first != false)
    val isImeVisible = WindowInsets.ime.getBottom(LocalDensity.current) > 0

    Scaffold(
        containerColor = CardWhite,
        topBar = {
            TopAppBar(
                title = { Text("Product details", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = BrandNavy) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back", tint = BrandNavy)
                    }
                },
                actions = {
                    IconButton(onClick = onToggleWishlist) {
                        Icon(
                            if (isWishlisted) Icons.Filled.Favorite else Icons.Filled.FavoriteBorder,
                            contentDescription = "Wishlist",
                            tint = if (isWishlisted) Color(0xFFEF4444) else BrandNavy
                        )
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = CardWhite)
            )
        },
        bottomBar = {
            if (!isImeVisible) {
                Surface(color = CardWhite, shadowElevation = 8.dp) {
                    Column {
                        HorizontalDivider(color = BorderSlate)
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 12.dp),
                            horizontalArrangement = Arrangement.spacedBy(12.dp)
                        ) {
                            OutlinedButton(
                                onClick = { onAddToCart(product, qty, selectedVariant, selectedColor) },
                                enabled = canBuy,
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(1.2.dp, if (canBuy) BrandBlue else BorderSlate),
                                colors = ButtonDefaults.outlinedButtonColors(contentColor = BrandBlue),
                                modifier = Modifier
                                    .weight(1f)
                                    .height(46.dp)
                            ) {
                                Icon(Icons.Outlined.ShoppingCart, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(Modifier.width(6.dp))
                                Text(if (canBuy) "Add to cart" else "Unavailable", fontSize = 14.sp, fontWeight = FontWeight.Bold)
                            }

                            Button(
                                onClick = { onBuyNow(product, qty, selectedVariant, selectedColor) },
                                enabled = canBuy,
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = BrandBlue),
                                modifier = Modifier
                                    .weight(1f)
                                    .height(46.dp)
                            ) {
                                Text("Buy now", fontSize = 14.5.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }
        }
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .background(CardWhite)
                .padding(innerPadding)
                .consumeWindowInsets(innerPadding)
                .imePadding(),
            contentPadding = PaddingValues(bottom = 24.dp)
        ) {
            // Rounded 1:1 Image Frame + Optional Color Thumbnails
            item {
                Column(modifier = Modifier.padding(horizontal = 16.dp)) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .aspectRatio(1f)
                            .clip(RoundedCornerShape(16.dp))
                            .background(Color(0xFFF6F4EE))
                    ) {
                        if (galleryImages.isNotEmpty()) {
                            HorizontalPager(state = pagerState, modifier = Modifier.fillMaxSize()) { idx ->
                                AsyncImage(
                                    model = galleryImages[idx],
                                    contentDescription = "${product.title} photo ${idx + 1}",
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.fillMaxSize()
                                )
                            }
                        } else {
                            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                Icon(Icons.Filled.Image, contentDescription = null, tint = BrandSlate, modifier = Modifier.size(52.dp))
                            }
                        }

                        if (discount > 0) {
                            Box(
                                modifier = Modifier
                                    .align(Alignment.TopStart)
                                    .padding(12.dp)
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(BrandBlue)
                                    .padding(horizontal = 11.dp, vertical = 5.dp)
                            ) {
                                Text("$discount% off", color = Color.White, fontSize = 11.5.sp, fontWeight = FontWeight.Bold)
                            }
                        }
                    }

                    if (galleryImages.size > 1) {
                        LazyRow(
                            contentPadding = PaddingValues(top = 10.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            items(galleryImages.indices.toList()) { idx ->
                                val selected = pagerState.currentPage == idx
                                Box(
                                    modifier = Modifier
                                        .size(54.dp)
                                        .clip(RoundedCornerShape(8.dp))
                                        .border(
                                            width = if (selected) 2.dp else 1.dp,
                                            color = if (selected) BrandBlue else BorderSlate,
                                            shape = RoundedCornerShape(8.dp)
                                        )
                                        .clickable { scope.launch { pagerState.animateScrollToPage(idx) } }
                                ) {
                                    AsyncImage(
                                        model = galleryImages[idx],
                                        contentDescription = null,
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier.fillMaxSize()
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // Title, Rating, Price
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    if (!product.brandName.isNullOrBlank()) {
                        Text(product.brandName, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = BrandBlue)
                    }
                    Text(product.title, fontSize = 21.sp, fontWeight = FontWeight.ExtraBold, color = BrandNavy, lineHeight = 27.sp)

                    if (!product.demoMetrics && product.reviews > 0) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                            Icon(Icons.Filled.Star, contentDescription = null, tint = AccentAmber, modifier = Modifier.size(16.dp))
                            Text("${"%.1f".format(product.rating)} · ${product.reviews} ratings", fontSize = 13.5.sp, color = BrandSlate)
                        }
                    }

                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(StoreLogic.formatRupees(activePrice), fontSize = 24.sp, fontWeight = FontWeight.ExtraBold, color = BrandNavy)
                        if (oldPrice != null && oldPrice > activePrice) {
                            Text(
                                StoreLogic.formatRupees(oldPrice),
                                fontSize = 15.sp,
                                color = Color(0xFF94A3B8),
                                textDecoration = TextDecoration.LineThrough
                            )
                        }
                        if (product.gstPercent > 0) {
                            Surface(color = SurfaceLight, shape = RoundedCornerShape(6.dp), border = BorderStroke(1.dp, BorderSlate)) {
                                Text(
                                    "+${product.gstPercent.toInt()}% GST",
                                    fontSize = 11.sp,
                                    color = BrandSlate,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                )
                            }
                        }
                    }

                    if (coinsSettings.enabled && product.rewardCoins > 0) {
                        val worth = product.rewardCoins * coinsSettings.coinValueRupees
                        Surface(
                            color = Color(0xFFFFFBEB),
                            shape = RoundedCornerShape(999.dp),
                            border = BorderStroke(1.dp, Color(0xFFFCD34D))
                        ) {
                            Text(
                                text = "Earn ${product.rewardCoins} Coins (Worth ${StoreLogic.formatRupees(worth)})",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFF92400E),
                                modifier = Modifier.padding(horizontal = 11.dp, vertical = 5.dp)
                            )
                        }
                    }
                }
            }

            // Color Variants Selector (Switches Hero Photos Immediately!)
            if (product.colors.isNotEmpty()) {
                item {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 6.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            "Color: ${selectedColor ?: "Choose"}",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.Bold,
                            color = BrandNavy
                        )
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            product.colors.forEach { c ->
                                val isSel = selectedColor == c.name
                                val chipThumb = c.allImages.firstOrNull()
                                Surface(
                                    onClick = { selectedColor = c.name },
                                    shape = RoundedCornerShape(10.dp),
                                    color = if (isSel) BrandBlueSoft else CardWhite,
                                    border = BorderStroke(if (isSel) 1.5.dp else 1.dp, if (isSel) BrandBlue else BorderSlate)
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        if (!chipThumb.isNullOrBlank()) {
                                            AsyncImage(
                                                model = chipThumb,
                                                contentDescription = null,
                                                contentScale = ContentScale.Crop,
                                                modifier = Modifier
                                                    .size(20.dp)
                                                    .clip(CircleShape)
                                            )
                                        } else {
                                            Box(
                                                modifier = Modifier
                                                    .size(14.dp)
                                                    .clip(CircleShape)
                                                    .background(parseColorSafe(c.hex))
                                                    .border(0.75.dp, Color.Black.copy(alpha = 0.2f), CircleShape)
                                            )
                                        }
                                        Text(
                                            c.name,
                                            fontSize = 12.5.sp,
                                            fontWeight = if (isSel) FontWeight.Bold else FontWeight.Medium,
                                            color = if (c.inStock) BrandNavy else BrandSlate,
                                            textDecoration = if (c.inStock) TextDecoration.None else TextDecoration.LineThrough
                                        )
                                        if (isSel) Icon(Icons.Filled.Check, contentDescription = null, tint = BrandBlue, modifier = Modifier.size(14.dp))
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Sizes / Options Selector
            if (product.sizes.isNotEmpty() || !product.size.isNullOrBlank()) {
                item {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("Options", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = BrandNavy)
                        if (product.sizes.isNotEmpty()) {
                            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                product.sizes.forEach { sz ->
                                    val isSel = selectedVariant == sz.size
                                    Surface(
                                        onClick = { selectedVariant = sz.size },
                                        shape = RoundedCornerShape(10.dp),
                                        color = if (isSel) BrandBlueSoft else CardWhite,
                                        border = BorderStroke(if (isSel) 1.5.dp else 1.dp, if (isSel) BrandBlue else BorderSlate)
                                    ) {
                                        Text(
                                            if (sz.inStock) "${sz.size} · ₹${sz.price}" else "${sz.size} (Sold out)",
                                            fontSize = 12.5.sp,
                                            fontWeight = if (isSel) FontWeight.Bold else FontWeight.Medium,
                                            color = if (sz.inStock) BrandNavy else BrandSlate,
                                            modifier = Modifier.padding(horizontal = 11.dp, vertical = 7.dp)
                                        )
                                    }
                                }
                            }
                        } else {
                            Text(product.size ?: "", fontSize = 13.sp, color = BrandSlate)
                        }
                    }
                }
            }

            // Delivery & availability section (Pincode input + inline "Check" pill button)
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Outlined.LocalShipping, contentDescription = null, tint = BrandBlue, modifier = Modifier.size(18.dp))
                        Text("Delivery & availability", fontSize = 14.5.sp, fontWeight = FontWeight.Bold, color = BrandNavy)
                    }

                    Text("Pincode", fontSize = 12.5.sp, color = BrandSlate)

                    Surface(
                        shape = RoundedCornerShape(12.dp),
                        color = CardWhite,
                        border = BorderStroke(1.dp, Color(0xFFD1D5DB)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(start = 14.dp, end = 6.dp, top = 6.dp, bottom = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Box(modifier = Modifier.weight(1f)) {
                                if (pincodeInput.isEmpty()) {
                                    Text("Enter 6-digit pincode", fontSize = 14.sp, color = Color(0xFF94A3B8))
                                }
                                BasicTextField(
                                    value = pincodeInput,
                                    onValueChange = { pincodeInput = it.filter { ch -> ch.isDigit() }.take(6) },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                    textStyle = TextStyle(color = BrandNavy, fontSize = 14.5.sp, fontWeight = FontWeight.Medium),
                                    modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
                                )
                            }

                            Surface(
                                onClick = { checkTriggeredPin = pincodeInput },
                                shape = RoundedCornerShape(8.dp),
                                color = CardWhite,
                                border = BorderStroke(1.dp, Color(0xFF93C5FD))
                            ) {
                                Text(
                                    "Check",
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = BrandBlue,
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 7.dp)
                                )
                            }
                        }
                    }

                    if (deliveryCheck != null) {
                        val (ok, msg, fee) = deliveryCheck
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = if (ok) Color(0xFFF0FDF4) else Color(0xFFFEF2F2),
                            border = BorderStroke(1.dp, if (ok) Color(0xFFBBF7D0) else Color(0xFFFECACA)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            val summary = if (ok) {
                                val feeStr = when {
                                    fee == null -> "Standard shipping applies"
                                    fee == 0.0 -> "FREE delivery"
                                    else -> "Delivery charge: ${StoreLogic.formatRupees(fee)} (charged once per order)"
                                }
                                "✓ Available for delivery • $feeStr"
                            } else msg
                            Text(
                                summary,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (ok) SuccessGreen else Color(0xFFDC2626),
                                modifier = Modifier.padding(10.dp)
                            )
                        }
                    }
                }
            }

            // Quantity section
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text("Quantity", fontSize = 14.5.sp, fontWeight = FontWeight.Bold, color = BrandNavy)
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = CardWhite,
                        border = BorderStroke(1.dp, Color(0xFFD1D5DB))
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            IconButton(onClick = { if (qty > 1) qty-- }, modifier = Modifier.size(38.dp)) {
                                Icon(Icons.Filled.Remove, contentDescription = "Less", tint = BrandNavy, modifier = Modifier.size(16.dp))
                            }
                            Text("$qty", fontSize = 14.5.sp, fontWeight = FontWeight.Bold, color = BrandNavy, modifier = Modifier.padding(horizontal = 10.dp))
                            IconButton(onClick = { if (qty < 99) qty++ }, modifier = Modifier.size(38.dp)) {
                                Icon(Icons.Filled.Add, contentDescription = "More", tint = BrandNavy, modifier = Modifier.size(16.dp))
                            }
                        }
                    }
                }
            }

            // Highlight Pills + Accordions
            item {
                val pills = listOfNotNull(product.replacementInfo, product.deliveryInfo, product.supportInfo, product.packagingInfo)
                if (pills.isNotEmpty()) {
                    FlowRow(
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        pills.forEach { text ->
                            Surface(color = SurfaceLight, shape = RoundedCornerShape(8.dp), border = BorderStroke(1.dp, BorderSlate)) {
                                Text(text, fontSize = 11.5.sp, color = BrandNavy, fontWeight = FontWeight.Medium, modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp))
                            }
                        }
                    }
                }
            }

            item {
                Column(modifier = Modifier.fillMaxWidth().padding(top = 6.dp)) {
                    HorizontalDivider(color = BorderSlate)
                    ExpandableInfoBlock("Product Description", product.description ?: "No description provided.", initiallyExpanded = true)
                    HorizontalDivider(color = BorderSlate)
                    ExpandableInfoBlock("Specifications & Details", product.plantCare ?: "Details not listed.", initiallyExpanded = false)
                    HorizontalDivider(color = BorderSlate)
                }
            }

            if (product.productReviews.isNotEmpty()) {
                item {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("Customer Photos & Reviews", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = BrandNavy)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            items(product.productReviews, key = { it.id }) { rev ->
                                Card(
                                    onClick = { activeReview = rev },
                                    shape = RoundedCornerShape(12.dp),
                                    border = BorderStroke(1.dp, BorderSlate),
                                    colors = CardDefaults.cardColors(containerColor = SurfaceLight),
                                    modifier = Modifier.width(176.dp)
                                ) {
                                    Column {
                                        if (!rev.image.isNullOrBlank()) {
                                            AsyncImage(
                                                model = rev.image,
                                                contentDescription = "Customer photo",
                                                contentScale = ContentScale.Crop,
                                                modifier = Modifier.fillMaxWidth().height(106.dp)
                                            )
                                        }
                                        if (rev.text.isNotBlank()) {
                                            Text(rev.text, fontSize = 12.sp, color = BrandNavy, maxLines = 3, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(8.dp))
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            item {
                Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp)) {
                    OutlinedButton(
                        onClick = { openWhatsApp(context, "Hello! I have a question about ${product.title} on SellersKing.") },
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(Icons.AutoMirrored.Outlined.Chat, contentDescription = null, tint = SuccessGreen, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Ask About This Product on WhatsApp", color = BrandNavy, fontWeight = FontWeight.Bold)
                    }
                }
            }

            if (relatedProducts.isNotEmpty()) {
                item {
                    Column(modifier = Modifier.padding(top = 8.dp)) {
                        Text("You May Also Like", fontSize = 17.sp, fontWeight = FontWeight.Bold, color = BrandNavy, modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp))
                        LazyRow(contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            items(relatedProducts, key = { it.id }) { rel ->
                                ProductCard(
                                    product = rel,
                                    isWishlisted = false,
                                    onToggleWishlist = {},
                                    onClick = { onOpenProduct(rel) },
                                    onQuickAddToCart = { onAddToCart(rel, 1, rel.sizes.firstOrNull { it.inStock }?.size, rel.colors.firstOrNull { it.inStock }?.name) },
                                    showQuickAdd = false,
                                    modifier = Modifier.width(164.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    if (activeReview != null) {
        Dialog(onDismissRequest = { activeReview = null }) {
            Surface(shape = RoundedCornerShape(16.dp), color = CardWhite) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text("Verified Customer Review", fontWeight = FontWeight.Bold, color = BrandNavy)
                        IconButton(onClick = { activeReview = null }) { Icon(Icons.Filled.Close, contentDescription = "Close") }
                    }
                    if (!activeReview!!.image.isNullOrBlank()) {
                        AsyncImage(
                            model = activeReview!!.image,
                            contentDescription = null,
                            contentScale = ContentScale.Fit,
                            modifier = Modifier.fillMaxWidth().height(260.dp).clip(RoundedCornerShape(10.dp))
                        )
                    }
                    if (activeReview!!.text.isNotBlank()) Text(activeReview!!.text, fontSize = 13.5.sp, color = BrandNavy)
                }
            }
        }
    }
}

@Composable
private fun ExpandableInfoBlock(title: String, content: String, initiallyExpanded: Boolean) {
    var expanded by remember { mutableStateOf(initiallyExpanded) }
    Column(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clickable { expanded = !expanded }
                .padding(horizontal = 16.dp, vertical = 14.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(title, fontSize = 14.5.sp, fontWeight = FontWeight.Bold, color = BrandNavy)
            Icon(if (expanded) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore, contentDescription = null, tint = BrandSlate)
        }
        if (expanded) {
            RichDescriptionText(
                html = content,
                modifier = Modifier.padding(start = 16.dp, end = 16.dp, bottom = 14.dp)
            )
        }
    }
}
