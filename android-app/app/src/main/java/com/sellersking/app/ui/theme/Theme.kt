package com.sellersking.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val BrandBlue = Color(0xFF2563EB)
val BrandBlueDark = Color(0xFF1D4ED8)
val BrandBlueSoft = Color(0xFFEFF6FF)
val BrandNavy = Color(0xFF0F172A)
val BrandSlate = Color(0xFF64748B)
val SurfaceLight = Color(0xFFF8FAFC)
val CardWhite = Color(0xFFFFFFFF)
val AccentOrange = Color(0xFFEA580C)
val AccentAmber = Color(0xFFF59E0B)
val SuccessGreen = Color(0xFF16A34A)
val BorderSlate = Color(0xFFE2E8F0)

private val SellersKingColorScheme = lightColorScheme(
    primary = BrandBlue,
    onPrimary = Color.White,
    primaryContainer = BrandBlueSoft,
    onPrimaryContainer = BrandBlueDark,
    secondary = AccentOrange,
    onSecondary = Color.White,
    background = SurfaceLight,
    onBackground = BrandNavy,
    surface = CardWhite,
    onSurface = BrandNavy,
    surfaceVariant = Color(0xFFF1F5F9),
    onSurfaceVariant = BrandSlate,
    outline = BorderSlate,
    error = Color(0xFFDC2626),
    onError = Color.White
)

@Composable
fun SellersKingTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = SellersKingColorScheme,
        content = content
    )
}
