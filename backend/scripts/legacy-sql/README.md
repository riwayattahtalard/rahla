# One-off SQL scripts (history)

Scripts that were run by hand on the development database before versioned
migrations existed (seeds, data fixes, early schema phases). They are kept for
reference only.

**Never run them on a live database**: several are not idempotent (the
alphabet seeds insert duplicates, `migrate_quran.sql` rewrites juz numbers…).
The schema they created is now `backend/migrations/0000_baseline.sql`, and
every change goes through a new numbered migration (see ARCHITECTURE.md).
