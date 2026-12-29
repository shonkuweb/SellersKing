package com.sellersking.app.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Download
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sellersking.app.R
import com.sellersking.app.ui.theme.BorderSlate
import com.sellersking.app.ui.theme.BrandBlue
import com.sellersking.app.ui.theme.BrandBlueDark
import com.sellersking.app.ui.theme.BrandBlueSoft
import com.sellersking.app.ui.theme.BrandNavy
import com.sellersking.app.ui.theme.BrandSlate
import com.sellersking.app.ui.theme.CardWhite
import com.sellersking.app.ui.theme.SuccessGreen
import kotlinx.coroutines.delay
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

@Composable
fun WelcomeSplashScreen(onFinished: () -> Unit) {
    val logoScale = remember { Animatable(0.55f) }
    val textAlpha = remember { Animatable(0f) }

    val infiniteTransition = rememberInfiniteTransition(label = "welcome_bg")
    val pulse by infiniteTransition.animateFloat(
        initialValue = 0.85f,
        targetValue = 1.18f,
        animationSpec = infiniteRepeatable(
            animation = tween(1600, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "pulse"
    )
    val orbitAngle by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(8000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "orbit"
    )

    LaunchedEffect(Unit) {
        logoScale.animateTo(
            targetValue = 1f,
            animationSpec = spring(
                dampingRatio = Spring.DampingRatioMediumBouncy,
                stiffness = Spring.StiffnessLow
            )
        )
        textAlpha.animateTo(1f, animationSpec = tween(550))
        delay(1250)
        onFinished()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(Color(0xFFEFF6FF), Color(0xFFFFFFFF), Color(0xFFFFFBEB))
                )
            )
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null
            ) { onFinished() },
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val cx = size.width / 2f
            val cy = size.height * 0.43f

            drawCircle(
                color = Color(0xFF2563EB).copy(alpha = 0.08f),
                radius = 190.dp.toPx() * pulse,
                center = Offset(cx, cy)
            )
            drawCircle(
                color = Color(0xFFF59E0B).copy(alpha = 0.10f),
                radius = 132.dp.toPx() * (2.05f - pulse),
                center = Offset(cx, cy)
            )

            // Orbiting festive sparkles around emblem
            val dotColors = listOf(
                Color(0xFF2563EB),
                Color(0xFFF59E0B),
                Color(0xFF16A34A),
                Color(0xFFEA580C),
                Color(0xFF3B82F6),
                Color(0xFF8B5CF6)
            )
            for (i in dotColors.indices) {
                val angleRad = (orbitAngle + i * 60f) * (PI / 180.0)
                val radius = 112.dp.toPx()
                val px = cx + (cos(angleRad) * radius).toFloat()
                val py = cy + (sin(angleRad) * radius).toFloat()
                drawCircle(
                    color = dotColors[i].copy(alpha = 0.72f),
                    radius = if (i % 2 == 0) 5.dp.toPx() else 3.5.dp.toPx(),
                    center = Offset(px, py)
                )
            }
        }

        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(16.dp),
            modifier = Modifier.padding(horizontal = 32.dp)
        ) {
            Surface(
                shape = RoundedCornerShape(28.dp),
                color = CardWhite,
                shadowElevation = 14.dp,
                border = BorderStroke(1.5.dp, Color(0xFFDBEAFE)),
                modifier = Modifier
                    .size(116.dp)
                    .scale(logoScale.value)
            ) {
                Box(contentAlignment = Alignment.Center, modifier = Modifier.fillMaxSize()) {
                    Image(
                        painter = painterResource(R.drawable.ic_sellersking_logo),
                        contentDescription = "SellersKing",
                        modifier = Modifier
                            .size(82.dp)
                            .clip(RoundedCornerShape(18.dp))
                    )
                }
            }

            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.alpha(textAlpha.value)
            ) {
                Text(
                    text = "Welcome to",
                    fontSize = 15.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = BrandBlue
                )
                Text(
                    text = "SellersKing",
                    fontSize = 32.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = BrandNavy,
                    letterSpacing = (-0.5).sp
                )
                Text(
                    text = "Curated Shopping · Fast Delivery · Earn Rewards",
                    fontSize = 13.5.sp,
                    color = BrandSlate,
                    textAlign = TextAlign.Center
                )
                Spacer(Modifier.height(10.dp))
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = BrandBlueSoft,
                    border = BorderStroke(1.dp, Color(0xFFBFDBFE))
                ) {
                    Text(
                        text = "Opening your store...",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = BrandBlueDark,
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 7.dp)
                    )
                }
            }
        }
    }
}

private data class ConfettiPiece(
    val xFraction: Float,
    val startYOffset: Float,
    val speed: Float,
    val sizeDp: Float,
    val color: Color,
    val rotationSpeed: Float
)

@Composable
fun PaymentSuccessCelebration(
    orderId: String,
    receipt: String,
    coinsEarned: Int,
    onDownloadInvoice: () -> Unit,
    onContinueShopping: () -> Unit
) {
    val badgeScale = remember { Animatable(0.3f) }
    val contentAlpha = remember { Animatable(0f) }

    val infiniteTransition = rememberInfiniteTransition(label = "celebration")
    val confettiProgress by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(3200, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "confetti"
    )
    val ringPulse by infiniteTransition.animateFloat(
        initialValue = 0.92f,
        targetValue = 1.24f,
        animationSpec = infiniteRepeatable(
            animation = tween(1400, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "ring"
    )

    val confettiPieces = remember {
        val colors = listOf(
            Color(0xFF16A34A),
            Color(0xFF2563EB),
            Color(0xFFF59E0B),
            Color(0xFFEC4899),
            Color(0xFF8B5CF6),
            Color(0xFFEA580C)
        )
        List(26) { idx ->
            ConfettiPiece(
                xFraction = ((idx * 37 + 11) % 96 + 2) / 100f,
                startYOffset = ((idx * 53) % 100) / 100f,
                speed = 0.7f + (idx % 4) * 0.2f,
                sizeDp = 6f + (idx % 4) * 2.5f,
                color = colors[idx % colors.size],
                rotationSpeed = if (idx % 2 == 0) 240f else -240f
            )
        }
    }

    LaunchedEffect(orderId) {
        badgeScale.animateTo(
            targetValue = 1f,
            animationSpec = spring(
                dampingRatio = Spring.DampingRatioMediumBouncy,
                stiffness = Spring.StiffnessMediumLow
            )
        )
        contentAlpha.animateTo(1f, animationSpec = tween(420))
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(Color(0xFFF0FDF4), Color(0xFFFFFFFF), Color(0xFFEFF6FF))
                )
            ),
        contentAlignment = Alignment.Center
    ) {
        // Animated confetti shower
        Canvas(modifier = Modifier.fillMaxSize()) {
            for (piece in confettiPieces) {
                val yNorm = (piece.startYOffset + confettiProgress * piece.speed) % 1.15f - 0.1f
                val px = size.width * piece.xFraction + sin((yNorm * 6f).toDouble()).toFloat() * 14.dp.toPx()
                val py = size.height * yNorm
                val sz = piece.sizeDp.dp.toPx()
                rotate(degrees = confettiProgress * piece.rotationSpeed, pivot = Offset(px, py)) {
                    drawRect(
                        color = piece.color.copy(alpha = 0.85f),
                        topLeft = Offset(px - sz / 2f, py - sz / 2f),
                        size = Size(sz, sz * 0.62f)
                    )
                }
            }
        }

        Card(
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = CardWhite),
            border = BorderStroke(1.dp, Color(0xFFBBF7D0)),
            elevation = CardDefaults.cardElevation(defaultElevation = 8.dp),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
        ) {
            Column(
                modifier = Modifier.padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier.size(106.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size((88 * ringPulse).dp)
                            .clip(CircleShape)
                            .background(SuccessGreen.copy(alpha = 0.14f))
                    )
                    Surface(
                        shape = CircleShape,
                        color = SuccessGreen,
                        shadowElevation = 6.dp,
                        modifier = Modifier
                            .size(72.dp)
                            .scale(badgeScale.value)
                    ) {
                        Box(contentAlignment = Alignment.Center, modifier = Modifier.fillMaxSize()) {
                            Icon(
                                imageVector = Icons.Filled.Check,
                                contentDescription = "Payment Successful",
                                tint = Color.White,
                                modifier = Modifier.size(38.dp)
                            )
                        }
                    }
                }

                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier.alpha(contentAlpha.value)
                ) {
                    Text(
                        text = "Payment Successful!",
                        fontSize = 23.sp,
                        fontWeight = FontWeight.ExtraBold,
                        color = BrandNavy,
                        textAlign = TextAlign.Center
                    )
                    Text(
                        text = "Order Reference: $receipt",
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        color = BrandBlue
                    )
                    if (coinsEarned > 0) {
                        Surface(
                            shape = RoundedCornerShape(999.dp),
                            color = Color(0xFFFFFBEB),
                            border = BorderStroke(1.dp, Color(0xFFFCD34D))
                        ) {
                            Text(
                                text = "+$coinsEarned Coins Credited to Your Account!",
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFF92400E),
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 5.dp)
                            )
                        }
                    }
                    Text(
                        text = "Your order is confirmed in SellersKing. Download your tax invoice or continue shopping anytime.",
                        fontSize = 13.sp,
                        color = BrandSlate,
                        textAlign = TextAlign.Center
                    )

                    Spacer(Modifier.height(6.dp))

                    Button(
                        onClick = onDownloadInvoice,
                        shape = RoundedCornerShape(12.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = BrandBlue),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(48.dp)
                    ) {
                        Icon(Icons.Filled.Download, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Download Invoice PDF", fontWeight = FontWeight.Bold, fontSize = 14.5.sp)
                    }

                    OutlinedButton(
                        onClick = onContinueShopping,
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(1.dp, BorderSlate),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(46.dp)
                    ) {
                        Text("Continue Shopping", fontWeight = FontWeight.SemiBold, color = BrandNavy)
                    }
                }
            }
        }
    }
}

private data class RichBlock(
    val type: String, // h1..h6, p, li, hr
    val text: AnnotatedString,
    val ordered: Boolean = false,
    val index: Int = 0
)

private fun decodeHtmlEntities(s: String): String {
    return s.replace("&nbsp;", " ", ignoreCase = true)
        .replace("&amp;", "&", ignoreCase = true)
        .replace("&lt;", "<", ignoreCase = true)
        .replace("&gt;", ">", ignoreCase = true)
        .replace("&quot;", "\"", ignoreCase = true)
        .replace("&#39;", "'", ignoreCase = true)
}

private fun parseRichBlocks(raw: String): List<RichBlock> {
    val cleaned = raw.trim()
        .replace(Regex("<\\s*(script|style|iframe|object|embed)[^>]*>[\\s\\S]*?<\\s*/\\s*\\1\\s*>", RegexOption.IGNORE_CASE), "")
        .replace("\r\n", "\n")
        .replace("\r", "\n")
    if (cleaned.isEmpty()) return emptyList()

    val allowedTags = setOf("h1", "h2", "h3", "h4", "h5", "h6", "p", "br", "hr", "b", "strong", "i", "em", "u", "mark", "ul", "ol", "li")
    val headings = setOf("h1", "h2", "h3", "h4", "h5", "h6")
    val blocks = mutableListOf<RichBlock>()

    var builder = AnnotatedString.Builder()
    val styleStack = mutableListOf<String>()
    var activeBlock: String? = null
    var listType: String? = null
    var listIndex = 0

    fun appendStyled(str: String) {
        val decoded = decodeHtmlEntities(str)
        if (decoded.isEmpty()) return
        val isBold = styleStack.any { it == "b" || it == "strong" }
        val isItalic = styleStack.any { it == "i" || it == "em" }
        val isUnderline = styleStack.any { it == "u" }
        val isMark = styleStack.any { it == "mark" }

        val span = SpanStyle(
            fontWeight = if (isBold) FontWeight.Bold else null,
            fontStyle = if (isItalic) FontStyle.Italic else null,
            textDecoration = if (isUnderline) TextDecoration.Underline else null,
            background = if (isMark) Color(0xFFFEF3C7) else Color.Unspecified,
            color = if (isMark) Color(0xFF78350F) else Color.Unspecified
        )
        builder.pushStyle(span)
        builder.append(decoded)
        builder.pop()
    }

    fun flush(type: String = "p") {
        val built = builder.toAnnotatedString()
        if (built.text.isNotBlank()) {
            blocks.add(RichBlock(type = type, text = built, ordered = listType == "ol", index = listIndex))
        }
        builder = AnnotatedString.Builder()
    }

    val tokenRegex = Regex("(<\\/?[a-zA-Z0-9]+(?:\\s+[^>]*)?\\/?>)|([^<]+)")
    for (m in tokenRegex.findAll(cleaned)) {
        val tagToken = m.groups[1]?.value
        val textToken = m.groups[2]?.value

        if (textToken != null) {
            val parts = textToken.split('\n')
            parts.forEachIndexed { idx, part ->
                if (part.isNotEmpty()) appendStyled(part)
                if (idx < parts.lastIndex) {
                    if (activeBlock != null && (headings.contains(activeBlock) || activeBlock == "li")) {
                        appendStyled(" ")
                    } else {
                        flush("p")
                    }
                }
            }
            continue
        }

        if (tagToken != null) {
            val tagMatch = Regex("^<\\s*(\\/)?\\s*([a-zA-Z0-9]+)").find(tagToken) ?: continue
            val isClosing = tagMatch.groupValues[1].isNotEmpty()
            val tag = tagMatch.groupValues[2].lowercase()
            if (!allowedTags.contains(tag)) continue

            when (tag) {
                "br" -> {
                    if (activeBlock != null && headings.contains(activeBlock)) appendStyled(" ")
                    else flush(if (activeBlock == "li") "li" else "p")
                }
                "hr" -> {
                    flush("p")
                    blocks.add(RichBlock(type = "hr", text = AnnotatedString("")))
                }
                "b", "strong", "i", "em", "u", "mark" -> {
                    if (isClosing) {
                        val lastIdx = styleStack.lastIndexOf(tag)
                        if (lastIdx >= 0) styleStack.removeAt(lastIdx)
                    } else {
                        styleStack.add(tag)
                    }
                }
                "ul", "ol" -> {
                    flush(if (activeBlock == "li") "li" else "p")
                    activeBlock = null
                    if (isClosing) {
                        listType = null
                        listIndex = 0
                    } else {
                        listType = tag
                        listIndex = 0
                    }
                }
                else -> {
                    if (isClosing) {
                        if (activeBlock == tag) {
                            flush(tag)
                            activeBlock = null
                        }
                    } else {
                        flush(activeBlock?.takeIf { it != "p" } ?: "p")
                        activeBlock = tag
                        if (tag == "li") listIndex++
                    }
                }
            }
        }
    }
    flush(activeBlock ?: "p")
    return blocks
}

@Composable
fun RichDescriptionText(
    html: String,
    modifier: Modifier = Modifier
) {
    val blocks = remember(html) { parseRichBlocks(html) }
    Column(
        modifier = modifier,
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        blocks.forEach { block ->
            when (block.type) {
                "hr" -> HorizontalDivider(color = BorderSlate, modifier = Modifier.padding(vertical = 4.dp))
                "li" -> {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.padding(start = 6.dp)
                    ) {
                        Text(
                            text = if (block.ordered) "${block.index}." else "•",
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = BrandBlue
                        )
                        Text(
                            text = block.text,
                            fontSize = 13.5.sp,
                            color = Color(0xFF334155),
                            lineHeight = 20.sp
                        )
                    }
                }
                "h1" -> Text(block.text, fontSize = 21.sp, fontWeight = FontWeight.ExtraBold, color = BrandNavy, lineHeight = 27.sp, modifier = Modifier.padding(top = 4.dp))
                "h2" -> Text(block.text, fontSize = 18.5.sp, fontWeight = FontWeight.ExtraBold, color = BrandNavy, lineHeight = 24.sp, modifier = Modifier.padding(top = 4.dp))
                "h3" -> Text(block.text, fontSize = 16.5.sp, fontWeight = FontWeight.Bold, color = Color(0xFF1E293B), lineHeight = 22.sp, modifier = Modifier.padding(top = 3.dp))
                "h4" -> Text(block.text, fontSize = 15.sp, fontWeight = FontWeight.Bold, color = BrandBlueDark, lineHeight = 21.sp, modifier = Modifier.padding(top = 2.dp))
                "h5" -> Text(block.text, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Color(0xFF334155), lineHeight = 20.sp, modifier = Modifier.padding(top = 2.dp))
                "h6" -> Text(block.text, fontSize = 12.5.sp, fontWeight = FontWeight.Bold, color = BrandSlate, lineHeight = 18.sp, modifier = Modifier.padding(top = 2.dp))
                else -> Text(block.text, fontSize = 13.5.sp, color = Color(0xFF334155), lineHeight = 20.sp)
            }
        }
    }
}
