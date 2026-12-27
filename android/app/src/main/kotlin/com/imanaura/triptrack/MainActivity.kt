package com.imanaura.triptrack

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.graphics.Rect
import android.os.Build
import android.os.Bundle
import android.print.PrintAttributes
import android.print.PrintManager
import android.util.AtomicFile
import android.view.View
import android.view.WindowInsets
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileNotFoundException
import java.io.IOException
import kotlin.math.roundToInt

/** The page in www/, and the few things only the phone can do for it: keep the trip, make a PDF, go back. */
class MainActivity : Activity() {
    private lateinit var page: WebView
    private lateinit var trip: AtomicFile

    /** Something is open in the page (a question, the settings, the editing of people): Back closes that first. */
    private var backCloses = false
    private var backCallback: Any? = null

    /** The room of the phone's bars in the page's pixels: top right bottom left. */
    @Volatile
    private var bars = "0 0 0 0"

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        trip = AtomicFile(File(filesDir, "trip.json"))
        page = WebView(this).apply {
            setBackgroundColor(Color.TRANSPARENT) // The window is paper; a PDF is white.
            settings.javaScriptEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            isVerticalScrollBarEnabled = false
            webViewClient = Files()
            addJavascriptInterface(ForPage(), "AndroidPhone")
        }
        val frame = FrameLayout(this).apply {
            addView(page)
            setOnApplyWindowInsetsListener(::fit)
        }
        drawUnderBars()
        setContentView(frame)
        page.loadUrl("$HOME/index.html")
    }

    /** Android 15 and newer always do this. */
    @Suppress("DEPRECATION")
    private fun drawUnderBars() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
        } else {
            window.decorView.systemUiVisibility = window.decorView.systemUiVisibility or
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
                View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        }
    }

    /** The page ends where the keyboard begins. Of the bars it is told, and it draws under them. */
    @Suppress("DEPRECATION")
    private fun fit(view: View, insets: WindowInsets): WindowInsets {
        val keyboard: Int
        val clear: Rect
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            keyboard = insets.getInsets(WindowInsets.Type.ime()).bottom
            val sides = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
            clear = Rect(sides.left, sides.top, sides.right, sides.bottom)
        } else {
            clear = insets.run {
                Rect(systemWindowInsetLeft, systemWindowInsetTop, systemWindowInsetRight, systemWindowInsetBottom)
            }
            // There a keyboard is only a bar too high to be one.
            keyboard = clear.bottom.takeIf { it > KEYBOARD * resources.displayMetrics.density } ?: 0
        }
        view.setPadding(0, 0, 0, keyboard)
        if (keyboard > 0) clear.bottom = 0
        val pixels = resources.displayMetrics.density
        bars = listOf(clear.top, clear.right, clear.bottom, clear.left).joinToString(" ") { "${(it / pixels).roundToInt()}" }
        page.evaluateJavascript("window.phoneBars && phoneBars(${bars.replace(' ', ',')})", null)
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) WindowInsets.CONSUMED else insets.consumeSystemWindowInsets()
    }

    override fun onDestroy() {
        page.destroy()
        super.onDestroy()
    }

    private fun setBackCloses(yes: Boolean) {
        backCloses = yes
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
        (backCallback as OnBackInvokedCallback?)?.let(onBackInvokedDispatcher::unregisterOnBackInvokedCallback)
        backCallback = if (yes) {
            OnBackInvokedCallback(::closeInPage).also {
                onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, it)
            }
        } else {
            null
        }
    }

    private fun closeInPage() = page.evaluateJavascript("phoneBack()", null)

    /** Only for Android 12 and older. Newer ones come by [backCallback]. */
    @Deprecated("Deprecated in Java")
    @Suppress("DEPRECATION")
    @SuppressLint("GestureBackNavigation")
    override fun onBackPressed() {
        if (backCloses) closeInPage() else super.onBackPressed()
    }

    private fun makePdf() {
        val name = getString(R.string.report_name)
        val printing = getSystemService(PrintManager::class.java)
        if (printing == null) {
            Toast.makeText(this, R.string.no_printing, Toast.LENGTH_LONG).show()
            return
        }
        val a4 = PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build()
        printing.print(name, page.createPrintDocumentAdapter(name), a4)
    }

    /** What phone.js calls. These come on a thread of their own. */
    private inner class ForPage {
        @JavascriptInterface
        fun load(): String? = try {
            trip.readFully().decodeToString()
        } catch (_: FileNotFoundException) {
            null
        }

        /** The old file stays until the new one is whole, so a trip is never half written. */
        @JavascriptInterface
        fun save(text: String) {
            val file = trip.startWrite()
            try {
                file.write(text.encodeToByteArray())
                trip.finishWrite(file)
            } catch (problem: IOException) {
                trip.failWrite(file)
                throw problem
            }
        }

        @JavascriptInterface
        fun bars() = bars

        @JavascriptInterface
        fun pdf() = runOnUiThread(::makePdf)

        @JavascriptInterface
        fun backCloses(yes: Boolean) = runOnUiThread { setBackCloses(yes) }
    }

    /** Every file of the page comes out of the app itself. Links go to the browser. */
    private inner class Files : WebViewClient() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
            val name = request.url.toString().substringAfter("$HOME/", "")
            val type = TYPES[name.substringAfterLast('.')]
            return try {
                WebResourceResponse(type, "utf-8", assets.open(name))
            } catch (_: IOException) {
                WebResourceResponse("text/plain", "utf-8", 404, "Not found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
            }
        }

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (request.url.scheme != "https") return true
            try {
                startActivity(Intent(Intent.ACTION_VIEW, request.url).addCategory(Intent.CATEGORY_BROWSABLE))
            } catch (_: ActivityNotFoundException) {
                Toast.makeText(this@MainActivity, R.string.no_browser, Toast.LENGTH_LONG).show()
            }
            return true
        }
    }

    private companion object {
        /** An address that exists only inside the app (".invalid" is promised never to be a real one). */
        const val HOME = "https://triptrack.invalid"

        /** Higher than any navigation bar, lower than any keyboard, in dp. */
        const val KEYBOARD = 120
        val TYPES = mapOf(
            "html" to "text/html",
            "js" to "text/javascript",
            "css" to "text/css",
            "svg" to "image/svg+xml",
            "woff2" to "font/woff2",
        )
    }
}
