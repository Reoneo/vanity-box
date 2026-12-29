import { rememberPrimaryName } from '@/lib/passkeyPrimary';
import React, { useState, useEffect, useMemo } from 'react';
import { X } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertTriangle, AtSign, Palette, Copy, Plus, Trash2, Loader2, Image, Globe, Mail, User, Link2, ShieldCheck, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import {
  OnchainProfileData,
  SocialLink,
  PlatformCode,
  getPlatformName,
  validateProfileData,
  saveProfileToIPFS,
  clearProfileCache,
} from '@/lib/iota/vanityProfile';
import { IdentityPanel } from '@/components/identity/IdentityPanel';
import { useIotaWallet } from '@/contexts/IotaWalletContext';
import { ProfileDnsPanel } from '@/components/VanityBlueskyPanel';
import { ProfileEditorSection } from '@/components/ProfileEditorSection';
import { PrimaryNameField, FrameColorField } from '@/components/ProfileIdentityFields';
import { setFramePreview } from '@/lib/profileFrame';

interface IotaProfileEditModalProps {
  open: boolean;
  onClose: () => void;
  iotaName: string;
  nameObjectId: string;
  currentProfile: OnchainProfileData | null;
  linkedEvmAddress?: string | null | undefined;
  onProfileUpdated: (profile: OnchainProfileData) => void;
}

// Platform options for the dropdown — includes Discord (code 12)
const PLATFORM_OPTIONS = [
  { code: 1, name: 'X / Twitter', placeholder: 'https://x.com/username or @username' },
  { code: 2, name: 'LinkedIn', placeholder: 'https://linkedin.com/in/username or username' },
  { code: 3, name: 'Facebook', placeholder: 'https://facebook.com/username' },
  { code: 4, name: 'Instagram', placeholder: 'https://instagram.com/username or @username' },
  { code: 5, name: 'Bluesky', placeholder: 'https://bsky.app/profile/username' },
  { code: 6, name: 'WhatsApp', placeholder: 'https://wa.me/number' },
  { code: 7, name: 'Telegram', placeholder: 'https://t.me/username or username' },
  { code: 8, name: 'Reddit', placeholder: 'https://reddit.com/u/username' },
  { code: 9, name: 'Spotify', placeholder: 'https://open.spotify.com/user/...' },
  { code: 10, name: 'YouTube', placeholder: 'https://youtube.com/@channel' },
  { code: 11, name: 'GitHub', placeholder: 'https://github.com/username or username' },
  { code: 12, name: 'Discord', placeholder: 'Invite link or username' },
];

export function IotaProfileEditModal({
  open,
  onClose,
  iotaName,
  currentProfile,
  linkedEvmAddress,
  onProfileUpdated,
}: IotaProfileEditModalProps) {
  const [isPending, setIsPending] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('profile');
  const { address: iotaWalletAddress } = useIotaWallet();
  const [lastSaveResult, setLastSaveResult] = useState<{ ipfsCid: string; gatewayUrl: string } | null>(null);

  // Form state
  const [avatarUrl, setAvatarUrl] = useState('');
  const [headerUrl, setHeaderUrl] = useState('');
  const [bio, setBio] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [links, setLinks] = useState<SocialLink[]>([]);
  const [frame, setFrame] = useState('');
  const [primaryName, setPrimaryName] = useState('');

  // Show the colour being chosen on the page frame while the editor is open; the saved colour returns on close.
  useEffect(() => {
    if (!open) return;
    setFramePreview(frame || null);
    return () => setFramePreview(undefined);
  }, [open, frame]);
  
  // Initialize form from current profile
  useEffect(() => {
    if (currentProfile) {
      setAvatarUrl(currentProfile.avatarUrl || '');
      setHeaderUrl(currentProfile.headerUrl || '');
      setBio(currentProfile.bio || '');
      setEmail(currentProfile.email || '');
      setWebsite(currentProfile.website || '');
      setLinks(currentProfile.links || []);
      setFrame(currentProfile.frameColor || '');
      setPrimaryName(currentProfile.primaryName || '');
    } else {
      setAvatarUrl('');
      setHeaderUrl('');
      setBio('');
      setEmail('');
      setWebsite('');
      setLinks([]);
      setFrame('');
      setPrimaryName('');
    }
    setLastSaveResult(null);
  }, [currentProfile, open]);

  // Track dirty state by comparing current snapshot against the profile baseline
  const baseline = useMemo(() => JSON.stringify({
    avatarUrl: currentProfile?.avatarUrl || '',
    headerUrl: currentProfile?.headerUrl || '',
    bio: currentProfile?.bio || '',
    email: currentProfile?.email || '',
    website: currentProfile?.website || '',
    links: currentProfile?.links || [],
    frame: currentProfile?.frameColor || '',
    primaryName: currentProfile?.primaryName || '',
  }), [currentProfile]);
  const current = JSON.stringify({ avatarUrl, headerUrl, bio, email, website, links, frame, primaryName });
  const isDirty = baseline !== current;

  // Pending close action — when set, an unsaved-changes prompt is shown
  const [pendingClose, setPendingClose] = useState<null | (() => void)>(null);

  const requestClose = (proceed?: () => void) => {
    const after = proceed || (() => {});
    if (!isDirty) {
      onClose();
      after();
      return;
    }
    setPendingClose(() => after);
  };

  // Expose to outside callers (e.g. Dock buttons) so they can prompt before navigating
  useEffect(() => {
    if (!open) return;
    (window as any).__vanityRequestCloseEdit = (proceed: () => void) => requestClose(proceed);
    return () => {
      if ((window as any).__vanityRequestCloseEdit) {
        delete (window as any).__vanityRequestCloseEdit;
      }
    };
  }, [open, isDirty]);
  
  const handleAddLink = () => {
    const usedPlatforms = new Set(links.map(l => l.platform));
    const availablePlatform = PLATFORM_OPTIONS.find(p => !usedPlatforms.has(p.code as PlatformCode));
    
    if (availablePlatform) {
      setLinks([...links, { platform: availablePlatform.code as PlatformCode, url: '' }]);
    } else {
      toast.error('All social platforms already added');
    }
  };
  
  const handleRemoveLink = (index: number) => {
    setLinks(links.filter((_, i) => i !== index));
  };
  
  const handleLinkChange = (index: number, field: 'platform' | 'url', value: string | number) => {
    const newLinks = [...links];
    const current = newLinks[index];
    if (!current) return;
    if (field === 'platform') {
      newLinks[index] = { ...current, platform: value as PlatformCode };
    } else {
      newLinks[index] = { ...current, url: value as string };
    }
    setLinks(newLinks);
  };

  // When saving, normalise Discord usernames to "discord:username" format
  const normaliseLinkForSave = (link: SocialLink): SocialLink => {
    if (link.platform === 12) {
      const raw = link.url.trim();
      // If it's a discord invite link, keep as-is
      if (/^https?:\/\//i.test(raw) && /discord\.(gg|com)/i.test(raw)) {
        return link;
      }
      // Otherwise store as discord:username
      const username = raw.replace(/^discord:/i, '').replace(/^@/, '').trim();
      return { ...link, url: `discord:${username}` };
    }
    return link;
  };
  
  const handleSave = async () => {
    const profileData: OnchainProfileData = {
      avatarUrl,
      headerUrl,
      bio,
      email,
      website,
      links: links.filter(l => l.url.trim()).map(normaliseLinkForSave),
      frameColor: frame,
      primaryName,
    };
    
    const validation = validateProfileData(profileData);
    if (!validation.valid) {
      validation.errors.forEach(err => toast.error(err));
      return;
    }

    if (!iotaWalletAddress) {
      toast.error('Please connect your IOTA wallet first');
      return;
    }
    
    setIsPending(true);
    try {
      const result = await saveProfileToIPFS(iotaName, iotaWalletAddress, profileData);
      // The dock's Profile button opens this name directly; with none chosen, the wallet lookup picks it again.
      rememberPrimaryName(iotaWalletAddress, primaryName);
      
      setLastSaveResult({
        ipfsCid: result.ipfsCid,
        gatewayUrl: result.gatewayUrl,
      });
      
      clearProfileCache(iotaName);
      
      toast.success('Profile saved to IPFS & notarized on IOTA!');
      onProfileUpdated(profileData);
      onClose();
      return true;
    } catch (error: any) {
      console.error('Save error:', error);
      toast.error(error.message || 'Failed to save profile');
      return false;
    } finally {
      setIsPending(false);
    }
  };
  
  // Escape to close
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') requestClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isDirty]);

  if (!open) return null;

  return (
    <div
      className="fixed left-[2px] right-[2px] top-[38px] bottom-[38px] z-[9999] overflow-y-auto overscroll-contain bg-background"
      role="dialog"
      aria-modal="true"
      aria-label="Edit Profile"
    >
      <div className="profile-editor profile-editor-page relative min-h-full w-full pointer-events-auto">
        <button
          type="button"
          onClick={() => requestClose()}
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-border/15 bg-background/60 text-muted-foreground shadow-xs transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="profile-editor-header">
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
            <div className="profile-editor-section-icon h-12 w-12 rounded-2xl">
              <User className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="profile-editor-title">Edit Profile</h2>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(iotaName);
                  toast.success('Copied');
                }}
                className="profile-editor-name font-mono"
                title={iotaName}
                aria-label={`Copy ${iotaName}`}
              >
                <span className="truncate">
                  {iotaName.startsWith('0x') && iotaName.length > 20
                    ? `${iotaName.slice(0, 6)}…${iotaName.slice(-4)}`
                    : iotaName}
                </span>
                <Copy className="h-3 w-3 shrink-0" />
              </button>
            </div>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col">
          <div className="shrink-0 px-4 pb-3 pt-1 sm:px-5">
            <TabsList className="profile-editor-tabs grid h-[46px] w-full grid-cols-3 gap-1 rounded-full bg-muted/45 p-1">
              <TabsTrigger value="profile" className="profile-editor-tab h-full gap-1.5 rounded-full px-2 text-[13px] font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md">
                <User className="h-4 w-4" />
                Profile
              </TabsTrigger>
              <TabsTrigger value="identity" className="profile-editor-tab h-full gap-1.5 rounded-full px-2 text-[13px] font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md">
                <Link2 className="h-4 w-4" />
                Link
              </TabsTrigger>
              <TabsTrigger value="dns" className="profile-editor-tab h-full gap-1.5 rounded-full px-2 text-[13px] font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-md">
                <Globe className="h-4 w-4" />
                DNS
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="profile" className="mt-0 flex flex-col">
            <div className="profile-editor-scroll" style={{ WebkitOverflowScrolling: 'touch' }}>
              <div className="space-y-4 px-4 pb-5 pt-1 sm:px-5">
                {lastSaveResult && (
                  <div className="profile-editor-status items-center" data-tone="success">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                      Saved · CID {lastSaveResult.ipfsCid.slice(0, 20)}...
                    </span>
                    <a
                      href={lastSaveResult.gatewayUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      View <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}

                <ProfileEditorSection
                  title="Profile ID"
                  description="Choose which .vanity name represents you."
                  icon={<AtSign className="h-4 w-4" />}
                >
                  <PrimaryNameField address={linkedEvmAddress} value={primaryName} onChange={setPrimaryName} />
                </ProfileEditorSection>

                <ProfileEditorSection
                  title="Profile images"
                  description="Your avatar and cover shown across your public profile."
                  icon={<Image className="h-4 w-4" />}
                >
                  <div className="space-y-4">
                    <div className="profile-editor-field">
                      <Label htmlFor="avatar" className="text-xs font-medium">Avatar URL</Label>
                      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                        <Avatar className="h-12 w-12 shrink-0 rounded-xl border border-primary/20 bg-muted/30">
                          <AvatarImage src={avatarUrl} alt="Avatar" />
                          <AvatarFallback className="rounded-xl text-xs text-muted-foreground">?</AvatarFallback>
                        </Avatar>
                        <Input
                          id="avatar"
                          value={avatarUrl}
                          onChange={(e) => setAvatarUrl(e.target.value)}
                          placeholder="https://example.com/avatar.png"
                          className="h-11 min-w-0 flex-1 text-sm"
                        />
                      </div>
                    </div>
                    <div className="profile-editor-field">
                      <Label htmlFor="header" className="text-xs font-medium">Header Image URL</Label>
                      <Input
                        id="header"
                        value={headerUrl}
                        onChange={(e) => setHeaderUrl(e.target.value)}
                        placeholder="https://example.com/header.png"
                        className="h-11 text-sm"
                      />
                    </div>
                  </div>
                </ProfileEditorSection>

                <ProfileEditorSection
                  title="About you"
                  description="A short introduction for people visiting your profile."
                  icon={<User className="h-4 w-4" />}
                >
                  <div className="profile-editor-field">
                    <div className="flex items-center justify-between gap-3">
                      <Label htmlFor="bio" className="text-xs font-medium">Bio</Label>
                      <span className="rounded-md bg-muted/40 px-1.5 py-0.5 text-[10px] tabular-nums text-muted-foreground">{bio.length}/1000</span>
                    </div>
                    <Textarea
                      id="bio"
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Tell the world about yourself..."
                      rows={3}
                      maxLength={1000}
                      className="resize-none text-sm"
                    />
                  </div>
                </ProfileEditorSection>

                <ProfileEditorSection
                  title="Contact & website"
                  description="Optional ways for people to reach you or learn more."
                  icon={<Mail className="h-4 w-4" />}
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="profile-editor-field">
                      <Label htmlFor="email" className="text-xs font-medium">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="h-11 text-sm"
                      />
                    </div>
                    <div className="profile-editor-field">
                      <Label htmlFor="website" className="text-xs font-medium">Website</Label>
                      <Input
                        id="website"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        placeholder="https://yoursite.com"
                        className="h-11 text-sm"
                      />
                    </div>
                    <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground sm:col-span-2">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-primary" />
                      Your email is stored on IPFS and publicly visible.
                    </p>
                  </div>
                </ProfileEditorSection>

                <ProfileEditorSection
                  title="Profile colour"
                  description="Colour the header, footer and border of your profile."
                  icon={<Palette className="h-4 w-4" />}
                >
                  <FrameColorField value={frame} onChange={setFrame} />
                </ProfileEditorSection>

                <ProfileEditorSection
                  title="Social links"
                  description="Connect the accounts you want visitors to find."
                  icon={<Link2 className="h-4 w-4" />}
                  action={(
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleAddLink}
                      disabled={links.length >= PLATFORM_OPTIONS.length}
                      className="h-8 rounded-lg px-2.5 text-xs text-primary hover:bg-primary/10 hover:text-primary"
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" />
                      Add
                    </Button>
                  )}
                >
                  {links.length === 0 ? (
                    <div className="flex flex-col items-center rounded-xl border border-dashed border-border/25 bg-muted/10 px-4 py-5 text-center">
                      <Link2 className="mb-2 h-5 w-5 text-muted-foreground/60" />
                      <p className="text-xs text-muted-foreground">No social links added yet</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {links.map((link, index) => (
                        <div key={index} className="profile-editor-subtle grid grid-cols-[minmax(0,1fr)_auto] gap-2 p-2.5 sm:grid-cols-[132px_minmax(0,1fr)_auto]">
                          <select
                            aria-label={`Social platform ${index + 1}`}
                            value={link.platform}
                            onChange={(e) => handleLinkChange(index, 'platform', parseInt(e.target.value))}
                            className="h-10 min-w-0 rounded-xl border border-input bg-background px-2.5 py-1 text-xs ring-offset-background focus:outline-hidden focus:ring-2 focus:ring-ring"
                          >
                            {PLATFORM_OPTIONS.map((p) => (
                              <option
                                key={p.code}
                                value={p.code}
                                disabled={links.some((l, i) => i !== index && l.platform === p.code)}
                              >
                                {p.name}
                              </option>
                            ))}
                          </select>
                          <Input
                            aria-label={`Social link ${index + 1}`}
                            value={link.url}
                            onChange={(e) => handleLinkChange(index, 'url', e.target.value)}
                            placeholder={PLATFORM_OPTIONS.find(p => p.code === link.platform)?.placeholder}
                            className="col-span-2 h-10 min-w-0 text-sm sm:col-span-1"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove social link ${index + 1}`}
                            onClick={() => handleRemoveLink(index)}
                            className="col-start-2 row-start-1 h-10 w-10 shrink-0 rounded-xl text-destructive hover:bg-destructive/10 hover:text-destructive sm:col-start-3 sm:row-start-1"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </ProfileEditorSection>


              </div>
            </div>

            <div className="flex shrink-0 justify-end gap-2 border-t border-border/15 bg-muted/20 px-4 py-3 sm:px-5">
              <Button variant="outline" onClick={() => requestClose()} disabled={isPending} className="h-10 min-w-20 rounded-xl">
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={isPending || !iotaWalletAddress}
                className="h-10 min-w-24 rounded-xl font-semibold"
              >
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving to IPFS...
                  </>
                ) : (
                  'Save'
                )}
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="identity" className="mt-0 flex flex-col">
            <div className="profile-editor-scroll px-4 pb-5 pt-1 sm:px-5" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}>
              <IdentityPanel
                iotaName={iotaName}
                walletAddress={iotaWalletAddress || ''}
              />
            </div>
          </TabsContent>
          <TabsContent value="dns" className="profile-editor-scroll mt-0 px-4 pb-5 pt-1 sm:px-5">
            <ProfileDnsPanel />
          </TabsContent>
        </Tabs>
      </div>

      <AlertDialog open={!!pendingClose} onOpenChange={(o) => { if (!o) setPendingClose(null); }}>
        <AlertDialogContent className="profile-editor profile-editor-panel z-[10000] rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Save changes before closing?</AlertDialogTitle>
            <AlertDialogDescription>
              You have unsaved profile edits. Save them to IPFS, discard, or keep editing.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-2">
            <AlertDialogCancel onClick={() => setPendingClose(null)} className="rounded-xl">Keep editing</AlertDialogCancel>
            <Button
              variant="outline"
              className="rounded-xl"
              onClick={() => {
                const after = pendingClose;
                setPendingClose(null);
                onClose();
                after?.();
              }}
            >
              Discard
            </Button>
            <AlertDialogAction
              className="rounded-xl"
              onClick={async (e) => {
                e.preventDefault();
                const after = pendingClose;
                const ok = await handleSave();
                if (ok !== false) {
                  setPendingClose(null);
                  onClose();
                  after?.();
                }
              }}
              disabled={isPending}
            >
              {isPending ? 'Saving…' : 'Save & close'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );

}
