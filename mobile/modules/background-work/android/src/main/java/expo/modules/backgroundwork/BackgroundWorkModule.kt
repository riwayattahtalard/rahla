package expo.modules.backgroundwork

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class BackgroundWorkModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext)

  // Brand screens move between versions: fall back to the app's own settings.
  private fun open(vararg intents: Intent) {
    val appSettings = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
    for (intent in listOf(*intents, appSettings)) {
      try {
        context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        return
      } catch (_: Exception) {
        // not on this phone: try the next one
      }
    }
  }

  override fun definition() = ModuleDefinition {
    Name("BackgroundWork")

    // Moments (ms since 1970) when a widget's content changes.
    Function("scheduleWidgetRefresh") { times: List<Double> ->
      WidgetRefresh.save(context, times.map { it.toLong() })
    }

    Function("getInfo") {
      val power = context.getSystemService(Context.POWER_SERVICE) as PowerManager
      mapOf(
        "manufacturer" to Build.MANUFACTURER,
        "batteryUnrestricted" to power.isIgnoringBatteryOptimizations(context.packageName)
      )
    }

    // Xiaomi's "Autostart" list.
    Function("openAutostartSettings") {
      open(
        Intent().setComponent(
          ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity")
        )
      )
    }

    // The app's battery setting: Xiaomi has its own screen, others have it in the app's settings.
    Function("openBatterySettings") {
      val xiaomi = Intent().setComponent(
        ComponentName("com.miui.powerkeeper", "com.miui.powerkeeper.ui.HiddenAppsConfigActivity")
      )
        .putExtra("package_name", context.packageName)
        .putExtra("package_label", context.applicationInfo.loadLabel(context.packageManager).toString())
      open(xiaomi)
    }
  }
}
