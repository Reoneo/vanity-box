import React, { useState, useEffect, useMemo, useRef } from 'react';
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
import { AlertTriangle, Plus, Trash2, Loader2, Image, Globe, Mail, User, Link2, Fingerprint, ShieldCheck, ExternalLink, CheckCircle2, XCircle } from 'lucide-react';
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
import { useVanityVerification } from '@/hooks/useVanityVerification';
import { ProfileDnsPanel } from '@/components/VanityBlueskyPanel';
import { ProfileEditorSection } from '@/components/ProfileEditorSection';

interface IotaProfileEditModalProps {
  open: boolean;
  onClose: () => void;
  iotaName: string;
  nameObjectId: string;
  currentProfile: OnchainProfileData | null;
  linkedEvmAddress?: string | null | undefined;
  onProfileUpdated: () => void;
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
  nameObjectId,
  currentProfile,
  linkedEvmAddress,
  onProfileUpdated,
}: IotaProfileEditModalProps) {
  const [isPending, setIsPending] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('profile');
  const { address: iotaWalletAddress } = useIotaWallet();
  const [lastSaveResult, setLastSaveResult] = useState<{ ipfsCid: string; gatewayUrl: string } | null>(null);
  const vanityVerification = useVanityVerification();

  // Detect if current profile is NOT a .vanity.iota subdomain
  const isVanityIotaSubdomain = iotaName.toLowerCase().endsWith('.vanity.iota');
  const showVanitySection = !isVanityIotaSubdomain && !!linkedEvmAddress;
  
  // Form state
  const [avatarUrl, setAvatarUrl] = useState('');
  const [headerUrl, setHeaderUrl] = useState('');
  const [bio, setBio] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [links, setLinks] = useState<SocialLink[]>([]);
  
  // Initialize form from current profile
  useEffect(() => {
    if (currentProfile) {
      setAvatarUrl(currentProfile.avatarUrl || '');
      setHeaderUrl(currentProfile.headerUrl || '');
      setBio(currentProfile.bio || '');
      setEmail(currentProfile.email || '');
      setWebsite(currentProfile.website || '');
      setLinks(currentProfile.links || []);
    } else {
      setAvatarUrl('');
      setHeaderUrl('');
      setBio('');
      setEmail('');
      setWebsite('');
      setLinks([]);
    }
    setLastSaveResult(null);
    vanityVerification.reset();
  }, [currentProfile, open]);

  // Track dirty state by comparing current snapshot against the profile baseline
  const baseline = useMemo(() => JSON.stringify({
    avatarUrl: currentProfile?.avatarUrl || '',
    headerUrl: currentProfile?.headerUrl || '',
    bio: currentProfile?.bio || '',
    email: currentProfile?.email || '',
    website: currentProfile?.website || '',
    links: currentProfile?.links || [],
  }), [currentProfile]);
  const current = JSON.stringify({ avatarUrl, headerUrl, bio, email, website, links });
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
      
      setLastSaveResult({
        ipfsCid: result.ipfsCid,
        gatewayUrl: result.gatewayUrl,
      });
      
      clearProfileCache(iotaName);
      
      toast.success('Profile saved to IPFS & notarized on IOTA!');
      onProfileUpdated();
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
      className="fixed left-0 right-0 top-[38px] bottom-[120px] md:bottom-[140px] z-[9999] flex items-start justify-center px-3 pt-3 sm:pt-6 animate-fade-in pointer-events-none"
      role="dialog"
      aria-modal="true"
      aria-label="Edit Profile"
    >
      <div
        className="absolute inset-0 bg-background/75 backdrop-blur-sm pointer-events-auto"
        onClick={() => requestClose()}
      />
      <div className="profile-editor profile-editor-panel relative w-full max-w-2xl max-h-full rounded-3xl border flex flex-col overflow-hidden pointer-events-auto">
        <button
          type="button"
          onClick={() => requestClose()}
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-border/15 bg-background/60 text-muted-foreground shadow-xs transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="shrink-0 border-b border-border/15 bg-muted/20 px-4 py-4 pr-12 sm:px-5">
          <div className="flex items-center gap-3 text-base font-semibold">
            <div className="profile-editor-section-icon h-11 w-11 rounded-2xl">
              <User className="h-5 w-5" />
            </div>
            <div className="flex min-w-0 flex-col items-start">
              <span className="profile-editor-group-label">Edit Profile</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(iotaName);
                  toast.success('Copied');
                }}
                className="max-w-full truncate font-mono text-sm text-foreground transition-colors hover:text-primary"
                title={iotaName}
              >
                {iotaName.startsWith('0x') && iotaName.length > 20
                  ? `${iotaName.slice(0, 6)}…${iotaName.slice(-4)}`
                  : iotaName}
              </button>
            </div>
          </div>
          <p className="pt-2.5 text-[11px] leading-relaxed text-muted-foreground">
            Profile stored on IPFS, integrity verified via IOTA notarization.
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex min-h-0 flex-1 flex-col">
          <div className="shrink-0 px-4 pb-2 pt-3 sm:px-5">
            <TabsList className="grid h-11 w-full grid-cols-3 rounded-xl border border-border/10 bg-muted/40 p-1">
              <TabsTrigger value="profile" className="flex items-center gap-1.5 rounded-lg text-xs data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-xs sm:text-sm">
                <User className="h-4 w-4" />
                Profile
              </TabsTrigger>
              <TabsTrigger value="identity" className="flex items-center gap-1.5 rounded-lg text-xs data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-xs sm:text-sm">
                <Fingerprint className="h-4 w-4" />
                Identity
              </TabsTrigger>
              <TabsTrigger value="dns" className="flex items-center gap-1.5 rounded-lg text-xs data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-xs sm:text-sm">
                <Globe className="h-4 w-4" />DNS
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="profile" className="mt-0 flex min-h-0 flex-1 flex-col">
            <div className="profile-editor-scroll flex-1 overflow-y-auto overscroll-contain" style={{ WebkitOverflowScrolling: 'touch' }}>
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

                {showVanitySection && (
                  <ProfileEditorSection
                    title="Unstoppable .vanity"
                    description="Verify your .vanity domain to claim a matching .vanity.iota subdomain — gasless and free."
                    icon={<ShieldCheck className="h-4 w-4" />}
                  >
                    <div className="space-y-2.5">
                      {vanityVerification.step === 'idle' && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-10 w-full rounded-xl border-primary/30 text-xs text-primary hover:bg-primary/10"
                          onClick={() => vanityVerification.verifyOwnership(linkedEvmAddress!)}
                        >
                          <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
                          Verify .vanity
                        </Button>
                      )}

                      {vanityVerification.step === 'verifying' && (
                        <div className="profile-editor-status items-center" data-tone="warning">
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
                          <span className="text-xs text-muted-foreground">Checking .vanity domains...</span>
                        </div>
                      )}

                      {vanityVerification.step === 'verified' && vanityVerification.vanityDomains.length === 0 && (
                        <div className="space-y-2.5">
                          <div className="profile-editor-status" data-tone="warning">
                            <XCircle className="h-4 w-4 shrink-0 text-primary" />
                            <span className="text-xs text-muted-foreground">No .vanity domain found for your linked wallet</span>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-9 rounded-xl border-primary/30 text-xs text-primary hover:bg-primary/10"
                              onClick={() => window.open('https://get.unstoppabledomains.com/vanity/', '_blank')}
                            >
                              <ExternalLink className="mr-1 h-3 w-3" />
                              Get .vanity
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-9 rounded-xl text-xs"
                              onClick={() => vanityVerification.verifyOwnership(linkedEvmAddress!)}
                            >
                              Verify Again
                            </Button>
                          </div>
                        </div>
                      )}

                      {vanityVerification.step === 'verified' && vanityVerification.vanityDomains.length > 0 && (
                        <div className="space-y-2.5">
                          {vanityVerification.vanityDomains.map((domain) => {
                            const prefix = domain.replace(/\.vanity$/i, '');
                            return (
                              <div key={domain} className="profile-editor-status items-center" data-tone="success">
                                <CheckCircle2 className="h-4 w-4 shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-xs font-medium text-foreground">{domain}</p>
                                  <p className="text-[10px] text-muted-foreground">→ {prefix}.vanity.iota</p>
                                </div>
                                <Button
                                  size="sm"
                                  className="h-8 rounded-lg px-3 text-xs"
                                  onClick={() => {
                                    if (iotaWalletAddress) {
                                      vanityVerification.mintSubdomain(domain, iotaWalletAddress, linkedEvmAddress!);
                                    } else {
                                      toast.error('Please connect your IOTA wallet');
                                    }
                                  }}
                                >
                                  Mint
                                </Button>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {vanityVerification.step === 'minting' && (
                        <div className="profile-editor-status items-center" data-tone="warning">
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
                          <span className="text-xs text-muted-foreground">Minting .vanity.iota subdomain (gas-free)...</span>
                        </div>
                      )}

                      {vanityVerification.step === 'minted' && vanityVerification.mintedDomain && (
                        <div className="space-y-2.5">
                          <div className="profile-editor-status" data-tone="success">
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-medium">{vanityVerification.mintedDomain.fullName} claimed!</p>
                              <p className="text-[10px] text-muted-foreground">Sponsored · Gas-free</p>
                            </div>
                          </div>
                          {vanityVerification.mintedDomain.profileUrl && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-9 w-full rounded-xl border-primary/30 text-xs text-primary hover:bg-primary/10"
                              onClick={() => window.open(vanityVerification.mintedDomain!.profileUrl, '_blank')}
                            >
                              <ExternalLink className="mr-1 h-3 w-3" />
                              View Profile
                            </Button>
                          )}
                        </div>
                      )}

                      {vanityVerification.step === 'error' && (
                        <div className="space-y-2.5">
                          <div className="profile-editor-status" data-tone="error">
                            <XCircle className="h-4 w-4 shrink-0" />
                            <span className="text-xs">{vanityVerification.error}</span>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-9 w-full rounded-xl text-xs"
                            onClick={() => vanityVerification.reset()}
                          >
                            Try Again
                          </Button>
                        </div>
                      )}
                    </div>
                  </ProfileEditorSection>
                )}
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

          <TabsContent value="identity" className="mt-0 flex min-h-0 flex-1 flex-col">
            <div className="profile-editor-scroll flex-1 overflow-y-auto overscroll-contain px-4 pb-5 pt-1 sm:px-5" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}>
              <IdentityPanel
                iotaName={iotaName}
                walletAddress={iotaWalletAddress || ''}
              />
            </div>
          </TabsContent>
          <TabsContent value="dns" className="profile-editor-scroll mt-0 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 pt-1 sm:px-5">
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
