import { useAccount } from 'wagmi';
import { useConnectModal } from '@rainbow-me/rainbowkit';

/**
 * True while a wallet is being chosen or approved. On phones the chooser hands over to
 * WalletConnect's own wallet list and closes, so the chooser being closed is not enough:
 * the connection attempt itself has to end before our windows may come back.
 */
export function useWalletChooserActive(): boolean {
  const { connectModalOpen } = useConnectModal();
  const { status } = useAccount();
  return connectModalOpen || status === 'connecting';
}
