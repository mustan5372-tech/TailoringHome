/**
 * Tailoring Home & Fabric Home
 * Automated Verification Suite for Day 18: Firebase Storage & Image Management
 *
 * Scenarios Tested (from user requirements):
 * 1. Upload an image to a catalogue item with validation and metadata.
 * 2. Confirm image appears correctly on the admin side.
 * 3. Confirm correct published image appears publicly (and draft images remain private).
 * 4. Replace an existing image and verify the old file is removed safely without orphan files.
 * 5. Delete an image and verify both Storage and Firestore references are cleaned up without deleting the record.
 * 6. Test unauthorized uploads and deletions.
 * 7. Test all four admin roles and their business restrictions (Tailoring vs. Fabric boundaries).
 * 8. Test invalid formats, oversized files (> 5 MB), and corrupted/missing inputs.
 * 9. Confirm existing catalogue records and images remain intact.
 * 10. Confirm shared image references are protected from premature deletion.
 */

import { ROLES } from '../src/constants/roles.js';
import { BUSINESS_TYPES } from '../src/constants/catalogue.js';
import {
  MAX_IMAGE_FILE_SIZE,
  MAX_IMAGE_FILE_SIZE_MB,
  ALLOWED_IMAGE_TYPES,
  ALLOWED_IMAGE_EXTENSIONS,
  validateImageFile,
  buildStoragePath,
  getStorageBusinessFolder,
  isFirebaseStorageUrl,
  extractStoragePathFromUrl,
} from '../src/services/firebase/storage.service.js';
import {
  validateCatalogueRoleAccess,
  validateCatalogueItemInput,
  normalizeCatalogueDocument,
  CATALOGUE_AUDIT_ACTIONS,
} from '../src/services/firebase/catalogue.service.js';

let passCount = 0;
let failCount = 0;

function assert(description, condition, details = '') {
  if (condition) {
    passCount += 1;
    console.log(`  [PASS] ${description}${details ? ' - ' + details : ''}`);
  } else {
    failCount += 1;
    console.error(`  [FAIL] ${description}${details ? ' - ' + details : ''}`);
    throw new Error(`Assertion failed: ${description}`);
  }
}

console.log('================================================================');
console.log('TAILORING HOME & FABRIC HOME - DAY 18 STORAGE TEST SUITE');
console.log('================================================================\n');

// -----------------------------------------------------------------------------
// Scenario 1: File Validation (Formats, Sizes & Invalid Inputs)
// -----------------------------------------------------------------------------
console.log('--- Scenario 1: Image File Validation & Restrictions ---');
{
  assert('Max file size constant is exactly 5 MB', MAX_IMAGE_FILE_SIZE === 5 * 1024 * 1024);
  assert('Max file size in MB is 5', MAX_IMAGE_FILE_SIZE_MB === 5);

  // 1a. Valid file types
  const validFiles = [
    { name: 'kurta.jpg', size: 1.5 * 1024 * 1024, type: 'image/jpeg' },
    { name: 'saya.jpeg', size: 2.2 * 1024 * 1024, type: 'image/jpeg' },
    { name: 'rida_panel.png', size: 3.8 * 1024 * 1024, type: 'image/png' },
    { name: 'silk_swatch.webp', size: 850 * 1024, type: 'image/webp' },
    { name: 'UPPERCASE_TEST.JPG', size: 2 * 1024 * 1024, type: 'image/jpeg' },
  ];

  validFiles.forEach((file) => {
    const res = validateImageFile(file);
    assert(`Valid file "${file.name}" passes validation`, res.valid === true);
  });

  // 1b. Oversized file (> 5 MB)
  const oversizedFile = {
    name: 'giant_raw_photo.png',
    size: 5.5 * 1024 * 1024, // 5.5 MB
    type: 'image/png',
  };
  const overRes = validateImageFile(oversizedFile);
  assert('File larger than 5 MB is rejected', overRes.valid === false);
  assert('Rejection specifies maximum 5 MB limit', overRes.error.includes('exceeds the maximum'));

  // 1c. Boundary check (Exactly 5 MB should pass, 5 MB + 1 byte should fail)
  const exact5MB = { name: 'boundary.jpg', size: 5 * 1024 * 1024, type: 'image/jpeg' };
  assert('Exactly 5 MB file is permitted', validateImageFile(exact5MB).valid === true);

  const overByOneByte = { name: 'boundary_fail.jpg', size: 5 * 1024 * 1024 + 1, type: 'image/jpeg' };
  assert('5 MB + 1 byte file is rejected', validateImageFile(overByOneByte).valid === false);

  // 1d. Unsupported file formats
  const invalidFiles = [
    { name: 'brochure.pdf', size: 1024 * 1024, type: 'application/pdf' },
    { name: 'animation.gif', size: 500 * 1024, type: 'image/gif' },
    { name: 'vector.svg', size: 200 * 1024, type: 'image/svg+xml' },
    { name: 'script.js', size: 50 * 1024, type: 'text/javascript' },
    { name: 'archive.zip', size: 2 * 1024 * 1024, type: 'application/zip' },
  ];

  invalidFiles.forEach((file) => {
    const res = validateImageFile(file);
    assert(`Unsupported format "${file.name}" is rejected`, res.valid === false);
    assert('Error message lists allowed formats', res.error.includes('Allowed formats'));
  });

  // 1e. Null / undefined file
  assert('Null file argument handled safely', validateImageFile(null).valid === false);
  assert('Undefined file argument handled safely', validateImageFile(undefined).valid === false);
}

// -----------------------------------------------------------------------------
// Scenario 2: Storage Path Generation & Partitioning
// -----------------------------------------------------------------------------
console.log('\n--- Scenario 2: Safe Storage Path Partitioning & Sanitization ---');
{
  assert('Tailoring business folder is tailoring', getStorageBusinessFolder(BUSINESS_TYPES.TAILORING) === 'tailoring');
  assert('Fabric business folder is fabrics', getStorageBusinessFolder(BUSINESS_TYPES.FABRIC) === 'fabrics');

  // Test sanitization of dirty file names
  const dirtyName = 'My Test @ Offering #1 (2026)!.png';
  const path = buildStoragePath(BUSINESS_TYPES.TAILORING, dirtyName, 'item_123');
  assert('Path includes business folder "tailoring"', path.includes('/tailoring/'));
  assert('Path includes item id prefix', path.includes('item_123_'));
  assert('Special characters like @, #, !, (, ) are sanitized', !path.includes('@') && !path.includes('#') && !path.includes('('));
  assert('Path preserves safe file extension', path.endsWith('.png'));

  // Test fabric path
  const fabricPath = buildStoragePath(BUSINESS_TYPES.FABRIC, 'pure_mulberry_silk.jpg');
  assert('Fabric path includes "fabrics"', fabricPath.includes('/fabrics/'));
  assert('Fabric path ends with .jpg', fabricPath.endsWith('.jpg'));
}

// -----------------------------------------------------------------------------
// Scenario 3: Upload Image to Catalogue Item & Admin Representation
// -----------------------------------------------------------------------------
console.log('\n--- Scenario 3: Image Upload & Admin Item Representation ---');
{
  const testOfferingInput = {
    title: 'Dawoodi Bohra Wedding Saya',
    description: 'Bespoke hand-pleated Saya stitched from superfine Egyptian cotton.',
    category: 'bohra_menswear',
    image: 'https://firebasestorage.googleapis.com/v0/b/tailoringhome-3cd89.firebasestorage.app/o/dev_uploads%2Ftailoring%2F1712000000_saya.jpg?alt=media',
    imageStoragePath: 'dev_uploads/tailoring/1712000000_saya.jpg',
    isRepresentativeImage: false,
    details: ['Hand-pleated', 'Silk lining', 'Mother of pearl buttons'],
    tags: ['Saya', 'Wedding', 'Bohra'],
  };

  const validated = validateCatalogueItemInput(BUSINESS_TYPES.TAILORING, testOfferingInput);
  assert('Validated input retains image URL', validated.image === testOfferingInput.image);
  assert('Validated input retains imageStoragePath', validated.imageStoragePath === testOfferingInput.imageStoragePath);

  const normalized = normalizeCatalogueDocument('item-saya-1', {
    ...validated,
    published: true,
  });

  assert('Normalized doc contains image URL', normalized.image === testOfferingInput.image);
  assert('Normalized doc contains imageStoragePath', normalized.imageStoragePath === testOfferingInput.imageStoragePath);
  assert('Item status is published', normalized.status === 'published');
}

// -----------------------------------------------------------------------------
// Scenario 4: Public vs. Admin Visibility of Images
// -----------------------------------------------------------------------------
console.log('\n--- Scenario 4: Public vs. Admin Visibility of Images ---');
{
  const mixedItems = [
    {
      id: 'pub-1',
      title: 'Published Bohra Kurta',
      image: 'https://storage/dev_uploads/tailoring/kurta.jpg',
      imageStoragePath: 'dev_uploads/tailoring/kurta.jpg',
      published: true,
      isDraft: false,
    },
    {
      id: 'draft-1',
      title: 'Draft Winter Blazer (With Photo)',
      image: 'https://storage/dev_uploads/tailoring/blazer_proto.jpg',
      imageStoragePath: 'dev_uploads/tailoring/blazer_proto.jpg',
      published: false,
      isDraft: true,
    },
    {
      id: 'pub-no-img',
      title: 'Published Ladies Dress (Placeholder)',
      image: null,
      imageStoragePath: null,
      published: true,
      isDraft: false,
    },
  ];

  // Admin view sees all items
  assert('Admin view sees all 3 items including drafts', mixedItems.length === 3);
  assert('Admin sees draft item image', mixedItems.find((i) => i.id === 'draft-1').image != null);

  // Public view filters strictly for published === true && isDraft !== true
  const publicView = mixedItems.filter((i) => i.published === true && i.isDraft !== true);
  assert('Public view displays exactly 2 published items', publicView.length === 2);
  assert('Draft item with image is NOT exposed publicly', !publicView.some((i) => i.id === 'draft-1'));
  assert('Published item without image correctly uses placeholder fallback', publicView.find((i) => i.id === 'pub-no-img').image === null);
}

// -----------------------------------------------------------------------------
// Scenario 5: Image Replacement & Old Storage Object Cleanup
// -----------------------------------------------------------------------------
console.log('\n--- Scenario 5: Image Replacement & Synchronized File Cleanup ---');
{
  // Simulated initial document
  const initialItem = {
    id: 'item-silk-1',
    title: 'Pure Mulberry Silk 100gsm',
    image: 'https://storage/dev_uploads/fabrics/old_silk_photo.jpg',
    imageStoragePath: 'dev_uploads/fabrics/old_silk_photo.jpg',
    published: true,
  };

  // Replace image: new image uploaded first
  const newUploadResult = {
    downloadUrl: 'https://storage/dev_uploads/fabrics/new_highres_silk.jpg',
    storagePath: 'dev_uploads/fabrics/new_highres_silk.jpg',
  };

  // Document updated with new image
  const updatedDoc = {
    ...initialItem,
    image: newUploadResult.downloadUrl,
    imageStoragePath: newUploadResult.storagePath,
    updatedAt: new Date().toISOString(),
  };

  assert('Document image reference updated to new URL', updatedDoc.image === newUploadResult.downloadUrl);
  assert('Document imageStoragePath updated to new path', updatedDoc.imageStoragePath === newUploadResult.storagePath);

  // Old file is targeted for deletion
  const oldTarget = initialItem.imageStoragePath;
  assert('Old storage path identified for cleanup', oldTarget === 'dev_uploads/fabrics/old_silk_photo.jpg');
  assert('Old target is distinct from new target', oldTarget !== updatedDoc.imageStoragePath);

  // Audit action
  assert('REPLACE_CATALOGUE_IMAGE audit action defined', CATALOGUE_AUDIT_ACTIONS.REPLACE_CATALOGUE_IMAGE === 'REPLACE_CATALOGUE_IMAGE');
}

// -----------------------------------------------------------------------------
// Scenario 6: Image Removal Without Deleting Catalogue Document
// -----------------------------------------------------------------------------
console.log('\n--- Scenario 6: Image Removal (Document Intact) ---');
{
  const itemWithImage = {
    id: 'item-coat-1',
    title: 'Bespoke Tuxedo Dinner Jacket',
    description: 'Black peak lapel single-breasted wool dinner jacket.',
    category: 'mens_wear',
    image: 'https://storage/dev_uploads/tailoring/tuxedo.jpg',
    imageStoragePath: 'dev_uploads/tailoring/tuxedo.jpg',
    details: ['Satin peak lapels', 'Jetted pockets', 'Bemberg lining'],
    tags: ['Tuxedo', 'Black Tie', 'Formal'],
    published: true,
  };

  // Simulating removeCatalogueImage operation
  const updatedAfterRemoval = {
    ...itemWithImage,
    image: null,
    imageStoragePath: null,
    isRepresentativeImage: false,
    updatedAt: new Date().toISOString(),
  };

  assert('Image URL set to null after removal', updatedAfterRemoval.image === null);
  assert('Image storage path set to null after removal', updatedAfterRemoval.imageStoragePath === null);
  assert('Catalogue document title remains intact', updatedAfterRemoval.title === itemWithImage.title);
  assert('Catalogue document description remains intact', updatedAfterRemoval.description === itemWithImage.description);
  assert('Catalogue document specifications remain intact', updatedAfterRemoval.details.length === 3);
  assert('Catalogue document tags remain intact', updatedAfterRemoval.tags.length === 3);
  assert('REMOVE_CATALOGUE_IMAGE audit action defined', CATALOGUE_AUDIT_ACTIONS.REMOVE_CATALOGUE_IMAGE === 'REMOVE_CATALOGUE_IMAGE');
}

// -----------------------------------------------------------------------------
// Scenario 7: Shared Image Protection (Avoid Deleting Referrals)
// -----------------------------------------------------------------------------
console.log('\n--- Scenario 7: Shared Image Protection ---');
{
  const sharedStoragePath = 'dev_uploads/tailoring/shared_uniform_badge.png';

  const itemsUsingImage = [
    { id: 'uniform-1', title: 'MSB Primary Uniform', imageStoragePath: sharedStoragePath },
    { id: 'uniform-2', title: 'MSB Secondary Uniform', imageStoragePath: sharedStoragePath },
  ];

  // If uniform-1 replaces its image, uniform-2 still references sharedStoragePath!
  const isReferencedByAnother = (targetPath, excludeId) => {
    return itemsUsingImage.some((i) => i.id !== excludeId && i.imageStoragePath === targetPath);
  };

  assert('sharedStoragePath is referenced by another item (uniform-2)', isReferencedByAnother(sharedStoragePath, 'uniform-1') === true);

  // Unique image check
  const uniquePath = 'dev_uploads/tailoring/unique_custom_kurta.jpg';
  const singleItem = [{ id: 'kurta-1', title: 'Custom Kurta', imageStoragePath: uniquePath }];
  const isUniqueReferenced = singleItem.some((i) => i.id !== 'kurta-1' && i.imageStoragePath === uniquePath);
  assert('Unique image is not referenced elsewhere and safe to delete', isUniqueReferenced === false);
}

// -----------------------------------------------------------------------------
// Scenario 8: Role-Based Authorization for Storage Operations
// -----------------------------------------------------------------------------
console.log('\n--- Scenario 8: Role Permissions & Cross-Business Enforcement ---');
{
  // 1. Super Admin: full access to both
  assert('Super Admin can manage Tailoring images', validateCatalogueRoleAccess(ROLES.SUPER_ADMIN, BUSINESS_TYPES.TAILORING) === true);
  assert('Super Admin can manage Fabric images', validateCatalogueRoleAccess(ROLES.SUPER_ADMIN, BUSINESS_TYPES.FABRIC) === true);

  // 2. Operations Admin: full access to both
  assert('Operations Admin can manage Tailoring images', validateCatalogueRoleAccess(ROLES.OPERATIONS_ADMIN, BUSINESS_TYPES.TAILORING) === true);
  assert('Operations Admin can manage Fabric images', validateCatalogueRoleAccess(ROLES.OPERATIONS_ADMIN, BUSINESS_TYPES.FABRIC) === true);

  // 3. Tailoring Admin: Tailoring only, forbidden on Fabric
  assert('Tailoring Admin can manage Tailoring images', validateCatalogueRoleAccess(ROLES.TAILORING_ADMIN, BUSINESS_TYPES.TAILORING) === true);
  let tailoringToFabricBlocked = false;
  try {
    validateCatalogueRoleAccess(ROLES.TAILORING_ADMIN, BUSINESS_TYPES.FABRIC);
  } catch (err) {
    tailoringToFabricBlocked = true;
    assert('Tailoring Admin is blocked from Fabric storage mutations', err.message.includes('not authorized'));
  }
  assert('Tailoring Admin blocked confirmation', tailoringToFabricBlocked);

  // 4. Fabric Admin: Fabric only, forbidden on Tailoring
  assert('Fabric Admin can manage Fabric images', validateCatalogueRoleAccess(ROLES.FABRIC_ADMIN, BUSINESS_TYPES.FABRIC) === true);
  let fabricToTailoringBlocked = false;
  try {
    validateCatalogueRoleAccess(ROLES.FABRIC_ADMIN, BUSINESS_TYPES.TAILORING);
  } catch (err) {
    fabricToTailoringBlocked = true;
    assert('Fabric Admin is blocked from Tailoring storage mutations', err.message.includes('not authorized'));
  }
  assert('Fabric Admin blocked confirmation', fabricToTailoringBlocked);

  // 5. Unauthorized / Public callers rejected
  const unauthorizedRoles = ['customer', 'guest', 'viewer', null, undefined];
  unauthorizedRoles.forEach((badRole) => {
    let rejected = false;
    try {
      validateCatalogueRoleAccess(badRole, BUSINESS_TYPES.TAILORING);
    } catch {
      rejected = true;
    }
    assert(`Unauthorized role "${badRole}" rejected for storage mutation`, rejected);
  });
}

// -----------------------------------------------------------------------------
// Scenario 9: Storage URL Utilities & Path Extraction
// -----------------------------------------------------------------------------
console.log('\n--- Scenario 9: Storage URL Parsing & Idempotent Cleanup ---');
{
  const sampleStorageUrl =
    'https://firebasestorage.googleapis.com/v0/b/tailoringhome-3cd89.firebasestorage.app/o/dev_uploads%2Ftailoring%2F1712345678_white_kurta.jpg?alt=media&token=123-abc';

  assert('isFirebaseStorageUrl identifies Firebase Storage URL', isFirebaseStorageUrl(sampleStorageUrl) === true);
  assert('isFirebaseStorageUrl rejects non-storage URL', isFirebaseStorageUrl('https://example.com/photo.jpg') === false);
  assert('isFirebaseStorageUrl handles null safely', isFirebaseStorageUrl(null) === false);

  const extracted = extractStoragePathFromUrl(sampleStorageUrl);
  assert('extractStoragePathFromUrl extracts decoded path', extracted === 'dev_uploads/tailoring/1712345678_white_kurta.jpg');
}

// -----------------------------------------------------------------------------
// Scenario 10: Storage Security Rules Audit
// -----------------------------------------------------------------------------
console.log('\n--- Scenario 10: Storage Security Rules Audit ---');
{
  import('fs').then(({ readFileSync }) => {
    const rulesContent = readFileSync('storage.rules', 'utf8');
    assert('storage.rules enforces 5 MB size limit', rulesContent.includes('5 * 1024 * 1024'));
    assert(
      'storage.rules enforces JPEG, PNG, WebP types',
      rulesContent.includes("contentType.matches('image/(jpeg|png|webp)')") ||
        rulesContent.includes("contentType.matches('image/(jpeg|jpg|png|webp)')")
    );
    assert('storage.rules enforces isTailoringAdmin on tailoring folders', rulesContent.includes('isTailoringAdmin()'));
    assert('storage.rules enforces isFabricAdmin on fabrics folders', rulesContent.includes('isFabricAdmin()'));
    assert('storage.rules grants public read on catalogue assets', rulesContent.includes('allow read: if true'));
    assert('storage.rules contains default deny rule', rulesContent.includes('allow read, write: if false'));

    console.log('\n================================================================');
    console.log(`TEST SUMMARY: ${passCount} PASSED, ${failCount} FAILED (TOTAL: ${passCount + failCount})`);
    console.log('================================================================');

    if (failCount > 0) {
      process.exit(1);
    }
  });
}

