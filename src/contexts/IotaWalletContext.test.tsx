import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { IotaWalletProvider, useIotaWallet } from './IotaWalletContext';
vi.mock('@iota/dapp-kit', () => ({
  IotaClientProvider: ({ children }: { children: ReactNode }) => children,
  WalletProvider: ({ children }: { children: ReactNode }) => children,
  useCurrentAccount: () => null, useDisconnectWallet: () => ({ mutate: vi.fn() }), useConnectWallet: () => ({ mutate: vi.fn() }), useWallets: () => [],
}));
vi.mock('@/hooks/usePasskeyWallet', () => ({ isValidIotaAddress: (s: string) => /^0x[a-f0-9]{64}$/.test(s) }));
function Connect() { const wallet = useIotaWallet(); return <button onClick={() => wallet.setPasskeyConnected('0x'+'ab'.repeat(32))}>Connect</button>; }
afterEach(() => { cleanup(); sessionStorage.clear(); vi.useRealTimers(); });
describe('wallet connection', () => {
  it('connects without automatically requesting a profile', () => {
    vi.useFakeTimers(); const connected = vi.fn(), load = vi.fn();
    window.addEventListener('wallet-connected', connected); window.addEventListener('load-direct-profile', load);
    render(<IotaWalletProvider><Connect /></IotaWalletProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Connect' })); vi.runAllTimers();
    expect(connected).toHaveBeenCalledTimes(1); expect(load).not.toHaveBeenCalled();
    window.removeEventListener('wallet-connected', connected); window.removeEventListener('load-direct-profile', load);
  });
});
