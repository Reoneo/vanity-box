import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VanityBlueskyPanel } from './VanityBlueskyPanel';

const mocks = vi.hoisted(() => ({
  iota: { isConnected: true, address: `0x${'12'.repeat(32)}` },
  wallet: { isReady: true, isConnected: false, address: null as string | null, openModal: vi.fn() },
  sign: vi.fn(),
  collection: vi.fn(),
}));
vi.mock('@/contexts/IotaWalletContext', () => ({ useIotaWallet: () => mocks.iota }));
vi.mock('@/contexts/WalletConnectContext', () => ({ useWalletConnect: () => mocks.wallet, setEvmLinking: vi.fn() }));
vi.mock('wagmi', () => ({ useSignMessage: () => ({ signMessageAsync: mocks.sign }) }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/vanityBluesky.functions', () => ({
  getVanityNamePage: mocks.collection,
  getVanityHandleStatus: async () => ({ enabled: true, did: null }),
  getBlueskyAccount: async () => 'did:plc:abcdefghijklmnopqrstuvwx',
  checkVanityHandle: async () => true,
}));

const holder = `0x${'ab'.repeat(20)}`;
function openPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><VanityBlueskyPanel /></QueryClientProvider>);
}
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks(); });
describe('passkey DNS panel', () => {
  it('loads the linked collection without opening WalletConnect, and only asks for signing on explicit action', async () => {
    mocks.wallet.isConnected = false;
    mocks.wallet.address = null;
    mocks.collection.mockResolvedValue({ names: ['mrs.vanity'], cursor: null });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ success: true, evmAddress: holder })));
    openPanel();
    await screen.findByText('mrs.vanity.box');
    expect(mocks.collection).toHaveBeenCalledWith({ data: { address: holder, cursor: null } });
    expect(mocks.wallet.openModal).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Current Bluesky handle or profile link'), { target: { value: 'mrs.bsky.social' } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Connect holder wallet to sign' })).toBeEnabled());
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Connect holder wallet to sign' })));
    expect(mocks.wallet.openModal).toHaveBeenCalledTimes(1);
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it('does not read an unrelated connected Ethereum wallet’s collection', async () => {
    mocks.wallet.isConnected = true;
    mocks.wallet.address = `0x${'cd'.repeat(20)}`;
    mocks.collection.mockResolvedValue({ names: ['mrs.vanity'], cursor: null });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ success: true, evmAddress: holder })));
    openPanel();
    await screen.findByText('mrs.vanity.box');
    expect(mocks.collection).toHaveBeenCalledWith({ data: { address: holder, cursor: null } });
    expect(mocks.wallet.openModal).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Connect holder wallet to sign' })).toBeInTheDocument();
  });
  it('shows an unlinked IOTA session honestly without opening WalletConnect or a collection', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ success: false, evmAddress: null })));
    openPanel();
    await screen.findByText('No Ethereum wallet is linked to your connected IOTA wallet. Link it under Identity first to use its .vanity names.');
    expect(mocks.wallet.openModal).not.toHaveBeenCalled();
    expect(mocks.collection).not.toHaveBeenCalled();
  });
});