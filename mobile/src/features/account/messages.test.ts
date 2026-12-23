import assert from 'node:assert/strict';
import { test } from 'node:test';

import { OFFLINE_MESSAGE } from '../../lib/offline.ts';
import { checkSignUp, explainDelete, explainEmail, explainLogIn, isUnverified } from './messages.ts';

test('sign-up says what is missing before anything is sent', () => {
  const good = { name: 'Sam', email: ' Sam@Example.test ', password: 'twelve chars' };
  assert.equal(checkSignUp(good), '');
  assert.match(checkSignUp({ ...good, name: '  ' }), /name/);
  assert.match(checkSignUp({ ...good, email: 'sam@example' }), /invite/);
  assert.match(checkSignUp({ ...good, password: 'eleven char' }), /12 characters/);
});

test('an unverified email is told apart from a wrong password', () => {
  assert.equal(isUnverified({ status: 403, code: 'EMAIL_NOT_VERIFIED', message: 'Email not verified' }), true);
  assert.equal(isUnverified({ status: 401, code: 'INVALID_EMAIL_OR_PASSWORD' }), false);
});

test('a dead connection is never blamed on the password', () => {
  assert.equal(explainLogIn({ status: 0 }), OFFLINE_MESSAGE);
  assert.equal(explainLogIn({ status: 503 }), OFFLINE_MESSAGE);
  assert.match(explainDelete({ status: 500 }), /connection/);
  assert.match(explainDelete({ status: 400, code: 'INVALID_PASSWORD' }), /password isn't right/);
  assert.match(explainEmail({ status: 429 }), /one email a minute/);
});
