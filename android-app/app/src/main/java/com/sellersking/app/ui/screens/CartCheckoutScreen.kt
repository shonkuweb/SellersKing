package com.sellersking.app.ui.screens

import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.LocalShipping
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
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
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.sellersking.app.R
import com.sellersking.app.data.ApiResult
import com.sellersking.app.data.SellersKingApi
import com.sellersking.app.logic.StoreLogic
import com.sellersking.app.model.AppliedCoupon
import com.sellersking.app.model.CartLineItem
import com.sellersking.app.model.CatalogPayload
import com.sellersking.app.model.CheckoutDeliveryDetails
import com.sellersking.app.model.CheckoutSession
import com.sellersking.app.model.CustomerUser
import com.sellersking.app.model.DeliveryLocation
import com.sellersking.app.model.Product
import com.sellersking.app.ui.components.DetailedAddressFields
import com.sellersking.app.ui.components.PaymentSuccessCelebration
import com.sellersking.app.ui.components.StatePickerDialog
import com.sellersking.app.ui.components.bringIntoViewOnFocus
import com.sellersking.app.ui.components.downloadPdfInvoice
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

@Composable
fun CartCheckoutScreen(
    api: SellersKingApi,
    catalog: CatalogPayload,
    cartLines: List<CartLineItem>,
    location: DeliveryLocation,
    customer: CustomerUser?,
    onUpdateQty: (CartLineItem, Int) -> Unit,
    onRemoveLine: (CartLineItem) -> Unit,
    onOpenProduct: (Product) -> Unit,
    onUpdateLocation: (DeliveryLocation) -> Unit,
    onLaunchRazorpay: (CheckoutSession, (String, String, String) -> Unit, (String) -> Unit) -> Unit,
    onPaymentCompleted: (String) -> Unit,
    onOpenExplore: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var couponInput by remember { mutableStateOf("") }
    var appliedCoupon by remember { mutableStateOf<AppliedCoupon?>(null) }
    var couponMessage by remember { mutableStateOf("") }

    val savedDraft = remember { api.loadCheckoutDraft() }
    var name by remember(customer?.id) {
        mutableStateOf(savedDraft.name.ifBlank { customer?.name.orEmpty() })
    }
    var phone by remember(customer?.id) {
        mutableStateOf(savedDraft.phone.ifBlank { customer?.phone.orEmpty() })
    }
    var altPhone by remember { mutableStateOf(savedDraft.altPhone) }
    var email by remember(customer?.id) {
        mutableStateOf(savedDraft.email.ifBlank { customer?.email.orEmpty() })
    }
    var addressType by remember { mutableStateOf(savedDraft.addressType.ifBlank { "Home" }) }
    var houseFlat by remember(customer?.id) {
        mutableStateOf(savedDraft.houseFlat.ifBlank { customer?.address.orEmpty() })
    }
    var floorBlock by remember { mutableStateOf(savedDraft.floorBlock) }
    var streetArea by remember { mutableStateOf(savedDraft.streetArea) }
    var colonyLocality by remember { mutableStateOf(savedDraft.colonyLocality) }
    var landmark by remember { mutableStateOf(savedDraft.landmark) }
    var postOffice by remember { mutableStateOf(savedDraft.postOffice) }
    var city by remember(customer?.id) {
        mutableStateOf(savedDraft.city.ifBlank { customer?.city.orEmpty() })
    }
    var district by remember { mutableStateOf(savedDraft.district) }
    var state by remember(customer?.id, location.state) {
        mutableStateOf(
            savedDraft.state.ifBlank {
                location.state.ifBlank { customer?.state.orEmpty() }
            }
        )
    }
    var pincode by remember(customer?.id, location.pincode) {
        mutableStateOf(
            savedDraft.pincode.ifBlank {
                location.pincode.ifBlank { customer?.pincode.orEmpty() }
            }
        )
    }
    var deliveryNotes by remember { mutableStateOf(savedDraft.deliveryNotes) }

    var showStatePicker by remember { mutableStateOf(false) }
    var showAddressForm by remember { mutableStateOf(false) }

    fun currentDeliveryDetails(): CheckoutDeliveryDetails {
        return CheckoutDeliveryDetails(
            name = name,
            phone = phone,
            altPhone = altPhone,
            email = email,
            addressType = addressType,
            houseFlat = houseFlat,
            floorBlock = floorBlock,
            streetArea = streetArea,
            colonyLocality = colonyLocality,
            landmark = landmark,
            postOffice = postOffice,
            city = city,
            district = district,
            state = state,
            pincode = pincode,
            deliveryNotes = deliveryNotes
        )
    }

    fun persistDraft() {
        api.saveCheckoutDraft(currentDeliveryDetails())
    }

    var submitting by remember { mutableStateOf(false) }
    var checkoutError by remember { mutableStateOf("") }
    var confirmedOrderReceipt by remember { mutableStateOf<Pair<String, String>?>(null) }
    var confirmedOrderCoins by remember { mutableStateOf(0) }

    val effectiveLocation = DeliveryLocation(state = state, pincode = pincode)
    val summary = remember(cartLines, catalog.products, effectiveLocation, catalog.delivery, appliedCoupon, catalog.discountRule) {
        StoreLogic.resolveCartPricing(
            cartLines = cartLines,
            products = catalog.products,
            location = effectiveLocation,
            deliverySettings = catalog.delivery,
            coupon = appliedCoupon,
            discountRule = catalog.discountRule
        )
    }

    val cleanPrimaryPhone = StoreLogic.normalizeIndianPhoneInput(phone)
    val cleanAltPhone = StoreLogic.normalizeIndianPhoneInput(altPhone)
    val formattedPreviewAddress = remember(
        addressType, houseFlat, floorBlock, streetArea, colonyLocality, landmark, postOffice, city, district, state, pincode, altPhone, deliveryNotes
    ) {
        StoreLogic.buildFormattedDeliveryAddress(
            addressType, houseFlat, floorBlock, streetArea, landmark, city, district, state, pincode, altPhone, deliveryNotes,
            colonyLocality = colonyLocality, postOffice = postOffice
        )
    }

    val totalUnits = summary.items.sumOf { it.qty }
    val hasValidAddress = name.trim().length >= 2 &&
        StoreLogic.isValidCheckoutPhone(cleanPrimaryPhone) &&
        (cleanAltPhone.isEmpty() || StoreLogic.isValidCheckoutPhone(cleanAltPhone)) &&
        houseFlat.trim().length >= 2 &&
        streetArea.trim().length >= 3 &&
        city.trim().length >= 2 &&
        formattedPreviewAddress.length >= 10 &&
        StoreLogic.isValidIndianPincode(pincode) &&
        state.isNotBlank()

    if (showStatePicker) {
        StatePickerDialog(
            selectedState = state,
            onSelectState = { st ->
                state = st
                showStatePicker = false
                persistDraft()
                onUpdateLocation(DeliveryLocation(st, pincode))
            },
            onDismiss = { showStatePicker = false }
        )
    }

    if (confirmedOrderReceipt != null) {
        val (orderId, receipt) = confirmedOrderReceipt!!
        PaymentSuccessCelebration(
            orderId = orderId,
            receipt = receipt,
            coinsEarned = confirmedOrderCoins,
            onDownloadInvoice = {
                downloadPdfInvoice(
                    context,
                    "${SellersKingApi.BASE_URL}/api/customer/orders/$orderId/invoice",
                    "INV-$receipt.pdf"
                )
            },
            onContinueShopping = {
                confirmedOrderReceipt = null
                confirmedOrderCoins = 0
                onOpenExplore()
            }
        )
        return
    }

    if (summary.items.isEmpty()) {
        Column(modifier = Modifier.fillMaxSize().background(CardWhite)) {
            CartHeader(totalUnits = 0)
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(24.dp)) {
                    Icon(Icons.Filled.ShoppingCart, contentDescription = null, tint = BrandSlate.copy(alpha = 0.45f), modifier = Modifier.size(56.dp))
                    Spacer(Modifier.height(10.dp))
                    Text("Your Cart Is Empty", fontSize = 18.sp, fontWeight = FontWeight.Bold, color = BrandNavy)
                    Spacer(Modifier.height(4.dp))
                    Text("Add products from our store categories to checkout.", fontSize = 13.sp, color = BrandSlate)
                    Spacer(Modifier.height(16.dp))
                    Button(onClick = onOpenExplore, shape = RoundedCornerShape(10.dp)) {
                        Text("Browse Categories", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
        return
    }

    Column(modifier = Modifier.fillMaxSize().background(CardWhite)) {
        CartHeader(totalUnits = totalUnits)

        LazyColumn(
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // Free shipping progress banner pill
            item {
                Surface(shape = RoundedCornerShape(12.dp), color = Color(0xFFEEF4FF), modifier = Modifier.fillMaxWidth()) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 11.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(Icons.Outlined.LocalShipping, contentDescription = null, tint = BrandBlue, modifier = Modifier.size(20.dp))
                        Box(modifier = Modifier.width(1.dp).height(28.dp).background(Color(0xFFC7D9FD)))
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            val progress = (summary.subtotalRupees / summary.freeDeliveryThresholdRupees.toDouble()).coerceIn(0.0, 1.0).toFloat()
                            Text(
                                if (summary.amountForFreeDeliveryRupees <= 0.0) {
                                    "✓ Free shipping unlocked on your order!"
                                } else {
                                    "You're ${StoreLogic.formatRupees(summary.amountForFreeDeliveryRupees)} away from free shipping"
                                },
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = Color(0xFF1E40AF)
                            )
                            LinearProgressIndicator(
                                progress = { progress },
                                color = BrandBlue,
                                trackColor = Color(0xFFD5E1FA),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(5.dp)
                                    .clip(RoundedCornerShape(999.dp))
                            )
                        }
                    }
                }
            }

            // Cart Item Cards matching screenshot layout
            items(summary.items, key = { "${it.product.slug}|${it.variant}|${it.color}" }) { item ->
                val rawLine = CartLineItem(item.product.slug, item.qty, item.variant, item.color)
                Card(
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = CardWhite),
                    border = BorderStroke(1.dp, BorderSlate)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(82.dp)
                                .clip(RoundedCornerShape(10.dp))
                                .background(SurfaceLight)
                                .clickable { onOpenProduct(item.product) }
                        ) {
                            if (!item.thumbnailUrl.isNullOrBlank()) {
                                AsyncImage(
                                    model = item.thumbnailUrl,
                                    contentDescription = item.product.title,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.fillMaxSize()
                                )
                            } else {
                                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                                    Icon(Icons.Filled.Image, contentDescription = null, tint = BrandSlate)
                                }
                            }
                        }

                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(
                                item.product.title,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                                color = BrandNavy,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.clickable { onOpenProduct(item.product) }
                            )
                            val tags = listOfNotNull(item.color, item.variant)
                            if (tags.isNotEmpty()) {
                                Text(tags.joinToString(" · "), fontSize = 12.sp, color = BrandSlate, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            Text(
                                "${StoreLogic.formatRupees(item.unitPriceRupees)} each",
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                color = BrandNavy
                            )
                            Spacer(Modifier.height(2.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = CardWhite,
                                    border = BorderStroke(1.dp, Color(0xFFD1D5DB))
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        IconButton(onClick = { onUpdateQty(rawLine, item.qty - 1) }, modifier = Modifier.size(30.dp)) {
                                            Icon(Icons.Filled.Remove, contentDescription = "Less", modifier = Modifier.size(14.dp))
                                        }
                                        Text("${item.qty}", fontSize = 13.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 8.dp))
                                        IconButton(onClick = { onUpdateQty(rawLine, item.qty + 1) }, modifier = Modifier.size(30.dp)) {
                                            Icon(Icons.Filled.Add, contentDescription = "More", modifier = Modifier.size(14.dp))
                                        }
                                    }
                                }

                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text(StoreLogic.formatRupees(item.lineSubtotalRupees), fontSize = 14.5.sp, fontWeight = FontWeight.ExtraBold, color = BrandNavy)
                                    Box(modifier = Modifier.width(1.dp).height(16.dp).background(BorderSlate))
                                    Icon(
                                        Icons.Outlined.DeleteOutline,
                                        contentDescription = "Remove",
                                        tint = Color(0xFFDC2626),
                                        modifier = Modifier
                                            .size(20.dp)
                                            .clickable { onRemoveLine(rawLine) }
                                    )
                                }
                            }
                        }
                    }
                }
            }

            // Promo / Partner Coupon Card
            item {
                Card(
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = CardWhite),
                    border = BorderStroke(1.dp, BorderSlate)
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("Promo / Partner Coupon", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = BrandNavy)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = CardWhite,
                                border = BorderStroke(1.dp, Color(0xFFD1D5DB)),
                                modifier = Modifier.weight(1f)
                            ) {
                                Box(modifier = Modifier.padding(horizontal = 12.dp, vertical = 12.dp)) {
                                    if (couponInput.isEmpty()) {
                                        Text("Enter coupon code", fontSize = 13.5.sp, color = Color(0xFF6B7280))
                                    }
                                    BasicTextField(
                                        value = couponInput,
                                        onValueChange = { couponInput = it.uppercase() },
                                        singleLine = true,
                                        textStyle = TextStyle(color = BrandNavy, fontSize = 13.5.sp, fontWeight = FontWeight.SemiBold),
                                        modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
                                    )
                                }
                            }
                            Button(
                                onClick = {
                                    if (couponInput.isBlank()) return@Button
                                    scope.launch {
                                        when (val res = api.validateCoupon(couponInput)) {
                                            is ApiResult.Success -> {
                                                appliedCoupon = res.data
                                                couponMessage = "Applied ${res.data.code} (${res.data.discountPercent}% off)"
                                            }
                                            is ApiResult.Error -> {
                                                appliedCoupon = null
                                                couponMessage = res.message
                                            }
                                        }
                                    }
                                },
                                shape = RoundedCornerShape(10.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = BrandBlue),
                                modifier = Modifier.height(44.dp)
                            ) {
                                Text("Apply", fontWeight = FontWeight.Bold, fontSize = 13.5.sp)
                            }
                        }
                        if (couponMessage.isNotBlank()) {
                            Text(couponMessage, fontSize = 12.sp, color = if (appliedCoupon != null) SuccessGreen else Color(0xFFDC2626), fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }

            // Order Summary Card
            item {
                Card(
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = CardWhite),
                    border = BorderStroke(1.dp, BorderSlate)
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(7.dp)) {
                        Text("Order Summary", fontSize = 15.sp, fontWeight = FontWeight.Bold, color = BrandNavy)
                        SummaryRow("Subtotal", StoreLogic.formatRupees(summary.subtotalRupees))
                        if (summary.gstRupees > 0) {
                            SummaryRow("GST", StoreLogic.formatRupees(summary.gstRupees))
                        }
                        if (summary.discountRupees > 0) {
                            SummaryRow(
                                if (summary.discountLabel.isNotBlank()) "Discount (${summary.discountLabel})" else "Discount",
                                "- ${StoreLogic.formatRupees(summary.discountRupees)}",
                                SuccessGreen
                            )
                        }
                        SummaryRow(
                            "Delivery",
                            if (summary.shippingRupees <= 0.0) "FREE" else StoreLogic.formatRupees(summary.shippingRupees),
                            if (summary.shippingRupees <= 0.0) SuccessGreen else BrandNavy
                        )
                        val earnedOrderCoins = if (catalog.coins.enabled) {
                            summary.items.sumOf { it.product.rewardCoins * it.qty }
                        } else 0
                        if (earnedOrderCoins > 0) {
                            val worth = earnedOrderCoins * catalog.coins.coinValueRupees
                            SummaryRow(
                                "Coins Earned",
                                "+$earnedOrderCoins Coins (${StoreLogic.formatRupees(worth)})",
                                Color(0xFFB45309)
                            )
                        }
                        HorizontalDivider(color = BorderSlate, modifier = Modifier.padding(vertical = 4.dp))
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text("Total", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = BrandNavy)
                            Text(StoreLogic.formatRupees(summary.totalRupees), fontSize = 17.sp, fontWeight = FontWeight.ExtraBold, color = BrandBlue)
                        }
                    }
                }
            }

            // Delivery Details Card (Name, Phone, Alternative Phone, Separated Address Fields)
            item {
                Card(
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = CardWhite),
                    border = BorderStroke(1.dp, if (showAddressForm) Color(0xFFBFDBFE) else BorderSlate)
                ) {
                    Column {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { showAddressForm = !showAddressForm }
                                .padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Icon(Icons.Filled.LocationOn, contentDescription = null, tint = BrandBlue, modifier = Modifier.size(20.dp))
                                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text(
                                        if (hasValidAddress) "${name.trim()} • +91 $cleanPrimaryPhone" else "Delivery Details & Address",
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = BrandNavy,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        if (hasValidAddress) {
                                            formattedPreviewAddress
                                        } else {
                                            "Enter name, phone, alternative phone & full delivery address"
                                        },
                                        fontSize = 12.sp,
                                        color = BrandSlate,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                            Icon(
                                if (showAddressForm) Icons.Filled.KeyboardArrowUp else Icons.Filled.KeyboardArrowDown,
                                contentDescription = if (showAddressForm) "Collapse" else "Expand",
                                tint = BrandBlue
                            )
                        }

                        if (showAddressForm) {
                            HorizontalDivider(color = BorderSlate)
                            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Text("1. Contact Details", fontSize = 13.5.sp, fontWeight = FontWeight.ExtraBold, color = BrandBlue)

                                OutlinedTextField(
                                    value = name,
                                    onValueChange = { name = it; persistDraft() },
                                    label = { Text("Full Name *") },
                                    placeholder = { Text("e.g. Rahul Sen") },
                                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
                                )

                                OutlinedTextField(
                                    value = phone,
                                    onValueChange = {
                                        phone = StoreLogic.normalizeIndianPhoneInput(it)
                                        persistDraft()
                                    },
                                    label = { Text("Phone Number (10 digits) *") },
                                    placeholder = { Text("Primary mobile for delivery updates") },
                                    prefix = { Text("+91 ", fontWeight = FontWeight.Bold, color = BrandNavy) },
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
                                )

                                OutlinedTextField(
                                    value = altPhone,
                                    onValueChange = {
                                        altPhone = StoreLogic.normalizeIndianPhoneInput(it)
                                        persistDraft()
                                    },
                                    label = { Text("Alternative Phone Number (if any)") },
                                    placeholder = { Text("Backup contact number (optional)") },
                                    prefix = { Text("+91 ", fontWeight = FontWeight.Bold, color = BrandSlate) },
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
                                )

                                OutlinedTextField(
                                    value = email,
                                    onValueChange = { email = it; persistDraft() },
                                    label = { Text("Email Address (Optional, for Invoice)") },
                                    placeholder = { Text("name@example.com") },
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
                                )

                                HorizontalDivider(color = BorderSlate, modifier = Modifier.padding(vertical = 2.dp))
                                Text("2. Delivery Address", fontSize = 13.5.sp, fontWeight = FontWeight.ExtraBold, color = BrandBlue)

                                DetailedAddressFields(
                                    addressType = addressType,
                                    onAddressTypeChange = { addressType = it; persistDraft() },
                                    houseFlat = houseFlat,
                                    onHouseFlatChange = { houseFlat = it; persistDraft() },
                                    floorBlock = floorBlock,
                                    onFloorBlockChange = { floorBlock = it; persistDraft() },
                                    streetArea = streetArea,
                                    onStreetAreaChange = { streetArea = it; persistDraft() },
                                    colonyLocality = colonyLocality,
                                    onColonyLocalityChange = { colonyLocality = it; persistDraft() },
                                    landmark = landmark,
                                    onLandmarkChange = { landmark = it; persistDraft() },
                                    postOffice = postOffice,
                                    onPostOfficeChange = { postOffice = it; persistDraft() },
                                    city = city,
                                    onCityChange = { city = it; persistDraft() },
                                    district = district,
                                    onDistrictChange = { district = it; persistDraft() },
                                    pincode = pincode,
                                    onPincodeChange = { clean ->
                                        pincode = clean
                                        if (clean.length == 6) {
                                            val st = StoreLogic.inferStateFromPincode(clean)
                                            if (st.isNotBlank()) state = st
                                            onUpdateLocation(DeliveryLocation(state, clean))
                                        }
                                        persistDraft()
                                    },
                                    state = state,
                                    onOpenStatePicker = { showStatePicker = true },
                                    deliveryNotes = deliveryNotes,
                                    onDeliveryNotesChange = { deliveryNotes = it; persistDraft() },
                                    requiredFieldsMarked = true
                                )
                            }
                        }
                    }
                }
            }

            if (checkoutError.isNotBlank()) {
                item {
                    Surface(color = Color(0xFFFEF2F2), border = BorderStroke(1.dp, Color(0xFFFECACA)), shape = RoundedCornerShape(10.dp), modifier = Modifier.fillMaxWidth()) {
                        Text(checkoutError, color = Color(0xFFDC2626), fontSize = 12.5.sp, modifier = Modifier.padding(12.dp))
                    }
                }
            }

            // Full-width "Continue to checkout" Button
            item {
                Button(
                    onClick = {
                        checkoutError = ""
                        when {
                            name.trim().length < 2 -> {
                                showAddressForm = true
                                checkoutError = "Please enter your full name (at least 2 characters)."
                                return@Button
                            }
                            !StoreLogic.isValidCheckoutPhone(cleanPrimaryPhone) -> {
                                showAddressForm = true
                                checkoutError = "Please enter a valid 10-digit Indian mobile number starting with 6–9."
                                return@Button
                            }
                            cleanAltPhone.isNotEmpty() && !StoreLogic.isValidCheckoutPhone(cleanAltPhone) -> {
                                showAddressForm = true
                                checkoutError = "Please enter a valid 10-digit alternative mobile number, or leave it blank."
                                return@Button
                            }
                            email.isNotBlank() && !Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$").matches(email.trim()) -> {
                                showAddressForm = true
                                checkoutError = "Please enter a valid email address, or leave it blank."
                                return@Button
                            }
                            houseFlat.trim().length < 2 -> {
                                showAddressForm = true
                                checkoutError = "Please enter your House No. / Flat / Building name."
                                return@Button
                            }
                            streetArea.trim().length < 3 -> {
                                showAddressForm = true
                                checkoutError = "Please enter your Street / Road / Locality / Area."
                                return@Button
                            }
                            city.trim().length < 2 -> {
                                showAddressForm = true
                                checkoutError = "Please enter your City / Town / Village."
                                return@Button
                            }
                            !StoreLogic.isValidIndianPincode(pincode) -> {
                                showAddressForm = true
                                checkoutError = "Please enter a valid 6-digit delivery pincode."
                                return@Button
                            }
                            state.isBlank() -> {
                                showAddressForm = true
                                checkoutError = "Please select your delivery state."
                                return@Button
                            }
                        }

                        persistDraft()

                        for (line in summary.items) {
                            val deliv = StoreLogic.isProductDeliverableToLocation(line.product, pincode, state)
                            if (!deliv.deliverable) {
                                checkoutError = "${line.product.title}: ${deliv.message}"
                                return@Button
                            }
                        }
                        submitting = true
                        scope.launch {
                            val expectedPaise = summary.totalPaise
                            val res = api.createCheckout(
                                items = cartLines,
                                delivery = currentDeliveryDetails(),
                                couponCode = appliedCoupon?.code,
                                expectedTotalPaise = expectedPaise
                            )
                            when (res) {
                                is ApiResult.Success -> {
                                    val session = res.data
                                    val pendingOrderCoins = if (catalog.coins.enabled) {
                                        summary.items.sumOf { it.product.rewardCoins * it.qty }
                                    } else 0
                                    onLaunchRazorpay(
                                        session,
                                        { rzpOrderId, rzpPaymentId, rzpSignature ->
                                            scope.launch {
                                                val verify = api.verifyPayment(session, rzpOrderId, rzpPaymentId, rzpSignature)
                                                submitting = false
                                                when (verify) {
                                                    is ApiResult.Success -> {
                                                        confirmedOrderCoins = pendingOrderCoins
                                                        onPaymentCompleted(verify.data)
                                                        confirmedOrderReceipt = session.orderId to verify.data
                                                    }
                                                    is ApiResult.Error -> {
                                                        checkoutError = verify.message
                                                        Toast.makeText(context, verify.message, Toast.LENGTH_LONG).show()
                                                    }
                                                }
                                            }
                                        },
                                        { errMsg ->
                                            submitting = false
                                            checkoutError = errMsg
                                        }
                                    )
                                }
                                is ApiResult.Error -> {
                                    submitting = false
                                    checkoutError = res.message
                                }
                            }
                        }
                    },
                    enabled = !submitting,
                    shape = RoundedCornerShape(12.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = BrandBlue),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(50.dp)
                ) {
                    if (submitting) {
                        CircularProgressIndicator(color = Color.White, modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                    } else {
                        Text(
                            if (hasValidAddress) "Pay ${StoreLogic.formatRupees(summary.totalRupees)} • Checkout" else "Continue to checkout",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
                Spacer(Modifier.height(12.dp))
            }
        }
    }
}

@Composable
private fun CartHeader(totalUnits: Int) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(CardWhite)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Image(
                painter = painterResource(R.drawable.ic_sellersking_logo),
                contentDescription = "SellersKing",
                modifier = Modifier.size(32.dp).clip(RoundedCornerShape(8.dp))
            )
            Box(modifier = Modifier.width(1.dp).height(22.dp).background(Color(0xFFD1D5DB)))
            Text("Cart", fontSize = 20.sp, fontWeight = FontWeight.ExtraBold, color = BrandNavy)
        }

        if (totalUnits > 0) {
            Surface(
                shape = RoundedCornerShape(999.dp),
                color = Color(0xFFEEF4FF),
                border = BorderStroke(1.dp, Color(0xFFD5E1FA))
            ) {
                Text(
                    "$totalUnits ${if (totalUnits == 1) "item" else "items"}",
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = BrandBlueDark,
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 5.dp)
                )
            }
        }
    }
}

@Composable
private fun SummaryRow(label: String, value: String, valueColor: Color = BrandNavy) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, fontSize = 13.5.sp, color = BrandSlate)
        Text(value, fontSize = 13.5.sp, fontWeight = FontWeight.SemiBold, color = valueColor)
    }
}
