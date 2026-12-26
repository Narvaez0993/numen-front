package app.deshka.notices

import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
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
      val allowed = ReaderHealth.allowed(context)
      if (allowed) ReaderHealth.measure(context) else ReaderHealth.forget(context)
      allowed
    }

    /** Opens the system screen where that access is given; only the person can give it. */
    Function("openAccessSettings") {
      val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    /** Who made the phone, as the system says it: some makers close apps in the background. */
    Function("manufacturer") {
      Build.MANUFACTURER.orEmpty()
    }

    /**
     * Opens the maker's screen where an app is allowed to start by itself. The
     * app cannot read that setting, only take the person there. `false` when
     * the phone has no such screen and the app's own details page was opened.
     */
    Function("openAutostartSettings") {
      val opened = AUTOSTART_SCREENS.any { (owner, screen) ->
        launch(Intent().setComponent(ComponentName(owner, screen)))
      }
      if (!opened) {
        launch(
          Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.fromParts("package", context.packageName, null)
          )
        )
      }
      opened
    }

    /** The last long stretch the reader was gone while allowed, or `null`. */
    Function("lastGap") {
      if (ReaderHealth.allowed(context)) ReaderHealth.measure(context)
      ReaderHealth.lastGap(context)
    }

    Function("pending") {
      reconnect()
      // What arrived while the reader was gone may still be on the shade.
      BankNoticeListenerService.sweep()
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

  private fun launch(intent: Intent): Boolean = try {
    context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    true
  } catch (_: Exception) {
    false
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

  private companion object {
    /** Package and screen of each maker's «autostart» list, tried in order. */
    val AUTOSTART_SCREENS = listOf(
      // Xiaomi, Redmi, POCO
      "com.miui.securitycenter" to "com.miui.permcenter.autostart.AutoStartManagementActivity",
      // Huawei
      "com.huawei.systemmanager" to "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity",
      "com.huawei.systemmanager" to "com.huawei.systemmanager.appcontrol.activity.StartupAppControlActivity",
      "com.huawei.systemmanager" to "com.huawei.systemmanager.optimize.process.ProtectActivity",
      // Honor
      "com.hihonor.systemmanager" to "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity",
      // Oppo, Realme (ColorOS)
      "com.coloros.safecenter" to "com.coloros.safecenter.permission.startup.StartupAppListActivity",
      "com.coloros.safecenter" to "com.coloros.safecenter.startupapp.StartupAppListActivity",
      "com.oplus.safecenter" to "com.oplus.safecenter.permission.startup.StartupAppListActivity",
      "com.oppo.safe" to "com.oppo.safe.permission.startup.StartupAppListActivity",
      // OnePlus
      "com.oneplus.security" to "com.oneplus.security.chainlaunch.view.ChainLaunchAppListActivity",
      // Vivo, iQOO
      "com.vivo.permissionmanager" to "com.vivo.permissionmanager.activity.BgStartUpManagerActivity",
      "com.iqoo.secure" to "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager",
      "com.iqoo.secure" to "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity",
    )
  }
}
