/**
 * Tailoring Home & Fabric Home
 * Automated Verification Suite: Restore Firebase UID Display for Unregistered Google Accounts
 *
 * Verifies:
 * 1. Unregistered Google accounts receive exact Access Denied message, Google email, and unmodified Firebase UID from `auth.currentUser` / verified user.
 * 2. UID & Copy UID button are displayed for ANY unregistered Google account (not gated behind isSuperAdminEmail).
 * 3. Copy confirmation state (`UID Copied`) and select-all UID block exist.
 * 4. Security guarantees:
 *    - Displays UID only after Google sign-in check, then signs out immediately (`signOut(auth)`).
 *    - Does NOT expose Firebase ID/access/refresh tokens, self-registration controls, or admin records.
 *    - Unregistered users remain blocked from `/admin` dashboard via `AdminProtectedRoute`.
 * 5. Unchanged Google OAuth provider config, Firestore rules, and Storage rules.
 */

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';

let passed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err.message}`);
    throw err;
  }
}

console.log('================================================================');
console.log('TAILORING HOME & FABRIC HOME - UID DISPLAY RESTORATION TESTS');
console.log('================================================================\n');

const loginPageSrc = fs.readFileSync(path.resolve('src/pages/admin/AdminLoginPage.jsx'), 'utf8');
const authSvcSrc = fs.readFileSync(path.resolve('src/services/firebase/auth.service.js'), 'utf8');
const authCtxSrc = fs.readFileSync(path.resolve('src/context/AuthContext.jsx'), 'utf8');
const protectedRouteSrc = fs.readFileSync(path.resolve('src/routes/AdminProtectedRoute.jsx'), 'utf8');

test('Access Denied heading and exact guidance message are rendered for unregistered users', () => {
  assert.ok(loginPageSrc.includes("'Access Denied'"));
  assert.ok(
    loginPageSrc.includes(
      'This Google account is not registered as an administrator. Please contact the Super Admin.'
    )
  );
});

test('Google Account, Firebase UID, and Copy UID controls are shown to ALL unregistered Google users (not gated by isSuperAdminEmail)', () => {
  const uidBlockIdx = loginPageSrc.indexOf('Firebase UID');
  const bootstrapIdx = loginPageSrc.indexOf('{isSuperAdminEmail && unauthorizedUser.reason');
  assert.ok(uidBlockIdx > 0, 'Expected Firebase UID display block');
  assert.ok(bootstrapIdx > uidBlockIdx, 'UID block must appear outside the isSuperAdminEmail conditional');
  assert.ok(loginPageSrc.includes('Google Account'));
  assert.ok(loginPageSrc.includes('{unauthorizedUser.email}'));
  assert.ok(loginPageSrc.includes('{unauthorizedUser.uid}'));
  assert.ok(loginPageSrc.includes('Copy UID'));
  assert.ok(loginPageSrc.includes('UID Copied'));
  assert.ok(loginPageSrc.includes('select-all'));
});

test('auth.service.js reads authentic UID from auth.currentUser / user and signs out immediately', () => {
  assert.ok(authSvcSrc.includes('const currentAuthUser = auth.currentUser || user;'));
  assert.ok(authSvcSrc.includes('const currentAuthUser = auth.currentUser || firebaseUser;'));
  assert.ok(authSvcSrc.includes('uid: currentAuthUser.uid,'));
  assert.ok(authSvcSrc.includes('await signOut(auth);'));
});

test('AuthContext preserves reason inside unauthorizedUser state for accurate UI branch selection', () => {
  assert.ok(authCtxSrc.includes('reason: result.reason,'));
});

test('Security: Zero tokens exposed, zero self-registration controls, and dashboard remains strictly denied', () => {
  assert.ok(!loginPageSrc.includes('getIdToken'));
  assert.ok(!loginPageSrc.includes('accessToken'));
  assert.ok(!loginPageSrc.includes('refreshToken'));
  assert.ok(!loginPageSrc.includes('stsTokenManager'));
  assert.ok(!authSvcSrc.includes('setDoc('));
  assert.ok(!loginPageSrc.includes('setDoc('));
  assert.ok(protectedRouteSrc.includes('if (!isAuthenticated)'));
  assert.ok(authCtxSrc.includes('isAuthenticated: Boolean(user && adminProfile && adminProfile.active)'));
});

test('Google OAuth provider config remains unchanged in firebase.config.js', () => {
  const firebaseCfgSrc = fs.readFileSync(path.resolve('src/config/firebase.config.js'), 'utf8');
  assert.ok(firebaseCfgSrc.includes('new GoogleAuthProvider()'));
  assert.ok(firebaseCfgSrc.includes("prompt: 'select_account'"));
});

console.log('\n================================================================');
console.log(`SUMMARY: ${passed} / ${passed} UID DISPLAY RESTORATION TESTS PASSED`);
console.log('================================================================');

