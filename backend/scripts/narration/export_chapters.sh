#!/bin/sh
# Writes chapters.json (the texts to narrate) from the local database.
docker exec quarn_db psql -U quarn_user -d quarn_db -At -c "
  SELECT json_agg(json_build_object('slug', p.slug, 'order', c.order_index,
         'title_en', c.title_en, 'body_en', c.body_en, 'title_fr', c.title_fr, 'body_fr', c.body_fr,
         'title_ar', c.title_ar, 'body_ar', c.body_ar) ORDER BY p.order_index, c.order_index)
  FROM prophet_story_chapters c JOIN prophets p ON p.id = c.prophet_id" > "$(dirname "$0")/chapters.json"
