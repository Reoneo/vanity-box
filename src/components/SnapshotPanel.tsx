import { ExternalLink, FileText, Users, Vote } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import {
  snapshotProfileUrl,
  snapshotProposalUrl,
  snapshotSpaceAvatar,
  type SnapshotSpace,
  type SnapshotSummary,
} from "@/lib/snapshot";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

const ago = (seconds: number) =>
  seconds ? formatDistanceToNow(new Date(seconds * 1000), { addSuffix: true }) : "";

/** One-line summary used on the Reputation list row. */
export function snapshotSummaryLine(data: SnapshotSummary): string {
  const parts = [`${data.votesCount.toLocaleString()} ${data.votesCount === 1 ? "vote" : "votes"}`];
  if (data.proposalsCount > 0) {
    parts.push(`${data.proposalsCount.toLocaleString()} ${data.proposalsCount === 1 ? "proposal" : "proposals"}`);
  }
  if (data.spaces.length > 0) parts.push(`${data.spaces.length} ${data.spaces.length === 1 ? "space" : "spaces"}`);
  return parts.join(" · ");
}

function SpaceAvatar({ space, className }: { space: SnapshotSpace; className: string }) {
  return (
    <img
      src={snapshotSpaceAvatar(space.id)}
      alt=""
      loading="lazy"
      className={`${className} rounded-full object-cover bg-muted border border-[#D4AF37]/30 shrink-0`}
    />
  );
}

function StateBadge({ state }: { state: string }) {
  const active = state === "active";
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
        active ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-muted text-muted-foreground"
      }`}
    >
      {state || "closed"}
    </span>
  );
}

export function SnapshotPanel({ data }: { data: SnapshotSummary }) {
  const stats = [
    { label: "Votes cast", value: data.votesCount, icon: Vote },
    { label: "Proposals", value: data.proposalsCount, icon: FileText },
    { label: "Spaces", value: data.spaces.length, icon: Users },
  ];

  return (
    <div className="space-y-5 max-w-xl mx-auto pb-20">
      {/* Headline numbers */}
      <div className="grid grid-cols-3 gap-2">
        {stats.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="rounded-2xl bg-gradient-to-br from-[#D4AF37] to-[#F4E4BC] text-black p-3 text-center shadow-sm"
          >
            <Icon className="w-4 h-4 mx-auto mb-1 opacity-70" />
            <div className="text-2xl font-bold leading-none tabular-nums">{compact.format(value)}</div>
            <div className="text-[11px] font-medium text-black/70 mt-1">{label}</div>
          </div>
        ))}
      </div>

      {data.lastVote && (
        <p className="text-center text-xs text-muted-foreground">Last voted {ago(data.lastVote)}</p>
      )}

      {/* Spaces */}
      {data.spaces.length > 0 && (
        <section>
          <h4 className="text-[11px] uppercase tracking-wide text-muted-foreground mb-2">Spaces</h4>
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
            {data.spaces.map((space) => (
              <a
                key={space.id}
                href={`https://snapshot.box/#/s:${space.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 flex items-center gap-2 rounded-full border border-[#D4AF37]/30 bg-card pl-1 pr-3 py-1 hover:border-[#D4AF37]/70 hover:bg-[#D4AF37]/5 transition-colors"
              >
                <SpaceAvatar space={space} className="w-6 h-6" />
                <span className="text-xs font-medium text-foreground max-w-[120px] truncate">{space.name}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Recent votes */}
      {data.votes.length > 0 && (
        <section>
          <h4 className="text-[11px] uppercase tracking-wide text-muted-foreground mb-2">Recent votes</h4>
          <ul className="space-y-2">
            {data.votes.map((vote) => (
              <li key={vote.id}>
                <a
                  href={snapshotProposalUrl(vote.space.id, vote.proposalId)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-2xl border border-[#D4AF37]/30 bg-card p-3 hover:border-[#D4AF37]/70 hover:bg-[#D4AF37]/5 transition-colors"
                >
                  <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 mb-2">
                    <SpaceAvatar space={vote.space} className="w-5 h-5" />
                    <span className="text-xs text-muted-foreground truncate">
                      {vote.space.name} · {ago(vote.created)}
                    </span>
                    <StateBadge state={vote.state} />
                  </div>
                  <p className="text-sm font-medium text-foreground leading-snug line-clamp-2">{vote.title}</p>
                  <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <span className="justify-self-start max-w-full truncate rounded-full bg-[#D4AF37]/15 text-[#8a6d12] dark:text-[#D4AF37] px-2.5 py-0.5 text-xs font-semibold">
                      {vote.choiceLabel}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {compact.format(vote.votingPower)} voting power
                    </span>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Proposals written */}
      {data.proposals.length > 0 && (
        <section>
          <h4 className="text-[11px] uppercase tracking-wide text-muted-foreground mb-2">Proposals written</h4>
          <ul className="space-y-2">
            {data.proposals.map((proposal) => (
              <li key={proposal.id}>
                <a
                  href={snapshotProposalUrl(proposal.space.id, proposal.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block rounded-2xl border border-[#D4AF37]/30 bg-card p-3 hover:border-[#D4AF37]/70 hover:bg-[#D4AF37]/5 transition-colors"
                >
                  <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 mb-2">
                    <SpaceAvatar space={proposal.space} className="w-5 h-5" />
                    <span className="text-xs text-muted-foreground truncate">
                      {proposal.space.name} · {ago(proposal.created)}
                    </span>
                    <StateBadge state={proposal.state} />
                  </div>
                  <p className="text-sm font-medium text-foreground leading-snug line-clamp-2">{proposal.title}</p>
                  <p className="mt-2 text-xs text-muted-foreground tabular-nums">
                    {proposal.votes.toLocaleString()} {proposal.votes === 1 ? "vote" : "votes"}
                  </p>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <a
        href={snapshotProfileUrl(data.address)}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/40 hover:bg-[#D4AF37]/10 text-foreground font-medium py-2.5 transition-colors"
      >
        <ExternalLink className="w-4 h-4" /> View on Snapshot
      </a>
    </div>
  );
}
