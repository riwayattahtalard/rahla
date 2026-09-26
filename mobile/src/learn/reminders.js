// Keeps the "time to review" notification in sync with the review queue.
import { api } from '../api';
import { NotificationService } from '../notificationService';

export async function syncReviewReminder(lang, queue) {
  try {
    const q = queue || (await api.getReviewQueue(1));
    if (!q || q.error) return;
    if (!(await NotificationService.requestPermissions())) return;
    await NotificationService.scheduleReviewReminder(
      { dueCount: q.due_count || 0, nextDueAt: q.next_due_at || null },
      lang,
    );
  } catch (e) {
    // A reminder is a nicety; never let it break the learning flow.
  }
}
