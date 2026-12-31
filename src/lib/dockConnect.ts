/** The dock offers its connect (passkey) button only while no wallet is connected. */
export function showDockConnect(walletAddress: string | null | undefined): boolean {
  return !String(walletAddress || '').trim();
}
