package com.sellersking.app.ui.screens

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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.automirrored.outlined.Article
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.LocalShipping
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Visibility
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.TabRowDefaults
import androidx.compose.material3.TabRowDefaults.tabIndicatorOffset
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import coil.compose.AsyncImage
import com.sellersking.app.R
import com.sellersking.app.data.ApiResult
import com.sellersking.app.data.SellersKingApi
import com.sellersking.app.logic.StoreLogic
import com.sellersking.app.model.BlogPost
import com.sellersking.app.model.CatalogPayload
import com.sellersking.app.model.CheckoutDeliveryDetails
import com.sellersking.app.model.CustomerOrder
import com.sellersking.app.model.CustomerUser
import com.sellersking.app.model.Product
import com.sellersking.app.ui.components.DetailedAddressFields
import com.sellersking.app.ui.components.StatePickerDialog
import com.sellersking.app.ui.components.bringIntoViewOnFocus
import com.sellersking.app.ui.components.downloadPdfInvoice
import com.sellersking.app.ui.components.openWhatsApp
import com.sellersking.app.ui.theme.BorderSlate
import com.sellersking.app.ui.theme.BrandBlue
import com.sellersking.app.ui.theme.BrandBlueSoft
import com.sellersking.app.ui.theme.BrandNavy
import com.sellersking.app.ui.theme.BrandSlate
import com.sellersking.app.ui.theme.CardWhite
import com.sellersking.app.ui.theme.SuccessGreen
import kotlinx.coroutines.launch

@Composable
fun AccountMoreScreen(
    api: SellersKingApi,
    catalog: CatalogPayload,
    customer: CustomerUser?,
    orders: List<CustomerOrder>,
    wishlist: Set<String>,
    onAuthSuccess: (CustomerUser) -> Unit,
    onLoggedOut: () -> Unit,
    onRefreshOrders: () -> Unit,
    onOpenProduct: (Product) -> Unit,
    onOpenWebUrl: (String, String) -> Unit
) {
    val scope = rememberCoroutineScope()

    var selectedTab by remember { mutableIntStateOf(0) }
    var showTrackDialog by remember { mutableStateOf(false) }
    var selectedBlog by remember { mutableStateOf<BlogPost?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(CardWhite)
    ) {
        // [Logo | Account] Header
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(CardWhite)
                .padding(horizontal = 16.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Image(
                painter = painterResource(R.drawable.ic_sellersking_logo),
                contentDescription = "SellersKing",
                modifier = Modifier
                    .size(32.dp)
                    .clip(RoundedCornerShape(8.dp))
            )
            Box(modifier = Modifier.width(1.dp).height(22.dp).background(Color(0xFFD1D5DB)))
            Text("Account", fontSize = 20.sp, fontWeight = FontWeight.ExtraBold, color = BrandNavy)
        }

        val tabs = listOf("Account & orders", "Wishlist (${wishlist.size})", "Blogs")
        TabRow(
            selectedTabIndex = selectedTab,
            containerColor = CardWhite,
            contentColor = BrandBlue,
            divider = { HorizontalDivider(color = BorderSlate) },
            indicator = { tabPositions ->
                if (selectedTab < tabPositions.size) {
                    TabRowDefaults.SecondaryIndicator(
                        modifier = Modifier.tabIndicatorOffset(tabPositions[selectedTab]),
                        height = 2.5.dp,
                        color = BrandBlue
                    )
                }
            }
        ) {
            tabs.forEachIndexed { idx, label ->
                Tab(
                    selected = selectedTab == idx,
                    onClick = { selectedTab = idx },
                    selectedContentColor = BrandBlue,
                    unselectedContentColor = Color(0xFF475569),
                    text = {
                        Text(
                            label,
                            fontSize = 13.sp,
                            fontWeight = if (selectedTab == idx) FontWeight.Bold else FontWeight.Medium,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                )
            }
        }

        when (selectedTab) {
            0 -> AccountOrdersTab(
                api = api,
                customer = customer,
                coinsValueRupees = catalog.coins.coinValueRupees,
                coinsEnabled = catalog.coins.enabled,
                orders = orders,
                onAuthSuccess = onAuthSuccess,
                onLoggedOut = onLoggedOut,
                onRefreshOrders = onRefreshOrders,
                onOpenTrackDialog = { showTrackDialog = true }
            )
            1 -> WishlistTab(
                products = catalog.products.filter { wishlist.contains(it.slug) },
                onOpenProduct = onOpenProduct
            )
            2 -> BlogsTab(
                blogs = catalog.blogs,
                onOpenBlog = { selectedBlog = it }
            )
        }
    }

    if (showTrackDialog) {
        TrackOrderDialog(api = api, defaultPhone = customer?.phone.orEmpty(), onDismiss = { showTrackDialog = false })
    }

    if (selectedBlog != null) {
        val blog = selectedBlog!!
        Dialog(onDismissRequest = { selectedBlog = null }) {
            Surface(shape = RoundedCornerShape(16.dp), color = CardWhite, modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text("SellersKing Blog", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = BrandBlue)
                        IconButton(onClick = { selectedBlog = null }) { Icon(Icons.Filled.Close, contentDescription = "Close") }
                    }
                    if (!blog.coverImage.isNullOrBlank()) {
                        AsyncImage(
                            model = blog.coverImage,
                            contentDescription = blog.title,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxWidth().height(170.dp).clip(RoundedCornerShape(10.dp))
                        )
                    }
                    Text(blog.title, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = BrandNavy)
                    if (blog.excerpt.isNotBlank()) Text(blog.excerpt, fontSize = 13.sp, color = BrandSlate)
                    Button(
                        onClick = {
                            val title = blog.title
                            val slug = blog.slug
                            selectedBlog = null
                            onOpenWebUrl(title, "${SellersKingApi.BASE_URL}/blog/$slug")
                        },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp)
                    ) {
                        Text("Read Full Article", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun AccountOrdersTab(
    api: SellersKingApi,
    customer: CustomerUser?,
    coinsValueRupees: Double,
    coinsEnabled: Boolean,
    orders: List<CustomerOrder>,
    onAuthSuccess: (CustomerUser) -> Unit,
    onLoggedOut: () -> Unit,
    onRefreshOrders: () -> Unit,
    onOpenTrackDialog: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var isSignup by remember { mutableStateOf(false) }
    var name by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var altPhone by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var addressType by remember { mutableStateOf("Home") }
    var houseFlat by remember { mutableStateOf("") }
    var floorBlock by remember { mutableStateOf("") }
    var streetArea by remember { mutableStateOf("") }
    var colonyLocality by remember { mutableStateOf("") }
    var landmark by remember { mutableStateOf("") }
    var postOffice by remember { mutableStateOf("") }
    var city by remember { mutableStateOf("") }
    var district by remember { mutableStateOf("") }
    var pincode by remember { mutableStateOf("") }
    var state by remember { mutableStateOf("") }
    var deliveryNotes by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var confirmPassword by remember { mutableStateOf("") }
    var passwordVisible by remember { mutableStateOf(false) }
    var confirmPasswordVisible by remember { mutableStateOf(false) }
    var showStatePicker by remember { mutableStateOf(false) }
    var authError by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }

    var showAccountMenu by remember { mutableStateOf(false) }
    var showEditProfileDialog by remember { mutableStateOf(false) }
    var showChangePasswordDialog by remember { mutableStateOf(false) }
    var accountNotice by remember { mutableStateOf("") }

    if (showStatePicker) {
        StatePickerDialog(
            selectedState = state,
            onSelectState = { st ->
                state = st
                showStatePicker = false
            },
            onDismiss = { showStatePicker = false }
        )
    }

    if (showEditProfileDialog && customer != null) {
        EditProfileDialog(
            api = api,
            customer = customer,
            onDismiss = { showEditProfileDialog = false },
            onSaved = { updated ->
                showEditProfileDialog = false
                accountNotice = "Profile updated successfully."
                onAuthSuccess(updated)
            }
        )
    }

    if (showChangePasswordDialog && customer != null) {
        ChangePasswordDialog(
            api = api,
            onDismiss = { showChangePasswordDialog = false },
            onChanged = { msg ->
                showChangePasswordDialog = false
                accountNotice = msg
            }
        )
    }

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        modifier = Modifier.fillMaxSize().background(CardWhite)
    ) {
        if (customer == null) {
            item {
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = CardWhite),
                    border = BorderStroke(1.dp, BorderSlate)
                ) {
                    Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                            Box(
                                modifier = Modifier
                                    .size(44.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(BrandBlueSoft),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(Icons.Outlined.Person, contentDescription = null, tint = BrandBlue, modifier = Modifier.size(22.dp))
                            }
                            Column {
                                Text(
                                    if (isSignup) "Create an account" else "Sign in to SellersKing",
                                    fontSize = 18.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = BrandNavy
                                )
                                Text(
                                    "Use the same account as the website.",
                                    fontSize = 13.sp,
                                    color = BrandSlate
                                )
                            }
                        }

                        if (isSignup) {
                            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text("Full name", fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = BrandNavy)
                                Surface(
                                    shape = RoundedCornerShape(10.dp),
                                    color = CardWhite,
                                    border = BorderStroke(1.dp, Color(0xFFD1D5DB)),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Box(modifier = Modifier.padding(horizontal = 14.dp, vertical = 13.dp)) {
                                        if (name.isEmpty()) {
                                            Text("e.g. Rahul Sen", fontSize = 14.sp, color = Color(0xFF94A3B8))
                                        }
                                        BasicTextField(
                                            value = name,
                                            onValueChange = { name = it },
                                            singleLine = true,
                                            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
                                            textStyle = TextStyle(color = BrandNavy, fontSize = 14.5.sp),
                                            modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
                                        )
                                    }
                                }
                            }
                        }

                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text("Mobile number", fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = BrandNavy)
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = CardWhite,
                                border = BorderStroke(1.dp, Color(0xFFD1D5DB)),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        "+91",
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = BrandNavy,
                                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 13.dp)
                                    )
                                    Box(modifier = Modifier.width(1.dp).height(26.dp).background(BorderSlate))
                                    Box(modifier = Modifier.weight(1f).padding(horizontal = 12.dp, vertical = 13.dp)) {
                                        if (phone.isEmpty()) {
                                            Text("10-digit mobile number", fontSize = 14.sp, color = Color(0xFF94A3B8))
                                        }
                                        BasicTextField(
                                            value = phone,
                                            onValueChange = { phone = StoreLogic.normalizeIndianPhoneInput(it) },
                                            singleLine = true,
                                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                                            textStyle = TextStyle(color = BrandNavy, fontSize = 14.5.sp),
                                            modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
                                        )
                                    }
                                }
                            }
                        }

                        if (isSignup) {
                            OutlinedTextField(
                                value = altPhone,
                                onValueChange = { altPhone = StoreLogic.normalizeIndianPhoneInput(it) },
                                label = { Text("Alternative Phone Number (Optional)") },
                                placeholder = { Text("Backup contact number") },
                                prefix = { Text("+91 ", fontWeight = FontWeight.Bold, color = BrandSlate) },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
                            )

                            OutlinedTextField(
                                value = email,
                                onValueChange = { email = it },
                                label = { Text("Email Address (Optional)") },
                                placeholder = { Text("name@example.com") },
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
                            )

                            HorizontalDivider(color = BorderSlate, modifier = Modifier.padding(vertical = 2.dp))
                            Text("Delivery Address Details", fontSize = 13.5.sp, fontWeight = FontWeight.ExtraBold, color = BrandBlue)

                            DetailedAddressFields(
                                addressType = addressType,
                                onAddressTypeChange = { addressType = it },
                                houseFlat = houseFlat,
                                onHouseFlatChange = { houseFlat = it },
                                floorBlock = floorBlock,
                                onFloorBlockChange = { floorBlock = it },
                                streetArea = streetArea,
                                onStreetAreaChange = { streetArea = it },
                                colonyLocality = colonyLocality,
                                onColonyLocalityChange = { colonyLocality = it },
                                landmark = landmark,
                                onLandmarkChange = { landmark = it },
                                postOffice = postOffice,
                                onPostOfficeChange = { postOffice = it },
                                city = city,
                                onCityChange = { city = it },
                                district = district,
                                onDistrictChange = { district = it },
                                pincode = pincode,
                                onPincodeChange = { cleanPin ->
                                    pincode = cleanPin
                                    if (cleanPin.length == 6) {
                                        val detected = StoreLogic.inferStateFromPincode(cleanPin)
                                        if (detected.isNotBlank()) state = detected
                                    }
                                },
                                state = state,
                                onOpenStatePicker = { showStatePicker = true },
                                deliveryNotes = deliveryNotes,
                                onDeliveryNotesChange = { deliveryNotes = it },
                                requiredFieldsMarked = false
                            )
                        }

                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Text("Password", fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = BrandNavy)
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = CardWhite,
                                border = BorderStroke(1.dp, Color(0xFFD1D5DB)),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.padding(start = 14.dp, end = 6.dp)
                                ) {
                                    Box(modifier = Modifier.weight(1f).padding(vertical = 13.dp)) {
                                        if (password.isEmpty()) {
                                            Text(
                                                if (isSignup) "Min. 6 characters" else "Enter your password",
                                                fontSize = 14.sp,
                                                color = Color(0xFF94A3B8)
                                            )
                                        }
                                        BasicTextField(
                                            value = password,
                                            onValueChange = { password = it },
                                            singleLine = true,
                                            keyboardOptions = KeyboardOptions(
                                                keyboardType = KeyboardType.Password,
                                                autoCorrect = false
                                            ),
                                            visualTransformation = if (passwordVisible) VisualTransformation.None else PasswordVisualTransformation(),
                                            textStyle = TextStyle(color = BrandNavy, fontSize = 14.5.sp),
                                            modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
                                        )
                                    }
                                    IconButton(onClick = { passwordVisible = !passwordVisible }, modifier = Modifier.size(36.dp)) {
                                        Icon(
                                            if (passwordVisible) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                                            contentDescription = "Toggle password visibility",
                                            tint = Color(0xFF64748B),
                                            modifier = Modifier.size(20.dp)
                                        )
                                    }
                                }
                            }
                        }

                        if (isSignup) {
                            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text("Confirm password", fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = BrandNavy)
                                Surface(
                                    shape = RoundedCornerShape(10.dp),
                                    color = CardWhite,
                                    border = BorderStroke(1.dp, Color(0xFFD1D5DB)),
                                    modifier = Modifier.fillMaxWidth()
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.padding(start = 14.dp, end = 6.dp)
                                    ) {
                                        Box(modifier = Modifier.weight(1f).padding(vertical = 13.dp)) {
                                            if (confirmPassword.isEmpty()) {
                                                Text("Re-enter password", fontSize = 14.sp, color = Color(0xFF94A3B8))
                                            }
                                            BasicTextField(
                                                value = confirmPassword,
                                                onValueChange = { confirmPassword = it },
                                                singleLine = true,
                                                keyboardOptions = KeyboardOptions(
                                                    keyboardType = KeyboardType.Password,
                                                    autoCorrect = false
                                                ),
                                                visualTransformation = if (confirmPasswordVisible) VisualTransformation.None else PasswordVisualTransformation(),
                                                textStyle = TextStyle(color = BrandNavy, fontSize = 14.5.sp),
                                                modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
                                            )
                                        }
                                        IconButton(onClick = { confirmPasswordVisible = !confirmPasswordVisible }, modifier = Modifier.size(36.dp)) {
                                            Icon(
                                                if (confirmPasswordVisible) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                                                contentDescription = "Toggle confirm password visibility",
                                                tint = Color(0xFF64748B),
                                                modifier = Modifier.size(20.dp)
                                            )
                                        }
                                    }
                                }
                            }
                        }

                        if (authError.isNotBlank()) {
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = Color(0xFFFEF2F2),
                                border = BorderStroke(1.dp, Color(0xFFFECACA)),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    authError,
                                    color = Color(0xFFDC2626),
                                    fontSize = 12.5.sp,
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)
                                )
                            }
                        }

                        Spacer(Modifier.height(2.dp))
                        Button(
                            onClick = {
                                authError = ""
                                val cleanPhone = StoreLogic.normalizeIndianPhoneInput(phone)
                                val cleanPin = pincode.filter { it.isDigit() }
                                val resolvedState = state.trim().ifBlank { StoreLogic.inferStateFromPincode(cleanPin) }

                                if (isSignup) {
                                    if (!StoreLogic.isValidIndianMobile(cleanPhone)) {
                                        authError = "Please enter a valid 10-digit Indian mobile number."
                                        return@Button
                                    }
                                    if (!StoreLogic.isValidIndianPincode(cleanPin)) {
                                        authError = "Please enter a valid 6-digit delivery pincode."
                                        return@Button
                                    }
                                    if (resolvedState.isBlank()) {
                                        authError = "Please select your delivery state."
                                        return@Button
                                    }
                                    if (password.length < 6) {
                                        authError = "Password must be at least 6 characters long."
                                        return@Button
                                    }
                                    if (confirmPassword != password) {
                                        authError = "Passwords do not match. Please enter matching passwords."
                                        return@Button
                                    }
                                } else {
                                    if (cleanPhone.length != 10) {
                                        authError = "Please enter your 10-digit mobile number."
                                        return@Button
                                    }
                                    if (password.isBlank()) {
                                        authError = "Please enter your password."
                                        return@Button
                                    }
                                }

                                loading = true
                                scope.launch {
                                    val res = if (isSignup) {
                                        val formattedAddr = StoreLogic.buildFormattedDeliveryAddress(
                                            addressType = addressType,
                                            houseFlat = houseFlat,
                                            floorBlock = floorBlock,
                                            streetArea = streetArea,
                                            landmark = landmark,
                                            city = city,
                                            district = district,
                                            state = resolvedState,
                                            pincode = cleanPin,
                                            altPhone = altPhone,
                                            deliveryNotes = deliveryNotes,
                                            colonyLocality = colonyLocality,
                                            postOffice = postOffice
                                        )
                                        api.saveCheckoutDraft(
                                            CheckoutDeliveryDetails(
                                                name = name.trim(),
                                                phone = cleanPhone,
                                                altPhone = StoreLogic.normalizeIndianPhoneInput(altPhone),
                                                email = email.trim(),
                                                addressType = addressType,
                                                houseFlat = houseFlat.trim(),
                                                floorBlock = floorBlock.trim(),
                                                streetArea = streetArea.trim(),
                                                colonyLocality = colonyLocality.trim(),
                                                landmark = landmark.trim(),
                                                postOffice = postOffice.trim(),
                                                city = city.trim(),
                                                district = district.trim(),
                                                state = resolvedState,
                                                pincode = cleanPin,
                                                deliveryNotes = deliveryNotes.trim()
                                            )
                                        )
                                        api.customerSignup(name, cleanPhone, email, password, confirmPassword, formattedAddr, resolvedState, cleanPin)
                                    } else {
                                        api.customerLogin(cleanPhone, password)
                                    }
                                    loading = false
                                    when (res) {
                                        is ApiResult.Success -> {
                                            password = ""
                                            confirmPassword = ""
                                            onAuthSuccess(res.data)
                                        }
                                        is ApiResult.Error -> authError = res.message
                                    }
                                }
                            },
                            enabled = !loading,
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = BrandBlue),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                        ) {
                            if (loading) {
                                CircularProgressIndicator(
                                    color = Color.White,
                                    strokeWidth = 2.dp,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(Modifier.width(8.dp))
                                Text(if (isSignup) "Creating account..." else "Signing in...", fontSize = 15.sp, fontWeight = FontWeight.Bold)
                            } else {
                                Text(if (isSignup) "Create account" else "Sign in", fontSize = 15.sp, fontWeight = FontWeight.Bold)
                            }
                        }

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 4.dp)
                                .clickable {
                                    isSignup = !isSignup
                                    authError = ""
                                    confirmPassword = ""
                                    passwordVisible = false
                                    confirmPasswordVisible = false
                                },
                            horizontalArrangement = Arrangement.Center
                        ) {
                            Text(
                                if (isSignup) "Already have an account? " else "New here? ",
                                fontSize = 13.5.sp,
                                color = BrandSlate
                            )
                            Text(
                                if (isSignup) "Sign in" else "Create an account",
                                fontSize = 13.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = BrandBlue
                            )
                        }
                    }
                }
            }
        } else {
            item {
                Card(
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = CardWhite),
                    border = BorderStroke(1.dp, BorderSlate)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(customer.name.ifBlank { "SellersKing Customer" }, fontSize = 16.sp, fontWeight = FontWeight.ExtraBold, color = BrandNavy)
                            Text("+91 ${customer.phone}", fontSize = 12.5.sp, color = BrandSlate)
                            val locText = listOfNotNull(
                                customer.pincode?.takeIf { it.isNotBlank() },
                                customer.state?.takeIf { it.isNotBlank() }
                            ).joinToString(" • ")
                            if (locText.isNotBlank()) Text(locText, fontSize = 12.sp, color = BrandBlue)
                            if (!customer.email.isNullOrBlank()) Text(customer.email, fontSize = 12.sp, color = BrandSlate)
                            if (!customer.address.isNullOrBlank()) {
                                Text(
                                    customer.address,
                                    fontSize = 11.5.sp,
                                    color = BrandSlate,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                        Box {
                            IconButton(onClick = { showAccountMenu = true }) {
                                Icon(
                                    imageVector = Icons.Filled.MoreVert,
                                    contentDescription = "Account Options",
                                    tint = BrandNavy
                                )
                            }
                            DropdownMenu(
                                expanded = showAccountMenu,
                                onDismissRequest = { showAccountMenu = false }
                            ) {
                                DropdownMenuItem(
                                    text = { Text("Update Profile", fontWeight = FontWeight.SemiBold) },
                                    leadingIcon = {
                                        Icon(Icons.Outlined.Edit, contentDescription = null, tint = BrandBlue, modifier = Modifier.size(18.dp))
                                    },
                                    onClick = {
                                        showAccountMenu = false
                                        showEditProfileDialog = true
                                    }
                                )
                                DropdownMenuItem(
                                    text = { Text("Change Password", fontWeight = FontWeight.SemiBold) },
                                    leadingIcon = {
                                        Icon(Icons.Outlined.Lock, contentDescription = null, tint = BrandBlue, modifier = Modifier.size(18.dp))
                                    },
                                    onClick = {
                                        showAccountMenu = false
                                        showChangePasswordDialog = true
                                    }
                                )
                                HorizontalDivider(color = BorderSlate)
                                DropdownMenuItem(
                                    text = { Text("Sign Out", fontWeight = FontWeight.SemiBold, color = Color(0xFFDC2626)) },
                                    leadingIcon = {
                                        Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = null, tint = Color(0xFFDC2626), modifier = Modifier.size(18.dp))
                                    },
                                    onClick = {
                                        showAccountMenu = false
                                        scope.launch {
                                            api.customerLogout()
                                            onLoggedOut()
                                        }
                                    }
                                )
                            }
                        }
                    }
                }
            }

            if (accountNotice.isNotBlank()) {
                item {
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = Color(0xFFF0FDF4),
                        border = BorderStroke(1.dp, Color(0xFFBBF7D0)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(accountNotice, color = SuccessGreen, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                            Icon(
                                Icons.Filled.Close,
                                contentDescription = "Dismiss",
                                tint = SuccessGreen,
                                modifier = Modifier.size(16.dp).clickable { accountNotice = "" }
                            )
                        }
                    }
                }
            }

            item {
                val coinBalance = customer.coins
                val coinWorth = coinBalance * coinsValueRupees
                Card(
                    shape = RoundedCornerShape(14.dp),
                    colors = CardDefaults.cardColors(containerColor = Color(0xFFFFFBEB)),
                    border = BorderStroke(1.dp, Color(0xFFFCD34D))
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(14.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(
                                "SELLERSKING COINS WALLET",
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFF92400E)
                            )
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Text(
                                    "$coinBalance Coins",
                                    fontSize = 20.sp,
                                    fontWeight = FontWeight.ExtraBold,
                                    color = Color(0xFF78350F)
                                )
                                Surface(
                                    shape = RoundedCornerShape(999.dp),
                                    color = CardWhite,
                                    border = BorderStroke(1.dp, Color(0xFFF59E0B))
                                ) {
                                    Text(
                                        "Worth ${StoreLogic.formatRupees(coinWorth)}",
                                        fontSize = 11.5.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = Color(0xFFB45309),
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                    )
                                }
                            }
                            Text(
                                if (coinsEnabled) {
                                    "Rate: 1 Coin = ${StoreLogic.formatRupees(coinsValueRupees)}"
                                } else {
                                    "Coin earning is currently paused"
                                },
                                fontSize = 11.5.sp,
                                color = Color(0xFF92400E)
                            )
                        }
                    }
                }
            }

            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("My Orders (${orders.size})", fontSize = 16.sp, fontWeight = FontWeight.ExtraBold, color = BrandNavy)
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = onRefreshOrders, modifier = Modifier.size(34.dp)) {
                            Icon(Icons.Filled.Refresh, contentDescription = "Refresh orders", tint = BrandBlue, modifier = Modifier.size(18.dp))
                        }
                        TextButton(onClick = onOpenTrackDialog) {
                            Icon(Icons.Filled.LocalShipping, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("Track by ID", fontSize = 12.5.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }

            if (orders.isEmpty()) {
                item {
                    Card(shape = RoundedCornerShape(12.dp), colors = CardDefaults.cardColors(containerColor = CardWhite), border = BorderStroke(1.dp, BorderSlate)) {
                        Text("No orders placed under this mobile number yet.", fontSize = 13.sp, color = BrandSlate, modifier = Modifier.padding(16.dp))
                    }
                }
            } else {
                items(orders, key = { it.id }) { order ->
                    OrderHistoryCard(order = order, onDownloadInvoice = {
                        downloadPdfInvoice(
                            context,
                            "${SellersKingApi.BASE_URL}/api/customer/orders/${order.id}/invoice",
                            "INV-${order.orderNumber}.pdf"
                        )
                    })
                }
            }
        }
    }
}

@Composable
private fun OrderHistoryCard(order: CustomerOrder, onDownloadInvoice: () -> Unit) {
    val stages = listOf("Confirmed", "Selection", "Packaging", "Dispatched", "Delivered")
    val stageIdx = stages.indexOfFirst { it.equals(order.status, ignoreCase = true) }.let { if (it < 0) 0 else it }

    Card(shape = RoundedCornerShape(12.dp), colors = CardDefaults.cardColors(containerColor = CardWhite), border = BorderStroke(1.dp, BorderSlate)) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Text(order.orderNumber, fontSize = 15.sp, fontWeight = FontWeight.ExtraBold, color = BrandBlue)
                Surface(shape = RoundedCornerShape(999.dp), color = if (order.paymentStatus == "paid") Color(0xFFF0FDF4) else Color(0xFFFFFBEB)) {
                    Text(
                        "${order.paymentStatus.uppercase()} • ${order.status}",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = if (order.paymentStatus == "paid") SuccessGreen else Color(0xFFB45309),
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                    )
                }
            }

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                stages.forEachIndexed { idx, label ->
                    val reached = idx <= stageIdx
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.weight(1f)) {
                        Box(modifier = Modifier.size(10.dp).clip(CircleShape).background(if (reached) SuccessGreen else BorderSlate))
                        Spacer(Modifier.height(3.dp))
                        Text(label, fontSize = 9.sp, color = if (reached) BrandNavy else BrandSlate, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
            }

            order.items.forEach { line ->
                val meta = listOfNotNull(line.variant, line.color).joinToString(" / ")
                Text("• ${line.title}${if (meta.isNotBlank()) " ($meta)" else ""} × ${line.qty}", fontSize = 12.sp, color = Color(0xFF334155))
            }

            HorizontalDivider(color = BorderSlate)

            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Text("Total: ${StoreLogic.formatRupees(order.totalRupees)}", fontSize = 14.sp, fontWeight = FontWeight.ExtraBold, color = BrandNavy)
                    if (order.coinsEarned > 0) {
                        Text("+${order.coinsEarned} Coins earned", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = Color(0xFFB45309))
                    }
                }
                if (order.paymentStatus == "paid") {
                    OutlinedButton(onClick = onDownloadInvoice, shape = RoundedCornerShape(8.dp)) {
                        Icon(Icons.Filled.Download, contentDescription = null, modifier = Modifier.size(15.dp))
                        Spacer(Modifier.width(5.dp))
                        Text("Invoice PDF", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun WishlistTab(products: List<Product>, onOpenProduct: (Product) -> Unit) {
    if (products.isEmpty()) {
        Box(Modifier.fillMaxSize().background(CardWhite), contentAlignment = Alignment.Center) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Icon(Icons.Filled.Favorite, contentDescription = null, tint = BorderSlate, modifier = Modifier.size(48.dp))
                Spacer(Modifier.height(8.dp))
                Text("No saved products yet", fontWeight = FontWeight.Bold, color = BrandNavy)
            }
        }
        return
    }
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxSize().background(CardWhite)) {
        items(products, key = { it.id }) { prod ->
            Card(onClick = { onOpenProduct(prod) }, shape = RoundedCornerShape(12.dp), colors = CardDefaults.cardColors(containerColor = CardWhite), border = BorderStroke(1.dp, BorderSlate)) {
                Row(modifier = Modifier.padding(10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                    AsyncImage(
                        model = prod.image ?: prod.colors.firstOrNull()?.allImages?.firstOrNull(),
                        contentDescription = prod.title,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.size(64.dp).clip(RoundedCornerShape(8.dp))
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text(prod.title, fontWeight = FontWeight.Bold, fontSize = 13.5.sp, color = BrandNavy, maxLines = 2)
                        Text(StoreLogic.formatRupees(prod.price.toDoubleOrNull() ?: 0.0), fontWeight = FontWeight.ExtraBold, color = BrandBlue)
                    }
                }
            }
        }
    }
}

@Composable
private fun BlogsTab(
    blogs: List<BlogPost>,
    onOpenBlog: (BlogPost) -> Unit
) {
    if (blogs.isEmpty()) {
        Box(Modifier.fillMaxSize().background(CardWhite), contentAlignment = Alignment.Center) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Icon(Icons.AutoMirrored.Outlined.Article, contentDescription = null, tint = BorderSlate, modifier = Modifier.size(48.dp))
                Spacer(Modifier.height(8.dp))
                Text("No blog articles published yet", fontWeight = FontWeight.Bold, color = BrandNavy)
            }
        }
        return
    }
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxSize().background(CardWhite)) {
        item {
            Text("SellersKing Blog (${blogs.size})", fontSize = 15.sp, fontWeight = FontWeight.ExtraBold, color = BrandNavy)
        }
        items(blogs, key = { it.id }) { post ->
            Card(onClick = { onOpenBlog(post) }, shape = RoundedCornerShape(12.dp), colors = CardDefaults.cardColors(containerColor = CardWhite), border = BorderStroke(1.dp, BorderSlate)) {
                Row(modifier = Modifier.padding(10.dp), horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                    if (!post.coverImage.isNullOrBlank()) {
                        AsyncImage(model = post.coverImage, contentDescription = post.title, contentScale = ContentScale.Crop, modifier = Modifier.size(64.dp).clip(RoundedCornerShape(8.dp)))
                    } else {
                        Box(modifier = Modifier.size(64.dp).clip(RoundedCornerShape(8.dp)).background(BrandBlueSoft), contentAlignment = Alignment.Center) {
                            Icon(Icons.AutoMirrored.Outlined.Article, contentDescription = null, tint = BrandBlue)
                        }
                    }
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(post.title, fontSize = 13.5.sp, fontWeight = FontWeight.Bold, color = BrandNavy, maxLines = 2, overflow = TextOverflow.Ellipsis)
                        if (post.excerpt.isNotBlank()) Text(post.excerpt, fontSize = 11.5.sp, color = BrandSlate, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
        }
    }
}

@Composable
private fun TrackOrderDialog(
    api: SellersKingApi,
    defaultPhone: String,
    onDismiss: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var trackingId by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf(defaultPhone) }
    var error by remember { mutableStateOf("") }
    var resultOrder by remember { mutableStateOf<CustomerOrder?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Track Order", fontWeight = FontWeight.Bold) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(value = trackingId, onValueChange = { trackingId = it }, label = { Text("Order Ref (e.g. SK-1001)") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = phone, onValueChange = { phone = StoreLogic.normalizeIndianPhoneInput(it) }, label = { Text("Checkout Mobile Number") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                if (error.isNotBlank()) Text(error, color = Color(0xFFDC2626), fontSize = 12.sp)
                if (resultOrder != null) {
                    Surface(color = Color(0xFFF0FDF4), shape = RoundedCornerShape(8.dp)) {
                        Text("${resultOrder!!.orderNumber} • Stage: ${resultOrder!!.status} • Total: ${StoreLogic.formatRupees(resultOrder!!.totalRupees)}", fontSize = 12.5.sp, fontWeight = FontWeight.Bold, color = SuccessGreen, modifier = Modifier.padding(10.dp))
                    }
                }
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Close") } },
        confirmButton = {
            Button(onClick = {
                error = ""
                scope.launch {
                    when (val res = api.trackOrder(trackingId, phone)) {
                        is ApiResult.Success -> resultOrder = res.data
                        is ApiResult.Error -> error = res.message
                    }
                }
            }) {
                Text("Check Status")
            }
        }
    )
}

@Composable
private fun EditProfileDialog(
    api: SellersKingApi,
    customer: CustomerUser,
    onDismiss: () -> Unit,
    onSaved: (CustomerUser) -> Unit
) {
    val scope = rememberCoroutineScope()
    val savedDraft = remember(customer.id) { api.loadCheckoutDraft() }
    var name by remember { mutableStateOf(customer.name.ifBlank { savedDraft.name }) }
    var phone by remember { mutableStateOf(customer.phone.ifBlank { savedDraft.phone }) }
    var altPhone by remember { mutableStateOf(savedDraft.altPhone) }
    var email by remember { mutableStateOf(customer.email.orEmpty().ifBlank { savedDraft.email }) }
    var addressType by remember { mutableStateOf(savedDraft.addressType.ifBlank { "Home" }) }
    var houseFlat by remember { mutableStateOf(savedDraft.houseFlat.ifBlank { customer.address.orEmpty() }) }
    var floorBlock by remember { mutableStateOf(savedDraft.floorBlock) }
    var streetArea by remember { mutableStateOf(savedDraft.streetArea) }
    var colonyLocality by remember { mutableStateOf(savedDraft.colonyLocality) }
    var landmark by remember { mutableStateOf(savedDraft.landmark) }
    var postOffice by remember { mutableStateOf(savedDraft.postOffice) }
    var city by remember { mutableStateOf(savedDraft.city.ifBlank { customer.city.orEmpty() }) }
    var district by remember { mutableStateOf(savedDraft.district) }
    var pincode by remember { mutableStateOf(customer.pincode.orEmpty().ifBlank { savedDraft.pincode }) }
    var state by remember { mutableStateOf(customer.state.orEmpty().ifBlank { savedDraft.state }) }
    var deliveryNotes by remember { mutableStateOf(savedDraft.deliveryNotes) }

    var showStatePicker by remember { mutableStateOf(false) }
    var saving by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }

    if (showStatePicker) {
        StatePickerDialog(
            selectedState = state,
            onSelectState = { st ->
                state = st
                showStatePicker = false
            },
            onDismiss = { showStatePicker = false }
        )
    }

    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = RoundedCornerShape(16.dp),
            color = CardWhite,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(
                modifier = Modifier
                    .padding(16.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Update Profile", fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = BrandNavy)
                    IconButton(onClick = onDismiss, modifier = Modifier.size(32.dp)) {
                        Icon(Icons.Filled.Close, contentDescription = "Close")
                    }
                }

                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("Full Name *") },
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
                )

                OutlinedTextField(
                    value = phone,
                    onValueChange = { phone = StoreLogic.normalizeIndianPhoneInput(it) },
                    label = { Text("Mobile Number *") },
                    prefix = { Text("+91 ", fontWeight = FontWeight.Bold, color = BrandNavy) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
                )

                OutlinedTextField(
                    value = altPhone,
                    onValueChange = { altPhone = StoreLogic.normalizeIndianPhoneInput(it) },
                    label = { Text("Alternative Phone Number (Optional)") },
                    prefix = { Text("+91 ", fontWeight = FontWeight.Bold, color = BrandSlate) },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
                )

                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    label = { Text("Email Address (Optional)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth().bringIntoViewOnFocus()
                )

                HorizontalDivider(color = BorderSlate, modifier = Modifier.padding(vertical = 2.dp))
                Text("Address Details", fontSize = 13.5.sp, fontWeight = FontWeight.ExtraBold, color = BrandBlue)

                DetailedAddressFields(
                    addressType = addressType,
                    onAddressTypeChange = { addressType = it },
                    houseFlat = houseFlat,
                    onHouseFlatChange = { houseFlat = it },
                    floorBlock = floorBlock,
                    onFloorBlockChange = { floorBlock = it },
                    streetArea = streetArea,
                    onStreetAreaChange = { streetArea = it },
                    colonyLocality = colonyLocality,
                    onColonyLocalityChange = { colonyLocality = it },
                    landmark = landmark,
                    onLandmarkChange = { landmark = it },
                    postOffice = postOffice,
                    onPostOfficeChange = { postOffice = it },
                    city = city,
                    onCityChange = { city = it },
                    district = district,
                    onDistrictChange = { district = it },
                    pincode = pincode,
                    onPincodeChange = { clean ->
                        pincode = clean
                        if (clean.length == 6) {
                            val detected = StoreLogic.inferStateFromPincode(clean)
                            if (detected.isNotBlank()) state = detected
                        }
                    },
                    state = state,
                    onOpenStatePicker = { showStatePicker = true },
                    deliveryNotes = deliveryNotes,
                    onDeliveryNotesChange = { deliveryNotes = it },
                    requiredFieldsMarked = false
                )

                if (error.isNotBlank()) {
                    Text(error, color = Color(0xFFDC2626), fontSize = 12.sp)
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    OutlinedButton(
                        onClick = onDismiss,
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Cancel")
                    }
                    Button(
                        onClick = {
                            error = ""
                            val cleanPhone = StoreLogic.normalizeIndianPhoneInput(phone)
                            val cleanPin = pincode.filter { it.isDigit() }
                            val resolvedState = state.trim().ifBlank { StoreLogic.inferStateFromPincode(cleanPin) }
                            if (name.trim().length < 2) {
                                error = "Please enter your full name."
                                return@Button
                            }
                            if (!StoreLogic.isValidIndianMobile(cleanPhone)) {
                                error = "Please enter a valid 10-digit Indian mobile number."
                                return@Button
                            }
                            if (email.isNotBlank() && !Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$").matches(email.trim())) {
                                error = "Please enter a valid email address."
                                return@Button
                            }
                            if (cleanPin.isNotEmpty() && !StoreLogic.isValidIndianPincode(cleanPin)) {
                                error = "Please enter a valid 6-digit pincode."
                                return@Button
                            }

                            val formattedAddress = StoreLogic.buildFormattedDeliveryAddress(
                                addressType = addressType,
                                houseFlat = houseFlat,
                                floorBlock = floorBlock,
                                streetArea = streetArea,
                                landmark = landmark,
                                city = city,
                                district = district,
                                state = resolvedState,
                                pincode = cleanPin,
                                altPhone = altPhone,
                                deliveryNotes = deliveryNotes,
                                colonyLocality = colonyLocality,
                                postOffice = postOffice
                            )

                            api.saveCheckoutDraft(
                                CheckoutDeliveryDetails(
                                    name = name.trim(),
                                    phone = cleanPhone,
                                    altPhone = StoreLogic.normalizeIndianPhoneInput(altPhone),
                                    email = email.trim(),
                                    addressType = addressType,
                                    houseFlat = houseFlat.trim(),
                                    floorBlock = floorBlock.trim(),
                                    streetArea = streetArea.trim(),
                                    colonyLocality = colonyLocality.trim(),
                                    landmark = landmark.trim(),
                                    postOffice = postOffice.trim(),
                                    city = city.trim(),
                                    district = district.trim(),
                                    state = resolvedState,
                                    pincode = cleanPin,
                                    deliveryNotes = deliveryNotes.trim()
                                )
                            )

                            saving = true
                            scope.launch {
                                val res = api.updateCustomerProfile(
                                    name = name.trim(),
                                    phone = cleanPhone,
                                    email = email.trim(),
                                    address = formattedAddress,
                                    state = resolvedState,
                                    pincode = cleanPin
                                )
                                saving = false
                                when (res) {
                                    is ApiResult.Success -> onSaved(res.data)
                                    is ApiResult.Error -> error = res.message
                                }
                            }
                        },
                        enabled = !saving,
                        shape = RoundedCornerShape(10.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = BrandBlue),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text(if (saving) "Saving..." else "Save Changes", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
    }
}

@Composable
private fun ChangePasswordDialog(
    api: SellersKingApi,
    onDismiss: () -> Unit,
    onChanged: (String) -> Unit
) {
    val scope = rememberCoroutineScope()
    var currentPassword by remember { mutableStateOf("") }
    var newPassword by remember { mutableStateOf("") }
    var confirmPassword by remember { mutableStateOf("") }
    var currentVisible by remember { mutableStateOf(false) }
    var newVisible by remember { mutableStateOf(false) }
    var confirmVisible by remember { mutableStateOf(false) }
    var saving by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Change Password", fontWeight = FontWeight.Bold, color = BrandNavy) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = currentPassword,
                    onValueChange = { currentPassword = it },
                    label = { Text("Current Password *") },
                    singleLine = true,
                    visualTransformation = if (currentVisible) VisualTransformation.None else PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, autoCorrect = false),
                    trailingIcon = {
                        IconButton(onClick = { currentVisible = !currentVisible }) {
                            Icon(
                                if (currentVisible) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                                contentDescription = "Toggle visibility"
                            )
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = newPassword,
                    onValueChange = { newPassword = it },
                    label = { Text("New Password (min. 6 chars) *") },
                    singleLine = true,
                    visualTransformation = if (newVisible) VisualTransformation.None else PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, autoCorrect = false),
                    trailingIcon = {
                        IconButton(onClick = { newVisible = !newVisible }) {
                            Icon(
                                if (newVisible) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                                contentDescription = "Toggle visibility"
                            )
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = confirmPassword,
                    onValueChange = { confirmPassword = it },
                    label = { Text("Confirm New Password *") },
                    singleLine = true,
                    visualTransformation = if (confirmVisible) VisualTransformation.None else PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, autoCorrect = false),
                    trailingIcon = {
                        IconButton(onClick = { confirmVisible = !confirmVisible }) {
                            Icon(
                                if (confirmVisible) Icons.Outlined.VisibilityOff else Icons.Outlined.Visibility,
                                contentDescription = "Toggle visibility"
                            )
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                )
                if (error.isNotBlank()) {
                    Text(error, color = Color(0xFFDC2626), fontSize = 12.sp)
                }
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel") }
        },
        confirmButton = {
            Button(
                onClick = {
                    error = ""
                    if (currentPassword.isBlank()) {
                        error = "Please enter your current password."
                        return@Button
                    }
                    if (newPassword.length < 6) {
                        error = "New password must be at least 6 characters long."
                        return@Button
                    }
                    if (confirmPassword != newPassword) {
                        error = "New passwords do not match."
                        return@Button
                    }
                    saving = true
                    scope.launch {
                        val res = api.changeCustomerPassword(currentPassword, newPassword, confirmPassword)
                        saving = false
                        when (res) {
                            is ApiResult.Success -> onChanged(res.data)
                            is ApiResult.Error -> error = res.message
                        }
                    }
                },
                enabled = !saving,
                colors = ButtonDefaults.buttonColors(containerColor = BrandBlue)
            ) {
                Text(if (saving) "Updating..." else "Update Password", fontWeight = FontWeight.Bold)
            }
        }
    )
}
