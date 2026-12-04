package app.kitnnote.share

import android.app.Activity
import android.content.ClipData
import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import android.webkit.WebView
import androidx.activity.result.ActivityResult
import androidx.core.content.FileProvider
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import java.io.File
import java.nio.ByteBuffer
import java.nio.charset.CharacterCodingException
import java.nio.charset.Charset
import java.nio.charset.CodingErrorAction

@InvokeArg
class ShareFileArgs {
    lateinit var text: String
    lateinit var fileName: String
}

/**
 * Both directions of sharing:
 * - out: writes the text to a .txt file in the app's cache and opens the
 *   system share sheet with it;
 * - in: a text file opened with Kit-nNote ("Ouvrir avec", "Partager"), or
 *   plain shared text, is read here and kept until the app asks for it
 *   (takeIncoming);
 * - pick: "Ouvrir un fichier" asks Fold-Up for a file when it is installed,
 *   the phone's own file picker otherwise (pickFile).
 * Files are only read, never written.
 */
@TauriPlugin
class SharePlugin(private val activity: Activity) : Plugin(activity) {
    private var incoming: JSObject? = null

    override fun load(webView: WebView) {
        receive(activity.intent)
    }

    override fun onNewIntent(intent: Intent) {
        receive(intent)
    }

    @Command
    fun takeIncoming(invoke: Invoke) {
        val value = incoming ?: JSObject()
        incoming = null
        invoke.resolve(value)
    }

    @Command
    fun pickFile(invoke: Invoke) {
        try {
            val ask = Intent(Intent.ACTION_GET_CONTENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                type = "*/*"
            }
            // Fold-Up: only the files Kit-nNote reads (texts), the recent ones first. Android's own
            // picker keeps */* (it would hide .md, .log… that it doesn't know as text).
            val foldUp = Intent(ask).setPackage(FOLD_UP).setType("text/*")
                .putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("text/*", "application/json", "application/xml"))
            val intent = if (foldUp.resolveActivity(activity.packageManager) != null) foldUp else ask
            startActivityForResult(invoke, intent, "pickFileResult")
        } catch (e: Exception) {
            invoke.reject(e.message ?: "pick failed")
        }
    }

    @ActivityCallback
    fun pickFileResult(invoke: Invoke, result: ActivityResult) {
        val data = result.data
        val uri = data?.data
        if (result.resultCode != Activity.RESULT_OK || uri == null) {
            invoke.resolve(JSObject()) // cancelled: nothing
            return
        }
        invoke.resolve(
            try {
                readFile(uri, data.type)
            } catch (e: Exception) {
                error("Impossible de lire ce fichier.")
            },
        )
    }

    @Command
    fun shareFile(invoke: Invoke) {
        try {
            val args = invoke.parseArgs(ShareFileArgs::class.java)
            // Never trust a name for a path: keep the last segment only.
            val name = args.fileName.substringAfterLast('/').ifBlank { "note.txt" }
            val dir = File(activity.cacheDir, "share")
            dir.deleteRecursively()
            dir.mkdirs()
            val file = File(dir, name)
            file.writeText(args.text, Charsets.UTF_8)

            val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.kitnnote.share", file)
            val send = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_STREAM, uri)
                putExtra(Intent.EXTRA_SUBJECT, name.removeSuffix(".txt"))
                clipData = ClipData.newRawUri(name, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            val chooser = Intent.createChooser(send, null).apply {
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                // Kit-nNote now opens text files: not worth offering itself.
                putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, arrayOf(ComponentName(activity, activity.javaClass)))
            }
            activity.startActivity(chooser)
            invoke.resolve()
        } catch (e: Exception) {
            invoke.reject(e.message ?: "share failed")
        }
    }

    private fun receive(intent: Intent?) {
        if (intent == null || intent.getBooleanExtra(HANDLED, false)) return
        val action = intent.action
        if (action != Intent.ACTION_VIEW && action != Intent.ACTION_SEND) return
        // Read once: a recreated screen must not open it again.
        intent.putExtra(HANDLED, true)
        incoming = try {
            val uri = if (action == Intent.ACTION_VIEW) intent.data else streamOf(intent)
            when {
                uri != null -> readFile(uri, intent.type)
                action == Intent.ACTION_SEND && intent.getStringExtra(Intent.EXTRA_TEXT) != null ->
                    JSObject().apply {
                        put("kind", "text")
                        put("text", intent.getStringExtra(Intent.EXTRA_TEXT))
                        put("subject", intent.getStringExtra(Intent.EXTRA_SUBJECT) ?: "")
                    }
                else -> null
            }
        } catch (e: Exception) {
            error("Impossible de lire ce fichier.")
        }
    }

    @Suppress("DEPRECATION")
    private fun streamOf(intent: Intent): Uri? = intent.getParcelableExtra(Intent.EXTRA_STREAM)

    private fun readFile(uri: Uri, intentType: String?): JSObject {
        val resolver = activity.contentResolver
        var name = uri.lastPathSegment?.substringAfterLast('/') ?: "fichier"
        resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst() && !c.isNull(0)) name = c.getString(0)
        }
        val bytes = resolver.openInputStream(uri)?.use { input ->
            val buffer = ByteArray(MAX_BYTES + 1)
            var total = 0
            while (total < buffer.size) {
                val n = input.read(buffer, total, buffer.size - total)
                if (n < 0) break
                total += n
            }
            buffer.copyOf(total)
        } ?: return error("Impossible de lire ce fichier.")
        if (bytes.size > MAX_BYTES) return error("Ce fichier est trop gros pour être affiché (2 Mo maximum).")
        if (bytes.contains(0)) return error("Ce fichier n'est pas un fichier texte.")
        return JSObject().apply {
            put("kind", "file")
            put("name", name)
            put("mime", resolver.getType(uri) ?: intentType ?: "")
            put("text", decode(bytes))
        }
    }

    /** UTF-8 when it is valid, otherwise the usual Windows encoding. */
    private fun decode(bytes: ByteArray): String = try {
        Charsets.UTF_8.newDecoder()
            .onMalformedInput(CodingErrorAction.REPORT)
            .onUnmappableCharacter(CodingErrorAction.REPORT)
            .decode(ByteBuffer.wrap(bytes))
            .toString()
    } catch (e: CharacterCodingException) {
        String(bytes, Charset.forName("windows-1252"))
    }

    private fun error(message: String) = JSObject().apply {
        put("kind", "error")
        put("message", message)
    }

    companion object {
        private const val HANDLED = "app.kitnnote.share.HANDLED"
        private const val MAX_BYTES = 2 * 1024 * 1024
        private const val FOLD_UP = "app.foldup"
    }
}
