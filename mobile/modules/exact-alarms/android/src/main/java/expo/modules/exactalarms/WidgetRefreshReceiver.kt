package expo.modules.exactalarms

import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent

// Fired by the alarm set in scheduleWidgetRefresh: asks this app's home-screen
// widgets to redraw (the same APPWIDGET_UPDATE Android sends on its own every
// 30 minutes at best, often much later). EXTRA_ONLY limits it to one widget
// class, e.g. the prayer widget between two prayers.
class WidgetRefreshReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val manager = AppWidgetManager.getInstance(context)
    val placed = manager.getInstalledProvidersForPackage(context.packageName, null)
      .map { it.provider }
      .filter { manager.getAppWidgetIds(ComponentName(context, it.className)).isNotEmpty() }
    // The widget asked for isn't on the home screen: redraw the others, so the
    // chain of refreshes (each redraw sets the next alarm) never stops.
    val only = intent.getStringExtra(EXTRA_ONLY)?.takeIf { name -> placed.any { it.className.endsWith(".$name") } }
    for (component in placed) {
      if (only != null && !component.className.endsWith(".$only")) continue
      val ids = manager.getAppWidgetIds(ComponentName(context, component.className))
      context.sendBroadcast(
        Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
          .setComponent(component)
          .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
      )
    }
  }

  companion object {
    const val EXTRA_ONLY = "only"
  }
}
