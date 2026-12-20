import test from 'node:test';
import assert from 'node:assert/strict';
import { getCampaignState, resolveEnding } from './campaign-schedule.js';
import { createDailyVisitors } from './visitor-catalog.js';
import { salePrice } from './market.js';

function visits(day, changes = {}) {
  const story = { garlic: 0, seedGift: false, furnace: 'none', ...changes };
  return createDailyVisitors({day, story, popularity: 12, random: () => 0.4});
}

test('garlic collection reserves only the unpaid portion of 450', () => {
  assert.ok(visits(10).some(g => g.eventType === 'garlic-gift'));
  const progress = {seedGift: true, garlic: 3};
  for (const day of [13, 16, 19, 22]) {
    const guest = visits(day, progress).find(g => g.eventType === 'garlic-order');
    assert.equal(guest.remainingBudget, 180);
    assert.deepEqual(guest.demand, {onion: 2});
    assert.equal(salePrice({definitionId: 'onion'}, guest), 90);
  }
  assert.ok(!visits(14, progress).some(g => g.eventType === 'garlic-order'));
  assert.ok(!visits(19, {...progress, garlic: 5}).some(g => g.eventType === 'garlic-order'));
});

test('Marisa uses her own wallet and stops visiting for a completed repair', () => {
  const days = [];
  for (let day = 10; day <= 25; day++) {
    const guest = visits(day).find(g => g.eventType === 'furnace-order');
    if (!guest) continue;
    days.push(day);
    assert.ok(guest.budget >= 540 && guest.budget <= 900);
    assert.ok(!visits(day, {furnace: 'delivered'}).some(g => g.eventType === 'furnace-order'));
  }
  assert.deepEqual(days, [15, 17, 19, 21, 23]);
});

test('only deliveries count, and endless play clears the mist and deadline', () => {
  assert.equal(resolveEnding(false, 'ready'), 'failure');
  assert.equal(resolveEnding(true, 'ready'), 'A');
  assert.equal(resolveEnding(false, 'delivered'), 'B');
  assert.equal(resolveEnding(true, 'delivered'), 'C');
  for (const day of [25, 36, 1000]) {
    const state = getCampaignState(day, true);
    assert.equal(state.redMistStarted, false);
    assert.equal(state.deadlineReached, false);
  }
});
