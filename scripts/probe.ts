import { normiesApi, NormiesApiError } from '../src/lib/normies/client';
import { pixelStringToBuffer, popcount } from '../src/lib/normies/pixels';
import { parseAttributes } from '../src/lib/normies/types';

async function main() {
  console.log('=== global ===');
  const stats = await normiesApi.stats();
  console.log('stats:', stats);
  const status = await normiesApi.canvasStatus();
  console.log('canvas/status:', status);

  console.log('\n=== metadata for live token 0 ===');
  const meta0 = await normiesApi.metadata(0);
  const parsed0 = parseAttributes(meta0.attributes);
  console.log('parsed:', parsed0);
  const owner0 = await normiesApi.owner(0);
  console.log('owner:', owner0);

  console.log('\n=== metadata for burned token 42 ===');
  const meta42 = await normiesApi.metadata(42).catch((e) => `error: ${e.message}`);
  console.log('metadata 42:', typeof meta42 === 'string' ? meta42 : parseAttributes(meta42.attributes));
  try {
    const owner42 = await normiesApi.owner(42);
    console.log('owner 42:', owner42);
  } catch (e) {
    if (e instanceof NormiesApiError) {
      console.log(`owner 42 -> ${e.status} (expected for burned tokens)`);
    } else throw e;
  }

  console.log('\n=== sweep burned-tokens (page 1) ===');
  const burnedPage = await normiesApi.burnedTokens(50, 0);
  console.log('first 50 burned tokens, sample:', burnedPage.slice(0, 3));
  console.log('total returned in page:', burnedPage.length);

  console.log('\n=== original pixels for token 0 ===');
  const orig = await normiesApi.originalPixels(0);
  const buf = pixelStringToBuffer(orig);
  console.log('originalPixels: len=%d popcount=%d head=%s', orig.length, popcount(buf), orig.slice(0, 40));

  console.log('\n=== burns page 1 ===');
  const burns = await normiesApi.burns(3, 0);
  console.log('first 3 burns:');
  console.log(JSON.stringify(burns, null, 2));
}

main().catch((e) => {
  console.error('probe failed:', e);
  process.exit(1);
});
