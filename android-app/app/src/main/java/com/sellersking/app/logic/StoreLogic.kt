package com.sellersking.app.logic

import com.sellersking.app.model.AppliedCoupon
import com.sellersking.app.model.CartLineItem
import com.sellersking.app.model.CartPricingSummary
import com.sellersking.app.model.Category
import com.sellersking.app.model.DeliveryLocation
import com.sellersking.app.model.DeliverySettings
import com.sellersking.app.model.DiscountRule
import com.sellersking.app.model.Product
import com.sellersking.app.model.ResolvedCartItem
import kotlin.math.max
import kotlin.math.roundToInt

object StoreLogic {

    val INDIAN_STATES: List<String> = listOf(
        "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar",
        "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa",
        "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka",
        "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
        "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
        "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"
    )

    fun inferStateFromPincode(rawPin: String?): String {
        val pin = rawPin?.trim().orEmpty()
        if (!Regex("^[1-9]\\d{5}$").matches(pin)) return ""
        val p2 = pin.substring(0, 2).toIntOrNull() ?: return ""
        return when (p2) {
            11 -> "Delhi"
            12, 13 -> "Haryana"
            14, 15 -> "Punjab"
            16 -> "Chandigarh"
            17 -> "Himachal Pradesh"
            18, 19 -> "Jammu and Kashmir"
            20, 21, 22, 23, 25, 27, 28 -> "Uttar Pradesh"
            24, 26 -> "Uttarakhand"
            in 30..34 -> "Rajasthan"
            in 36..39 -> "Gujarat"
            in 40..44 -> "Maharashtra"
            45, 46, 47, 48 -> "Madhya Pradesh"
            49 -> "Chhattisgarh"
            in 50..53 -> if (p2 == 50) "Telangana" else "Andhra Pradesh"
            in 56..59 -> "Karnataka"
            in 60..64 -> "Tamil Nadu"
            in 67..69 -> "Kerala"
            in 70..74 -> "West Bengal"
            in 75..77 -> "Odisha"
            78 -> "Assam"
            79 -> "Tripura"
            in 80..82, 84, 85 -> "Bihar"
            83 -> "Jharkhand"
            else -> ""
        }
    }

    fun isProductVisibleToLocation(product: Product, location: DeliveryLocation): Boolean {
        val scope = product.shippingScope
        if (scope == "all_india" || scope.isBlank()) return true

        val pin = location.pincode.trim()
        val effectiveState = location.state.trim().ifBlank { inferStateFromPincode(pin) }

        if (pin.isBlank() && effectiveState.isBlank()) {
            return true
        }

        if (scope == "states") {
            val allowedStates = product.deliveryStates
                ?.split(",")
                ?.map { it.trim().lowercase() }
                ?.filter { it.isNotEmpty() }
                .orEmpty()
            if (allowedStates.isEmpty()) return true
            if (effectiveState.isBlank()) return true
            return allowedStates.contains(effectiveState.lowercase())
        }

        if (scope == "pincodes") {
            val allowedPins = product.deliveryPincodes
                ?.split(",")
                ?.map { it.trim() }
                ?.filter { it.isNotEmpty() }
                .orEmpty()
            if (allowedPins.isEmpty()) return true
            if (pin.isBlank()) return true
            return allowedPins.contains(pin)
        }

        return true
    }

    data class DeliveryCheckResult(val deliverable: Boolean, val message: String = "")

    fun isProductDeliverableToLocation(
        product: Product,
        rawPin: String,
        rawState: String
    ): DeliveryCheckResult {
        val scope = product.shippingScope
        if (scope == "all_india" || scope.isBlank()) {
            return DeliveryCheckResult(true)
        }
        val pin = rawPin.trim()
        val state = rawState.trim().ifBlank { inferStateFromPincode(pin) }

        if (scope == "states") {
            val allowedStates = product.deliveryStates
                ?.split(",")
                ?.map { it.trim() }
                ?.filter { it.isNotEmpty() }
                .orEmpty()
            if (allowedStates.isEmpty()) return DeliveryCheckResult(true)
            if (state.isBlank()) {
                return DeliveryCheckResult(false, "Enter your state or 6-digit pincode to check delivery.")
            }
            val matched = allowedStates.any { it.equals(state, ignoreCase = true) }
            return if (matched) {
                DeliveryCheckResult(true)
            } else {
                DeliveryCheckResult(false, "Out of delivery region — ships only to: ${allowedStates.joinToString(", ")}.")
            }
        }

        if (scope == "pincodes") {
            val allowedPins = product.deliveryPincodes
                ?.split(",")
                ?.map { it.trim() }
                ?.filter { it.isNotEmpty() }
                .orEmpty()
            if (allowedPins.isEmpty()) return DeliveryCheckResult(true)
            if (pin.isBlank()) {
                return DeliveryCheckResult(false, "Enter a valid 6-digit pincode to check delivery.")
            }
            return if (allowedPins.contains(pin)) {
                DeliveryCheckResult(true)
            } else {
                DeliveryCheckResult(false, "Out of delivery region — delivery unavailable for pincode $pin.")
            }
        }

        return DeliveryCheckResult(true)
    }

    fun resolveProductDeliveryRupees(
        product: Product,
        rawPin: String,
        rawState: String
    ): Double? {
        val pin = rawPin.trim()
        val state = rawState.trim().ifBlank { inferStateFromPincode(pin) }

        if (pin.isNotEmpty() && product.pincodeDeliveryCharges.containsKey(pin)) {
            return product.pincodeDeliveryCharges[pin]
        }
        if (state.isNotEmpty()) {
            val key = product.stateDeliveryCharges.keys.firstOrNull { it.equals(state, ignoreCase = true) }
            if (key != null) return product.stateDeliveryCharges[key]
        }
        return product.deliveryCharge
    }

    fun productMatchesSearch(product: Product, query: String): Boolean {
        val clean = query.trim().lowercase()
        if (clean.isEmpty()) return true
        val words = clean.split(Regex("\\s+")).filter { it.isNotEmpty() }
        val haystack = buildString {
            append(product.title.lowercase()).append(' ')
            if (!product.brandName.isNullOrBlank()) {
                append(product.brandName.lowercase()).append(' ')
            }
            for (kw in product.searchKeywords) {
                append(kw.lowercase()).append(' ')
            }
        }
        return words.all { haystack.contains(it) }
    }

    fun buildProductGalleryImages(product: Product, selectedColorName: String?): List<String> {
        val baseImages = listOfNotNull(
            product.image?.takeIf { it.isNotBlank() },
            product.image2?.takeIf { it.isNotBlank() }
        ).distinct()

        val target = selectedColorName?.trim()?.lowercase().orEmpty()
        val colorObj = if (target.isNotEmpty()) {
            product.colors.firstOrNull { it.name.trim().lowercase() == target }
        } else null

        val colorImages = colorObj?.allImages.orEmpty()
        if (colorImages.isEmpty()) return baseImages

        return (colorImages + baseImages.filter { !colorImages.contains(it) }).distinct()
    }

    fun getCategoryAndDescendantIds(rootId: String, allCategories: List<Category>): Set<String> {
        val childrenByParent = allCategories.groupBy { it.parentId }
        val result = linkedSetOf(rootId)
        val queue = ArrayDeque<String>()
        queue.add(rootId)
        while (queue.isNotEmpty()) {
            val current = queue.removeFirst()
            for (child in childrenByParent[current].orEmpty()) {
                if (result.add(child.id)) {
                    queue.add(child.id)
                }
            }
        }
        return result
    }

    fun computeDiscountPercent(price: String, oldPrice: String?): Int {
        val p = price.toDoubleOrNull() ?: return 0
        val old = oldPrice?.toDoubleOrNull() ?: return 0
        if (p <= 0.0 || old <= p) return 0
        return (((old - p) / old) * 100.0).roundToInt()
    }

    fun resolveCartPricing(
        cartLines: List<CartLineItem>,
        products: List<Product>,
        location: DeliveryLocation,
        deliverySettings: DeliverySettings,
        coupon: AppliedCoupon?,
        discountRule: DiscountRule? = null
    ): CartPricingSummary {
        val resolved = mutableListOf<ResolvedCartItem>()
        for (line in cartLines) {
            val product = products.firstOrNull { it.slug == line.slug && it.inStock && it.isPublished } ?: continue
            var unitPrice = product.price.toDoubleOrNull() ?: 0.0
            if (!line.variant.isNullOrBlank()) {
                val matchedSize = product.sizes.firstOrNull { it.size.equals(line.variant, ignoreCase = true) }
                if (matchedSize != null) {
                    if (!matchedSize.inStock) continue
                    unitPrice = matchedSize.price.toDoubleOrNull() ?: unitPrice
                }
            }
            var thumb = product.image
            if (!line.color.isNullOrBlank()) {
                val colObj = product.colors.firstOrNull { it.name.equals(line.color, ignoreCase = true) }
                if (colObj != null) {
                    if (!colObj.inStock) continue
                    val colFirst = colObj.allImages.firstOrNull()
                    if (!colFirst.isNullOrBlank()) thumb = colFirst
                }
            }
            resolved.add(
                ResolvedCartItem(
                    product = product,
                    qty = max(1, line.qty),
                    variant = line.variant,
                    color = line.color,
                    unitPriceRupees = unitPrice,
                    thumbnailUrl = thumb,
                    gstPercent = product.gstPercent
                )
            )
        }

        // Exact integer paise arithmetic matching lib/payment-core.mjs & lib/gst.mjs
        var subtotalPaise = 0L
        var gstTotalPaise = 0L
        for (item in resolved) {
            val unitPaise = (item.unitPriceRupees * 100.0).roundToInt().toLong()
            subtotalPaise += unitPaise * item.qty
            val rate = item.gstPercent.coerceIn(0.0, 100.0)
            if (rate > 0.0) {
                gstTotalPaise += ((unitPaise * item.qty * rate) / 100.0).roundToInt().toLong()
            }
        }

        val subtotalRupeesInt = (subtotalPaise / 100L).toInt()
        val discountRupeesInt = if (discountRule != null && discountRule.enabled && subtotalRupeesInt >= discountRule.minOrderAmount) {
            val rawDisc = if (discountRule.type == "fixed") {
                minOf(discountRule.value, subtotalRupeesInt.toDouble())
            } else {
                val pct = (subtotalRupeesInt.toDouble() * discountRule.value) / 100.0
                val cap = discountRule.maxDiscount?.toDouble()
                if (cap != null && cap > 0 && pct > cap) cap else pct
            }
            max(0, rawDisc.roundToInt())
        } else 0
        val discountPaise = discountRupeesInt.toLong() * 100L

        val threshold = deliverySettings.freeDeliveryThresholdRupees
        val shippingPaise = if (resolved.isEmpty() || subtotalPaise == 0L) {
            0L
        } else {
            val seenSlugs = mutableSetOf<String>()
            val specificFees = resolved.mapNotNull { item ->
                if (!seenSlugs.add(item.product.id)) return@mapNotNull null
                resolveProductDeliveryRupees(item.product, location.pincode, location.state)
            }
            if (specificFees.isNotEmpty()) {
                (specificFees.max() * 100.0).roundToInt().toLong()
            } else if (subtotalPaise >= threshold.toLong() * 100L) {
                0L
            } else {
                (deliverySettings.defaultDeliveryChargeRupees.toDouble() * 100.0).roundToInt().toLong()
            }
        }

        val totalPaise = if (resolved.isEmpty()) 0L else max(100L, subtotalPaise - discountPaise + gstTotalPaise + shippingPaise)
        val subtotal = subtotalPaise / 100.0
        val gstTotal = gstTotalPaise / 100.0
        val discount = discountPaise / 100.0
        val shipping = shippingPaise / 100.0
        val total = totalPaise / 100.0
        val amountLeft = max(0.0, threshold.toDouble() - subtotal)

        return CartPricingSummary(
            items = resolved,
            subtotalRupees = subtotal,
            gstRupees = gstTotal,
            discountRupees = discount,
            shippingRupees = shipping,
            totalRupees = total,
            totalPaise = totalPaise,
            discountLabel = if (discountPaise > 0L) (discountRule?.title ?: "Offer") else "",
            freeDeliveryThresholdRupees = threshold,
            amountForFreeDeliveryRupees = amountLeft
        )
    }

    fun formatRupees(value: Double): String {
        val rounded = (value * 100.0).roundToInt()
        return if (rounded % 100 == 0) {
            "₹${java.text.NumberFormat.getNumberInstance(java.util.Locale("en", "IN")).format(rounded / 100)}"
        } else {
            val whole = value.toLong()
            val formatted = java.text.NumberFormat.getNumberInstance(java.util.Locale("en", "IN")).format(whole)
            val dec = String.format(java.util.Locale.US, "%.2f", value).substringAfter('.')
            "₹$formatted.$dec"
        }
    }

    fun normalizeIndianPhoneInput(raw: String): String {
        val digits = raw.filter { it.isDigit() }
        return when {
            digits.length > 10 && digits.startsWith("91") -> digits.drop(2).take(10)
            digits.length == 11 && digits.startsWith("0") -> digits.drop(1)
            digits.length > 10 -> digits.takeLast(10)
            else -> digits
        }
    }

    fun isValidIndianMobile(digits: String): Boolean {
        return Regex("^[5-9]\\d{9}$").matches(digits.trim())
    }

    fun isValidIndianPincode(pin: String): Boolean {
        return Regex("^[1-9]\\d{5}$").matches(pin.trim())
    }

    fun isValidCheckoutPhone(digits: String): Boolean {
        return Regex("^[6-9]\\d{9}$").matches(digits.trim())
    }

    fun buildFormattedDeliveryAddress(
        addressType: String,
        houseFlat: String,
        floorBlock: String,
        streetArea: String,
        landmark: String,
        city: String,
        district: String,
        state: String,
        pincode: String,
        altPhone: String,
        deliveryNotes: String,
        colonyLocality: String = "",
        postOffice: String = ""
    ): String {
        val mainParts = mutableListOf<String>()
        val tagPrefix = addressType.trim().takeIf { it.isNotEmpty() }?.let { "[$it] " }.orEmpty()
        val line1 = houseFlat.trim()
        if (line1.isNotEmpty()) mainParts.add("$tagPrefix$line1")
        if (floorBlock.isNotBlank()) mainParts.add(floorBlock.trim())
        if (streetArea.isNotBlank()) mainParts.add(streetArea.trim())
        if (colonyLocality.isNotBlank()) mainParts.add(colonyLocality.trim())
        if (landmark.isNotBlank()) mainParts.add("Landmark: ${landmark.trim()}")
        if (postOffice.isNotBlank()) mainParts.add("PO: ${postOffice.trim()}")
        if (city.isNotBlank()) mainParts.add(city.trim())
        if (district.isNotBlank()) mainParts.add("Dist: ${district.trim()}")
        val regionPin = listOfNotNull(
            state.trim().takeIf { it.isNotEmpty() },
            pincode.trim().takeIf { it.isNotEmpty() }
        ).joinToString(" - ")
        if (regionPin.isNotEmpty()) mainParts.add(regionPin)

        val baseAddress = mainParts.joinToString(", ")
        val extras = mutableListOf<String>()
        val cleanAlt = normalizeIndianPhoneInput(altPhone)
        if (cleanAlt.isNotEmpty()) {
            extras.add("Alt Phone: +91 $cleanAlt")
        }
        if (deliveryNotes.isNotBlank()) {
            extras.add("Note: ${deliveryNotes.trim()}")
        }
        val combined = if (extras.isEmpty()) baseAddress else "$baseAddress | ${extras.joinToString(" | ")}"
        return combined.take(995)
    }
}
