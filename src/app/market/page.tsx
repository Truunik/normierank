import Link from "next/link";
import { rawDb } from "@/lib/db/client";
import { ApSankey, type SankeyNode, type SankeyLink } from "@/components/Sankey";

export const dynamic = "force-dynamic";

const ZERO_ADDR = "0x0000000000000000000000000000000000000000";

function shortAddr(a: string) {
  if (!a || a === ZERO_ADDR) return "—";
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

interface RecipientRow {
  receiver_token_id: number;
  ap: number;
  burns: number;
  tokens_consumed: number;
}

interface BurnerRow {
  owner: string;
  ap: number;
  burns: number;
  tokens_consumed: number;
}

interface FlowRow {
  owner: string;
  receiver_token_id: number;
  ap: number;
}

export default function MarketPage() {
  const totalsRow = rawDb
    .prepare(
      "SELECT COUNT(*) as total_burns, COALESCE(SUM(action_points), 0) as total_ap, COALESCE(SUM(token_count), 0) as total_tokens_burned FROM burn_commitments"
    )
    .get() as { total_burns: number; total_ap: number; total_tokens_burned: number };

  const totalBurnedTokens = (rawDb.prepare("SELECT COUNT(*) as c FROM burned_tokens").get() as {
    c: number;
  }).c;

  const recipients = rawDb
    .prepare(
      `SELECT receiver_token_id, SUM(action_points) as ap, COUNT(*) as burns, SUM(token_count) as tokens_consumed
       FROM burn_commitments
       WHERE action_points > 0
       GROUP BY receiver_token_id
       ORDER BY ap DESC
       LIMIT 15`
    )
    .all() as RecipientRow[];

  const burners = rawDb
    .prepare(
      `SELECT owner, SUM(action_points) as ap, COUNT(*) as burns, SUM(token_count) as tokens_consumed
       FROM burn_commitments
       WHERE action_points > 0
       GROUP BY owner
       ORDER BY ap DESC
       LIMIT 12`
    )
    .all() as BurnerRow[];

  const flows = rawDb
    .prepare(
      `SELECT owner, receiver_token_id, SUM(action_points) as ap
       FROM burn_commitments
       WHERE action_points > 0
       GROUP BY owner, receiver_token_id
       HAVING ap > 0`
    )
    .all() as FlowRow[];

  const burnerSet = new Set(burners.map((b) => b.owner));
  const recipientSet = new Set(recipients.map((r) => r.receiver_token_id));

  const sankeyNodes: SankeyNode[] = [
    ...burners.map((b) => ({
      id: `b:${b.owner}`,
      label: b.owner,
      side: "burner" as const,
      short: shortAddr(b.owner),
    })),
    ...recipients.map((r) => ({
      id: `r:${r.receiver_token_id}`,
      label: `Normie #${r.receiver_token_id}`,
      side: "recipient" as const,
      short: `#${r.receiver_token_id}`,
    })),
  ];

  const sankeyLinks: SankeyLink[] = flows
    .filter((f) => burnerSet.has(f.owner) && recipientSet.has(f.receiver_token_id))
    .map((f) => ({
      source: `b:${f.owner}`,
      target: `r:${f.receiver_token_id}`,
      value: Math.max(1, f.ap),
    }));

  const tier0 = (rawDb.prepare(
    "SELECT COUNT(*) as c FROM normies WHERE pixel_count < 490"
  ).get() as { c: number }).c;
  const tier1 = (rawDb.prepare(
    "SELECT COUNT(*) as c FROM normies WHERE pixel_count >= 490 AND pixel_count < 890"
  ).get() as { c: number }).c;
  const tier2 = (rawDb.prepare(
    "SELECT COUNT(*) as c FROM normies WHERE pixel_count >= 890"
  ).get() as { c: number }).c;

  return (
    <div className="mx-auto max-w-[1400px] px-6 pb-24 pt-8">
      <section>
        <h1 className="text-2xl font-bold tracking-tight">
          AP Market <span className="text-[var(--color-accent)]">Map</span>
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-zinc-400">
          action points are the secondary economy of normies. burned tokens distribute AP to a
          chosen recipient, who can spend it on pixel-level edits. this map traces every flow.
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-xs">
          <Stat label="total AP distributed" value={String(totalsRow.total_ap)} accent />
          <Stat label="burn commitments" value={String(totalsRow.total_burns)} />
          <Stat label="tokens burned" value={String(totalBurnedTokens)} />
          <Stat label="avg AP per burn" value={(totalsRow.total_ap / Math.max(1, totalsRow.total_burns)).toFixed(1)} />
        </div>
      </section>

      <section className="mt-10">
        <SectionTitle>flow · top 12 burners → top 15 recipients</SectionTitle>
        <p className="mt-1 text-xs text-zinc-500">
          link width is proportional to AP transferred. wallet → token. nodes outside the top set are aggregated out for clarity.
        </p>
        <div className="mt-3 rounded-md border border-[var(--color-edge)] bg-[var(--color-panel)] p-2">
          <ApSankey nodes={sankeyNodes} links={sankeyLinks} />
        </div>
      </section>

      <section className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div>
          <SectionTitle>top recipients · most AP received</SectionTitle>
          <Table
            headers={["normie", "AP", "burns", "tokens consumed"]}
            rows={recipients.map((r) => [
              <Link
                key="link"
                href={`/normie/${r.receiver_token_id}`}
                className="text-zinc-200 hover:text-[var(--color-accent)]"
              >
                #{r.receiver_token_id}
              </Link>,
              <span key="ap" className="text-[var(--color-accent)]">
                {r.ap}
              </span>,
              r.burns,
              r.tokens_consumed,
            ])}
          />
        </div>
        <div>
          <SectionTitle>top burners · most AP sent</SectionTitle>
          <Table
            headers={["wallet", "AP", "burns", "tokens consumed"]}
            rows={burners.map((b) => [
              <a
                key="addr"
                href={`https://etherscan.io/address/${b.owner}`}
                target="_blank"
                rel="noreferrer"
                className="text-zinc-200 hover:text-[var(--color-accent)]"
              >
                {shortAddr(b.owner)}
              </a>,
              <span key="ap" className="text-[var(--color-accent)]">
                {b.ap}
              </span>,
              b.burns,
              b.tokens_consumed,
            ])}
          />
        </div>
      </section>

      <section className="mt-10">
        <SectionTitle>burn tiers · pixel count thresholds</SectionTitle>
        <p className="mt-1 text-xs text-zinc-500">
          higher pixel counts unlock higher AP-yield tiers when burned.
          1% / 2% / 3% min, 4% max.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <TierCard label="tier 0" range="< 490 px" min="1%" count={tier0} />
          <TierCard label="tier 1" range="490 – 889 px" min="2%" count={tier1} />
          <TierCard label="tier 2" range="≥ 890 px" min="3%" count={tier2} />
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-sm border border-[var(--color-edge)] bg-[var(--color-panel)] px-3 py-1.5">
      <div className="text-[9px] uppercase tracking-wider text-zinc-500">{label}</div>
      <div
        className={`text-sm tabular-nums ${accent ? "text-[var(--color-accent)]" : "text-zinc-100"}`}
      >
        {value}
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="border-b border-[var(--color-edge)] pb-1 text-[11px] uppercase tracking-[0.2em] text-zinc-500">
      {children}
    </h2>
  );
}

function Table({
  headers,
  rows,
}: {
  headers: string[];
  rows: React.ReactNode[][];
}) {
  return (
    <div className="mt-3 overflow-hidden rounded-md border border-[var(--color-edge)]">
      <table className="w-full text-left text-xs">
        <thead className="bg-[var(--color-panel-2)] text-zinc-400">
          <tr>
            {headers.map((h, i) => (
              <th key={i} className={`px-3 py-2 ${i > 0 ? "text-right tabular-nums" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-[var(--color-edge)]">
              {r.map((c, j) => (
                <td
                  key={j}
                  className={`px-3 py-2 ${j > 0 ? "text-right tabular-nums" : ""}`}
                >
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TierCard({
  label,
  range,
  min,
  count,
}: {
  label: string;
  range: string;
  min: string;
  count: number;
}) {
  return (
    <div className="rounded-md border border-[var(--color-edge)] bg-[var(--color-panel)] p-3">
      <div className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</div>
      <div className="mt-1 text-lg font-semibold text-zinc-100">{range}</div>
      <div className="mt-2 flex items-center justify-between text-xs">
        <span className="text-zinc-500">min AP yield</span>
        <span className="text-[var(--color-accent)]">{min}</span>
      </div>
      <div className="mt-1 flex items-center justify-between text-xs">
        <span className="text-zinc-500">normies in tier</span>
        <span className="tabular-nums text-zinc-300">{count}</span>
      </div>
    </div>
  );
}
