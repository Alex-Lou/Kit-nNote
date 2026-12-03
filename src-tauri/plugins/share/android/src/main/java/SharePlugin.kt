package app.kitnnote.share

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import androidx.core.content.FileProvider
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.Plugin
import java.io.File

@InvokeArg
class ShareFileArgs {
    lateinit var text: String
    lateinit var fileName: String
}

/**
 * Writes the text to a .txt file in the app's cache, then opens the system
 * share sheet with that file (the user picks the app). The previous shared
 * file is removed first: the folder never holds more than one.
 */
@TauriPlugin
class SharePlugin(private val activity: Activity) : Plugin(activity) {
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
            }
            activity.startActivity(chooser)
            invoke.resolve()
        } catch (e: Exception) {
            invoke.reject(e.message ?: "share failed")
        }
    }
}
