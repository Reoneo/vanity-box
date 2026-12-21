/** A linked address is for collection reads, never a substitute for its signature. */
export function evmAddress(value: unknown): string | null {
  return typeof value === 'string' && /^0x[0-9a-f]{40}$/i.test(value) ? value.toLowerCase() : null;
}

export function dnsWalletAddress(iotaConnected: boolean, linked: unknown, connected: unknown): string | null {
  return iotaConnected ? evmAddress(linked) : evmAddress(connected);
}

export function canSignForDns(holder: string, connected: unknown): boolean {
  return evmAddress(holder) !== null && evmAddress(holder) === evmAddress(connected);
}

export async function fetchDnsLinkedWallet(iotaAddress: string, url: string, key: string, signal?: AbortSignal): Promise<string | null> {
  if (!/^0x[0-9a-f]{64}$/i.test(iotaAddress)) return null;
  const response = await fetch(`${url}/functions/v1/get-iota-linked-evm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` },
    body: JSON.stringify({ iotaName: iotaAddress.toLowerCase() }),
    signal: signal ?? AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('Your linked Ethereum wallet could not be checked. Try again.');
  const body = await response.json();
  return body?.success === true ? evmAddress(body.evmAddress) : null;
}