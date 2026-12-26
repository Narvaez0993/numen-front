package app.deshka.notices

import android.content.ComponentName
import android.content.Context
import android.os.SystemClock
import android.provider.Settings

/**
 * Knows when the reader was not there.
 *
 * Some phones close the app and do not let the system bring the reader back,
 * and nothing says so. While the reader lives it leaves the time here every few
 * minutes; the first time a new process looks, the distance from that time to
 * now is how long nobody was reading. Only a long stretch is kept, for the app
 * to tell the person. Nothing about any notification is written here.
 */
internal object ReaderHealth {
  private const val PREFS = "deshka.notices"
  private const val LAST_ALIVE = "lastAlive"
  private const val GAP_MS = "gapMs"
  private const val GAP_ENDED_AT = "gapEndedAt"

  /** How often, at most, the time is written while the reader lives. */
  private const val WRITE_EVERY = 3 * 60_000L

  /** Shorter than this is the system restarting the reader, not the phone closing it. */
  private const val LONG_GAP = 30 * 60_000L

  private var measured = false
  private var lastWrite = 0L

  /** Whether the person turned on notification access for this app. */
  fun allowed(context: Context): Boolean {
    val enabled = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners")
      ?: return false
    val mine = ComponentName(context, BankNoticeListenerService::class.java)
    return enabled.split(":").any { ComponentName.unflattenFromString(it) == mine }
  }

  /** Once per process: how long the reader was gone before this process started. */
  @Synchronized
  fun measure(context: Context) {
    if (measured) return
    measured = true
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val last = prefs.getLong(LAST_ALIVE, 0L)
    if (last <= 0L) return
    if (!allowed(context)) {
      // Without access nobody expected it to read: that time is not a gap.
      prefs.edit().remove(LAST_ALIVE).apply()
      return
    }
    val now = System.currentTimeMillis()
    // A phone that was off lost nothing: count only since it started.
    val bootedAt = now - SystemClock.elapsedRealtime()
    val gap = now - maxOf(last, bootedAt)
    if (gap < LONG_GAP) return
    prefs.edit().putLong(GAP_MS, gap).putLong(GAP_ENDED_AT, now).apply()
  }

  /** The reader is connected right now. Cheap to call on every notification. */
  @Synchronized
  fun alive(context: Context) {
    measure(context)
    val now = System.currentTimeMillis()
    if (now >= lastWrite && now - lastWrite < WRITE_EVERY) return
    lastWrite = now
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      .edit().putLong(LAST_ALIVE, now).apply()
  }

  /** Access is off: from here on, time without reading is not a gap. */
  @Synchronized
  fun forget(context: Context) {
    lastWrite = 0L
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    if (prefs.contains(LAST_ALIVE)) prefs.edit().remove(LAST_ALIVE).apply()
  }

  /** The last long stretch without the reader: how long it was and when it ended. */
  @Synchronized
  fun lastGap(context: Context): Map<String, Double>? {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val endedAt = prefs.getLong(GAP_ENDED_AT, 0L)
    if (endedAt <= 0L) return null
    return mapOf(
      "ms" to prefs.getLong(GAP_MS, 0L).toDouble(),
      "endedAt" to endedAt.toDouble(),
    )
  }
}
