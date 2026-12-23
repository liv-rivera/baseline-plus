import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  CheckInReminder,
  DAYS_AHEAD,
  planReminders,
  type Reminder,
  type ReminderPhone,
  type SavedReminder,
} from './reminder.ts';

const EIGHT = { hour: 20, minute: 0 };

function setUp(saved: SavedReminder | null = null, permission: 'granted' | 'denied' | 'undetermined' = 'granted') {
  const phone = {
    now: new Date('2026-12-21T09:00:00'),
    permission,
    answer: 'granted' as 'granted' | 'denied',
    asked: 0,
    dismissed: 0,
    replaced: 0,
    saved,
    waiting: [] as Reminder[],
    get days() {
      return this.waiting.map((r) => r.day);
    },
  };
  const calls: ReminderPhone = {
    permission: async () => phone.permission,
    ask: async () => {
      phone.asked++;
      phone.permission = phone.answer;
    },
    replace: async (reminders) => {
      phone.replaced++;
      phone.waiting = reminders;
    },
    dismiss: async () => {
      phone.dismissed++;
    },
    load: async () => phone.saved,
    store: async (next) => {
      phone.saved = next;
    },
  };
  /** The app being closed and started again. */
  const launch = () => new CheckInReminder(calls, () => phone.now);
  return { phone, launch, reminder: launch() };
}

test('one reminder a day, starting today if the time is still to come', () => {
  const plan = planReminders(new Date('2026-12-30T09:00:00'), EIGHT, null);
  assert.equal(plan.length, DAYS_AHEAD);
  assert.deepEqual(plan[0], { day: '2026-12-30', ...EIGHT });
  assert.equal(plan[2].day, '2027-01-01');
  assert.equal(new Set(plan.map((r) => r.day)).size, DAYS_AHEAD);
  assert.equal(planReminders(new Date('2026-12-30T20:00:00'), EIGHT, null)[0].day, '2026-12-31');
});

test('stays off, asking and scheduling nothing, until it is turned on', async () => {
  const { phone, reminder } = setUp(null, 'undetermined');
  await reminder.refresh();
  await reminder.checkedIn('2026-12-21');
  assert.equal(reminder.state.phase, 'off');
  assert.equal(phone.asked, 0);
  assert.deepEqual(phone.waiting, []);
});

test('turning it on asks once, then schedules', async () => {
  const { phone, reminder } = setUp(null, 'undetermined');
  await reminder.refresh();
  await reminder.turnOn(EIGHT);
  assert.equal(phone.asked, 1);
  assert.equal(phone.days[0], '2026-12-21');
  assert.deepEqual(reminder.state, {
    phase: 'on',
    time: EIGHT,
    next: { day: '2026-12-21', ...EIGHT },
    error: null,
  });
  await reminder.turnOff();
  assert.deepEqual(phone.waiting, []);
  assert.equal(phone.saved, null);
});

test('when notifications are refused it starts as soon as they are allowed', async () => {
  const { phone, reminder } = setUp(null, 'undetermined');
  phone.answer = 'denied';
  await reminder.refresh();
  await reminder.turnOn(EIGHT);
  assert.equal(reminder.state.phase, 'blocked');
  assert.deepEqual(phone.waiting, []);
  phone.permission = 'granted';
  await reminder.refresh();
  assert.equal(reminder.state.phase, 'on');
  assert.equal(phone.days[0], '2026-12-21');
});

test('checking in takes away that day only, and it stays away after a restart', async () => {
  const { phone, launch, reminder } = setUp();
  await reminder.refresh();
  await reminder.turnOn(EIGHT);
  await reminder.checkedIn('2026-12-20');
  assert.equal(phone.days[0], '2026-12-21');
  await reminder.checkedIn('2026-12-21');
  assert.equal(phone.days[0], '2026-12-22');
  const again = launch();
  await again.refresh();
  assert.equal(phone.days[0], '2026-12-22');
  phone.now = new Date('2026-12-22T09:00:00');
  await again.refresh();
  assert.equal(phone.days[0], '2026-12-22');
  assert.equal(phone.days.length, DAYS_AHEAD);
});

test('a check-in made before turning it on counts, and so does one found while starting', async () => {
  const { phone, launch, reminder } = setUp();
  await reminder.refresh();
  await reminder.checkedIn('2026-12-21');
  await reminder.turnOn(EIGHT);
  assert.equal(phone.days[0], '2026-12-22');
  phone.now = new Date('2026-12-22T09:00:00');
  const again = launch();
  void again.refresh();
  await again.checkedIn('2026-12-22');
  assert.equal(phone.days[0], '2026-12-23');
});

test('taking back the last answer brings the reminder back', async () => {
  const { phone, reminder } = setUp();
  await reminder.refresh();
  await reminder.turnOn(EIGHT);
  await reminder.checkedIn('2026-12-21');
  await reminder.checkedIn('2026-12-21', false);
  assert.equal(phone.days[0], '2026-12-21');
});

test('a later time picked after the reminder came starts tomorrow, so there are never two', async () => {
  const { phone, reminder } = setUp();
  await reminder.refresh();
  await reminder.turnOn(EIGHT);
  phone.now = new Date('2026-12-21T20:30:00');
  await reminder.setTime({ hour: 21, minute: 0 });
  assert.equal(phone.days[0], '2026-12-22');
});

test('a later time picked when nothing came yet still counts for today', async () => {
  const { phone, reminder } = setUp();
  phone.now = new Date('2026-12-21T20:30:00');
  await reminder.refresh();
  await reminder.turnOn(EIGHT);
  assert.equal(phone.days[0], '2026-12-22');
  await reminder.setTime({ hour: 21, minute: 0 });
  assert.equal(phone.days[0], '2026-12-21');
});

test('spinning the time wheel schedules the last time only', async () => {
  const { phone, reminder } = setUp();
  await reminder.refresh();
  await reminder.turnOn(EIGHT);
  const before = phone.replaced;
  void reminder.setTime({ hour: 19, minute: 0 });
  void reminder.setTime({ hour: 18, minute: 0 });
  await reminder.setTime({ hour: 17, minute: 15 });
  assert.equal(phone.replaced, before + 1);
  assert.deepEqual(phone.waiting[0], { day: '2026-12-21', hour: 17, minute: 15 });
});

test('logging out clears it, and logging back in brings it back', async () => {
  const { phone, launch, reminder } = setUp();
  await reminder.refresh();
  await reminder.turnOn(EIGHT);
  void reminder.setTime({ hour: 21, minute: 0 });
  await reminder.stop();
  assert.deepEqual(phone.waiting, []);
  const again = launch();
  await again.refresh();
  assert.equal(again.state.phase, 'on');
  assert.equal(phone.days.length, DAYS_AHEAD);
});

test('a reinstalled app starts with it off', async () => {
  const { phone, reminder } = setUp({ ...EIGHT, doneOn: null, next: null }, 'undetermined');
  await reminder.refresh();
  assert.equal(reminder.state.phase, 'off');
  assert.equal(phone.asked, 0);
  assert.equal(phone.saved, null);
});
