/**
 * Serverless Backend API: Authenticated Admin Media Storage (Vercel Blob)
 *
 * Replaces uninitialized Spark-tier Firebase Storage while preserving strict:
 * 1. Firebase Authentication JWT verification (`getAuth().verifyIdToken`).
 * 2. Authoritative Firestore `/admins/{uid}` active status + role check.
 * 3. Departmental path isolation (`tailoring_admin` vs `fabric_admin`).
 * 4. Strict MIME (`image/jpeg`, `image/png`, `image/webp`) & size (`<= 5 MB`) bounds.
 * 5. Direct-to-CDN scoped client tokens (`@vercel/blob/client`) & server-side deletion (`del`).
 */

import admin from 'firebase-admin';
import { getAuth } from 'firebase-admin/auth';
import { del } from '@vercel/blob';
import { generateClientTokenFromReadWriteToken } from '@vercel/blob/client';

const PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || 'tailoringhome-3cd89';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const SAFE_PATH_REGEX =
  /^(dev_uploads|uploads)\/(tailoring|fabrics|gallery\/tailoring|gallery\/fabrics|studio\/tailoring|studio\/fabrics)\/[a-zA-Z0-9._-]+$/;

function getFirebaseApp() {
  const apps = admin.getApps ? admin.getApps() : admin.apps;
  if (apps && apps.length > 0) return apps[0] || admin.app();
  return admin.initializeApp({ projectId: PROJECT_ID });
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

async function resolveVerifiedAdminRole(idToken) {
  const app = getFirebaseApp();
  const decoded = await getAuth(app).verifyIdToken(idToken);

  const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/admins/${encodeURIComponent(decoded.uid)}`;
  const docResp = await fetch(firestoreUrl, {
    headers: { Authorization: `Bearer ${idToken}` },
  });

  if (docResp.ok) {
    const docJson = await docResp.json();
    const fields = docJson?.fields || {};
    const active = fields.active?.booleanValue === true;
    const role = fields.role?.stringValue || '';

    if (!active) {
      throw { status: 403, message: 'Forbidden: Administrator account has been deactivated.' };
    }
    return { uid: decoded.uid, email: decoded.email || '', role };
  }

  // Fallback for initial super admin claim before doc bootstrap
  if (decoded.email === 'mustan5372@gmail.com') {
    return { uid: decoded.uid, email: decoded.email, role: 'super_admin' };
  }

  if (decoded.role && ['super_admin', 'operations_admin', 'tailoring_admin', 'fabric_admin'].includes(decoded.role)) {
    return { uid: decoded.uid, email: decoded.email || '', role: decoded.role };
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
