import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IotaProfileEditModal } from './IotaProfileEditModal';
const m = vi.hoisted(() => ({ save: vi.fn(), updated: vi.fn(), close: vi.fn() }));
vi.mock('@/contexts/IotaWalletContext', () => ({ useIotaWallet: () => ({ address: '0x' + 'ab'.repeat(32) }) }));
vi.mock('@/components/identity/IdentityPanel', () => ({ IdentityPanel: () => null }));
vi.mock('@/components/VanityBlueskyPanel', () => ({ ProfileDnsPanel: () => null }));
vi.mock('@/components/ProfileIdentityFields', () => ({ PrimaryNameField: () => null, FrameColorField: () => null }));
vi.mock('@/lib/iota/vanityProfile', () => ({ saveProfileToIPFS: m.save, clearProfileCache: vi.fn(), validateProfileData: () => ({ valid: true }), getPlatformName: () => '' }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
function open() { render(<IotaProfileEditModal open onClose={m.close} iotaName={'0x'+'ab'.repeat(32)} nameObjectId="" currentProfile={null} onProfileUpdated={m.updated} />); }
describe('profile save', () => {
  it('applies the saved edits and closes after successful saving', async () => {
    m.save.mockResolvedValue({ ipfsCid: 'cid', gatewayUrl: 'https://example.com/cid' });
    open(); fireEvent.change(screen.getByLabelText('Bio'), { target: { value: 'Updated bio' } });
    fireEvent.click(screen.getByRole('button', { name: /^Save$/ }));
    await waitFor(() => expect(m.close).toHaveBeenCalledTimes(1));
    expect(m.updated).toHaveBeenCalledWith(expect.objectContaining({ bio: 'Updated bio' }));
    expect(m.updated.mock.invocationCallOrder[0]).toBeLessThan(m.close.mock.invocationCallOrder[0]!);
  });
  it('keeps the editor open and does not apply changes when saving fails', async () => {
    m.save.mockRejectedValue(new Error('Upload failed')); open();
    fireEvent.click(screen.getByRole('button', { name: /^Save$/ }));
    await waitFor(() => expect(m.save).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole('button', { name: /^Save$/ })).not.toBeDisabled());
    expect(m.close).not.toHaveBeenCalled(); expect(m.updated).not.toHaveBeenCalled();
  });
});
