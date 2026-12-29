package com.sellersking.app.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.grid.itemsIndexed
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Category
import androidx.compose.material.icons.filled.Clear
import androidx.compose.material.icons.filled.GridView
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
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
import com.sellersking.app.ui.theme.BorderSlate
import com.sellersking.app.ui.theme.BrandBlue
import com.sellersking.app.ui.theme.BrandBlueSoft
import com.sellersking.app.ui.theme.BrandNavy
import com.sellersking.app.ui.theme.BrandSlate
import com.sellersking.app.ui.theme.CardWhite

enum class SortOption(val label: String) {
    FEATURED("Featured"),
    PRICE_LOW("Price: Low → High"),
    PRICE_HIGH("Price: High → Low"),
    DISCOUNT("Best Discount")
}

@Composable
fun ExploreScreen(
    catalog: CatalogPayload,
    location: DeliveryLocation,
    searchQuery: String,
    selectedCategoryId: String?,
    wishlist: Set<String>,
    focusSearchNonce: Int = 0,
    onSearchChange: (String) -> Unit,
    onSelectCategoryId: (String?) -> Unit,
    onRefresh: () -> Unit,
    onOpenProduct: (Product) -> Unit,
    onToggleWishlist: (String) -> Unit,
    onQuickAddToCart: (Product) -> Unit
) {
    var selectedBrand by remember { mutableStateOf<String?>(null) }
    var inStockOnly by remember { mutableStateOf(false) }
    var sortOption by remember { mutableStateOf(SortOption.FEATURED) }
    var showFiltersDrawer by remember { mutableStateOf(false) }
    var sortDropdownExpanded by remember { mutableStateOf(false) }
    var showSubCategoryOverview by remember(selectedCategoryId) { mutableStateOf(false) }
    val searchFocusRequester = remember { FocusRequester() }

    LaunchedEffect(focusSearchNonce) {
        if (focusSearchNonce > 0) {
            runCatching { searchFocusRequester.requestFocus() }
        }
    }

    val pastelCircleTints = remember {
        listOf(
            Color(0xFFFAF1E4),
            Color(0xFFEAF3FC),
            Color(0xFFECEFFA),
            Color(0xFFFDF0E9)
        )
    }

    val visibleProducts = remember(catalog.products, location) {
        catalog.products.filter { StoreLogic.isProductVisibleToLocation(it, location) }
    }

    val visibleCategories = remember(catalog.categories) {
        catalog.categories.filter { it.isVisible }
    }

    val rootCategories = remember(visibleCategories) {
        val roots = visibleCategories.filter { it.parentId == null }
        roots.ifEmpty { visibleCategories }
    }

    val gridCategories = remember(rootCategories) {
        rootCategories.filter { it.isVisibleInGrid }
    }

    val shopByCategories = remember(visibleCategories) {
        val list = visibleCategories.filter { it.isVisibleInShopBy && it.parentId == null }
        if (list.isNotEmpty()) list else visibleCategories.filter { it.isVisibleInShopBy }
    }

    val selectedCategory = remember(visibleCategories, selectedCategoryId) {
        selectedCategoryId?.let { id -> visibleCategories.firstOrNull { it.id == id } }
    }

    // Determine circular subcategory row parent & children when a category is selected
    val circleRowInfo = remember(selectedCategory, visibleCategories) {
        if (selectedCategory == null) {
            null to emptyList<Category>()
        } else {
            val directChildren = visibleCategories.filter { it.parentId == selectedCategory.id }
            if (directChildren.isNotEmpty()) {
                selectedCategory to directChildren
            } else if (!selectedCategory.parentId.isNullOrBlank()) {
                val parentCat = visibleCategories.firstOrNull { it.id == selectedCategory.parentId }
                val siblingSubs = visibleCategories.filter { it.parentId == selectedCategory.parentId }
                parentCat to siblingSubs
            } else {
                null to emptyList()
            }
        }
    }
    val circleParentCategory = circleRowInfo.first
    val circleSubCategories = circleRowInfo.second

    val targetCategoryIds = remember(selectedCategoryId, catalog.categories) {
        selectedCategoryId?.let { StoreLogic.getCategoryAndDescendantIds(it, catalog.categories) }
    }

    val filteredProducts = remember(
        visibleProducts, searchQuery, targetCategoryIds, selectedBrand, inStockOnly, sortOption
    ) {
        val base = visibleProducts.filter { prod ->
            StoreLogic.productMatchesSearch(prod, searchQuery) &&
                (!inStockOnly || prod.inStock) &&
                (selectedBrand == null || prod.brandName.equals(selectedBrand, ignoreCase = true)) &&
                (targetCategoryIds == null || (if (prod.categoryIds.isNotEmpty()) prod.categoryIds else listOf(prod.categoryId)).any { targetCategoryIds.contains(it) })
        }
        when (sortOption) {
            SortOption.FEATURED -> base
            SortOption.PRICE_LOW -> base.sortedBy { it.price.toDoubleOrNull() ?: Double.MAX_VALUE }
            SortOption.PRICE_HIGH -> base.sortedByDescending { it.price.toDoubleOrNull() ?: 0.0 }
            SortOption.DISCOUNT -> base.sortedByDescending { StoreLogic.computeDiscountPercent(it.price, it.oldPrice) }
        }
    }

    val availableBrands = remember(catalog.products) {
        catalog.products.mapNotNull { it.brandName?.trim()?.takeIf { b -> b.isNotEmpty() } }
            .distinct()
            .sorted()
    }

    val isShowingCategoryCards = selectedCategory == null &&
        searchQuery.isBlank() &&
        selectedBrand == null &&
        !inStockOnly

    val isShowingSubCategoryOverview = showSubCategoryOverview &&
        selectedCategory != null &&
        circleSubCategories.isNotEmpty() &&
        searchQuery.isBlank() &&
        selectedBrand == null &&
        !inStockOnly

    BackHandler(enabled = isShowingSubCategoryOverview) {
        showSubCategoryOverview = false
    }

    fun resolveCategoryImage(cat: Category): String? {
        if (cat.image.isNotBlank()) return cat.image
        val ids = StoreLogic.getCategoryAndDescendantIds(cat.id, catalog.categories)
        return visibleProducts.firstOrNull { prod ->
            val cids = if (prod.categoryIds.isNotEmpty()) prod.categoryIds else listOf(prod.categoryId)
            cids.any { ids.contains(it) } && !prod.image.isNullOrBlank()
        }?.image
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CardWhite)
    ) {
        // Header + Search Bar + Filters Button
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(CardWhite)
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // [Logo | Categories]
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier
                        .weight(1f)
                        .padding(end = 8.dp)
                        .clickable {
                            if (isShowingSubCategoryOverview) {
                                showSubCategoryOverview = false
                            } else if (selectedCategory != null) {
                                val parentId = selectedCategory.parentId?.takeIf { pid ->
                                    visibleCategories.any { it.id == pid }
                                }
                                onSelectCategoryId(parentId)
                            } else {
                                onRefresh()
                            }
                        }
                ) {
                    if (selectedCategory != null) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = if (isShowingSubCategoryOverview) "Back" else "All Categories",
                            tint = BrandNavy,
                            modifier = Modifier.size(22.dp)
                        )
                    } else {
                        Image(
                            painter = painterResource(R.drawable.ic_sellersking_logo),
                            contentDescription = "SellersKing",
                            modifier = Modifier
                                .size(32.dp)
                                .clip(RoundedCornerShape(8.dp))
                        )
                        Box(
                            modifier = Modifier
                                .width(1.dp)
                                .height(22.dp)
                                .background(Color(0xFFD1D5DB))
                        )
                    }
                    Text(
                        text = when {
                            isShowingSubCategoryOverview -> circleParentCategory?.name ?: selectedCategory?.name ?: "Categories"
                            selectedCategory != null -> selectedCategory.name
                            else -> "Categories"
                        },
                        fontSize = 19.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = BrandNavy,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                if (selectedCategory != null) {
                    val hasSubList = circleSubCategories.isNotEmpty()
                    val showViewAllAction = hasSubList && !isShowingSubCategoryOverview
                    Surface(
                        onClick = {
                            if (showViewAllAction) {
                                showSubCategoryOverview = true
                            } else {
                                showSubCategoryOverview = false
                                onSelectCategoryId(null)
                            }
                        },
                        shape = RoundedCornerShape(999.dp),
                        color = BrandBlueSoft,
                        border = BorderStroke(1.dp, Color(0xFFBFDBFE))
                    ) {
                        Text(
                            text = if (showViewAllAction) "View all" else "All Categories",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            color = BrandBlue,
                            maxLines = 1,
                            softWrap = false,
                            modifier = Modifier.padding(horizontal = 11.dp, vertical = 5.dp)
                        )
                    }
                }
            }

            // Search bar + Filters button
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = CardWhite,
                    border = BorderStroke(1.dp, Color(0xFFD1D5DB)),
                    modifier = Modifier.weight(1f)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(Icons.Filled.Search, contentDescription = null, tint = Color(0xFF6B7280), modifier = Modifier.size(18.dp))
                        Box(modifier = Modifier.weight(1f)) {
                            if (searchQuery.isEmpty()) {
                                Text("Search products and brands", fontSize = 13.5.sp, color = Color(0xFF6B7280))
                            }
                            BasicTextField(
                                value = searchQuery,
                                onValueChange = onSearchChange,
                                singleLine = true,
                                textStyle = TextStyle(color = BrandNavy, fontSize = 13.5.sp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .focusRequester(searchFocusRequester)
                            )
                        }
                        if (searchQuery.isNotEmpty()) {
                            Icon(
                                Icons.Filled.Clear,
                                contentDescription = "Clear",
                                tint = BrandSlate,
                                modifier = Modifier
                                    .size(16.dp)
                                    .clickable { onSearchChange("") }
                            )
                        }
                    }
                }

                Surface(
                    onClick = { showFiltersDrawer = !showFiltersDrawer },
                    shape = RoundedCornerShape(12.dp),
                    color = if (showFiltersDrawer || selectedBrand != null || inStockOnly) BrandBlueSoft else CardWhite,
                    border = BorderStroke(1.dp, if (showFiltersDrawer || selectedBrand != null || inStockOnly) Color(0xFFBFDBFE) else Color(0xFFD1D5DB))
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Icon(Icons.Filled.Tune, contentDescription = null, tint = BrandNavy, modifier = Modifier.size(16.dp))
                        Text("Filters", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = BrandNavy)
                    }
                }
            }

            if (showFiltersDrawer) {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    item {
                        FilterChip(
                            selected = inStockOnly,
                            onClick = { inStockOnly = !inStockOnly },
                            label = { Text("In Stock Only", fontSize = 11.5.sp) }
                        )
                    }
                    items(availableBrands) { brand ->
                        FilterChip(
                            selected = selectedBrand == brand,
                            onClick = { selectedBrand = if (selectedBrand == brand) null else brand },
                            label = { Text(brand, fontSize = 11.5.sp) }
                        )
                    }
                }
            }
        }

        // Circular child categories row after search bar (same style as Home screen) when a category is selected
        if (selectedCategory != null && circleSubCategories.isNotEmpty() && !isShowingSubCategoryOverview) {
            LazyRow(
                contentPadding = PaddingValues(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(14.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 10.dp)
            ) {
                if (circleParentCategory != null) {
                    item(key = "sub-all-${circleParentCategory.id}") {
                        val isAllSelected = selectedCategory.id == circleParentCategory.id
                        val parentThumb = resolveCategoryImage(circleParentCategory)
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(7.dp),
                            modifier = Modifier
                                .width(78.dp)
                                .clickable { onSelectCategoryId(circleParentCategory.id) }
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(76.dp)
                                    .clip(CircleShape)
                                    .background(if (isAllSelected) BrandBlueSoft else Color(0xFFF1F5F9))
                                    .then(
                                        if (isAllSelected) Modifier.border(2.dp, BrandBlue, CircleShape)
                                        else Modifier
                                    ),
                                contentAlignment = Alignment.Center
                            ) {
                                if (!parentThumb.isNullOrBlank()) {
                                    AsyncImage(
                                        model = parentThumb,
                                        contentDescription = "All ${circleParentCategory.name}",
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier
                                            .size(56.dp)
                                            .clip(CircleShape)
                                    )
                                } else {
                                    Icon(
                                        imageVector = Icons.Filled.GridView,
                                        contentDescription = "All",
                                        tint = BrandBlue,
                                        modifier = Modifier.size(26.dp)
                                    )
                                }
                            }
                            Text(
                                text = "All",
                                fontSize = 12.5.sp,
                                fontWeight = if (isAllSelected) FontWeight.Bold else FontWeight.Medium,
                                color = if (isAllSelected) BrandBlue else BrandNavy,
                                textAlign = TextAlign.Center,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                    }
                }

                itemsIndexed(circleSubCategories, key = { _, sub -> sub.id }) { idx, sub ->
                    val isSubSelected = selectedCategory.id == sub.id
                    val subThumb = resolveCategoryImage(sub)
                    val circleBg = pastelCircleTints[idx % pastelCircleTints.size]

                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(7.dp),
                        modifier = Modifier
                            .width(78.dp)
                            .clickable {
                                if (isSubSelected && circleParentCategory != null) {
                                    onSelectCategoryId(circleParentCategory.id)
                                } else {
                                    onSelectCategoryId(sub.id)
                                }
                            }
                    ) {
                        Box(
                            modifier = Modifier
                                .size(76.dp)
                                .clip(CircleShape)
                                .background(circleBg)
                                .then(
                                    if (isSubSelected) Modifier.border(2.dp, BrandBlue, CircleShape)
                                    else Modifier
                                ),
                            contentAlignment = Alignment.Center
                        ) {
                            if (!subThumb.isNullOrBlank()) {
                                AsyncImage(
                                    model = subThumb,
                                    contentDescription = sub.name,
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
                            text = sub.name,
                            fontSize = 12.5.sp,
                            fontWeight = if (isSubSelected) FontWeight.Bold else FontWeight.Medium,
                            color = if (isSubSelected) BrandBlue else BrandNavy,
                            textAlign = TextAlign.Center,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }
        }

        if (isShowingCategoryCards) {
            // Card grid listing of all available main categories
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 4.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "Shop by Category",
                    fontSize = 16.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = BrandNavy
                )
                Text(
                    text = "${rootCategories.size} ${if (rootCategories.size == 1) "category" else "categories"}",
                    fontSize = 13.sp,
                    color = BrandSlate
                )
            }

            if (rootCategories.isEmpty()) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("No categories available right now.", fontSize = 14.sp, color = BrandSlate)
                }
            } else {
                LazyVerticalGrid(
                    columns = GridCells.Adaptive(minSize = 156.dp),
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 24.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.fillMaxSize()
                ) {
                    itemsIndexed(rootCategories, key = { _, cat -> cat.id }) { idx, cat ->
                        val catTreeIds = remember(cat.id, catalog.categories) {
                            StoreLogic.getCategoryAndDescendantIds(cat.id, catalog.categories)
                        }
                        val prodCount = remember(catTreeIds, visibleProducts) {
                            visibleProducts.count { prod ->
                                val cids = if (prod.categoryIds.isNotEmpty()) prod.categoryIds else listOf(prod.categoryId)
                                cids.any { catTreeIds.contains(it) }
                            }
                        }
                        val thumb = resolveCategoryImage(cat)
                        val tintBg = pastelCircleTints[idx % pastelCircleTints.size]

                        CategoryGridCard(
                            category = cat,
                            thumbnailUrl = thumb,
                            tintColor = tintBg,
                            productCount = prodCount,
                            onClick = { onSelectCategoryId(cat.id) }
                        )
                    }
                }
            }
        } else if (isShowingSubCategoryOverview) {
            val overviewCircles = circleSubCategories
            val overviewGridCategories = circleSubCategories
            val overviewTitle = circleParentCategory?.name ?: selectedCategory?.name ?: "Shop by category"

            if (overviewCircles.isEmpty() && overviewGridCategories.isEmpty()) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text("No categories available right now.", fontSize = 14.sp, color = BrandSlate)
                }
            } else {
                // Organized like the Home page: circular category row + 2-col product grids
                LazyColumn(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(CardWhite),
                    contentPadding = PaddingValues(bottom = 24.dp)
                ) {
                    if (overviewCircles.isNotEmpty()) {
                        item(key = if (isShowingSubCategoryOverview) "sub-overview-circles" else "categories-shop-by") {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(top = 6.dp)
                            ) {
                                Text(
                                    text = overviewTitle,
                                    fontSize = 19.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = BrandNavy,
                                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp)
                                )

                                Spacer(Modifier.height(6.dp))

                                LazyRow(
                                    contentPadding = PaddingValues(horizontal = 16.dp),
                                    horizontalArrangement = Arrangement.spacedBy(14.dp)
                                ) {
                                    itemsIndexed(overviewCircles, key = { _, cat -> "cat-${cat.id}" }) { idx, cat ->
                                        val thumb = resolveCategoryImage(cat)
                                        val circleBg = pastelCircleTints[idx % pastelCircleTints.size]

                                        Column(
                                            horizontalAlignment = Alignment.CenterHorizontally,
                                            verticalArrangement = Arrangement.spacedBy(7.dp),
                                            modifier = Modifier
                                                .width(78.dp)
                                                .clickable {
                                                    showSubCategoryOverview = false
                                                    onSelectCategoryId(cat.id)
                                                }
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

                    overviewGridCategories.forEach { category ->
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
                                            modifier = Modifier.clickable {
                                                showSubCategoryOverview = false
                                                onSelectCategoryId(category.id)
                                            }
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
                }
            }
        } else {
            // Product listing for selected category / subcategory / search / active filter
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    "${filteredProducts.size} ${if (filteredProducts.size == 1) "product" else "products"}",
                    fontSize = 13.sp,
                    color = BrandSlate
                )
                Box {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.clickable { sortDropdownExpanded = true }
                    ) {
                        Text(
                            if (sortOption == SortOption.FEATURED) "Sort by" else sortOption.label,
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = BrandBlue
                        )
                        Icon(Icons.Filled.KeyboardArrowDown, contentDescription = null, tint = BrandBlue, modifier = Modifier.size(18.dp))
                    }
                    DropdownMenu(expanded = sortDropdownExpanded, onDismissRequest = { sortDropdownExpanded = false }) {
                        SortOption.entries.forEach { opt ->
                            DropdownMenuItem(
                                text = { Text(opt.label) },
                                onClick = {
                                    sortOption = opt
                                    sortDropdownExpanded = false
                                }
                            )
                        }
                    }
                }
            }

            if (filteredProducts.isEmpty()) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(24.dp)) {
                        Text("No matching products", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = BrandNavy)
                        Spacer(Modifier.height(6.dp))
                        Text("Try clearing filters or picking another category.", fontSize = 13.sp, color = BrandSlate)
                    }
                }
            } else {
                LazyVerticalGrid(
                    columns = GridCells.Adaptive(minSize = 160.dp),
                    contentPadding = PaddingValues(start = 16.dp, end = 16.dp, top = 6.dp, bottom = 24.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    modifier = Modifier.fillMaxSize()
                ) {
                    items(filteredProducts, key = { it.id }) { product ->
                        ProductCard(
                            product = product,
                            isWishlisted = wishlist.contains(product.slug),
                            onToggleWishlist = { onToggleWishlist(product.slug) },
                            onClick = { onOpenProduct(product) },
                            onQuickAddToCart = { onQuickAddToCart(product) },
                            showQuickAdd = true
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun CategoryGridCard(
    category: Category,
    thumbnailUrl: String?,
    tintColor: Color,
    productCount: Int,
    onClick: () -> Unit
) {
    Card(
        onClick = onClick,
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = CardWhite),
        border = BorderStroke(1.dp, BorderSlate),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(10.dp)
                    .height(114.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(tintColor),
                contentAlignment = Alignment.Center
            ) {
                if (!thumbnailUrl.isNullOrBlank()) {
                    AsyncImage(
                        model = thumbnailUrl,
                        contentDescription = category.name,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(82.dp)
                            .clip(CircleShape)
                    )
                } else {
                    Icon(
                        imageVector = Icons.Filled.Category,
                        contentDescription = null,
                        tint = BrandBlue,
                        modifier = Modifier.size(38.dp)
                    )
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = 12.dp, end = 12.dp, bottom = 12.dp, top = 2.dp),
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Text(
                    text = category.name,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                    color = BrandNavy,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "$productCount ${if (productCount == 1) "item" else "items"}",
                    fontSize = 12.sp,
                    color = BrandSlate,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}
