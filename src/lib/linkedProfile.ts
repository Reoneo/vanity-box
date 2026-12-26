const UD_CONTRACTS = new Set([
  '0x049aba7510f45ba5b64ea9e658e342f904db358d',
  '0xd1e5b0ff1287aa9f9a268759062e4ab08b9dacbe',
  '0xa9a6a3626993d487d2dbda3173cf58ca1a9d9e9f',
  '0xc3c2bce847f56b7f8f9bd9ae8651b9b8f786af07',
]);

/** Every UD name among the NFTs returned for the linked EVM owner, in wallet order. */
export function ownedUdNames(nfts: Array<Record<string, any>>): string[] {
  const names: string[] = [];
  for (const nft of nfts) {
    const contract = typeof nft["contract"] === 'string' ? nft["contract"] : nft["contract"]?.address;
    const collection = String(nft["collection"] || '').toLowerCase();
    if (!UD_CONTRACTS.has(String(contract || '').toLowerCase()) && !collection.includes('unstoppable')) continue;
    const name = String(nft["name"] || '').trim().toLowerCase();
    if (/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(name) && !names.includes(name)) names.push(name);
  }
  return names;
}

/** Select only names from NFTs returned for the linked EVM owner. */
export function firstOwnedUdName(nfts: Array<Record<string, any>>): string | null {
  return ownedUdNames(nfts)[0] ?? null;
}

/** The owner's chosen primary name while the wallet still holds it; otherwise the first owned name. */
export function preferredOwnedUdName(nfts: Array<Record<string, any>>, primary?: string | null): string | null {
  const names = ownedUdNames(nfts);
  const wanted = String(primary || '').trim().toLowerCase();
  return wanted && names.includes(wanted) ? wanted : names[0] ?? null;
}

/** Hold a raw IOTA wallet view until its linked owner's name has been selected, not its pictures. */
export function walletNamePending(state: {
  query: string;
  resolvingWallet: boolean;
  loadingProfile: boolean;
  linkedWallet: string | null;
  completedWallet: string | null;
  ownedName: string | null;
  displayedName: string | null;
}): boolean {
  if (!/^0x[a-f0-9]{64}$/i.test(state.query)) return false;
  if (state.resolvingWallet || state.loadingProfile) return true;
  if (!state.linkedWallet) return false;
  return state.completedWallet !== state.linkedWallet.toLowerCase()
    || (!!state.ownedName && state.displayedName !== state.ownedName);
}

/** Named entries already know their final identity; only native IOTA entries wait for linked details. */
export function linkedDetailsPending(state: {
  query: string;
  hasOverlay: boolean;
  hasProfile: boolean;
  loadingProfile: boolean;
}): boolean {
  const native = /^0x[a-f0-9]{64}$/i.test(state.query) || state.query.toLowerCase().endsWith('.iota');
  return native && state.hasOverlay && !state.hasProfile && state.loadingProfile;
}
