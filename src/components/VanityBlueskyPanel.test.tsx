import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VanityBlueskyPanel } from './VanityBlueskyPanel';

const mocks = vi.hoisted(() => ({
  iota: { isConnected: true, address: `0x${'12'.repeat(32)}`, connectionSource: 'passkey' as 'passkey' | 'extension' },
  approve: vi.fn(),
  iotaSign: vi.fn(),
  save: vi.fn(),
  wallet: { isReady: true, isConnected: false, address: null as string | null, openModal: vi.fn() },
  sign: vi.fn(),
  collection: vi.fn(),
}));
vi.mock('@/contexts/IotaWalletContext', () => ({ useIotaWallet: () => mocks.iota }));
vi.mock('@/contexts/WalletConnectContext', () => ({ useWalletConnect: () => mocks.wallet, setEvmLinking: vi.fn() }));
vi.mock('wagmi', () => ({ useSignMessage: () => ({ signMessageAsync: mocks.sign }) }));
vi.mock('@/hooks/use-iota-wallet-safe', () => ({ useSignPersonalMessageSafe: () => ({ mutateAsync: mocks.iotaSign }) }));
vi.mock('@/lib/passkeyApproval', () => ({ approveWithPasskey: mocks.approve }));
vi.mock('@/lib/vanityBluesky', async (original) => ({ ...(await original<typeof import('@/lib/vanityBluesky')>()), saveVanityHandle: mocks.save }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@/lib/vanityBluesky.functions', () => ({
  getVanityNamePage: mocks.collection,
  getVanityHandleStatus: async () => ({ enabled: true, did: null }),
  getBlueskyAccount: async () => 'did:plc:abcdefghijklmnopqrstuvwx',
  checkVanityHandle: async () => true,
}));

const holder = `0x${'ab'.repeat(20)}`;
function openPanel(mode: 'handle' | 'redirect' = 'handle') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><VanityBlueskyPanel mode={mode} /></QueryClientProvider>);
}
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks(); });
describe('passkey DNS panel', () => {
  it.each(['handle', 'redirect'] as const)('refreshes %s names and discards a transferred name', async (mode) => {
    mocks.iota.connectionSource = 'passkey';
    mocks.wallet.isConnected = false; mocks.wallet.address = null;
    mocks.collection.mockResolvedValueOnce({ names: ['mrs.vanity'], cursor: null })
      .mockResolvedValue({ names: ['mr.vanity'], cursor: null });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => Response.json(
      url.includes('get-iota-linked-evm') ? { success: true, evmAddress: holder } : { ok: true, enabled: true, target: null }
    )));
    openPanel(mode);
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveTextContent('mrs.vanity'));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh domain collection' }));
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveTextContent('mr.vanity'));
    expect(screen.getByRole('combobox')).not.toHaveTextContent('mrs.vanity');
    expect(mocks.collection).toHaveBeenCalledTimes(2);
    expect(mocks.wallet.openModal).not.toHaveBeenCalled();
  });
  it('rechecks the collection when reopening another DNS tab', async () => {
    mocks.wallet.isConnected = false; mocks.wallet.address = null;
    mocks.collection.mockResolvedValueOnce({ names: ['mrs.vanity'], cursor: null })
      .mockResolvedValue({ names: ['mr.vanity'], cursor: null });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => Response.json(
      url.includes('get-iota-linked-evm') ? { success: true, evmAddress: holder } : { ok: true, enabled: true, target: null }
    )));
    const panel = openPanel();
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveTextContent('mrs.vanity'));
    panel.unmount();
    openPanel('redirect');
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveTextContent('mr.vanity'));
    expect(mocks.collection).toHaveBeenCalledTimes(2);
  });
  it('verifies with the passkey of a linked wallet, never asking a wallet to connect', async () => {
    mocks.iota.connectionSource = 'passkey';
    const approval = { iotaAddress: mocks.iota.address, credential: { authenticatorData: 'a', clientDataJSON: 'c', signature: 's' } };
    mocks.approve.mockResolvedValue(approval);
    mocks.save.mockResolvedValue(undefined);
    mocks.wallet.isConnected = false;
    mocks.wallet.address = null;
    mocks.collection.mockResolvedValue({ names: ['mrs.vanity'], cursor: null });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ success: true, evmAddress: holder })));
    openPanel();
    await screen.findByText('mrs.vanity.box');
    expect(mocks.collection).toHaveBeenCalledWith({ data: { address: holder, cursor: null } });
    expect(mocks.wallet.openModal).not.toHaveBeenCalled();
    expect(screen.getByText('_atproto.mrs.vanity.box')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Value'), { target: { value: 'did=did:plc:abcdefghijklmnopqrstuvwx' } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Verify' })).toBeEnabled());
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Verify' })));
    await screen.findByText('Public verification passed');
    expect(mocks.approve).toHaveBeenCalledWith(expect.stringContaining('Name: mrs.vanity'), mocks.iota.address);
    expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ name: 'mrs.vanity', did: 'did:plc:abcdefghijklmnopqrstuvwx', address: holder, passkey: approval }));
    expect(mocks.wallet.openModal).not.toHaveBeenCalled();
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it('verifies with a linked IOTA wallet’s own signature, never asking another wallet to connect', async () => {
    mocks.iotaSign.mockResolvedValue({ signature: 'iota-sig' });
    mocks.save.mockResolvedValue(undefined);
    mocks.iota.connectionSource = 'extension';
    mocks.wallet.isConnected = false;
    mocks.wallet.address = null;
    mocks.collection.mockResolvedValue({ names: ['mrs.vanity'], cursor: null });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ success: true, evmAddress: holder })));
    openPanel();
    await screen.findByText('mrs.vanity.box');
    fireEvent.change(screen.getByLabelText('Value'), { target: { value: 'mrs.bsky.social' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Verify' })));
    await screen.findByText('Public verification passed');
    expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ name: 'mrs.vanity', address: holder, iota: { iotaAddress: mocks.iota.address, signature: 'iota-sig' } }));
    expect(mocks.wallet.openModal).not.toHaveBeenCalled();
    expect(mocks.approve).not.toHaveBeenCalled();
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
    expect(screen.getByRole('button', { name: 'Verify' })).toBeInTheDocument();
  });
  it('confirms a custom destination with the linked passkey and no Ethereum reconnection', async () => {
    mocks.iota.connectionSource = 'passkey'; mocks.wallet.isConnected = false; mocks.wallet.address = null;
    mocks.collection.mockResolvedValue({ names: ['mrs.vanity'], cursor: null });
    mocks.approve.mockResolvedValue({ iotaAddress: mocks.iota.address, credential: { signature: 'approved' } });
    const fetcher = vi.fn(async (url: string, options?: RequestInit) => {
      if (url.includes('/get-iota-linked-evm')) return Response.json({ success: true, evmAddress: holder });
      if (options?.method === 'POST') return Response.json({ ok: true });
      return Response.json({ ok: true, enabled: true, target: null });
    });
    vi.stubGlobal('fetch', fetcher); openPanel('redirect');
    await screen.findByLabelText('Website destination');
    await waitFor(() => expect(screen.getByLabelText('Website destination')).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Website destination'), { target: { value: 'Google.com' } });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save redirect' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Save redirect' }));
    expect(screen.getByRole('group', { name: 'Confirm redirect' })).toHaveTextContent('https://google.com/');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Confirm redirect' })));
    expect(mocks.approve).toHaveBeenCalledWith(expect.stringContaining('Destination: https://google.com/'), mocks.iota.address);
    const write = fetcher.mock.calls.find(([url, options]) => url.endsWith('/bluesky/redirect') && options?.method === 'POST');
    expect(JSON.parse(String(write?.[1]?.body))).toMatchObject({ name: 'mrs.vanity', target: 'https://google.com/', passkey: { iotaAddress: mocks.iota.address } });
    expect(mocks.wallet.openModal).not.toHaveBeenCalled(); expect(mocks.sign).not.toHaveBeenCalled();
  });
  it('shows an unlinked IOTA session honestly without opening WalletConnect or a collection', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ success: false, evmAddress: null })));
    openPanel();
    await screen.findByText('No Ethereum wallet is linked to your connected IOTA wallet. Link it in the Link tab first to use its .vanity names.');
    expect(mocks.wallet.openModal).not.toHaveBeenCalled();
    expect(mocks.collection).not.toHaveBeenCalled();
  });
});