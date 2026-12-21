import { b64urlDecode, getPasskeyAssertion, serializeAssertionCredential, sha256 } from '@/lib/passkey/webauthn';

export interface PasskeyApproval {
  iotaAddress: string;
  credential: { authenticatorData: string; clientDataJSON: string; signature: string };
}

/** The passkeys saved for a wallet, so the device offers the right one. */
async function walletPasskeys(iotaAddress: string): Promise<PublicKeyCredentialDescriptor[]> {
  try {
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/passkey-login-challenge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` },
      body: JSON.stringify({ walletAddress: iotaAddress, origin: window.location.origin, rpId: window.location.hostname }),
      signal: AbortSignal.timeout(15000),
    });
    const body = await response.json();
    const list: unknown = body?.publicKeyOptions?.allowCredentials;
    return Array.isArray(list)
      ? list.flatMap((c: any) => (typeof c?.id === 'string' ? [{ id: b64urlDecode(c.id).buffer as ArrayBuffer, type: 'public-key' as const }] : []))
      : [];
  } catch {
    return []; // The device then offers every passkey saved for this site.
  }
}

/**
 * Asks the connected passkey wallet to approve `message` on the device. The
 * approval is tied to this exact text, so it cannot be reused for anything else.
 */
export async function approveWithPasskey(message: string, iotaAddress: string): Promise<PasskeyApproval> {
  const [challenge, allowCredentials] = await Promise.all([
    sha256(new TextEncoder().encode(message)),
    walletPasskeys(iotaAddress),
  ]);
  let assertion: PublicKeyCredential;
  try {
    assertion = await getPasskeyAssertion({
      challenge: challenge.buffer as ArrayBuffer,
      rpId: window.location.hostname,
      userVerification: 'required',
      timeout: 60000,
      ...(allowCredentials.length ? { allowCredentials } : {}),
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'NotAllowedError') throw new Error('Passkey approval was cancelled. Press Verify to try again.');
    throw error;
  }
  const { authenticatorData, clientDataJSON, signature } = serializeAssertionCredential(assertion).response;
  return { iotaAddress: iotaAddress.toLowerCase(), credential: { authenticatorData, clientDataJSON, signature } };
}
