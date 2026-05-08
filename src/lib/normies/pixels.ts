export const PIXEL_COUNT = 1600;
export const PIXEL_BYTES = 200;

export function pixelStringToBuffer(s: string): Buffer {
  if (s.length !== PIXEL_COUNT) {
    throw new Error(`Expected ${PIXEL_COUNT} pixels, got ${s.length}`);
  }
  const buf = Buffer.alloc(PIXEL_BYTES);
  for (let i = 0; i < PIXEL_COUNT; i++) {
    if (s.charCodeAt(i) === 49 /* '1' */) {
      buf[i >> 3] |= 1 << (7 - (i & 7));
    }
  }
  return buf;
}

export function bufferToPixelString(buf: Buffer): string {
  if (buf.length !== PIXEL_BYTES) {
    throw new Error(`Expected ${PIXEL_BYTES} bytes, got ${buf.length}`);
  }
  let out = '';
  for (let i = 0; i < PIXEL_COUNT; i++) {
    out += (buf[i >> 3] >> (7 - (i & 7))) & 1 ? '1' : '0';
  }
  return out;
}

export function popcount(buf: Buffer): number {
  let c = 0;
  for (let i = 0; i < buf.length; i++) {
    let v = buf[i];
    v = v - ((v >> 1) & 0x55);
    v = (v & 0x33) + ((v >> 2) & 0x33);
    c += (v + (v >> 4)) & 0x0f;
  }
  return c;
}

export function hammingDistance(a: Buffer, b: Buffer): number {
  if (a.length !== b.length) {
    throw new Error(`Buffer length mismatch: ${a.length} vs ${b.length}`);
  }
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    let v = a[i] ^ b[i];
    v = v - ((v >> 1) & 0x55);
    v = (v & 0x33) + ((v >> 2) & 0x33);
    d += (v + (v >> 4)) & 0x0f;
  }
  return d;
}

export function similarity(a: Buffer, b: Buffer): number {
  return 1 - hammingDistance(a, b) / PIXEL_COUNT;
}
