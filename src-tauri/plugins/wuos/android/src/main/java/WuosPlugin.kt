package app.kitnnote.wuos

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.database.Cursor
import android.net.Uri
import android.util.Base64
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

@InvokeArg
class FontArgs {
    lateinit var which: String
}

/**
 * WuOS, our launcher (contract v1, docs/famille.md in WuOS):
 * - look: its theme's colours ("#rrggbbaa") and font names, or found=false
 *   (no WuOS, an older one, or unreadable);
 * - font: one of its two fonts ("text" or "digits") as base64, for a FontFace;
 * - update: asks WuOS to update Kit-nNote (ok=false if WuOS is missing).
 * Read only; nothing leaves the phone.
 */
@TauriPlugin
class WuosPlugin(private val activity: Activity) : Plugin(activity) {

    @Command
    fun look(invoke: Invoke) {
        val out = JSObject()
        try {
            activity.contentResolver.query(LOOK, null, null, null, null)?.use { c ->
                if (c.moveToFirst()) {
                    val colors = JSObject()
                    for (i in 0 until c.columnCount) {
                        val name = c.getColumnName(i)
                        when {
                            name in COLORS && c.getType(i) == Cursor.FIELD_TYPE_INTEGER -> colors.put(name, hex(c.getInt(i)))
                            c.getType(i) == Cursor.FIELD_TYPE_INTEGER -> out.put(name, c.getInt(i))
                            else -> out.put(name, c.getString(i))
                        }
                    }
                    out.put("colors", colors)
                    out.put("found", true)
                }
            }
        } catch (_: Exception) {
            // No WuOS, or it refused: the app keeps its own theme.
        }
        if (!out.has("found")) out.put("found", false)
        invoke.resolve(out)
    }

    @Command
    fun font(invoke: Invoke) {
        val out = JSObject()
        try {
            val which = invoke.parseArgs(FontArgs::class.java).which
            if (which == "text" || which == "digits") {
                activity.contentResolver.openInputStream(Uri.parse("content://app.wuos.look/font/$which"))?.use {
                    out.put("data", Base64.encodeToString(it.readBytes(), Base64.NO_WRAP))
                }
            }
        } catch (_: Exception) {
            // No font: the app's own stays.
        }
        invoke.resolve(out)
    }

    @Command
    fun update(invoke: Invoke) {
        val out = JSObject()
        try {
            activity.startActivity(Intent("app.wuos.action.UPDATE_APP").setPackage("app.wuos").putExtra("package", activity.packageName))
            out.put("ok", true)
        } catch (_: ActivityNotFoundException) {
            out.put("ok", false)
        } catch (_: SecurityException) {
            out.put("ok", false)
        }
        invoke.resolve(out)
    }

    /** ARGB int → CSS "#rrggbbaa". */
    private fun hex(argb: Int): String {
        val a = (argb ushr 24) and 0xFF
        return "#%06x%02x".format(argb and 0xFFFFFF, a)
    }

    private companion object {
        val LOOK: Uri = Uri.parse("content://app.wuos.look/look")
        val COLORS = setOf("bg", "elev1", "elev2", "elev3", "surface", "text", "text2", "muted", "accent", "accent2", "onAccent", "danger", "line", "bg2")
    }
}
