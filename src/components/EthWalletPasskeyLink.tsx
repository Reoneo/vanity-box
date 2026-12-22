// Connect an existing Ethereum wallet (WalletConnect / browser wallet), then optionally
// create a passkey IOTA wallet and link the two. Rendered only once the wagmi config is ready.

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAccount, useDisconnect, useSignMessage } from 'wagmi';
import { useConnectModal } from '@rainbow-me/rainbowkit';
import { CheckCircle2, Fingerprint, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { callEdge } from '@/lib/supaInvoke';
import { setEvmLinking } from '@/contexts/WalletConnectContext';
import { useWalletChooserActive } from '@/hooks/useWalletChooserActive';

interface EthWalletPasskeyLinkProps {
  /** Passkey IOTA address that was created and is waiting to be linked. */
  iotaAddress: string | null;
  isCreating: boolean;
  onCreatePasskey: () => Promise<boolean>;
  /** Called when the flow ends; `linked` is false when the user skipped linking. */
  onFinished: (iotaAddress: string, linked: boolean) => void;
  onError: (message: string | null) => void;
}

const ETH_TOKEN_ICON_URL = 'https://cdn.zerion.io/eth.png';

const shorten = (value: string) => `${value.slice(0, 6)}…${value.slice(-4)}`;

export function EthWalletPasskeyLink({
  iotaAddress,
  isCreating,
  onCreatePasskey,
  onFinished,
  onError,
}: EthWalletPasskeyLinkProps) {
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const { disconnect } = useDisconnect();
  const { openConnectModal } = useConnectModal();
  const [isLinking, setIsLinking] = useState(false);
  const autoLinkRef = useRef(false);

  // Never leave linking mode switched on after this card goes away.
  useEffect(() => () => setEvmLinking(false), []);

  const linkWallets = useCallback(async (iota: string, eth: string) => {
    setIsLinking(true);
    onError(null);
    try {
      const iotaLower = iota.toLowerCase();
      const message = [
        'vanity.box wants you to sign in with your Ethereum account:',
        eth,
        '',
        `Link Ethereum wallet to IOTA passkey wallet ${iotaLower}`,
        '',
        'URI: https://vanity.box',
        `Issued At: ${new Date().toISOString()}`,
      ].join('\n');

      const signature = await signMessageAsync({ message, account: eth as `0x${string}` });
      const response = await callEdge<{ vcJwt?: string }>('issue-ethereum-vc', {
        holderDid: `did:iota:${iotaLower}`,
        address: eth,
        message,
        signature,
        iotaName: iotaLower,
      });
      if (!response?.vcJwt) throw new Error('The link could not be saved. Please try again.');

      try { localStorage.setItem(`iota-linked-evm:${iotaLower}`, eth.toLowerCase()); } catch { /* storage unavailable */ }
      window.dispatchEvent(new CustomEvent('iota-evm-linked', {
        detail: { iotaName: iotaLower, evmAddress: eth.toLowerCase() },
      }));

      // The passkey IOTA wallet becomes the session; the Ethereum wallet was only needed as proof.
      try { disconnect(); } catch { /* already disconnected */ }
      onFinished(iota, true);
    } catch (err: any) {
      const text = String(err?.message || 'Failed to link wallet');
      onError(/reject|denied/i.test(text) ? 'Signature request was rejected. Your passkey wallet is created but not linked yet.' : text);
    } finally {
      setIsLinking(false);
    }
  }, [signMessageAsync, disconnect, onFinished, onError]);

  // Continue to the signature as soon as the passkey wallet exists.
  useEffect(() => {
    if (autoLinkRef.current && iotaAddress && address) {
      autoLinkRef.current = false;
      linkWallets(iotaAddress, address);
    }
  }, [iotaAddress, address, linkWallets]);

  const handleCreateAndLink = async () => {
    if (!address) return;
    setEvmLinking(true);
    autoLinkRef.current = true;
    const created = await onCreatePasskey();
    if (!created) {
      autoLinkRef.current = false;
      setEvmLinking(false);
    }
  };

  if (!isConnected || !address) {
    return (
      <div className="pt-3 space-y-3">
        <p className="text-xs text-muted-foreground leading-relaxed">
          Connect the Ethereum wallet you already use. You can then create a passkey that links it to a new IOTA wallet.
        </p>
        <Button
          onClick={() => openConnectModal?.()}
          disabled={!openConnectModal}
          className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-xl"
        >
          <span className="flex items-center gap-2">
            <img src={ETH_TOKEN_ICON_URL} alt="" className="w-4 h-4 rounded-full" />
            Connect Ethereum Wallet
          </span>
        </Button>
      </div>
    );
  }

  const busy = isCreating || isLinking;

  return (
    <div className="pt-3 space-y-3">
      <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
        <p className="text-xs font-medium text-foreground">
          Connected <span className="font-mono">{shorten(address)}</span>
        </p>
      </div>

      {iotaAddress ? (
        <>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Passkey wallet <span className="font-mono">{shorten(iotaAddress)}</span> is ready. Sign with your Ethereum wallet to link them.
          </p>
          <Button
            onClick={() => linkWallets(iotaAddress, address)}
            disabled={busy}
            className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-xl"
          >
            {isLinking ? (
              <span className="flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Waiting for signature…</span>
            ) : (
              <span className="flex items-center gap-2"><img src={ETH_TOKEN_ICON_URL} alt="" className="w-4 h-4 rounded-full" />Sign &amp; Link</span>
            )}
          </Button>
          <Button
            variant="ghost"
            onClick={() => onFinished(iotaAddress, false)}
            disabled={busy}
            className="w-full h-9 text-xs rounded-xl"
          >
            Continue without linking
          </Button>
        </>
      ) : (
        <>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Optional: create a passkey to link this Ethereum wallet to a new IOTA wallet secured by your device biometric.
          </p>
          <Button
            onClick={handleCreateAndLink}
            disabled={busy}
            className="w-full h-11 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-xl"
          >
            {busy ? (
              <span className="flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Creating passkey…</span>
            ) : (
              <span className="flex items-center gap-2"><Fingerprint className="w-4 h-4" />Create Passkey &amp; Link</span>
            )}
          </Button>
        </>
      )}
    </div>
  );
}

/** Reports whether a wallet is being chosen or approved, so the passkey window can step aside for it. */
export function ConnectModalWatcher({ onChange }: { onChange: (open: boolean) => void }) {
  const active = useWalletChooserActive();
  useEffect(() => {
    onChange(active);
  }, [active, onChange]);
  return null;
}
