package ink.chaizi.practice

import android.app.*
import android.content.*
import android.content.res.Configuration
import android.graphics.Color
import android.os.*
import android.security.keystore.*
import android.util.Base64
import android.view.*
import android.webkit.*
import android.widget.*
import java.io.*
import java.net.URL
import java.security.KeyStore
import java.util.concurrent.Executors
import javax.crypto.*
import javax.crypto.spec.GCMParameterSpec
import javax.net.ssl.HttpsURLConnection
import org.json.*

class Main : Activity() {
    private lateinit var web: WebView
    private val pool = Executors.newSingleThreadExecutor()
    private val db by lazy {
        openOrCreateDatabase("learning.db", MODE_PRIVATE, null).apply {
            execSQL(
                "CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, chunk TEXT NOT NULL)"
            )
        }
    }
    private val prefs by lazy { getSharedPreferences("private", MODE_PRIVATE) }
    private var share = ""
    private var ready = false
    private val base = "https://appassets.androidplatform.net/"
    private var themeMode = "auto"

    private fun call(name: String, vararg s: String) {
        val args =
            s.joinToString(",") {
                JSONObject.quote(it).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
            }
        runOnUiThread {
            if (!isDestroyed) web.evaluateJavascript("window.$name && window.$name($args)", null)
        }
    }

    private fun night() =
        resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK ==
            Configuration.UI_MODE_NIGHT_YES

    private fun bars() {
        val dark = themeMode == "dark" || themeMode == "auto" && night()
        val color = Color.parseColor(if (dark) "#191A19" else "#F7F7F4")
        window.decorView.setBackgroundColor(color)
        window.statusBarColor = color
        window.navigationBarColor = color
        window.decorView.systemUiVisibility =
            if (dark) 0
            else View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        call("systemTheme", if (night()) "dark" else "light")
    }

    override fun onConfigurationChanged(c: Configuration) {
        super.onConfigurationChanged(c)
        bars()
    }

    private fun receive(i: Intent?) {
        val key =
            when (i?.action) {
                Intent.ACTION_SEND -> Intent.EXTRA_TEXT
                Intent.ACTION_PROCESS_TEXT -> Intent.EXTRA_PROCESS_TEXT
                else -> return
            }
        share = i?.getCharSequenceExtra(key)?.take(30000)?.toString().orEmpty()
        if (ready && share.isNotBlank()) {
            call("shared", share)
            share = ""
        }
    }

    override fun onNewIntent(i: Intent) {
        super.onNewIntent(i)
        receive(i)
    }

    override fun onCreate(saved: Bundle?) {
        super.onCreate(saved)
        web = WebView(this)
        if (saved == null) receive(intent)
        val frame = FrameLayout(this)
        frame.addView(web)
        if (Build.VERSION.SDK_INT >= 35)
            frame.setOnApplyWindowInsetsListener { v, ins ->
                val x =
                    ins.getInsets(
                        WindowInsets.Type.systemBars() or
                            WindowInsets.Type.displayCutout() or
                            WindowInsets.Type.ime()
                    )
                v.setPadding(x.left, x.top, x.right, x.bottom)
                WindowInsets.CONSUMED
            }
        setContentView(frame)
        bars()
        web.settings.apply {
            javaScriptEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            if (Build.VERSION.SDK_INT >= 29) forceDark = WebSettings.FORCE_DARK_OFF
        }
        web.webViewClient =
            object : WebViewClient() {
                override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest) = true

                override fun shouldInterceptRequest(
                    v: WebView,
                    r: WebResourceRequest,
                ): WebResourceResponse {
                    val url = r.url.toString()
                    val path = url.removePrefix(base)
                    if (
                        url.startsWith(base) &&
                            Regex("[a-zA-Z0-9_/.-]+").matches(path) &&
                            !path.contains("..")
                    ) {
                        val type =
                            when (path.substringAfterLast('.')) {
                                "html" -> "text/html"
                                "js" -> "application/javascript"
                                "css" -> "text/css"
                                "json" -> "application/json"
                                else -> "text/plain"
                            }
                        try {
                            return WebResourceResponse(type, "UTF-8", assets.open(path))
                        } catch (_: IOException) {}
                    }
                    return WebResourceResponse(
                        "text/plain",
                        "UTF-8",
                        404,
                        "Missing",
                        emptyMap(),
                        ByteArrayInputStream(byteArrayOf()),
                    )
                }

                override fun onPageFinished(v: WebView, url: String) {
                    ready = true
                    bars()
                    if (share.isNotEmpty()) {
                        call("shared", share)
                        share = ""
                    }
                }
            }
        web.addJavascriptInterface(Bridge(), "Phone")
        web.loadUrl(base + "index.html")
    }

    override fun onBackPressed() {
        web.evaluateJavascript("window.goBack ? goBack() : false") {
            if (it != "true") moveTaskToBack(true)
        }
    }

    override fun onDestroy() {
        pool.shutdownNow()
        web.destroy()
        super.onDestroy()
    }

    private fun secret(): SecretKey {
        val a = "chaizi-key"
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(a, null) as? SecretKey)?.let {
            return it
        }
        return KeyGenerator.getInstance("AES", "AndroidKeyStore")
            .apply {
                init(
                    KeyGenParameterSpec.Builder(
                            a,
                            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
                        )
                        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                        .build()
                )
            }
            .generateKey()
    }

    private fun key(): String {
        val bytes = Base64.decode(prefs.getString("k", ""), Base64.NO_WRAP)
        return String(
            Cipher.getInstance("AES/GCM/NoPadding").run {
                init(Cipher.DECRYPT_MODE, secret(), GCMParameterSpec(128, bytes, 0, 12))
                doFinal(bytes, 12, bytes.size - 12)
            },
            Charsets.UTF_8,
        )
    }

    inner class Bridge {
        @JavascriptInterface
        fun theme(mode: String) {
            runOnUiThread {
                themeMode = mode
                bars()
            }
        }

        @JavascriptInterface fun hasKey() = prefs.contains("k")

        @JavascriptInterface
        fun setKey(k: String): Boolean {
            if (k.isBlank()) return prefs.edit().remove("k").commit()
            if (!k.matches(Regex("[A-Za-z0-9_.-]{12,256}"))) return false
            return try {
                val c = Cipher.getInstance("AES/GCM/NoPadding")
                c.init(Cipher.ENCRYPT_MODE, secret())
                val all = c.iv + c.doFinal(k.toByteArray())
                prefs.edit().putString("k", Base64.encodeToString(all, Base64.NO_WRAP)).commit()
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun read(): String =
            db.rawQuery("SELECT chunk FROM state ORDER BY id", null).use {
                buildString { while (it.moveToNext()) append(it.getString(0)) }
            }

        @JavascriptInterface
        fun save(json: String): Boolean =
            try {
                db.beginTransaction()
                try {
                    db.delete("state", null, null)
                    json.chunked(90000).forEachIndexed { i, x ->
                        db.execSQL("INSERT INTO state VALUES(?,?)", arrayOf(i, x))
                    }
                    db.setTransactionSuccessful()
                } finally {
                    db.endTransaction()
                }
                true
            } catch (_: Exception) {
                false
            }

        @JavascriptInterface
        fun file(export: Boolean) {
            runOnUiThread {
                val i =
                    Intent(
                        if (export) Intent.ACTION_CREATE_DOCUMENT else Intent.ACTION_OPEN_DOCUMENT
                    )
                i.addCategory(Intent.CATEGORY_OPENABLE)
                i.type = if (export) "application/json" else "*/*"
                if (export) i.putExtra(Intent.EXTRA_TITLE, "ChaiZi-backup.json")
                try {
                    startActivityForResult(i, if (export) 1 else 2)
                } catch (_: Exception) {
                    call("notice", "无法打开系统文件选择器")
                }
            }
        }

        @JavascriptInterface
        fun ask(id: String, model: String, task: String) {
            if (task.length > 18000 || model !in listOf("deepseek-flash", "deepseek-v4-pro")) {
                call("aiResult", id, "", "请求内容不符合要求")
                return
            }
            pool.execute {
                try {
                    val system =
                        "你是86版五笔教练。只根据给出的本地码表、练习统计与错码解释，不能更改标准编码，不凭空推断字根。区分简码、全码、手误和遗忘。不确定时明确说明。用简体中文纯文本简短回答，不用Markdown。"
                    val msg =
                        JSONArray()
                            .put(JSONObject().put("role", "system").put("content", system))
                            .put(JSONObject().put("role", "user").put("content", task))
                    val body =
                        JSONObject()
                            .put("model", model)
                            .put("messages", msg)
                            .put("thinking", JSONObject().put("type", "disabled"))
                            .put("max_tokens", 750)
                            .toString()
                    val conn =
                        URL("https://api.deepseek.com/chat/completions").openConnection()
                            as HttpsURLConnection
                    try {
                        conn.instanceFollowRedirects = false
                        conn.requestMethod = "POST"
                        conn.connectTimeout = 15000
                        conn.readTimeout = 60000
                        conn.doOutput = true
                        conn.setRequestProperty("Authorization", "Bearer " + key())
                        conn.setRequestProperty("Content-Type", "application/json")
                        conn.outputStream.use { it.write(body.toByteArray()) }
                        val status = conn.responseCode
                        if (status != 200) {
                            val why =
                                when (status) {
                                    401 -> "请检查密钥"
                                    402 -> "账户余额不足"
                                    429 -> "调用频繁，请稍后重试"
                                    else -> "暂时无法生成，请重试"
                                }
                            call("aiResult", id, "", "DeepSeek · $status · $why")
                        } else {
                            val s = conn.inputStream.bufferedReader().use { it.readText() }
                            val answer =
                                JSONObject(s)
                                    .getJSONArray("choices")
                                    .getJSONObject(0)
                                    .getJSONObject("message")
                                    .getString("content")
                            call("aiResult", id, answer.trim(), "")
                        }
                    } finally {
                        conn.disconnect()
                    }
                } catch (_: Exception) {
                    call("aiResult", id, "", "连接失败，请检查网络和密钥后重试。练习进度已保留。")
                }
            }
        }
    }

    override fun onActivityResult(request: Int, result: Int, data: Intent?) {
        super.onActivityResult(request, result, data)
        if (result != RESULT_OK) return
        val uri = data?.data ?: return
        if (uri.scheme != "content") return
        pool.execute {
            try {
                if (request == 1) {
                    val value = Bridge().read()
                    require(value.isNotBlank())
                    requireNotNull(contentResolver.openOutputStream(uri, "wt")).use {
                        it.write(value.toByteArray())
                    }
                    call("notice", "已导出学习记录，不含密钥")
                } else if (request == 2) {
                    val value =
                        requireNotNull(contentResolver.openInputStream(uri)).bufferedReader().use {
                            r ->
                            buildString {
                                val x = CharArray(8192)
                                while (true) {
                                    val n = r.read(x)
                                    if (n < 0) break
                                    append(x, 0, n)
                                    require(length <= 16000000)
                                }
                            }
                        }
                    call("restoreData", value)
                }
            } catch (_: Exception) {
                call("notice", "文件读写失败，请检查文件和存储空间")
            }
        }
    }
}
