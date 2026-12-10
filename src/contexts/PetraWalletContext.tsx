import React, { createContext, useContext } from 'react';
import {
  AptosWalletAdapterProvider,
  useWallet,
} from '@aptos-labs/wallet-adapter-react';
import { Network } from '@aptos-labs/ts-sdk';

// Re-export the adapter's useWallet as our context value
export interface AptosAdapterWallet {
  name: string;
  icon?: string | undefined;
  url?: string | undefined;
  isInstalled: boolean;
}

interface PetraWalletContextType {
  account: { address: string; publicKey: string } | null;
  network: { name: string; chainId?: string; url?: string | undefined } | null;
  isConnected: boolean;
  isInstalled: boolean;
  /** All Aptos wallets known to the adapter (installed + discoverable). */
  wallets: AptosAdapterWallet[];
  connect: (walletName?: string) => Promise<void>;
  disconnect: () => Promise<void>;
  signAndSubmitTransaction: (transaction: any) => Promise<any>;
  signTransaction: (transaction: any) => Promise<any>;
  signMessage: (payload: {
    address?: boolean | undefined;
    application?: boolean | undefined;
    chainId?: boolean | undefined;
    message: string;
    nonce: string;
  }) => Promise<any>;
}

export const PetraWalletContext = createContext<PetraWalletContextType | undefined>(undefined);

function PetraWalletBridge({ children }: { children: React.ReactNode }) {
  const wallet = useWallet();

  const value: PetraWalletContextType = {
    account: wallet.account
      ? { address: String(wallet.account.address), publicKey: String(wallet.account.publicKey ?? '') }
      : null,
    network: wallet.network
      ? { name: wallet.network.name ?? 'unknown', chainId: String(wallet.network.chainId ?? ''), url: wallet.network.url }
      : null,
    isConnected: wallet.connected,
    isInstalled: (wallet.wallets ?? []).some(
      (w) => 'readyState' in w ? (w as any).readyState === 'Installed' : true
    ),
    wallets: (wallet.wallets ?? []).map((w: any) => ({
      name: w.name,
      icon: w.icon,
      url: w.url,
      isInstalled: 'readyState' in w ? w.readyState === 'Installed' : true,
    })),
    connect: async (walletName?: string) => {
      const name = walletName ?? 'Petra';
      await wallet.connect(name as any);
    },
    disconnect: async () => {
      await wallet.disconnect();
    },
    signAndSubmitTransaction: async (transaction: any) => {
      return wallet.signAndSubmitTransaction(transaction);
    },
    signTransaction: async (transaction: any) => {
      // The adapter may not expose signTransaction separately; fall back
      if ((wallet as any).signTransaction) {
        return (wallet as any).signTransaction(transaction);
      }
      throw new Error('signTransaction not supported by the connected wallet');
    },
    signMessage: async (payload) => {
      return wallet.signMessage(payload as any);
    },
  };

  return (
    <PetraWalletContext.Provider value={value}>
      {children}
    </PetraWalletContext.Provider>
  );
}

export const PetraWalletProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const dappId = (import.meta.env.VITE_APTOS_CONNECT_DAPP_ID as string | undefined)?.trim();
  const dappConfig: any = {
    network: Network.MAINNET,
    ...(dappId ? { aptosConnect: { dappId } } : {}),
  };
  return (
    <AptosWalletAdapterProvider
      autoConnect={false}
      optInWallets={['Continue with Google', 'Continue with Apple'] as any}
      dappConfig={dappConfig}
      onError={(error) => console.error('Aptos wallet adapter error:', error)}
    >
      <PetraWalletBridge>{children}</PetraWalletBridge>
    </AptosWalletAdapterProvider>
  );
};
