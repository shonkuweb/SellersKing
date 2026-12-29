package com.sellersking.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Category
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.PlayCircleFilled
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.sellersking.app.R
import com.sellersking.app.logic.StoreLogic
import com.sellersking.app.model.CatalogPayload
import com.sellersking.app.model.Category
import com.sellersking.app.model.DeliveryLocation
import com.sellersking.app.model.Product
import com.sellersking.app.ui.components.ProductCard
import com.sellersking.app.ui.components.openWhatsApp
import com.sellersking.app.ui.theme.BorderSlate
import com.sellersking.app.ui.theme.BrandBlue
import com.sellersking.app.ui.theme.BrandBlueDark
import com.sellersking.app.ui.theme.BrandBlueSoft
import com.sellersking.app.ui.theme.BrandNavy
import com.sellersking.app.ui.theme.BrandSlate
import com.sellersking.app.ui.theme.CardWhite
import java.text.NumberFormat
import java.util.Locale

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun HomeScreen(
    catalog: CatalogPayload,
    location: DeliveryLocation,
    isRefreshing: Boolean,
    wishlist: Set<String>,
    onRefresh: () -> Unit,
    onOpenLocationPicker: () -> Unit,
    onOpenSearch: () -> Unit,
    onOpenCategories: () -> Unit = onOpenSearch,
    onSelectCategory: (Category) -> Unit,
    onOpenProduct: (Product) -> Unit,
    onToggleWishlist: (String) -> Unit,
    onQuickAddToCart: (Product) -> Unit,
    onOpenWebUrl: (String, String) -> Unit
) {
    val context = LocalContext.current
    val visibleProducts = remember(catalog.products, location) {
        catalog.products.filter { StoreLogic.isProductVisibleToLocation(it, location) }
    }
    val rootCategories = remember(catalog.categories) {
        catalog.categories.filter { it.parentId == null && it.isVisible }
    }
    val gridCategories = remember(rootCategories) {
        rootCategories.filter { it.isVisibleInGrid }
    }
    val shopByCategories = remember(catalog.categories) {
        val list = catalog.categories.filter { it.isVisibleInShopBy && it.parentId == null }
        if (list.isNotEmpty()) list else catalog.categories.filter { it.isVisibleInShopBy }
    }
    val slides = if (catalog.hero.mobileSlides.isNotEmpty()) catalog.hero.mobileSlides else catalog.hero.desktopSlides

    val pastelCircleTints = remember {
        listOf(
            Color(0xFFFAF1E4),
            Color(0xFFEAF3FC),
            Color(0xFFECEFFA),
            Color(0xFFFDF0E9)
        )
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(CardWhite),
        contentPadding = PaddingValues(bottom = 24.dp)
    ) {
        // 1. Minimalist Clean Header: [Logo | SellersKing]     [pin 700125]
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(CardWhite)
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.clickable { onRefresh() }
                    ) {
                        Image(
                            painter = painterResource(R.drawable.ic_sellersking_logo),
                            contentDescription = "SellersKing Logo",
                            modifier = Modifier
                                .size(34.dp)
                                .clip(RoundedCornerShape(8.dp))
                        )
                        Box(
                            modifier = Modifier
                                .width(1.dp)
                                .height(22.dp)
                                .background(Color(0xFFD1D5DB))
                        )
                        Text(
                            text = "SellersKing",
                            fontSize = 20.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = BrandNavy,
                            letterSpacing = (-0.3).sp
                        )
                    }

                    Surface(
                        onClick = onOpenLocationPicker,
                        shape = RoundedCornerShape(999.dp),
                        color = Color(0xFFF3F6FC),
                        border = BorderStroke(1.dp, Color(0xFFD5E1FA))
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.LocationOn,
                                contentDescription = "Delivery Location",
                                tint = BrandBlue,
                                modifier = Modifier.size(16.dp)
                            )
                            val locLabel = when {
                                location.pincode.isNotBlank() -> location.pincode
                                location.state.isNotBlank() -> location.state.take(12)
                                else -> "Set Pin"
                            }
                            Text(
                                text = locLabel,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = Color(0xFF1E3A8A)
                            )
                        }
                    }
                }

                // 2. Search Input Box ("Search products and brands")
                Surface(
                    onClick = onOpenSearch,
                    shape = RoundedCornerShape(12.dp),
                    color = CardWhite,
                    border = BorderStroke(1.dp, Color(0xFFD1D5DB)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Search,
                            contentDescription = null,
                            tint = Color(0xFF6B7280),
                            modifier = Modifier.size(20.dp)
                        )
                        Text(
                            text = "Search products and brands",
                            fontSize = 14.5.sp,
                            color = Color(0xFF6B7280),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }

        if (isRefreshing) {
            item {
                LinearProgressIndicator(
                    modifier = Modifier.fillMaxWidth(),
                    color = BrandBlue,
                    trackColor = BrandBlueSoft
                )
            }
        }

        // 4. "Shop by category" + "View all" + Pastel Circular Category Tiles
        if (shopByCategories.isNotEmpty()) {
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 6.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 6.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Shop by category",
                            fontSize = 19.sp,
                            fontWeight = FontWeight.Bold,
                            color = BrandNavy
                        )
                        Text(
                            text = "View all",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = BrandBlue,
                            modifier = Modifier.clickable { onOpenCategories() }
                        )
                    }

                    Spacer(Modifier.height(6.dp))

                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        items(shopByCategories.indices.toList(), key = { idx -> "cat-${shopByCategories[idx].id}" }) { idx ->
                            val cat = shopByCategories[idx]
                            val catTreeIds = StoreLogic.getCategoryAndDescendantIds(cat.id, catalog.categories)
                            val fallbackProdImg = visibleProducts.firstOrNull { prod ->
                                val cids = if (prod.categoryIds.isNotEmpty()) prod.categoryIds else listOf(prod.categoryId)
                                cids.any { catTreeIds.contains(it) } && !prod.image.isNullOrBlank()
                            }?.image
                            val thumb = cat.image.takeIf { it.isNotBlank() } ?: fallbackProdImg
                            val circleBg = pastelCircleTints[idx % pastelCircleTints.size]

                            Column(
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(7.dp),
                                modifier = Modifier
                                    .width(78.dp)
                                    .clickable { onSelectCategory(cat) }
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(76.dp)
                                        .clip(CircleShape)
                                        .background(circleBg),
                                    contentAlignment = Alignment.Center
                                ) {
                                    if (!thumb.isNullOrBlank()) {
                                        AsyncImage(
                                            model = thumb,
                                            contentDescription = cat.name,
                                            contentScale = ContentScale.Crop,
                                            modifier = Modifier
                                                .size(56.dp)
                                                .clip(CircleShape)
                                        )
                                    } else {
                                        Icon(
                                            imageVector = Icons.Filled.Category,
                                            contentDescription = null,
                                            tint = BrandBlue,
                                            modifier = Modifier.size(28.dp)
                                        )
                                    }
                                }
                                Text(
                                    text = cat.name,
                                    fontSize = 12.5.sp,
                                    fontWeight = FontWeight.Medium,
                                    color = BrandNavy,
                                    textAlign = TextAlign.Center,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.fillMaxWidth()
                                )
                            }
                        }
                    }
                }
            }
        }

        // 5. Category Product Grid Sections ("Electronics   View all", clean 2-col mockup cards)
        gridCategories.forEach { category ->
            val targetIds = StoreLogic.getCategoryAndDescendantIds(category.id, catalog.categories)
            val catProducts = visibleProducts.filter { prod ->
                val cids = if (prod.categoryIds.isNotEmpty()) prod.categoryIds else listOf(prod.categoryId)
                cids.any { targetIds.contains(it) }
            }
            if (catProducts.isNotEmpty()) {
                item(key = "section-${category.id}") {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 20.dp, start = 16.dp, end = 16.dp)
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = category.name,
                                fontSize = 19.sp,
                                fontWeight = FontWeight.Bold,
                                color = BrandNavy
                            )
                            Text(
                                text = "View all",
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = BrandBlue,
                                modifier = Modifier.clickable { onSelectCategory(category) }
                            )
                        }

                        val preview = catProducts.take(4)
                        val rows = preview.chunked(2)
                        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            rows.forEach { pair ->
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                                ) {
                                    pair.forEach { prod ->
                                        ProductCard(
                                            product = prod,
                                            isWishlisted = wishlist.contains(prod.slug),
                                            onToggleWishlist = { onToggleWishlist(prod.slug) },
                                            onClick = { onOpenProduct(prod) },
                                            onQuickAddToCart = { onQuickAddToCart(prod) },
                                            showQuickAdd = false,
                                            modifier = Modifier.weight(1f)
                                        )
                                    }
                                    if (pair.size == 1) {
                                        Spacer(Modifier.weight(1f))
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Hero Promotional Banners (shown below catalog grids when configured)
        if (slides.isNotEmpty()) {
            item {
                val pagerState = rememberPagerState(pageCount = { slides.size })
                Column(modifier = Modifier.padding(top = 24.dp)) {
                    HorizontalPager(
                        state = pagerState,
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        pageSpacing = 12.dp
                    ) { page ->
                        val slide = slides[page]
                        Card(
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .aspectRatio(16f / 8f)
                                .clickable {
                                    if (slide.link.isNotBlank()) {
                                        val target = if (slide.link.startsWith("http")) slide.link else "https://sellersking.in${slide.link}"
                                        onOpenWebUrl(slide.title.ifBlank { "Featured Offer" }, target)
                                    }
                                }
                        ) {
                            Box(modifier = Modifier.fillMaxSize()) {
                                AsyncImage(
                                    model = slide.image,
                                    contentDescription = slide.title,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.fillMaxSize()
                                )
                                if (slide.title.isNotBlank()) {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxSize()
                                            .background(Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = 0.55f))))
                                            .padding(14.dp),
                                        contentAlignment = Alignment.BottomStart
                                    ) {
                                        Text(slide.title, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // Video Reels Strip if configured in Admin Store Settings
        if (catalog.videos.enabled && catalog.videos.videos.isNotEmpty()) {
            item {
                Column(modifier = Modifier.padding(top = 24.dp)) {
                    Text(
                        "Store Video Highlights",
                        fontSize = 17.sp,
                        fontWeight = FontWeight.Bold,
                        color = BrandNavy,
                        modifier = Modifier.padding(horizontal = 16.dp)
                    )
                    Spacer(Modifier.height(10.dp))
                    LazyRow(
                        contentPadding = PaddingValues(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        items(catalog.videos.videos, key = { it.id }) { video ->
                            Card(
                                onClick = {
                                    if (video.videoUrl.isNotBlank()) {
                                        onOpenWebUrl(video.title, video.videoUrl)
                                    }
                                },
                                shape = RoundedCornerShape(14.dp),
                                border = BorderStroke(1.dp, BorderSlate),
                                modifier = Modifier.width(150.dp)
                            ) {
                                Column {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .aspectRatio(9f / 14f)
                                            .background(BrandNavy),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        if (video.posterUrl.isNotBlank()) {
                                            AsyncImage(
                                                model = video.posterUrl,
                                                contentDescription = video.title,
                                                contentScale = ContentScale.Crop,
                                                modifier = Modifier.fillMaxSize()
                                            )
                                        }
                                        Icon(
                                            Icons.Filled.PlayCircleFilled,
                                            contentDescription = "Watch",
                                            tint = Color.White,
                                            modifier = Modifier.size(44.dp)
                                        )
                                    }
                                    Text(
                                        video.caption.ifBlank { video.title },
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = BrandNavy,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.padding(8.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // WhatsApp Support Footer CTA
        item {
            Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 20.dp)) {
                Button(
                    onClick = { openWhatsApp(context, "Hello SellersKing team! I need help from your Android app.") },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF16A34A)),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Icon(Icons.Outlined.ChatBubbleOutline, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(8.dp))
                    Text("Need help? Chat on WhatsApp", fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}
