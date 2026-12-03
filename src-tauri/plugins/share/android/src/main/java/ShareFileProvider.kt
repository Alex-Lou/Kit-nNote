package app.kitnnote.share

import androidx.core.content.FileProvider

/** Our own class, so it does not clash with the app's FileProvider. */
class ShareFileProvider : FileProvider()
