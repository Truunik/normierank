import type {
  TraitsResponse,
  MetadataResponse,
  OwnerResponse,
  CanvasInfoResponse,
  BurnCommitmentResponse,
  BurnedTokenResponse,
  TransformVersionResponse,
  CanvasStatusResponse,
  HistoryStatsResponse,
} from './types';

export class NormiesApiError extends Error {
  constructor(public status: number, public path: string, public body?: string) {
    super(`API ${status} ${path}${body ? `: ${body.slice(0, 200)}` : ''}`);
  }
}

const BASE_URL = process.env.NORMIES_API ?? 'https://api.normies.art';

const RPM = Number(process.env.NORMIES_RPM ?? 50);
const MIN_INTERVAL_MS = Math.ceil(60_000 / RPM);
const MAX_RETRIES = 5;

let lastReqAt = 0;
let chain: Promise<void> = Promise.resolve();

function gate(): Promise<void> {
  const next = chain.then(async () => {
    const now = Date.now();
    const wait = Math.max(0, lastReqAt + MIN_INTERVAL_MS - now);
    if (wait > 0) await sleep(wait);
    lastReqAt = Date.now();
  });
  chain = next.catch(() => undefined);
  return next;
}

function sleep(ms: number) {
  return new Promise<void>((r) => setTimeout(r, ms));
}

async function backoffWait(attempt: number) {
  const ms = Math.min(30_000, 1000 * 2 ** attempt) + Math.floor(Math.random() * 500);
  await sleep(ms);
}

async function getJson<T>(path: string): Promise<T> {
  let attempt = 0;
  while (true) {
    await gate();
    const url = `${BASE_URL}${path}`;
    let res: Response;
    try {
      res = await fetch(url, { headers: { accept: 'application/json' } });
    } catch (e) {
      attempt++;
      if (attempt > MAX_RETRIES) throw e;
      await backoffWait(attempt);
      continue;
    }
    if (res.ok) {
      return (await res.json()) as T;
    }
    if (res.status === 429 || res.status >= 500) {
      attempt++;
      if (attempt > MAX_RETRIES) throw new NormiesApiError(res.status, path);
      await backoffWait(attempt);
      continue;
    }
    const body = await res.text().catch(() => '');
    throw new NormiesApiError(res.status, path, body);
  }
}

async function getText(path: string): Promise<string> {
  let attempt = 0;
  while (true) {
    await gate();
    let res: Response;
    try {
      res = await fetch(`${BASE_URL}${path}`);
    } catch (e) {
      attempt++;
      if (attempt > MAX_RETRIES) throw e;
      await backoffWait(attempt);
      continue;
    }
    if (res.ok) return await res.text();
    if (res.status === 429 || res.status >= 500) {
      attempt++;
      if (attempt > MAX_RETRIES) throw new NormiesApiError(res.status, path);
      await backoffWait(attempt);
      continue;
    }
    throw new NormiesApiError(res.status, path);
  }
}

export const normiesApi = {
  traits: (id: number) => getJson<TraitsResponse>(`/normie/${id}/traits`),
  traitsBinary: (id: number) => getText(`/normie/${id}/traits/binary`),
  metadata: (id: number) => getJson<MetadataResponse>(`/normie/${id}/metadata`),
  owner: (id: number) => getJson<OwnerResponse>(`/normie/${id}/owner`),
  canvasInfo: (id: number) => getJson<CanvasInfoResponse>(`/normie/${id}/canvas/info`),
  originalPixels: (id: number) => getText(`/normie/${id}/original/pixels`),
  pixels: (id: number) => getText(`/normie/${id}/pixels`),
  versions: (id: number, limit = 100, offset = 0) =>
    getJson<TransformVersionResponse[]>(`/history/normie/${id}/versions?limit=${limit}&offset=${offset}`),
  burns: (limit = 100, offset = 0) =>
    getJson<BurnCommitmentResponse[]>(`/history/burns?limit=${limit}&offset=${offset}`),
  burnsByCommit: (commitId: string) =>
    getJson<BurnCommitmentResponse>(`/history/burns/${commitId}`),
  burnedTokens: (limit = 200, offset = 0) =>
    getJson<BurnedTokenResponse[]>(`/history/burned-tokens?limit=${limit}&offset=${offset}`),
  canvasStatus: () => getJson<CanvasStatusResponse>(`/canvas/status`),
  stats: () => getJson<HistoryStatsResponse>(`/history/stats`),
};
