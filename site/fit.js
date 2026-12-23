// The search that makes a picture fit a byte limit. No DOM here, so it can be tested in Node.

// Printed dimensions only; these presets do not configure encoder DPI.
export const photoPresets = [
  {
    id: 'uk-passport', label: 'UK passport', widthMm: 35, heightMm: 45,
    source: 'https://www.gov.uk/photos-for-passports/photo-requirements',
  },
  {
    id: 'us-passport', label: 'US passport', widthMm: 50.8, heightMm: 50.8,
    source: 'https://travel.state.gov/en/passports/apply/help/photos.html',
  },
  {
    id: 'ca-passport', label: 'Canadian passport', widthMm: 50, heightMm: 70,
    source: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/canadian-passports/photos.html',
  },
];

export function presetPixels({ widthMm, heightMm }) {
  return { width: Math.round(widthMm * 300 / 25.4), height: Math.round(heightMm * 300 / 25.4) };
}

function parseSize(text) {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*(b|kb|k|mb|m)?\s*$/i.exec(String(text));
  if (!m) throw new Error('Write a size such as 200 KB or 1.5 MB');
  const unit = (m[2] || 'kb').toLowerCase();
  const n = Math.floor(Number(m[1].replace(',', '.')) * (unit === 'b' ? 1 : unit.startsWith('k') ? 1000 : 1e6));
  if (!Number.isSafeInteger(n)) throw new Error('Write a size such as 200 KB or 1.5 MB');
  return n;
}

/** Reads "200", "200 KB", "1.5mb" into bytes. Plain numbers are KB (1000 bytes). */
export function parseLimit(text) {
  const n = parseSize(text);
  if (n < 1000) throw new Error('The limit must be at least 1 KB');
  return n;
}

/** A blank field leaves the minimum unset. */
export function parseMinimum(text) {
  if (!String(text).trim()) return 0;
  const n = parseSize(text);
  if (n < 1) throw new Error('The minimum size must be at least 1 byte');
  return n;
}

/** Largest size inside maxW x maxH with the same shape. Never enlarges. */
export function fitInside(w, h, maxW = Infinity, maxH = Infinity) {
  const s = Math.min(1, (maxW || Infinity) / w, (maxH || Infinity) / h);
  return { width: Math.max(1, Math.round(w * s)), height: Math.max(1, Math.round(h * s)) };
}

/** Centre crop of a w x h picture to an exact shape. */
export function cropTo(w, h, outW, outH) {
  const want = outW / outH;
  const cw = Math.min(w, h * want);
  const ch = cw / want;
  return { x: (w - cw) / 2, y: (h - ch) / 2, width: cw, height: ch };
}

/**
 * Finds the best-looking encode between `minBytes` and `limit`: the highest quality at the largest size,
 * and only shrinks the picture when quality would drop below `minQuality`.
 * @param {(width: number, height: number, quality: number) => Promise<{ size: number }>} encode
 * @param {{ width: number, height: number, limit: number, minBytes?: number, minQuality?: number, fixedSize?: boolean }} o
 */
export async function fitToLimit(encode, { width, height, limit, minBytes = 0, minQuality = 0.55, fixedSize = false }) {
  if (!Number.isSafeInteger(minBytes) || minBytes < 0) throw new Error('The minimum size must be a non-negative number of bytes');
  if (minBytes > limit) throw new Error('The minimum size cannot exceed the maximum size');
  let scale = 1;
  for (let round = 0; round < 24; round++) {
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    const result = (blob, quality) => ({ blob, width: w, height: h, quality });
    let lo = fixedSize ? 0.05 : minQuality;
    let hi = 0.95;
    const top = await encode(w, h, hi);
    let low;
    if (top.size <= limit) {
      if (top.size >= minBytes) return result(top, hi);
      // Only try the encoder's full quality when the usual ceiling is too small.
      lo = hi;
      hi = 1;
      const full = await encode(w, h, hi);
      if (full.size < minBytes) break;
      if (full.size <= limit) return result(full, hi);
      low = top;
    } else {
      low = await encode(w, h, lo);
    }
    if (low.size <= limit) {
      let best = result(low, lo);
      for (let i = 0; i < 7; i++) {
        const q = (lo + hi) / 2;
        const b = await encode(w, h, q);
        if (b.size <= limit) {
          best = result(b, q);
          lo = q;
        } else hi = q;
      }
      if (best.blob.size >= minBytes) return best;
      if (fixedSize) break;
    }
    if (fixedSize) throw new Error(`${w}x${h} cannot fit in ${Math.round(limit / 1000)} KB. Raise the limit or lower the pixel size.`);
    if (w <= 16 || h <= 16) break;
    // Bytes grow roughly with area, so jump close to the answer.
    scale *= Math.min(0.9, Math.max(0.4, Math.sqrt(limit / low.size)));
  }
  if (minBytes) throw new Error('This picture could not reach the minimum within the size range. Try a wider range or a different format.');
  throw new Error('This picture cannot be made that small');
}
