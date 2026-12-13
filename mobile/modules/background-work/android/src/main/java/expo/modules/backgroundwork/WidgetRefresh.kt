package expo.modules.backgroundwork

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build

// Android redraws widgets every 30 minutes at best, often later: the next
// prayer changed late and the day's verse too. The app hands over the moments
// when a widget's content changes; one alarm is set for the nearest, and each
// alarm sets the following one. The moments are kept so that a restart of the
// phone doesn't lose them.
object WidgetRefresh {
  const val ACTION = "app.rahla.REFRESH_WIDGETS"
  private const val PREFS = "app.rahla.widget_refresh"
  private const val KEY = "times"
  private const val WINDOW_MS = 10 * 60 * 1000L

  private fun widgets(context: Context): Map<ComponentName, IntArray> {
    val manager = AppWidgetManager.getInstance(context) ?: return emptyMap()
    return manager.installedProviders
      .map { it.provider }
      .filter { it.packageName == context.packageName }
      .associateWith { manager.getAppWidgetIds(it) }
      .filterValues { it.isNotEmpty() }
  }

  fun save(context: Context, times: List<Long>) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
      .putString(KEY, times.sorted().joinToString(",")).apply()
    scheduleNext(context)
  }

  fun scheduleNext(context: Context) {
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val intent = PendingIntent.getBroadcast(
      context, 0,
      Intent(context, WidgetRefreshReceiver::class.java).setAction(ACTION),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    alarms.cancel(intent)
    val now = System.currentTimeMillis()
    val next = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "").orEmpty()
      .split(",").mapNotNull { it.toLongOrNull() }.filter { it > now }.minOrNull() ?: return
    if (widgets(context).isEmpty()) return
    // RTC, not RTC_WAKEUP: nobody sees a widget while the phone sleeps; the
    // alarm is delivered when it wakes up.
    val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()
    if (exact) alarms.setExact(AlarmManager.RTC, next, intent)
    else alarms.setWindow(AlarmManager.RTC, next, WINDOW_MS, intent)
  }

  /** Same broadcast as Android's periodic update: the widget library redraws. */
  fun redraw(context: Context) {
    for ((provider, ids) in widgets(context)) {
      context.sendBroadcast(
        Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
          .setComponent(provider)
          .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
      )
    }
  }
}

class WidgetRefreshReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    WidgetRefresh.redraw(context)
    WidgetRefresh.scheduleNext(context)
  }
}
