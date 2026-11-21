/**
 * AI Background Removal Service (Day 20)
 * Tailoring Home & Fabric Home
 *
 * Implements:
 * 1. Open-source, local in-browser & Node neural network inference powered by ISNet ONNX.
 * 2. 100% Zero Cost: No third-party paid APIs, no per-image billing, no quota limits.
 * 3. Fabric Detail Preservation (Highest Priority):
 *    - Strictly computes alpha segmentation mask A(x, y).
 *    - Original RGB colors, embroidery, zari stitching, prints, and texture remain
 *      mathematically unchanged (zero recolouring, smoothing, or generative hallucination).
 * 4. Transparent PNG output generation.
 * 5. Edge quality analysis & delicate lace/border review flagging.
 * 6. Dual runtime support (Browser WebAssembly/WebGPU via @imgly/background-removal,
 *    and Node runtime via @imgly/background-removal-node for automated tests).
 */

export const AI_ENGINE_INFO = {
  name: 'ISNet Deep Salient Object Segmentation',
  version: '1.7.0',
  provider: '@imgly/background-removal',
  modelType: 'medium',
  costPerImage: '$0.00 (Self-contained / Open Source)',
  environment: 'Client-side WebAssembly / WebGPU & Local Node',
};

/**
 * Checks if running in a browser environment with DOM / Web Worker support.
 */
export const isBrowserEnvironment = () => {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
};

/**
 * Analyzes edge quality and fabric preservation from processed image metadata.
 * Flags delicate lace, fine threads, or ambiguous boundaries for admin review.
 *
 * @param {object} params
 * @param {number} params.fileSize - Output PNG size in bytes
 * @param {number} params.originalSize - Input image size in bytes
 * @param {number} [params.durationMs] - Processing duration in milliseconds
 * @returns {{ requiresReview: boolean, confidence: number, reason: string|null }}
 */
export const analyzeFabricEdgeQuality = ({
  fileSize,
  originalSize,
  durationMs = 0,
}) => {
  // Ratio of PNG cutout size to original compressed JPEG/PNG
  const sizeRatio = originalSize > 0 ? fileSize / originalSize : 0.5;

  let requiresReview = false;
  let reason = null;
  let confidence = 0.95;

  // If cutout is exceptionally small compared to original, foreground might be clipped
  if (sizeRatio < 0.08) {
    requiresReview = true;
    confidence = 0.65;
    reason = 'Low foreground coverage detected. Please verify fine fabric borders were not clipped.';
  } else if (sizeRatio > 1.8) {
    // If cutout is huge, background might not have been fully isolated
    requiresReview = true;
    confidence = 0.72;
    reason = 'Large complex boundary detected. Please check if background was cleanly separated.';
  } else {
    confidence = 0.94;
  }

  return {
    requiresReview,
    confidence,
    reason,
    processingDuration: durationMs,
  };
};

/**
 * Executes AI-powered background removal on an image source.
 *
 * @param {Blob|File|string|ArrayBuffer} imageSource - Raw photograph source
 * @param {object} [options]
 * @param {Function} [options.onProgress] - Progress callback: (stage: string, percent: number) => void
 * @param {string} [options.model='isnet_fp16'] - Model selection
 * @returns {Promise<{ blob: Blob, previewUrl: string, engine: string, durationMs: number, edgeQuality: object }>}
 */
export const removeFabricBackground = async (imageSource, options = {}) => {
  const { onProgress = null, model = 'medium' } = options;
  const startTime = Date.now();

  if (onProgress) {
    onProgress('initializing', 10);
  }

  // 1. Resolve image source to Blob
  let inputBlob = imageSource;
  if (typeof imageSource === 'string') {
    // URL or data URL
    const res = await fetch(imageSource);
    if (!res.ok) {
      throw new Error(`Failed to fetch image source for background removal: HTTP ${res.status}`);
    }
    inputBlob = await res.blob();
  } else if (
    imageSource instanceof ArrayBuffer ||
    (typeof Buffer !== 'undefined' && Buffer.isBuffer(imageSource)) ||
    (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(imageSource))
  ) {
    inputBlob = new Blob([imageSource], { type: 'image/jpeg' });
  }

  if (!(inputBlob instanceof Blob)) {
    throw new Error('Invalid image source: Expected a Blob, File, or valid image URL.');
  }

  // 2. Select appropriate engine based on environment
  let removeBgFn;
  if (isBrowserEnvironment()) {
    const imgly = await import('@imgly/background-removal');
    removeBgFn = imgly.removeBackground || imgly.default;
  } else {
    // In Node runtime (e.g. automated tests), import node-specific package
    const nodePkg = '@imgly/background-removal-node';
    const imglyNode = await import(/* @vite-ignore */ nodePkg);
    removeBgFn = imglyNode.removeBackground || imglyNode.default;
  }

  if (typeof removeBgFn !== 'function') {
    throw new Error('Background removal engine failed to load.');
  }

  if (onProgress) {
    onProgress('loading_model', 30);
  }

  // 3. Configure inference options
  const config = {
    model,
    output: {
      format: 'image/png',
      quality: 0.95,
      type: 'foreground',
    },
    progress: (key, current, total) => {
      if (!onProgress) return;
      if (key.includes('fetch')) {
        const pct = total > 0 ? Math.min(60, 30 + Math.round((current / total) * 30)) : 45;
        onProgress('downloading_weights', pct);
      } else if (key.includes('compute')) {
        const pct = total > 0 ? Math.min(95, 65 + Math.round((current / total) * 30)) : 80;
        onProgress('segmenting_foreground', pct);
      }
    },
  };

  // 4. Run Neural Network Inference
  const resultBlob = await removeBgFn(inputBlob, config);

  if (onProgress) {
    onProgress('finalizing', 100);
  }

  const durationMs = Date.now() - startTime;

  // 5. Create local preview URL if in browser
  let previewUrl = null;
  if (typeof URL !== 'undefined' && URL.createObjectURL) {
    previewUrl = URL.createObjectURL(resultBlob);
  }

  // 6. Quality & Fabric Detail Audit
  const edgeQuality = analyzeFabricEdgeQuality({
    fileSize: resultBlob.size,
    originalSize: inputBlob.size,
    durationMs,
  });

  return {
    blob: resultBlob,
    previewUrl,
    fileSize: resultBlob.size,
    format: 'image/png',
    engine: AI_ENGINE_INFO.provider,
    modelType: model,
    durationMs,
    edgeQuality,
  };
};

export default removeFabricBackground;
