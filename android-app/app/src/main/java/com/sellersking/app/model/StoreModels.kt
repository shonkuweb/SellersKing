package com.sellersking.app.model

data class Category(
    val id: String,
    val name: String,
    val slug: String,
    val description: String = "",
    val icon: String = "",
    val image: String = "",
    val parentId: String? = null,
    val isVisible: Boolean = true,
    val isVisibleInGrid: Boolean = true,
    val isVisibleInShopBy: Boolean = true,
    val isVisibleInNavbar: Boolean = true,
    val order: Int = 0
)

data class ProductSizeOption(
    val id: String,
    val size: String,
    val price: String,
    val inStock: Boolean = true
)

data class ProductColorOption(
    val id: String,
    val name: String,
    val hex: String,
    val image: String? = null,
    val images: List<String> = emptyList(),
    val inStock: Boolean = true
) {
    val allImages: List<String>
        get() = if (images.isNotEmpty()) images else listOfNotNull(image?.takeIf { it.isNotBlank() })
}

data class ProductReviewItem(
    val id: String,
    val image: String? = null,
    val text: String = ""
)

data class Product(
    val id: String,
    val slug: String,
    val title: String,
    val brandName: String? = null,
    val searchKeywords: List<String> = emptyList(),
    val price: String,
    val oldPrice: String? = null,
    val gstPercent: Double = 0.0,
    val rewardCoins: Int = 0,
    val description: String? = null,
    val size: String? = null,
    val sizes: List<ProductSizeOption> = emptyList(),
    val plantCare: String? = null,
    val deliveryReturns: String? = null,
    val shippingScope: String = "all_india",
    val deliveryStates: String? = null,
    val deliveryPincodes: String? = null,
    val deliveryCharge: Double? = null,
    val stateDeliveryCharges: Map<String, Double> = emptyMap(),
    val pincodeDeliveryCharges: Map<String, Double> = emptyMap(),
    val replacementInfo: String? = null,
    val deliveryInfo: String? = null,
    val supportInfo: String? = null,
    val packagingInfo: String? = null,
    val soldLast24Hours: Int? = null,
    val demoMetrics: Boolean = true,
    val image: String? = null,
    val image2: String? = null,
    val rating: Double = 0.0,
    val reviews: Int = 0,
    val colors: List<ProductColorOption> = emptyList(),
    val productReviews: List<ProductReviewItem> = emptyList(),
    val categoryId: String,
    val categoryIds: List<String> = emptyList(),
    val inStock: Boolean = true,
    val isPublished: Boolean = true
)

data class HeroSlide(
    val id: String = "",
    val image: String = "",
    val title: String = "",
    val subtitle: String = "",
    val buttonText: String = "",
    val link: String = ""
)

data class HeroSettings(
    val tickerTexts: List<String> = listOf(
        "PAN-India Fast Delivery",
        "100% Genuine Products",
        "Safe & Verified Checkout"
    ),
    val mobileSlides: List<HeroSlide> = emptyList(),
    val desktopSlides: List<HeroSlide> = emptyList()
)

data class CoinsSettings(
    val enabled: Boolean = true,
    val coinValueRupees: Double = 1.0
)

data class DiscountRule(
    val enabled: Boolean = false,
    val title: String = "Special Offer",
    val type: String = "percentage",
    val value: Double = 10.0,
    val minOrderAmount: Int = 999,
    val maxDiscount: Int? = 350
)

data class DeliverySettings(
    val freeDeliveryThresholdRupees: Int = 3999,
    val defaultDeliveryChargeRupees: Int = 40
)

data class VideoItem(
    val id: String,
    val title: String,
    val caption: String,
    val videoUrl: String,
    val posterUrl: String,
    val productSlug: String? = null
)

data class VideosSettings(
    val enabled: Boolean = false,
    val videos: List<VideoItem> = emptyList()
)

data class BlogPost(
    val id: String,
    val slug: String,
    val title: String,
    val excerpt: String,
    val content: String,
    val coverImage: String?,
    val author: String?,
    val createdAt: String?
)

data class DeliveryLocation(
    val state: String = "",
    val pincode: String = ""
)

data class CartLineItem(
    val slug: String,
    val qty: Int,
    val variant: String? = null,
    val color: String? = null
)

data class ResolvedCartItem(
    val product: Product,
    val qty: Int,
    val variant: String?,
    val color: String?,
    val unitPriceRupees: Double,
    val thumbnailUrl: String?,
    val gstPercent: Double
) {
    val lineSubtotalRupees: Double get() = unitPriceRupees * qty
    val lineGstRupees: Double get() = lineSubtotalRupees * (gstPercent / 100.0)
}

data class CartPricingSummary(
    val items: List<ResolvedCartItem>,
    val subtotalRupees: Double,
    val gstRupees: Double,
    val discountRupees: Double,
    val shippingRupees: Double,
    val totalRupees: Double,
    val totalPaise: Long = 0L,
    val discountLabel: String = "",
    val freeDeliveryThresholdRupees: Int,
    val amountForFreeDeliveryRupees: Double
)

data class AppliedCoupon(
    val code: String,
    val discountPercent: Double,
    val affiliateName: String = ""
)

data class CustomerUser(
    val id: String,
    val name: String,
    val phone: String,
    val email: String?,
    val address: String?,
    val city: String?,
    val state: String?,
    val pincode: String?,
    val coins: Int = 0
)

data class OrderItemLine(
    val title: String,
    val qty: Int,
    val variant: String? = null,
    val color: String? = null,
    val priceRupees: Double,
    val gstPercent: Double = 0.0
)

data class CustomerOrder(
    val id: String,
    val orderNumber: String,
    val status: String,
    val paymentStatus: String,
    val totalRupees: Double,
    val shippingRupees: Double,
    val gstRupees: Double,
    val discountRupees: Double,
    val coinsEarned: Int = 0,
    val couponCode: String?,
    val createdAt: String,
    val customerName: String = "",
    val customerAddress: String = "",
    val items: List<OrderItemLine> = emptyList()
)

data class CheckoutSession(
    val orderId: String,
    val orderNumber: String,
    val razorpayOrderId: String,
    val razorpayKeyId: String,
    val amountPaise: Long,
    val currency: String = "INR",
    val checkoutToken: String,
    val customerName: String,
    val customerPhone: String,
    val customerEmail: String
)

data class CheckoutDeliveryDetails(
    val name: String = "",
    val phone: String = "",
    val altPhone: String = "",
    val email: String = "",
    val addressType: String = "Home",
    val houseFlat: String = "",
    val floorBlock: String = "",
    val streetArea: String = "",
    val colonyLocality: String = "",
    val landmark: String = "",
    val postOffice: String = "",
    val city: String = "",
    val district: String = "",
    val state: String = "",
    val pincode: String = "",
    val deliveryNotes: String = ""
)

data class CatalogPayload(
    val products: List<Product> = emptyList(),
    val categories: List<Category> = emptyList(),
    val brands: List<String> = emptyList(),
    val hero: HeroSettings = HeroSettings(),
    val delivery: DeliverySettings = DeliverySettings(),
    val coins: CoinsSettings = CoinsSettings(),
    val discountRule: DiscountRule = DiscountRule(),
    val videos: VideosSettings = VideosSettings(),
    val blogs: List<BlogPost> = emptyList(),
    val customer: CustomerUser? = null,
    val orders: List<CustomerOrder> = emptyList(),
    val loadedAtEpochMs: Long = 0L
)
