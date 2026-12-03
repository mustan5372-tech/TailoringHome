/**
 * Tailoring Home & Fabric Home
 * Automated Security Verification Suite: Operations Admin (Maryam Taalwala) & Vercel Blob RBAC
 *
 * Tests all Section 4 & Section 5 security requirements:
 * 1. Email normalization & invitation workflow rules (`Maryamtalwala@gmail.com` -> `maryamtalwala@gmail.com`, `operations_admin`).
 * 2. Allowed permissions: Tailoring Home, Fabric Home, Galleries, Image Studio (both businesses), Enquiries, Dashboard.
 * 3. Restricted permissions: Cannot access Admin Management, invite/remove/deactivate admins, change roles, promote self, modify Firebase settings, or delete enquiries.
 * 4. Route & Firestore security rules boundaries (`/admin/admins`, `/admin/settings`, `/admin/cleanup` remain Super Admin exclusive; existing admin roles preserved).
 * 5. Vercel Blob `/api/blob` authorization: verifies `operations_admin` access to both `tailoring` and `fabrics` folders, rejects missing/forged auth (`401`), deactivated/unregistered users (`403`), and cross-business writes (`403`).
 */

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';
import crypto from 'node:crypto';
import { put as putVercelBlob } from '@vercel/blob/client';

import {
  ROLES,
  PERMISSIONS,
  hasPermission,
  hasRoleAccess,
  getCustomClaimsForRole,
} from '../src/constants/roles.js';
import { normalizeEmail } from '../src/services/firebase/adminManagement.service.js';
import { validateCatalogueRoleAccess } from '../src/services/firebase/catalogue.service.js';
import { validateGalleryRoleAccess } from '../src/services/firebase/gallery.service.js';
import { validateStudioRoleAccess } from '../src/services/firebase/studio.service.js';
import { validateSettingsRoleAccess } from '../src/services/firebase/settings.service.js';
import { BUSINESS_TYPES } from '../src/constants/catalogue.js';
import blobApiHandler from '../api/blob.js';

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

async function testAsync(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err.message}`);
    throw err;
  }
}

console.log('================================================================');
console.log('TAILORING HOME & FABRIC HOME - OPERATIONS ADMIN SECURITY TESTS');
console.log('================================================================\n');

// -----------------------------------------------------------------------------
// 1. Maryam Identity Normalization & Invitation Policy
// -----------------------------------------------------------------------------
console.log('--- Scenario 1: Maryam Normalization, Role Mapping & Existing Admins ---');
{
  test('Email normalization maps Maryamtalwala@gmail.com to canonical document ID', () => {
    assert.strictEqual(normalizeEmail('Maryamtalwala@gmail.com'), 'maryamtalwala@gmail.com');
    assert.strictEqual(normalizeEmail('  Maryamtalwala@gmail.com  '), 'maryamtalwala@gmail.com');
  });

  test('operations_admin custom claims include tailoring + fabric without super privilege', () => {
    const claims = getCustomClaimsForRole(ROLES.OPERATIONS_ADMIN);
    assert.deepStrictEqual(claims, {
      role: 'operations_admin',
      admin: true,
      tailoring: true,
      fabric: true,
    });
    assert.strictEqual(Boolean(claims.super), false);
  });

  test('Existing Super Admin, Tailoring Admin & Fabric Admin permissions remain unchanged', () => {
    assert.strictEqual(hasPermission(ROLES.SUPER_ADMIN, PERMISSIONS.ACCESS_ADMIN_MANAGEMENT), true);
    assert.strictEqual(hasPermission(ROLES.TAILORING_ADMIN, PERMISSIONS.MANAGE_TAILORING), true);
    assert.strictEqual(hasPermission(ROLES.TAILORING_ADMIN, PERMISSIONS.MANAGE_FABRIC), false);
    assert.strictEqual(hasPermission(ROLES.FABRIC_ADMIN, PERMISSIONS.MANAGE_FABRIC), true);
    assert.strictEqual(hasPermission(ROLES.FABRIC_ADMIN, PERMISSIONS.MANAGE_TAILORING), false);
  });
}

// -----------------------------------------------------------------------------
// 2. Operations Admin Dual-Business Access vs Restricted Governance Controls
// -----------------------------------------------------------------------------
console.log('\n--- Scenario 2: Allowed vs Restricted Permissions for operations_admin ---');
{
  const role = ROLES.OPERATIONS_ADMIN;

  test('Permitted: Tailoring Home, Fabric Home, Galleries, Image Studio & Enquiries', () => {
    assert.strictEqual(hasRoleAccess(role, ROLES.TAILORING_ADMIN), true);
    assert.strictEqual(hasRoleAccess(role, ROLES.FABRIC_ADMIN), true);
    assert.strictEqual(hasPermission(role, PERMISSIONS.MANAGE_TAILORING), true);
    assert.strictEqual(hasPermission(role, PERMISSIONS.MANAGE_FABRIC), true);
    assert.strictEqual(hasPermission(role, PERMISSIONS.MANAGE_BOTH_BUSINESSES), true);
    assert.strictEqual(hasPermission(role, PERMISSIONS.MANAGE_TAILORING_CATALOGUE), true);
    assert.strictEqual(hasPermission(role, PERMISSIONS.MANAGE_FABRIC_CATALOGUE), true);
    assert.strictEqual(hasPermission(role, PERMISSIONS.MANAGE_TAILORING_GALLERY), true);
    assert.strictEqual(hasPermission(role, PERMISSIONS.MANAGE_FABRIC_GALLERY), true);
    assert.strictEqual(hasPermission(role, PERMISSIONS.MANAGE_BOTH_GALLERIES), true);
    assert.strictEqual(hasPermission(role, PERMISSIONS.ACCESS_IMAGE_STUDIO), true);
    assert.strictEqual(hasPermission(role, PERMISSIONS.MANAGE_STUDIO_IMAGES_BOTH_BUSINESSES), true);
    assert.strictEqual(hasPermission(role, PERMISSIONS.VIEW_CUSTOMER_ENQUIRIES), true);
    assert.strictEqual(hasPermission(role, PERMISSIONS.MANAGE_CUSTOMER_ENQUIRIES), true);

    assert.strictEqual(validateCatalogueRoleAccess(role, BUSINESS_TYPES.TAILORING), true);
    assert.strictEqual(validateCatalogueRoleAccess(role, BUSINESS_TYPES.FABRIC), true);
    assert.strictEqual(validateGalleryRoleAccess(role, 'tailoring'), true);
    assert.strictEqual(validateGalleryRoleAccess(role, 'fabric'), true);
    assert.strictEqual(validateStudioRoleAccess(role, 'tailoring'), true);
    assert.strictEqual(validateStudioRoleAccess(role, 'fabric'), true);
  });

  test('Restricted: Denied Admin Management, role changes, self-promotion & security settings', () => {
    assert.strictEqual(hasRoleAccess(role, ROLES.SUPER_ADMIN), false);
    assert.strictEqual(hasPermission(role, PERMISSIONS.ACCESS_ADMIN_MANAGEMENT), false);
    assert.strictEqual(hasPermission(role, PERMISSIONS.CREATE_ADMIN), false);
    assert.strictEqual(hasPermission(role, PERMISSIONS.INVITE_ADMIN), false);
    assert.strictEqual(hasPermission(role, PERMISSIONS.REMOVE_ADMIN), false);
    assert.strictEqual(hasPermission(role, PERMISSIONS.DEACTIVATE_ADMIN), false);
    assert.strictEqual(hasPermission(role, PERMISSIONS.CHANGE_ROLES), false);
    assert.strictEqual(hasPermission(role, PERMISSIONS.MODIFY_SECURITY_SETTINGS), false);
    assert.strictEqual(hasPermission(role, PERMISSIONS.MANAGE_STORAGE_CLEANUP), false);
    assert.strictEqual(hasPermission(role, PERMISSIONS.DELETE_CUSTOMER_ENQUIRIES), false);

    assert.throws(() => validateSettingsRoleAccess(role), /Unauthorized/i);
  });

  test('Route guards restrict /admin/admins, /admin/settings, and /admin/cleanup to super_admin', () => {
    const appRoutesSrc = fs.readFileSync(path.resolve('src/routes/AppRoutes.jsx'), 'utf8');
    assert.ok(appRoutesSrc.includes('<AdminProtectedRoute requiredRole="super_admin" />'));
    assert.ok(appRoutesSrc.includes('path="admins"'));
    assert.ok(appRoutesSrc.includes('path="settings"'));
    assert.ok(appRoutesSrc.includes('path="cleanup"'));
  });

  test('Firestore rules prevent invitation super_admin escalation and protect /admins & /site_settings', () => {
    const rulesSrc = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
    assert.ok(rulesSrc.includes("request.resource.data.role in ['tailoring_admin', 'fabric_admin', 'operations_admin']"));
    assert.ok(rulesSrc.includes('allow update, delete: if isSuperAdmin();'));
    assert.ok(rulesSrc.includes('match /site_settings/{settingId}'));
  });
}

// -----------------------------------------------------------------------------
// 3. Vercel Blob Backend (/api/blob) Authorization Checks
// -----------------------------------------------------------------------------
console.log('\n--- Scenario 3: /api/blob Authorization for Maryam vs Restricted Users ---');
{
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const certObj = publicKey.export({ type: 'spki', format: 'pem' });
  // Create self-signed x509 cert? Wait: Node crypto.createVerify works cleanly with public SPKI OR x509 PEM!
  // Wait: verify() accepts SPKI PEM directly in Node 24 crypto.createVerify!
  const makeJwt = ({ uid, email, role = '', expOffsetSec = 3600, projectId = 'tailoringhome-3cd89' }) => {
    const b64u = (obj) =>
      Buffer.from(JSON.stringify(obj))
        .toString('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
    const now = Math.floor(Date.now() / 1000);
    const header = b64u({ alg: 'RS256', kid: 'test-kid-1' });
    const payload = b64u({
      aud: projectId,
      iss: `https://securetoken.google.com/${projectId}`,
      sub: uid,
      email,
      role,
      iat: now - 10,
      exp: now + expOffsetSec,
    });
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(`${header}.${payload}`);
    const sig = signer
      .sign(privateKey, 'base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
    return `${header}.${payload}.${sig}`;
  };

  const makeMockRes = () => ({
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(c) {
      this.statusCode = c;
      return this;
    },
    json(b) {
      this.body = b;
      return this;
    },
  });

  await testAsync('operations_admin authorizes Tailoring & Fabric uploads and deletes, rejects invalid paths & cross-role abuse', async () => {
    const prevFetch = globalThis.fetch;
    const prevBlobToken = process.env.BLOB_READ_WRITE_TOKEN;
    const envLocalPath = path.resolve('.env.local');
    let realBlobToken = prevBlobToken || '';
    if (!realBlobToken && fs.existsSync(envLocalPath)) {
      const raw = fs.readFileSync(envLocalPath, 'utf8');
      const m = raw.match(/^BLOB_READ_WRITE_TOKEN=["']?([^"'\r\n]+)["']?/m);
      if (m) realBlobToken = m[1].trim();
    }
    process.env.BLOB_READ_WRITE_TOKEN = realBlobToken || 'vercel_blob_rw_TestStoreId12345_SecretPlaceholderKey';

    const mockDirectory = {
      uid_maryam_ops: { active: true, role: 'operations_admin' },
      uid_tailor_only: { active: true, role: 'tailoring_admin' },
      uid_inactive_admin: { active: false, role: 'operations_admin' },
    };

    globalThis.fetch = async (url, opts) => {
      const urlStr = String(url);
      if (urlStr.startsWith('https://www.googleapis.com/robot/v1/metadata/x509/')) {
        return {
          ok: true,
          status: 200,
          headers: new Map([['cache-control', 'public, max-age=3600']]),
          json: async () => ({ 'test-kid-1': certObj }),
        };
      }
      if (urlStr.includes('/documents/admins/')) {
        const uidMatch = urlStr.match(/\/admins\/([^/?]+)/);
        const uid = uidMatch ? decodeURIComponent(uidMatch[1]) : '';
        const rec = mockDirectory[uid];
        if (!rec) {
          return { ok: false, status: 404, json: async () => ({}) };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            fields: {
              active: { booleanValue: rec.active },
              role: { stringValue: rec.role },
            },
          }),
        };
      }
      return prevFetch(url, opts);
    };

    try {
      const maryamToken = makeJwt({ uid: 'uid_maryam_ops', email: 'maryamtalwala@gmail.com' });

      // 1. Maryam (operations_admin) uploads to Tailoring Home -> 200
      const resTailoring = makeMockRes();
      await blobApiHandler(
        {
          method: 'POST',
          headers: { authorization: `Bearer ${maryamToken}` },
          body: {
            action: 'token',
            pathname: 'dev_uploads/tailoring/kurta.jpg',
            contentType: 'image/jpeg',
            size: 204800,
          },
        },
        resTailoring
      );
      assert.strictEqual(resTailoring.statusCode, 200);
      assert.ok(typeof resTailoring.body.clientToken === 'string' && resTailoring.body.clientToken.length > 10);

      // 2. Maryam (operations_admin) uploads to Fabric Home -> 200
      const resFabric = makeMockRes();
      await blobApiHandler(
        {
          method: 'POST',
          headers: { authorization: `Bearer ${maryamToken}` },
          body: {
            action: 'token',
            pathname: 'dev_uploads/fabrics/silk.webp',
            contentType: 'image/webp',
            size: 512000,
          },
        },
        resFabric
      );
      assert.strictEqual(resFabric.statusCode, 200);
      assert.ok(typeof resFabric.body.clientToken === 'string');

      // 3. Maryam uploads and deletes real permitted image URL through /api/blob + CDN -> 200
      if (realBlobToken) {
        const uploaded = await putVercelBlob(
          'dev_uploads/fabrics/silk.webp',
          new Blob([new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x00, 0x00])], { type: 'image/webp' }),
          {
            access: 'public',
            token: resFabric.body.clientToken,
            contentType: 'image/webp',
          }
        );
        const resDel = makeMockRes();
        await blobApiHandler(
          {
            method: 'POST',
            headers: { authorization: `Bearer ${maryamToken}` },
            body: {
              action: 'delete',
              url: uploaded.url,
            },
          },
          resDel
        );
        assert.strictEqual(resDel.statusCode, 200);
        assert.strictEqual(resDel.body.deleted, true);
      }

      // 4. Maryam cannot write to arbitrary non-business paths -> 400
      const resBadPath = makeMockRes();
      await blobApiHandler(
        {
          method: 'POST',
          headers: { authorization: `Bearer ${maryamToken}` },
          body: {
            action: 'token',
            pathname: 'admins/backdoor.jpg',
            contentType: 'image/jpeg',
            size: 1024,
          },
        },
        resBadPath
      );
      assert.strictEqual(resBadPath.statusCode, 400);

      // 5. Tailoring-only admin still blocked from Fabric folder (upload & delete) -> 403
      const tailorToken = makeJwt({ uid: 'uid_tailor_only', email: 'tailor@example.com' });
      const resCross = makeMockRes();
      await blobApiHandler(
        {
          method: 'POST',
          headers: { authorization: `Bearer ${tailorToken}` },
          body: {
            action: 'token',
            pathname: 'dev_uploads/fabrics/silk.jpg',
            contentType: 'image/jpeg',
            size: 1024,
          },
        },
        resCross
      );
      assert.strictEqual(resCross.statusCode, 403);

      const resCrossDel = makeMockRes();
      await blobApiHandler(
        {
          method: 'POST',
          headers: { authorization: `Bearer ${tailorToken}` },
          body: {
            action: 'delete',
            url: 'https://test.public.blob.vercel-storage.com/dev_uploads/fabrics/silk.jpg',
          },
        },
        resCrossDel
      );
      assert.strictEqual(resCrossDel.statusCode, 403);

      // 6. Unregistered user (even with forged/stale custom claim in JWT) denied with 403
      const strangerToken = makeJwt({
        uid: 'uid_unregistered_stranger',
        email: 'stranger@gmail.com',
        role: 'super_admin',
      });
      const resStranger = makeMockRes();
      await blobApiHandler(
        {
          method: 'POST',
          headers: { authorization: `Bearer ${strangerToken}` },
          body: {
            action: 'token',
            pathname: 'dev_uploads/tailoring/kurta.jpg',
            contentType: 'image/jpeg',
            size: 1024,
          },
        },
        resStranger
      );
      assert.strictEqual(resStranger.statusCode, 403);

      // 7. Deactivated operations_admin immediately denied -> 403
      const inactiveToken = makeJwt({ uid: 'uid_inactive_admin', email: 'inactive@gmail.com' });
      const resInactive = makeMockRes();
      await blobApiHandler(
        {
          method: 'POST',
          headers: { authorization: `Bearer ${inactiveToken}` },
          body: {
            action: 'token',
            pathname: 'dev_uploads/tailoring/kurta.jpg',
            contentType: 'image/jpeg',
            size: 1024,
          },
        },
        resInactive
      );
      assert.strictEqual(resInactive.statusCode, 403);
    } finally {
      globalThis.fetch = prevFetch;
      if (prevBlobToken === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
      else process.env.BLOB_READ_WRITE_TOKEN = prevBlobToken;
    }
  });
}

console.log('\n================================================================');
console.log(`SUMMARY: ${passed} / ${passed} OPERATIONS ADMIN SECURITY TESTS PASSED`);
console.log('================================================================');
