// Snapshot governance history for a wallet, read in the browser from Snapshot's
// public hub (no key; the limit is per visitor). https://docs.snapshot.box/tools/api

const SNAPSHOT_HUB = "https://hub.snapshot.org/graphql";

export interface SnapshotSpace {
  id: string;
  name: string;
}

export interface SnapshotVote {
  id: string;
  created: number;
  choiceLabel: string;
  votingPower: number;
  proposalId: string;
  title: string;
  state: string;
  space: SnapshotSpace;
}

export interface SnapshotProposal {
  id: string;
  title: string;
  state: string;
  created: number;
  votes: number;
  space: SnapshotSpace;
}

export interface SnapshotSummary {
  address: string;
  votesCount: number;
  proposalsCount: number;
  lastVote: number | null;
  spaces: SnapshotSpace[];
  votes: SnapshotVote[];
  proposals: SnapshotProposal[];
}

const QUERY = `query($a: String!) {
  users(where: { id: $a }) { votesCount proposalsCount lastVote }
  votes(first: 30, where: { voter: $a }, orderBy: "created", orderDirection: desc) {
    id created choice vp
    proposal { id title type state choices space { id name } }
  }
  follows(first: 100, where: { follower: $a }) { space { id name } }
  proposals(first: 10, where: { author: $a }, orderBy: "created", orderDirection: desc) {
    id title state created votes space { id name }
  }
}`;

/** What the voter picked, in words, for every Snapshot voting type. */
export function describeChoice(choice: unknown, choices: unknown): string {
  const names = Array.isArray(choices) ? choices.map((c) => String(c)) : [];
  const nameAt = (n: unknown) => {
    const index = Number(n);
    return Number.isInteger(index) ? names[index - 1] : undefined;
  };
  if (typeof choice === "number") return nameAt(choice) ?? "Voted";
  if (Array.isArray(choice)) {
    const picked = choice.map(nameAt).filter((n): n is string => !!n);
    const first = picked[0];
    if (!first) return "Voted";
    return picked.length > 1 ? `${first} +${picked.length - 1}` : first;
  }
  if (choice && typeof choice === "object") {
    const top = Object.entries(choice as Record<string, unknown>)
      .map(([k, weight]) => ({ name: nameAt(k), weight: Number(weight) || 0 }))
      .filter((e) => e.name && e.weight > 0)
      .sort((a, b) => b.weight - a.weight);
    const first = top[0]?.name;
    if (!first) return "Voted";
    return top.length > 1 ? `${first} +${top.length - 1}` : first;
  }
  // Private (shielded) votes arrive encrypted until the proposal closes.
  return "Voted";
}

export function snapshotSpaceAvatar(spaceId: string): string {
  return `https://cdn.stamp.fyi/space/${encodeURIComponent(spaceId)}?s=96`;
}

export function snapshotProposalUrl(spaceId: string, proposalId: string): string {
  return `https://snapshot.box/#/s:${spaceId}/proposal/${proposalId}`;
}

export function snapshotProfileUrl(address: string): string {
  return `https://snapshot.box/#/profile/${address}`;
}

const space = (raw: any): SnapshotSpace => ({
  id: String(raw?.id ?? ""),
  name: String(raw?.name || raw?.id || "Unknown space"),
});

export async function fetchSnapshotSummary(address: string, signal?: AbortSignal): Promise<SnapshotSummary | null> {
  const response = await fetch(SNAPSHOT_HUB, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: QUERY, variables: { a: address } }),
    ...(signal ? { signal } : {}),
  });
  if (!response.ok) throw new Error(`Snapshot answered ${response.status}`);
  const json: any = await response.json();
  const data = json?.data;
  if (!data) throw new Error("Snapshot returned no data");

  const user = data.users?.[0];
  const votes: SnapshotVote[] = (data.votes || [])
    .filter((v: any) => v?.proposal?.id)
    .map((v: any) => ({
      id: String(v.id),
      created: Number(v.created) || 0,
      choiceLabel: describeChoice(v.choice, v.proposal.choices),
      votingPower: Number(v.vp) || 0,
      proposalId: String(v.proposal.id),
      title: String(v.proposal.title || "Untitled proposal"),
      state: String(v.proposal.state || ""),
      space: space(v.proposal.space),
    }));
  const proposals: SnapshotProposal[] = (data.proposals || []).map((p: any) => ({
    id: String(p.id),
    title: String(p.title || "Untitled proposal"),
    state: String(p.state || ""),
    created: Number(p.created) || 0,
    votes: Number(p.votes) || 0,
    space: space(p.space),
  }));

  const spaces = new Map<string, SnapshotSpace>();
  for (const s of [
    ...votes.map((v) => v.space),
    ...proposals.map((p) => p.space),
    ...(data.follows || []).map((f: any) => space(f?.space)),
  ]) {
    if (s.id && !spaces.has(s.id)) spaces.set(s.id, s);
  }

  const summary: SnapshotSummary = {
    address,
    votesCount: Math.max(Number(user?.votesCount) || 0, votes.length),
    proposalsCount: Math.max(Number(user?.proposalsCount) || 0, proposals.length),
    lastVote: Number(user?.lastVote) || votes[0]?.created || null,
    spaces: [...spaces.values()],
    votes,
    proposals,
  };
  const empty = summary.votesCount === 0 && summary.proposalsCount === 0 && summary.spaces.length === 0;
  return empty ? null : summary;
}
