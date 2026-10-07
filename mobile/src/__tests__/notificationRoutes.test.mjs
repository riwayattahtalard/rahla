// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeForNotification } from '../notificationRoutes.js';

test('prayer reminders open the prayer times, Al-Kahf opens the surah', () => {
  for (const type of ['prayer', 'before', 'jumuah']) {
    assert.deepEqual(routeForNotification({ type }), ['Tabs', { screen: 'Prayer' }]);
  }
  const [name, params] = routeForNotification({ type: 'kahf' });
  assert.equal(name, 'Tabs');
  assert.equal(params.params.params.n, 18);
});

test('azkar reminders open their list, with its title', () => {
  assert.deepEqual(routeForNotification({ type: 'azkar', id: 'evening', title: 'Evening' }), ['DhikrReader', { id: 'evening', title: 'Evening' }]);
  assert.deepEqual(routeForNotification({ type: 'azkar' }), ['Azkar']);
});

test('unknown or missing data opens nothing', () => {
  assert.equal(routeForNotification(null), null);
  assert.equal(routeForNotification({ type: 'something-new' }), null);
});
