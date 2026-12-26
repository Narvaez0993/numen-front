package app.deshka.notices

import android.app.Notification
import android.content.pm.ApplicationInfo
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import java.text.Normalizer

/**
 * Keeps what reads like a payment and nothing else.
 *
 * The phone hands this service every notification. One is written down only
 * when it carries an amount of money next to a word a bank uses for money
 * moving («compraste», «pagaste», «transferiste»…), and it does not come from a
 * conversation between people. Everything else, which is almost everything, is
 * dropped here and never stored or sent anywhere.
 *
 * It does not need to know the bank: any bank's app, and any company's text
 * message, is read by its wording. The app decides later what it really says.
 */
class BankNoticeListenerService : NotificationListenerService() {
  override fun onListenerConnected() {
    connected = true
    instance = this
    ReaderHealth.alive(applicationContext)
    sweepActive()
  }

  override fun onListenerDisconnected() {
    connected = false
    instance = null
  }

  override fun onDestroy() {
    connected = false
    instance = null
    super.onDestroy()
  }

  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    ReaderHealth.alive(applicationContext)
    keep(sbn ?: return)
  }

  override fun onNotificationRemoved(sbn: StatusBarNotification?) {
    ReaderHealth.alive(applicationContext)
  }

  /**
   * Reads what is still on the notification shade, with the same rule as a new
   * notification: a bank notice that arrived while the reader was gone is
   * still caught, as long as the person has not cleared it.
   */
  private fun sweepActive() {
    val active: Array<StatusBarNotification>? = try {
      activeNotifications
    } catch (_: Exception) {
      null
    }
    if (active == null) return
    ReaderHealth.alive(applicationContext)
    for (one in active) {
      try {
        keep(one)
      } catch (_: Exception) {
      }
    }
  }

  /** The one rule for what is written down; everything else is dropped here. */
  private fun keep(posted: StatusBarNotification) {
    val from = posted.packageName
    if (from == packageName) return
    val isMessages = MESSAGE_APPS.contains(from)
    if (!isMessages && CHAT_APPS.contains(from)) return
    // The summary of a group repeats what its children already said.
    if (posted.notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return

    val extras = posted.notification.extras ?: return
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
    val text = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT)
      ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty()
    if (text.isBlank() || text.length > 600) return
    if (!AMOUNT.containsMatchIn(text)) return

    val flat = Normalizer.normalize("$title $text", Normalizer.Form.NFD)
      .replace(Regex("\\p{Mn}+"), "")
      .lowercase()
    if (!MONEY_WORD.containsMatchIn(flat)) return

    val app = try {
      packageManager.getApplicationInfo(from, 0)
    } catch (_: Exception) {
      null
    }
    if (!isMessages && app?.category == ApplicationInfo.CATEGORY_SOCIAL) return
    // A text message from a person comes from a name or a full phone number;
    // a company's comes from a short number, or says which bank it is.
    if (isMessages && !SHORT_CODE.matches(title.trim()) && BANK_NAMES.none { it.containsMatchIn(flat) }) return

    val appName = app?.let { packageManager.getApplicationLabel(it).toString() }.orEmpty()
    NoticeStore.add(applicationContext, posted.key, from, appName, title, text, posted.postTime)
  }

  companion object {
    /** Whether the system is handing notifications to this service right now. */
    @Volatile
    var connected = false

    @Volatile
    private var instance: BankNoticeListenerService? = null

    /** Looks again at what is on the shade, if the reader is connected. */
    fun sweep() {
      instance?.sweepActive()
    }

    // With its sign, or bare with its thousands grouped («54,000.00»).
    private val AMOUNT = Regex("\\$\\s?\\d|(?<![\\d.,*])\\d{1,3}([.,]\\d{3})+")
    private val SHORT_CODE = Regex("\\+?\\d{3,6}")

    private val MONEY_WORD = Regex(
      "\\b(compraste|compra|pagaste|pago|transferiste|transferencia|enviaste|retiraste|retiro|sacaste)\\b"
    )

    private val MESSAGE_APPS = setOf(
      "com.google.android.apps.messaging",
      "com.samsung.android.messaging",
      "com.android.mms",
      "com.android.messaging",
      "com.miui.mms",
      "com.huawei.message",
      "com.oneplus.mms",
      "com.motorola.messaging",
    )

    private val CHAT_APPS = setOf(
      "com.whatsapp",
      "com.whatsapp.w4b",
      "org.telegram.messenger",
      "org.thoughtcrime.securesms",
      "com.facebook.orca",
      "com.facebook.katana",
      "com.instagram.android",
      "com.discord",
      "com.Slack",
      "com.google.android.gm",
      "com.microsoft.office.outlook",
      "com.microsoft.teams",
      "com.twitter.android",
      "com.zhiliaoapp.musically",
    )

    private val BANK_NAMES = listOf(
      Regex("\\bbancolombia\\b"),
      Regex("\\bnequi\\b"),
      Regex("\\bdaviplata\\b"),
      Regex("\\bdavivienda\\b"),
      Regex("\\bbbva\\b"),
      Regex("\\bbanco\\b"),
      Regex("\\bnu (colombia|financiera)\\b"),
    )
  }
}
