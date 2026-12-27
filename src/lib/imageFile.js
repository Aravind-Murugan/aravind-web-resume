// Checks a file picked in /admin before it is accepted as an image.
//
// The file name and the browser's MIME type are only hints and can be wrong or faked, so the
// first bytes of the file decide what it really is. Nothing here runs the file: it is read as
// bytes, compared with the known image signatures, and (for SVG, which is text) scanned for
// scripting. Anything else is refused with a plain message.

import { encodeBytesBase64 } from './github.js';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const TYPES = {
  png: { ext: 'png', mime: 'image/png' },
  jpeg: { ext: 'jpg', mime: 'image/jpeg' },
  webp: { ext: 'webp', mime: 'image/webp' },
  gif: { ext: 'gif', mime: 'image/gif' },
  avif: { ext: 'avif', mime: 'image/avif' },
  svg: { ext: 'svg', mime: 'image/svg+xml' },
};

const ALLOWED_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'svg']);

/** Value for the file input's accept attribute (a hint for the file picker only). */
export const IMAGE_ACCEPT = '.png,.jpg,.jpeg,.webp,.gif,.avif,.svg,image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml';
export const IMAGE_TYPES_LABEL = 'PNG, JPG, WebP, GIF, AVIF or SVG';

const matches = (bytes, signature, offset = 0) => signature.every((byte, i) => bytes[offset + i] === byte);
const ascii = (bytes, start, end) => String.fromCharCode(...bytes.subarray(start, end));

function isAvif(bytes) {
  if (bytes.length < 16 || ascii(bytes, 4, 8) !== 'ftyp') return false;
  const boxSize = ((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0;
  const end = Math.min(Math.max(boxSize, 16), 64, bytes.length);
  if (['avif', 'avis'].includes(ascii(bytes, 8, 12))) return true;
  // The major brand can be something else (for example mif1) with avif listed as compatible.
  for (let i = 16; i + 4 <= end; i += 4) {
    if (ascii(bytes, i, i + 4) === 'avif') return true;
  }
  return false;
}

const SVG_START =
  /^\s*(?:<\?xml[\s\S]*?\?>\s*)?(?:<!--[\s\S]*?-->\s*)*(?:<!doctype[^>[]*>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg[\s>]/i;

/** 'png' | 'jpeg' | 'webp' | 'gif' | 'avif' | 'svg' | null, judged from the content only. */
export function sniffImageType(bytes) {
  if (matches(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (matches(bytes, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (ascii(bytes, 0, 6) === 'GIF87a' || ascii(bytes, 0, 6) === 'GIF89a') return 'gif';
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') return 'webp';
  if (isAvif(bytes)) return 'avif';
  let head = new TextDecoder().decode(bytes.subarray(0, 4096));
  head = head.replace(/^\uFEFF/, '');
  if (SVG_START.test(head)) return 'svg';
  return null;
}

// An SVG shown through <img> cannot run scripts, but one opened on its own address can.
// So anything that can run code or pull in other documents is refused.
const SVG_FORBIDDEN = [
  [/<\s*script/i, 'a script'],
  [/<\s*foreignObject/i, 'embedded HTML (foreignObject)'],
  [/<\s*(?:iframe|embed|object)\b/i, 'an embedded page or object'],
  [/<!entity/i, 'an entity declaration'],
  [/javascript\s*:/i, 'a javascript: link'],
  [/[\s"'/]on[a-z]+\s*=/i, 'an event handler attribute'],
];

/** An empty string when the SVG text looks safe, otherwise what is wrong with it. */
export function svgProblem(text) {
  for (const [pattern, what] of SVG_FORBIDDEN) {
    if (pattern.test(text)) return `This SVG contains ${what}, which is not allowed. Export a plain SVG without scripts.`;
  }
  return '';
}

/** The git blob sha-1 of the bytes: the id GitHub gives a file, used to tell if a file is already there. */
export async function gitBlobSha(bytes) {
  const header = new TextEncoder().encode(`blob ${bytes.length}\0`);
  const all = new Uint8Array(header.length + bytes.length);
  all.set(header, 0);
  all.set(bytes, header.length);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', all));
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

const fail = (error) => ({ ok: false, error });

/**
 * Validates a picked File. Resolves to { ok: false, error } or { ok: true, upload } where upload is
 * { value, path, bytes, mime, size, blobSha, dataUrl, saved }:
 *   value   what goes into the content file (for example img/hero-portrait-3f9a1c2b.webp)
 *   path    where the file is committed in the repository (public/ + value)
 * The name has the first characters of the git sha in it, so a changed picture always gets a new
 * address (no stale cache) and picking the same picture twice is the same file.
 */
export async function prepareImage(file, baseName) {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!file.name.includes('.') || !ALLOWED_EXTENSIONS.has(ext)) {
    return fail(`"${file.name}" is not an image file. Choose a ${IMAGE_TYPES_LABEL} file.`);
  }
  if (file.size === 0) return fail(`"${file.name}" is empty.`);
  if (file.size > MAX_IMAGE_BYTES) {
    const mb = (Math.ceil((file.size / (1024 * 1024)) * 10) / 10).toFixed(1); // rounded up, so it never reads as "5.0 MB" for a 5 MB limit
    return fail(`"${file.name}" is ${mb} MB. The limit is ${MAX_IMAGE_BYTES / (1024 * 1024)} MB: please shrink or compress it first.`);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImageType(bytes);
  if (!kind) return fail(`"${file.name}" does not contain a valid image, even though its name says so. Choose a ${IMAGE_TYPES_LABEL} file.`);
  if (kind === 'svg') {
    const problem = svgProblem(new TextDecoder().decode(bytes));
    if (problem) return fail(problem);
  }

  const { ext: finalExt, mime } = TYPES[kind];
  const blobSha = await gitBlobSha(bytes);
  const value = `img/${baseName}-${blobSha.slice(0, 8)}.${finalExt}`;
  return {
    ok: true,
    upload: {
      value,
      path: `public/${value}`,
      bytes,
      mime,
      size: bytes.length,
      blobSha,
      dataUrl: `data:${mime};base64,${encodeBytesBase64(bytes)}`,
      saved: false,
    },
  };
}
