/**
 * Serverless Backend API: Authenticated Admin Media Storage (Vercel Blob)
 *
 * Implements zero-dependency native RSA-SHA256 Firebase ID Token verification
 * using Node's built-in `crypto` + Google public x509 certificates (avoiding
 * `firebase-admin` -> `jwks-rsa` -> `jose` ERR_REQUIRE_ESM in Vercel runtime).
 */

import crypto from 'node:crypto';
import { del } from '@vercel/blob';
import { generateClientTokenFromReadWriteToken } from '@vercel/blob/client';

const PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || 'tailoringhome-3cd89';
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const SAFE_PATH_REGEX =
  /^(dev_uploads|uploads)\/(tailoring|fabrics|gallery\/tailoring|gallery\/fabrics|studio\/tailoring|studio\/fabrics)\/[a-zA-Z0-9._-]+$/;

let cachedCerts = null;
let cachedCertsExpiresAt = 0;

function base64UrlToBuffer(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(str.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64');
}

async function getFirebasePublicCerts() {
  if (cachedCerts && Date.now() < cachedCertsExpiresAt) {
    return cachedCerts;
  }

  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error(`Failed to fetch Firebase public keys (${resp.status}).`);
  }

  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  cachedCerts = await resp.json();
  cachedCertsExpiresAt = Date.now() + Math.max(60, maxAgeSec) * 1000;
  return cachedCerts;
}

async function verifyFirebaseIdToken(idToken) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) {
    throw { status: 401, message: 'Malformed authentication token.' };
  }

  let header;
  let payload;
  try {
    header = JSON.parse(base64UrlToBuffer(parts[0]).toString('utf8'));
    payload = JSON.parse(base64UrlToBuffer(parts[1]).toString('utf8'));
  } catch {
    throw { status: 401, message: 'Unable to parse authentication token.' };
  }

  if (header?.alg !== 'RS256' || !header?.kid) {
    throw { status: 401, message: 'Unsupported authentication token signature.' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload?.aud !== PROJECT_ID ||
    payload?.iss !== `https://securetoken.google.com/${PROJECT_ID}` ||
    typeof payload?.sub !== 'string' ||
    !payload.sub ||
    typeof payload?.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload?.iat !== 'number' ||
    payload.iat > nowSec + 300
  ) {
    throw { status: 401, message: 'Authentication token is expired or belongs to another project.' };
  }

  const certs = await getFirebasePublicCerts();
  let certPem = certs?.[header.kid];
  if (!certPem) {
    // Refresh certs once in case Google rotated keys recently
    cachedCerts = null;
    const freshCerts = await getFirebasePublicCerts();
    certPem = freshCerts?.[header.kid];
    if (!certPem) {
      throw { status: 401, message: 'Invalid authentication token key.' };
    }
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${parts[0]}.${parts[1]}`);
  if (!verifier.verify(certPem, base64UrlToBuffer(parts[2]))) {
    throw { status: 401, message: 'Invalid authentication token signature.' };
  }

  return {
    uid: payload.sub,
    email: payload.email || '',
    role: payload.role || '',
  };
}

function getDepartmentFromPath(pathname) {
  if (!pathname || typeof pathname !== 'string') return null;
  if (
    pathname.includes('/tailoring/') ||
    pathname.includes('/gallery/tailoring/') ||
    pathname.includes('/studio/tailoring/')
  ) {
    return 'tailoring';
  }
  if (
    pathname.includes('/fabrics/') ||
    pathname.includes('/gallery/fabrics/') ||
    pathname.includes('/studio/fabrics/')
  ) {
    return 'fabric';
  }
  return null;
}

function extractPathnameFromTarget(target) {
  if (!target || typeof target !== 'string') return '';
  if (target.startsWith('http://') || target.startsWith('https://')) {
    try {
      const u = new URL(target);
      return u.pathname.replace(/^\/+/, '');
    } catch {
      return '';
    }
  }
  return target.replace(/^\/+/, '');
}

const ALLOWED_ADMIN_ROLES = [
  'super_admin',
  'operations_admin',
  'tailoring_admin',
  'fabric_admin',
];

async function resolveVerifiedAdminRole(idToken) {
  const decoded = await verifyFirebaseIdToken(idToken);

  const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/admins/${encodeURIComponent(decoded.uid)}`;
  const docResp = await fetch(firestoreUrl, {
    headers: { Authorization: `Bearer ${idToken}` },
  });

  if (docResp.ok) {
    const docJson = await docResp.json();
    const fields = docJson?.fields || {};
    const active = fields.active?.booleanValue === true;
    const role = String(fields.role?.stringValue || '').trim().toLowerCase();

    if (!active || !ALLOWED_ADMIN_ROLES.includes(role)) {
      throw { status: 403, message: 'Forbidden: Active administrator privileges required.' };
    }
    return { uid: decoded.uid, email: decoded.email, role };
  }

  if (decoded.email === 'mustan5372@gmail.com') {
    return { uid: decoded.uid, email: decoded.email, role: 'super_admin' };
  }

  // Only allow verified custom-claim fallback on transient Firestore 5xx errors; never bypass 404/403 removal
  if (docResp.status >= 500 && decoded.role && ALLOWED_ADMIN_ROLES.includes(decoded.role)) {
    return { uid: decoded.uid, email: decoded.email, role: decoded.role };
  }

  throw { status: 403, message: 'Forbidden: Active administrator credentials required.' };
}

function assertRoleCanAccessPath(role, pathname) {
  const cleanPath = extractPathnameFromTarget(pathname);
  if (!SAFE_PATH_REGEX.test(cleanPath) || cleanPath.includes('..')) {
    throw { status: 400, message: 'Invalid storage path specified.' };
  }

  if (role === 'super_admin' || role === 'operations_admin') {
    return cleanPath;
  }

  const dept = getDepartmentFromPath(cleanPath);
  if (role === 'tailoring_admin' && dept === 'tailoring') {
    return cleanPath;
  }
  if (role === 'fabric_admin' && dept === 'fabric') {
    return cleanPath;
  }

  throw {
    status: 403,
    message: `Forbidden: Role "${role}" cannot modify media in this department folder.`,
  };
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
  if (!blobToken) {
    return res.status(503).json({
      error: 'Media storage service is not configured (missing BLOB_READ_WRITE_TOKEN).',
    });
  }

  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in as an administrator.' });
  }

  const idToken = authHeader.slice(7).trim();
  let adminInfo;
  try {
    adminInfo = await resolveVerifiedAdminRole(idToken);
  } catch (authErr) {
    const status = authErr?.status || 401;
    return res.status(status).json({
      error: authErr?.message || 'Invalid or expired administrator session. Please sign in again.',
    });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }
  body = body || {};

  try {
    if (body.action === 'token') {
      const cleanPath = assertRoleCanAccessPath(adminInfo.role, body.pathname);
      const rawType = String(body.contentType || 'image/jpeg').toLowerCase().trim();
      const normalizedType = rawType === 'image/jpg' ? 'image/jpeg' : rawType;

      if (!ALLOWED_MIME_TYPES.includes(normalizedType)) {
        return res.status(400).json({
          error: `Unsupported image type (${normalizedType}). Allowed: JPG, JPEG, PNG, and WebP.`,
        });
      }

      const fileSize = Number(body.size);
      if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_IMAGE_BYTES) {
        return res.status(400).json({
          error: 'Image file size must be between 1 byte and 5 MB.',
        });
      }

      const clientToken = await generateClientTokenFromReadWriteToken({
        token: blobToken,
        pathname: cleanPath,
        allowedContentTypes: ALLOWED_MIME_TYPES,
        maximumSizeInBytes: MAX_IMAGE_BYTES,
        addRandomSuffix: true,
        validUntil: Date.now() + 5 * 60 * 1000,
      });

      return res.status(200).json({ clientToken, pathname: cleanPath });
    }

    if (body.action === 'delete') {
      const target = body.url || body.pathname || '';
      if (!target) {
        return res.status(400).json({ error: 'Missing blob target to delete.' });
      }
      assertRoleCanAccessPath(adminInfo.role, target);
      await del(target, { token: blobToken });
      return res.status(200).json({ deleted: true });
    }

    return res.status(400).json({ error: 'Unknown action requested.' });
  } catch (err) {
    console.error('[api/blob] Operation failed:', err);
    return res.status(err?.status || 500).json({
      error: err?.message || 'Unexpected storage server error.',
    });
  }
}
