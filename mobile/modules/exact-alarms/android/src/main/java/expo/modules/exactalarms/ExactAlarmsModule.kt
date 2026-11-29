package expo.modules.exactalarms

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Since Android 12, alarms (and so scheduled notifications) are only delivered
// at the exact minute when the user grants "Alarms & reminders"; otherwise
// Android may delay them by many minutes. Prayer reminders need the minute.
class ExactAlarmsModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext)

  override fun definition() = ModuleDefinition {
    Name("ExactAlarms")

    Function("canScheduleExactAlarms") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
        true
      } else {
        (context.getSystemService(Context.ALARM_SERVICE) as AlarmManager).canScheduleExactAlarms()
      }
    }

    // One alarm (replaced at each call) that redraws the home-screen widgets at
    // `atMs` (epoch ms): the next prayer, midnight, or a countdown tick. RTC,
    // not RTC_WAKEUP: it never wakes the phone; if it is asleep the redraw
    // happens as soon as the screen comes back on, which is when it is seen.
    // At the minute when "Alarms & reminders" is granted (the app asks for it
    // for the adhan); otherwise setWindow, which Android may deliver up to 10
    // minutes late. `only`: a widget class name (e.g. "QuranPrayer"), or null for all.
    Function("scheduleWidgetRefresh") { atMs: Double, only: String? ->
      val intent = Intent(context, WidgetRefreshReceiver::class.java)
      if (only != null) intent.putExtra(WidgetRefreshReceiver.EXTRA_ONLY, only)
      val pending = PendingIntent.getBroadcast(
        context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()
      if (exact) {
        alarms.setExact(AlarmManager.RTC, atMs.toLong(), pending)
      } else {
        alarms.setWindow(AlarmManager.RTC, atMs.toLong(), 60_000L, pending)
      }
    }

    // Opens this app's "Alarms & reminders" switch.
    Function("openSettings") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:${context.packageName}"))
          .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
      }
    }
  }
}
