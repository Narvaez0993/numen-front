package app.deshka.notices

import android.content.ComponentName
import android.content.Intent
import android.provider.Settings
import android.content.pm.PackageManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DeshkaNoticesModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("DeshkaNotices")

    /** Whether the person turned on notification access for this app. */
    Function("hasAccess") {
      val enabled = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners")
        ?: return@Function false
      val mine = ComponentName(context, BankNoticeListenerService::class.java)
      enabled.split(":").any { ComponentName.unflattenFromString(it) == mine }
    }

    /** Opens the system screen where that access is given; only the person can give it. */
    Function("openAccessSettings") {
      val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    Function("pending") {
      reconnect()
      val list = NoticeStore.all(context)
      (0 until list.length()).map { index ->
        val item = list.getJSONObject(index)
        mapOf(
          "key" to item.getString("key"),
          "packageName" to item.getString("packageName"),
          "appName" to item.optString("appName"),
          "title" to item.getString("title"),
          "text" to item.getString("text"),
          "postedAt" to item.getLong("postedAt").toDouble(),
        )
      }
    }

    Function("acknowledge") { keys: List<String> ->
      NoticeStore.remove(context, keys.toSet())
    }
  }

  /**
   * After an update, or when the phone kills the service, the reader can stay
   * allowed but disconnected, and the system does not reconnect it by itself.
   * Switching the service off and on makes the system connect it again.
   */
  private fun reconnect() {
    if (BankNoticeListenerService.connected) return
    val context = appContext.reactContext ?: return
    val allowed = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners")
    if (allowed?.contains(context.packageName) != true) return
    try {
      val service = ComponentName(context, BankNoticeListenerService::class.java)
      val packages = context.packageManager
      packages.setComponentEnabledSetting(
        service, PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP
      )
      packages.setComponentEnabledSetting(
        service, PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP
      )
    } catch (_: Exception) {
    }
  }
}
