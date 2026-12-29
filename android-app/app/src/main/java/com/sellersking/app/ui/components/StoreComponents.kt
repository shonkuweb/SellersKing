package com.sellersking.app.ui.components

import android.app.DownloadManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Environment
import android.webkit.CookieManager
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.composed
import androidx.compose.ui.focus.onFocusEvent
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddShoppingCart
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.LocationOn
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.compose.AsyncImage
import com.sellersking.app.logic.StoreLogic
import com.sellersking.app.model.DeliveryLocation
import com.sellersking.app.model.Product
import com.sellersking.app.ui.theme.AccentAmber
import com.sellersking.app.ui.theme.AccentOrange
import com.sellersking.app.ui.theme.BorderSlate
import com.sellersking.app.ui.theme.BrandBlue
import com.sellersking.app.ui.theme.BrandBlueSoft
import com.sellersking.app.ui.theme.BrandNavy
import com.sellersking.app.ui.theme.BrandSlate
import com.sellersking.app.ui.theme.CardWhite
import com.sellersking.app.ui.theme.SurfaceLight

fun parseColorSafe(hex: String?, fallback: Color = BrandBlue): Color {
    if (hex.isNullOrBlank()) return fallback
    return try {
        Color(android.graphics.Color.parseColor(hex.trim()))
    } catch (_: Exception) {
        fallback
    }
}

@OptIn(ExperimentalFoundationApi::class)
fun Modifier.bringIntoViewOnFocus(): Modifier = composed {
    val requester = remember { BringIntoViewRequester() }
    val scope = rememberCoroutineScope()
    this
        .bringIntoViewRequester(requester)
        .onFocusEvent { state ->
            if (state.isFocused) {
                scope.launch {
                    delay(180)
                    requester.bringIntoView()
                }
            }
        }
}

fun openWhatsApp(context: Context, message: String) {
    val encoded = Uri.encode(message)
    val uri = Uri.parse("https://wa.me/918637054105?text=$encoded")
    runCatching {
        context.startActivity(Intent(Intent.ACTION_VIEW, uri))
    }.onFailure {
        Toast.makeText(context, "WhatsApp is not installed on this device.", Toast.LENGTH_SHORT).show()
    }
}

fun downloadPdfInvoice(context: Context, url: String, filename: String) {
    try {
        val request = DownloadManager.Request(Uri.parse(url))
            .setTitle(filename)
            .setDescription("Downloading SellersKing tax invoice")
            .setMimeType("application/pdf")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, filename)

        val cookies = CookieManager.getInstance().getCookie(url)
        if (!cookies.isNullOrBlank()) {
            request.addRequestHeader("Cookie", cookies)
        }
        val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        dm.enqueue(request)
        Toast.makeText(context, "Downloading $filename to Downloads...", Toast.LENGTH_LONG).show()
    } catch (_: Exception) {
        runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
    }
}

@Composable
fun ProductCard(
    product: Product,
    isWishlisted: Boolean,
    onToggleWishlist: () -> Unit,
    onClick: () -> Unit,
    onQuickAddToCart: () -> Unit,
    modifier: Modifier = Modifier,
    showQuickAdd: Boolean = true
) {
    val discount = StoreLogic.computeDiscountPercent(product.price, product.oldPrice)
    val thumbUrl = product.image?.takeIf { it.isNotBlank() }
        ?: product.colors.firstOrNull()?.allImages?.firstOrNull()

    Card(
        modifier = modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(14.dp),
        colors = CardDefaults.cardColors(containerColor = CardWhite),
        elevation = CardDefaults.cardElevation(defaultElevation = 0.dp),
        border = BorderStroke(1.dp, BorderSlate)
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(1f)
                    .background(Color(0xFFF3F4F6))
            ) {
                if (!thumbUrl.isNullOrBlank()) {
                    AsyncImage(
                        model = thumbUrl,
                        contentDescription = product.title,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                } else {
                    Box(
                        modifier = Modifier.fillMaxSize(),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Image,
                            contentDescription = null,
                            tint = BrandSlate.copy(alpha = 0.5f),
                            modifier = Modifier.size(36.dp)
                        )
                    }
                }

                if (discount > 0) {
                    Box(
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(8.dp)
                            .clip(RoundedCornerShape(999.dp))
                            .background(BrandBlue)
                            .padding(horizontal = 9.dp, vertical = 4.dp)
                    ) {
                        Text(
                            text = "$discount% off",
                            color = Color.White,
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }

                Surface(
                    onClick = onToggleWishlist,
                    shape = CircleShape,
                    color = Color.White,
                    border = BorderStroke(1.dp, BorderSlate),
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(8.dp)
                        .size(30.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = if (isWishlisted) Icons.Filled.Favorite else Icons.Filled.FavoriteBorder,
                            contentDescription = "Wishlist",
                            tint = if (isWishlisted) Color(0xFFEF4444) else Color(0xFF475569),
                            modifier = Modifier.size(16.dp)
                        )
                    }
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 11.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text(
                    text = product.title,
                    color = BrandNavy,
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.Bold,
                    lineHeight = 18.sp,
                    minLines = 2,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    val priceNum = product.price.toDoubleOrNull() ?: 0.0
                    Text(
                        text = StoreLogic.formatRupees(priceNum),
                        color = BrandNavy,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                    val oldNum = product.oldPrice?.toDoubleOrNull()
                    if (oldNum != null && oldNum > priceNum) {
                        Text(
                            text = StoreLogic.formatRupees(oldNum),
                            color = Color(0xFF94A3B8),
                            fontSize = 12.sp,
                            textDecoration = TextDecoration.LineThrough
                        )
                    }
                }

                if (showQuickAdd) {
                    if (product.colors.isNotEmpty()) {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            product.colors.take(5).forEach { c ->
                                Box(
                                    modifier = Modifier
                                        .size(10.dp)
                                        .clip(CircleShape)
                                        .background(parseColorSafe(c.hex))
                                        .border(0.75.dp, Color.Black.copy(alpha = 0.18f), CircleShape)
                                )
                            }
                            if (product.colors.size > 5) {
                                Text(
                                    text = "+${product.colors.size - 5}",
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = BrandSlate
                                )
                            }
                        }
                    }

                    Spacer(Modifier.height(2.dp))
                    Button(
                        onClick = onQuickAddToCart,
                        enabled = product.inStock,
                        shape = RoundedCornerShape(8.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = BrandBlue,
                            contentColor = Color.White,
                            disabledContainerColor = Color(0xFFF1F5F9),
                            disabledContentColor = Color(0xFF94A3B8)
                        ),
                        contentPadding = androidx.compose.foundation.layout.PaddingValues(vertical = 8.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Icon(
                            imageVector = Icons.Filled.AddShoppingCart,
                            contentDescription = null,
                            modifier = Modifier.size(15.dp)
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = if (product.inStock) "Add to cart" else "Sold out",
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun LocationPickerDialog(
    currentLocation: DeliveryLocation,
    onDismiss: () -> Unit,
    onApply: (DeliveryLocation) -> Unit
) {
    var pinInput by remember { mutableStateOf(currentLocation.pincode) }
    var stateInput by remember { mutableStateOf(currentLocation.state) }
    var dropdownExpanded by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        icon = { Icon(Icons.Filled.LocationOn, contentDescription = null, tint = BrandBlue) },
        title = { Text("Delivery Location", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(
                    "Set your pincode or state so regional products, availability, and delivery fees match your exact location.",
                    fontSize = 13.sp,
                    color = BrandSlate
                )
                OutlinedTextField(
                    value = pinInput,
                    onValueChange = { raw ->
                        val digits = raw.filter { it.isDigit() }.take(6)
                        pinInput = digits
                        if (digits.length == 6) {
                            val inferred = StoreLogic.inferStateFromPincode(digits)
                            if (inferred.isNotBlank()) stateInput = inferred
                        }
                    },
                    label = { Text("6-Digit Pincode") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    modifier = Modifier.fillMaxWidth()
                )
                Box {
                    OutlinedTextField(
                        value = stateInput,
                        onValueChange = {},
                        readOnly = true,
                        label = { Text("State / Union Territory") },
                        placeholder = { Text("Select State") },
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { dropdownExpanded = true }
                    )
                    Box(
                        modifier = Modifier
                            .matchParentSize()
                            .clickable { dropdownExpanded = true }
                    )
                    DropdownMenu(
                        expanded = dropdownExpanded,
                        onDismissRequest = { dropdownExpanded = false },
                        modifier = Modifier.height(300.dp)
                    ) {
                        DropdownMenuItem(
                            text = { Text("All India (Clear filter)") },
                            onClick = {
                                stateInput = ""
                                pinInput = ""
                                dropdownExpanded = false
                            }
                        )
                        StoreLogic.INDIAN_STATES.forEach { st ->
                            DropdownMenuItem(
                                text = { Text(st) },
                                onClick = {
                                    stateInput = st
                                    dropdownExpanded = false
                                }
                            )
                        }
                    }
                }
            }
        },
        dismissButton = {
            TextButton(onClick = {
                onApply(DeliveryLocation("", ""))
                onDismiss()
            }) {
                Text("Reset")
            }
        },
        confirmButton = {
            Button(onClick = {
                onApply(DeliveryLocation(stateInput.trim(), pinInput.trim()))
                onDismiss()
            }) {
                Text("Apply Location")
            }
        }
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun StoreWebViewDialog(
    title: String,
    initialUrl: String,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    var progress by remember { mutableIntStateOf(0) }
    var fileUploadCallback by remember { mutableStateOf<ValueCallback<Array<Uri>>?>(null) }
    var webViewRef by remember { mutableStateOf<WebView?>(null) }

    val fileChooserLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenMultipleDocuments()
    ) { uris ->
        fileUploadCallback?.onReceiveValue(uris.toTypedArray())
        fileUploadCallback = null
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(modifier = Modifier.fillMaxSize().imePadding(), color = CardWhite) {
            Column(modifier = Modifier.fillMaxSize()) {
                TopAppBar(
                    title = { Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis, fontSize = 16.sp, fontWeight = FontWeight.Bold) },
                    navigationIcon = {
                        IconButton(onClick = onDismiss) {
                            Icon(Icons.Filled.Close, contentDescription = "Close")
                        }
                    },
                    actions = {
                        IconButton(onClick = { webViewRef?.reload() }) {
                            Icon(Icons.Filled.Refresh, contentDescription = "Reload")
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = BrandBlueSoft, titleContentColor = BrandNavy)
                )

                if (progress in 1..99) {
                    LinearProgressIndicator(
                        progress = { progress / 100f },
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                AndroidView(
                    modifier = Modifier.fillMaxSize(),
                    factory = { ctx ->
                        WebView(ctx).apply {
                            webViewRef = this
                            CookieManager.getInstance().setAcceptCookie(true)
                            CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)
                            settings.javaScriptEnabled = true
                            settings.domStorageEnabled = true
                            settings.loadWithOverviewMode = true
                            settings.useWideViewPort = true
                            settings.allowFileAccess = true

                            webViewClient = object : WebViewClient() {
                                override fun shouldOverrideUrlLoading(
                                    view: WebView?,
                                    request: WebResourceRequest?
                                ): Boolean {
                                    val url = request?.url?.toString() ?: return false
                                    if (url.startsWith("http://") || url.startsWith("https://")) {
                                        if (url.contains("wa.me/") || url.contains("api.whatsapp.com")) {
                                            runCatching { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                                            return true
                                        }
                                        return false
                                    }
                                    runCatching {
                                        ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                                    }.onFailure {
                                        Toast.makeText(ctx, "No app installed to handle this action.", Toast.LENGTH_SHORT).show()
                                    }
                                    return true
                                }
                            }

                            webChromeClient = object : WebChromeClient() {
                                override fun onProgressChanged(view: WebView?, newProgress: Int) {
                                    progress = newProgress
                                }

                                override fun onShowFileChooser(
                                    webView: WebView?,
                                    filePathCallback: ValueCallback<Array<Uri>>?,
                                    fileChooserParams: FileChooserParams?
                                ): Boolean {
                                    fileUploadCallback?.onReceiveValue(null)
                                    fileUploadCallback = filePathCallback
                                    fileChooserLauncher.launch(arrayOf("image/*", "application/pdf"))
                                    return true
                                }
                            }

                            setDownloadListener { url, userAgent, contentDisposition, mimetype, _ ->
                                try {
                                    val dmReq = DownloadManager.Request(Uri.parse(url))
                                    val fileName = URLUtil.guessFileName(url, contentDisposition, mimetype)
                                    dmReq.setMimeType(mimetype)
                                    dmReq.addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url))
                                    dmReq.addRequestHeader("User-Agent", userAgent)
                                    dmReq.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                                    dmReq.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
                                    (ctx.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager).enqueue(dmReq)
                                    Toast.makeText(ctx, "Downloading $fileName...", Toast.LENGTH_SHORT).show()
                                } catch (_: Exception) {
                                    runCatching { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                                }
                            }

                            loadUrl(initialUrl)
                        }
                    }
                )
            }
        }
    }
}

@Composable
fun StatePickerDialog(
    selectedState: String,
    onSelectState: (String) -> Unit,
    onDismiss: () -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Select Delivery State", fontWeight = FontWeight.Bold, color = BrandNavy) },
        text = {
            LazyColumn(modifier = Modifier.height(340.dp)) {
                items(StoreLogic.INDIAN_STATES) { st ->
                    val isSel = st.equals(selectedState, ignoreCase = true)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onSelectState(st) }
                            .background(if (isSel) BrandBlueSoft else Color.Transparent)
                            .padding(horizontal = 12.dp, vertical = 11.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = st,
                            fontSize = 14.sp,
                            fontWeight = if (isSel) FontWeight.Bold else FontWeight.Normal,
                            color = if (isSel) BrandBlue else BrandNavy
                        )
                    }
                    HorizontalDivider(color = BorderSlate)
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("Close") }
        }
    )
}

@Composable
fun DetailedAddressFields(
    addressType: String,
    onAddressTypeChange: (String) -> Unit,
    houseFlat: String,
    onHouseFlatChange: (String) -> Unit,
    floorBlock: String,
    onFloorBlockChange: (String) -> Unit,
    streetArea: String,
    onStreetAreaChange: (String) -> Unit,
    colonyLocality: String,
    onColonyLocalityChange: (String) -> Unit,
    landmark: String,
    onLandmarkChange: (String) -> Unit,
    postOffice: String,
    onPostOfficeChange: (String) -> Unit,
    city: String,
    onCityChange: (String) -> Unit,
    district: String,
    onDistrictChange: (String) -> Unit,
    pincode: String,
    onPincodeChange: (String) -> Unit,
    state: String,
    onOpenStatePicker: () -> Unit,
    deliveryNotes: String,
    onDeliveryNotesChange: (String) -> Unit,
    requiredFieldsMarked: Boolean = true
) {
    val req = if (requiredFieldsMarked) " *" else ""
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf("Home", "Work", "Other").forEach { type ->
                FilterChip(
                    selected = addressType == type,
                    onClick = { onAddressTypeChange(type) },
                    label = { Text(type, fontSize = 12.sp, fontWeight = FontWeight.SemiBold) }
                )
            }
        }

        OutlinedTextField(
            value = houseFlat,
            onValueChange = onHouseFlatChange,
            label = { Text("House No. / Flat / Building Name$req") },
            placeholder = { Text("e.g. Flat 4B, Sunrise Apartment") },
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
            singleLine = true,
            modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
        )

        OutlinedTextField(
            value = floorBlock,
            onValueChange = onFloorBlockChange,
            label = { Text("Floor / Wing / Block (Optional)") },
            placeholder = { Text("e.g. 3rd Floor, Block C") },
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
            singleLine = true,
            modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
        )

        OutlinedTextField(
            value = streetArea,
            onValueChange = onStreetAreaChange,
            label = { Text("Street / Road / Lane$req") },
            placeholder = { Text("e.g. MG Road, Lane 4") },
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
            singleLine = true,
            modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
        )

        OutlinedTextField(
            value = colonyLocality,
            onValueChange = onColonyLocalityChange,
            label = { Text("Colony / Sector / Locality / Area$req") },
            placeholder = { Text("e.g. Salt Lake Sector V") },
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
            singleLine = true,
            modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
        )

        OutlinedTextField(
            value = landmark,
            onValueChange = onLandmarkChange,
            label = { Text("Nearby Landmark (Optional)") },
            placeholder = { Text("e.g. Near City Hospital / Metro Gate") },
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
            singleLine = true,
            modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
        )

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(
                value = city,
                onValueChange = onCityChange,
                label = { Text("City / Town / Village$req") },
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
                singleLine = true,
                modifier = Modifier.weight(1f).bringIntoViewOnFocus()
            )
            OutlinedTextField(
                value = postOffice,
                onValueChange = onPostOfficeChange,
                label = { Text("Post Office (Optional)") },
                keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
                singleLine = true,
                modifier = Modifier.weight(1f).bringIntoViewOnFocus()
            )
        }

        OutlinedTextField(
            value = district,
            onValueChange = onDistrictChange,
            label = { Text("District (Optional)") },
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
            singleLine = true,
            modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
        )

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(
                value = pincode,
                onValueChange = { raw -> onPincodeChange(raw.filter { it.isDigit() }.take(6)) },
                label = { Text("Pincode *") },
                placeholder = { Text("6 digits") },
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                singleLine = true,
                modifier = Modifier.weight(0.9f).bringIntoViewOnFocus()
            )

            Box(modifier = Modifier.weight(1.2f)) {
                OutlinedTextField(
                    value = state,
                    onValueChange = {},
                    readOnly = true,
                    label = { Text("State *") },
                    placeholder = { Text("Select state") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Box(modifier = Modifier.matchParentSize().clickable { onOpenStatePicker() })
            }
        }

        OutlinedTextField(
            value = deliveryNotes,
            onValueChange = onDeliveryNotesChange,
            label = { Text("Delivery Instructions / Notes (Optional)") },
            placeholder = { Text("e.g. Call on arrival / Leave at gate") },
            minLines = 2,
            maxLines = 3,
            modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
        )
    }
}
