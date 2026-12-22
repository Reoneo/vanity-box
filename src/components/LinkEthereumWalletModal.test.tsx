import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LinkEthereumWalletModal } from './LinkEthereumWalletModal';

const mocks = vi.hoisted(() => ({
  wallet: { address: undefined as string | undefined, isConnected: false, status: 'disconnected' },
  chooser: { connectModalOpen: false, openConnectModal: vi.fn() },
  sign: vi.fn(), disconnect: vi.fn(), add: vi.fn(), close: vi.fn(),
}));
vi.mock('wagmi', () => ({
  useAccount: () => mocks.wallet,
  useSignMessage: () => ({ signMessageAsync: mocks.sign }),
  useConnect: () => ({ connectors: [], connectAsync: vi.fn() }),
  useDisconnect: () => ({ disconnect: mocks.disconnect }),
}));
vi.mock('@rainbow-me/rainbowkit', () => ({ useConnectModal: () => mocks.chooser }));
vi.mock('@/contexts/IdentityContext', () => ({ useIdentity: () => ({
  holderDid: 'did:iota:test', vcList: [], addExternalCredential: mocks.add, removeCredentialByType: vi.fn(),
}) }));
vi.mock('@/contexts/WalletConnectContext', () => ({ setEvmLinking: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.unstubAllGlobals(); mocks.wallet.address = undefined; mocks.wallet.isConnected = false; mocks.wallet.status = 'disconnected'; mocks.chooser.connectModalOpen = false; });
const modal = () => <LinkEthereumWalletModal open onClose={mocks.close} iotaName="test.iota" />;
describe('Ethereum wallet linking', () => {
  it('steps aside for the chooser and restores a retryable window after cancellation', async () => {
    const view = render(modal());
    fireEvent.click(screen.getByRole('button', { name: 'Connect & Sign' }));
    expect(mocks.chooser.openConnectModal).toHaveBeenCalledTimes(1);
    mocks.chooser.connectModalOpen = true;
    view.rerender(modal());
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mocks.close).not.toHaveBeenCalled();
    mocks.chooser.connectModalOpen = false;
    view.rerender(modal());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Connect & Sign' })).toBeEnabled());
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it('stays out of the way while the wallet list has taken over from the chooser', async () => {
    const view = render(modal());
    fireEvent.click(screen.getByRole('button', { name: 'Connect & Sign' }));
    mocks.chooser.connectModalOpen = true;
    view.rerender(modal());
    // On phones the chooser closes and WalletConnect shows its own wallet list.
    mocks.chooser.connectModalOpen = false;
    mocks.wallet.status = 'connecting';
    view.rerender(modal());
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mocks.close).not.toHaveBeenCalled();
    mocks.wallet.status = 'disconnected';
    view.rerender(modal());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Connect & Sign' })).toBeEnabled());
  });
  it('continues to sign once after connecting and saves only the verified response', async () => {
    mocks.sign.mockResolvedValue('signed-proof');
    mocks.add.mockResolvedValue(undefined);
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ vcJwt: 'verified-vc', issuerDid: 'did:issuer:test', issuedAt: '2026-12-21' }));
    vi.stubGlobal('fetch', fetchMock);
    const view = render(modal());
    fireEvent.click(screen.getByRole('button', { name: 'Connect & Sign' }));
    mocks.chooser.connectModalOpen = true;
    view.rerender(modal());
    mocks.wallet.address = `0x${'12'.repeat(20)}`;
    mocks.wallet.isConnected = true;
    mocks.chooser.connectModalOpen = false;
    await act(async () => view.rerender(modal()));
    await screen.findByText('Credential issued & EVM wallet disconnected');
    expect(mocks.sign).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1].body)).toMatchObject({ address: mocks.wallet.address, signature: 'signed-proof', iotaName: 'test.iota' });
    expect(mocks.add).toHaveBeenCalledWith(expect.objectContaining({ vcJwt: 'verified-vc' }));
    expect(mocks.disconnect).toHaveBeenCalledTimes(1);
    expect(mocks.close).not.toHaveBeenCalled();
  });
});
