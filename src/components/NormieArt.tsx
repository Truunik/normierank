import { bufferToPixelString } from "@/lib/normies/pixels";

interface Run {
  x: number;
  y: number;
  w: number;
}

function pixelsToRuns(buf: Buffer): Run[] {
  const s = bufferToPixelString(buf);
  const runs: Run[] = [];
  for (let y = 0; y < 40; y++) {
    let start = -1;
    for (let x = 0; x < 40; x++) {
      const on = s.charCodeAt(y * 40 + x) === 49;
      if (on && start === -1) start = x;
      if (!on && start !== -1) {
        runs.push({ x: start, y, w: x - start });
        start = -1;
      }
    }
    if (start !== -1) runs.push({ x: start, y, w: 40 - start });
  }
  return runs;
}

export function NormieArt({
  buf,
  className = "",
  color = "currentColor",
}: {
  buf: Buffer | null;
  className?: string;
  color?: string;
}) {
  if (!buf) {
    return (
      <div
        className={`flex items-center justify-center bg-[var(--color-panel-2)] text-[10px] text-zinc-600 ${className}`}
      >
        no pixels
      </div>
    );
  }
  const runs = pixelsToRuns(buf);
  return (
    <svg
      viewBox="0 0 40 40"
      shapeRendering="crispEdges"
      className={className}
      preserveAspectRatio="xMidYMid meet"
    >
      <rect width="40" height="40" fill="var(--color-panel-2)" />
      <g fill={color}>
        {runs.map((r, i) => (
          <rect key={i} x={r.x} y={r.y} width={r.w} height={1} />
        ))}
      </g>
    </svg>
  );
}

export function NormieDiff({
  original,
  current,
  className = "",
}: {
  original: Buffer | null;
  current: Buffer | null;
  className?: string;
}) {
  if (!original || !current) return null;
  const o = bufferToPixelString(original);
  const c = bufferToPixelString(current);
  const added: Run[] = [];
  const removed: Run[] = [];
  const sameOn: Run[] = [];
  for (let y = 0; y < 40; y++) {
    let aStart = -1, rStart = -1, sStart = -1;
    for (let x = 0; x < 40; x++) {
      const oOn = o.charCodeAt(y * 40 + x) === 49;
      const cOn = c.charCodeAt(y * 40 + x) === 49;
      const isAdd = !oOn && cOn;
      const isRem = oOn && !cOn;
      const isSame = oOn && cOn;
      const flush = (arr: Run[], s: number, end: number) => {
        if (s !== -1) arr.push({ x: s, y, w: end - s });
      };
      if (isAdd) {
        if (aStart === -1) aStart = x;
      } else {
        flush(added, aStart, x); aStart = -1;
      }
      if (isRem) {
        if (rStart === -1) rStart = x;
      } else {
        flush(removed, rStart, x); rStart = -1;
      }
      if (isSame) {
        if (sStart === -1) sStart = x;
      } else {
        flush(sameOn, sStart, x); sStart = -1;
      }
    }
    if (aStart !== -1) added.push({ x: aStart, y, w: 40 - aStart });
    if (rStart !== -1) removed.push({ x: rStart, y, w: 40 - rStart });
    if (sStart !== -1) sameOn.push({ x: sStart, y, w: 40 - sStart });
  }
  return (
    <svg
      viewBox="0 0 40 40"
      shapeRendering="crispEdges"
      className={className}
      preserveAspectRatio="xMidYMid meet"
    >
      <rect width="40" height="40" fill="var(--color-panel-2)" />
      <g fill="#52525b">
        {sameOn.map((r, i) => (
          <rect key={`s${i}`} x={r.x} y={r.y} width={r.w} height={1} />
        ))}
      </g>
      <g fill="var(--color-accent)">
        {added.map((r, i) => (
          <rect key={`a${i}`} x={r.x} y={r.y} width={r.w} height={1} />
        ))}
      </g>
      <g fill="var(--color-bad)">
        {removed.map((r, i) => (
          <rect key={`r${i}`} x={r.x} y={r.y} width={r.w} height={1} />
        ))}
      </g>
    </svg>
  );
}
