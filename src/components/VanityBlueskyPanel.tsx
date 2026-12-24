import { useEffect, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useSignMessage } from 'wagmi';
import { useServerFn } from '@tanstack/react-start';
import { Minus, Plus, CheckCircle2, Copy, ExternalLink, Globe2, Link2, Loader2, RefreshCw, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useWalletConnect, setEvmLinking } from '@/contexts/WalletConnectContext';
import { useIotaWallet } from '@/contexts/IotaWalletContext';
import { canSignForDns, dnsWalletAddress, fetchDnsLinkedWallet } from '@/lib/dnsWallet';
import { HANDLE_API, handleFor, linkMessage, vanityLabel, redirectMessage, redirectTarget, defaultNameRedirect } from '@/lib/blueskyHandle';
import { saveVanityHandle } from '@/lib/vanityBluesky';
import { approveWithPasskey } from '@/lib/passkeyApproval';
import { useSignPersonalMessageSafe } from '@/hooks/use-iota-wallet-safe';
import { getVanityNamePage, getVanityHandleStatus, getBlueskyAccount, checkVanityHandle } from '@/lib/vanityBluesky.functions';
import blueskyMark from '@/assets/bluesky-butterfly.png.asset.json';
import { ProfileEditorSection } from '@/components/ProfileEditorSection';

/** DNS is reachable from both edit windows, regardless of the collection loader's state. */
export function ProfileDnsPanel({ preferredName }: { preferredName?: string | undefined }) {
  // One tab open at a time: opening one closes the other.
  const [open, setOpen] = useState<'handle' | 'redirect' | null>(null);
  const tabs = [
    { id: 'handle' as const, title: 'Bluesky', text: 'Turn a .vanity name into your Bluesky handle.', mark: <img src={blueskyMark.url} width={22} height={22} alt="" /> },
    { id: 'redirect' as const, title: 'URL redirect', text: 'Send your name address to a website you choose.', mark: <ExternalLink className="h-5 w-5 text-primary" /> },
  ];
  return <div className="min-w-0 space-y-4">
    <div className="px-1"><h2 className="text-sm font-semibold">Domain settings</h2><p className="mt-1 text-xs text-muted-foreground">Choose what your .vanity address does.</p></div>
    {tabs.map((tab) => {
      const isOpen = open === tab.id;
      return <div key={tab.id} className="profile-editor-section">
        <button type="button" className="profile-editor-service w-full text-left" aria-expanded={isOpen} aria-controls={`dns-${tab.id}`} onClick={() => setOpen(isOpen ? null : tab.id)}>
          <div className="profile-editor-service-mark">{tab.mark}</div>
          <div className="min-w-0"><p className="text-sm font-semibold">{tab.title}</p><p className="mt-1 text-xs text-muted-foreground">{tab.text}</p></div>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground" data-testid={`dns-${tab.id}-sign`}>
            {isOpen ? <Minus className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
          </span>
        </button>
        <div id={`dns-${tab.id}`} hidden={!isOpen} className="p-3 sm:p-5">{isOpen ? <VanityBlueskyPanel preferredName={preferredName} mode={tab.id} /> : null}</div>
      </div>;
    })}
  </div>;
}

/** Does not use wagmi hooks until the EVM provider is ready. */
export function VanityBlueskyPanel({ preferredName, mode = 'handle' }: { preferredName?: string | undefined; mode?: 'handle' | 'redirect' }) {
  const wallet = useWalletConnect();
  const iota = useIotaWallet();
  const linked = useQuery({
    queryKey: ['dns-linked-wallet', iota.address],
    enabled: iota.isConnected && !!iota.address,
    queryFn: ({ signal }) => fetchDnsLinkedWallet(iota.address!, import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, signal),
    staleTime: 0, gcTime: 0, retry: false,
  });
  useEffect(() => {
    const refresh = () => { if (iota.isConnected) void linked.refetch(); };
    window.addEventListener('iota-evm-linked', refresh);
    window.addEventListener('iota-evm-unlinked', refresh);
    return () => {
      window.removeEventListener('iota-evm-linked', refresh);
      window.removeEventListener('iota-evm-unlinked', refresh);
    };
  }, [iota.isConnected, linked.refetch]);
  useEffect(() => { setEvmLinking(true); return () => setEvmLinking(false); }, []);
  if (!wallet.isReady) return <div role="status" className="profile-editor-status"><Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" /><span>Preparing wallet connection…</span></div>;
  if (iota.isConnected && linked.isPending) return <div role="status" className="profile-editor-status"><Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" /><span>Detecting your linked Ethereum wallet…</span></div>;
  if (iota.isConnected && linked.isError) return <div className="space-y-3"><p role="alert" className="text-sm text-destructive">{linked.error.message}</p><Button variant="outline" onClick={() => void linked.refetch()}>Retry linked wallet check</Button></div>;
  const address = dnsWalletAddress(iota.isConnected, linked.data, wallet.isConnected ? wallet.address : null);
  if (iota.isConnected && !address) return <div role="status" className="profile-editor-status" data-tone="warning"><Wallet className="h-4 w-4 shrink-0 text-primary" /><p>No Ethereum wallet is linked to your connected IOTA wallet. Link it in the Link tab first to use its .vanity names.</p></div>;
  if (!address) return <div className="profile-editor-section space-y-3 p-4">
    <h3 className="font-semibold">Use your .vanity name on Bluesky</h3>
    <p className="text-sm text-muted-foreground">Connect the Ethereum wallet that holds your .vanity collection. You do not need an IOTA wallet.</p>
    <Button onClick={wallet.openModal} className="bg-primary text-primary-foreground w-full"><Wallet className="h-4 w-4 mr-2" />Connect name holder wallet</Button>
  </div>;
  return <ConnectedPanel mode={mode} key={address} address={address} preferredName={preferredName} canSign={canSignForDns(address, wallet.isConnected ? wallet.address : null)} connectToSign={wallet.openModal} isLinked={iota.isConnected} iotaAddress={iota.isConnected ? iota.address : null} passkey={iota.connectionSource === 'passkey'} />;
}

function ConnectedPanel({ mode, address, preferredName, canSign, connectToSign, isLinked, iotaAddress, passkey }: { mode: 'handle' | 'redirect'; address: string; preferredName?: string | undefined; canSign: boolean; connectToSign: () => void; isLinked: boolean; iotaAddress: string | null; passkey: boolean }) {
  const { signMessageAsync } = useSignMessage();
  const iotaSigner = useSignPersonalMessageSafe();
  const readCollection = useServerFn(getVanityNamePage);
  const readStatus = useServerFn(getVanityHandleStatus);
  const resolveAccount = useServerFn(getBlueskyAccount);
  const verifyName = useServerFn(checkVanityHandle);
  const [name, setName] = useState('');
  const [account, setAccount] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState<string | null>(null);
  const [removeConfirm, setRemoveConfirm] = useState(false);
  const collection = useInfiniteQuery({
    queryKey: ['vanity-handle-collection', address.toLowerCase()], initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => readCollection({ data: { address, cursor: pageParam } }),
    getNextPageParam: (page) => page.cursor ?? undefined, retry: false,
    staleTime: 0, gcTime: 0, refetchOnMount: 'always',
  });
  const names = [...new Set(collection.data?.pages.flatMap((p) => p.names) ?? [])];
  const status = useQuery({ queryKey: ['vanity-handle-status', name], queryFn: () => readStatus({ data: { name: name || null } }), retry: false, staleTime: 30000 });
  useEffect(() => {
    if (collection.isFetching || collection.isError) return;
    if (!names.includes(name)) setName(names.includes(preferredName?.toLowerCase() ?? '') ? preferredName!.toLowerCase() : names[0] ?? '');
  }, [name, preferredName, names.join('|'), collection.isFetching, collection.isError]);
  useEffect(() => { setError(null); setVerified(null); setRemoveConfirm(false); }, [name]);

  const approve = async (message: string) => {
    if (canSign) return { signature: await signMessageAsync({ message, account: address as `0x${string}` }) };
    if (passkey && iotaAddress) return { passkey: await approveWithPasskey(message, iotaAddress) };
    if (iotaAddress) {
      const signed = await iotaSigner.mutateAsync({ message: new TextEncoder().encode(message) });
      if (!signed?.signature) throw new Error('Your wallet did not approve this. Please try again.');
      return { iota: { iotaAddress: iotaAddress.toLowerCase(), signature: String(signed.signature) } };
    }
    connectToSign();
    throw new Error('Approve with the wallet that holds this name.');
  };
  const handle = name ? handleFor(vanityLabel(name)!) : '';
  const enabled = status.data?.enabled === true;
  const savedDid = status.data?.did ?? null;
  const act = async (remove = false) => {
    if (!enabled || !names.includes(name) || collection.isFetching || collection.isError) return;
    // A linked IOTA wallet approves by itself (passkey on the device, or its own signature); no other wallet has to connect.
    if (!canSign && !iotaAddress) { connectToSign(); return; }
    setPending(true); setError(null); setVerified(null);
    try {
      const did = remove ? null : await resolveAccount({ data: { account } });
      const issuedAt = new Date().toISOString();
      const message = linkMessage({ label: vanityLabel(name)!, did, address, issuedAt });
      const proof = await approve(message);
      await saveVanityHandle({ name, did, address, issuedAt, ...proof });
      await status.refetch();
      if (did) {
        if (!(await verifyName({ data: { name, did } }))) throw new Error('Your record was saved, but its public check did not pass yet. Press Check again before verifying in Bluesky.');
        setVerified(did);
        toast.success('Verified. Now press Verify in Bluesky.');
      } else { setRemoveConfirm(false); toast.success('The name is no longer linked to a Bluesky account.'); }
    } catch (e) { setError(e instanceof Error ? e.message : 'The name could not be linked.'); }
    finally { setPending(false); }
  };
  const check = async () => {
    if (!savedDid) return;
    setPending(true); setError(null);
    try { if (!(await verifyName({ data: { name, did: savedDid } }))) throw new Error('The public check did not pass. Try again before changing your handle.'); setVerified(savedDid); }
    catch (e) { setError(e instanceof Error ? e.message : 'Verification failed.'); }
    finally { setPending(false); }
  };

  if (mode === 'redirect') return <RedirectPanel address={address} name={name} setName={setName} names={names} collection={collection} approve={approve} />;

  return <div className="min-w-0 space-y-4 text-sm">
    <ProfileEditorSection
      title="Your .vanity name, your Bluesky handle"
      description="Choose a name, paste the value Bluesky gives you, then verify here and in Bluesky."
      icon={<img src={blueskyMark.url} alt="" className="h-5 w-5" />}
    >
      <div className="space-y-3">
        <p className="inline-flex max-w-full rounded-lg border border-border/15 bg-background/60 px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground">Holder: {address.slice(0, 6)}…{address.slice(-4)}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">Your posts and followers stay with your account.</p>
        {isLinked ? <p className="profile-editor-subtle p-2.5 text-[11px] leading-relaxed text-muted-foreground">Linked Ethereum wallet detected. {passkey ? 'Your passkey approves changes, so no other wallet has to connect.' : 'Your IOTA wallet approves changes, so no other wallet has to connect.'}</p> : null}
      </div>
    </ProfileEditorSection>

    <ProfileEditorSection
      title="Choose your .vanity domain"
      description="Select the name you want to use as your handle."
      icon={<Globe2 className="h-4 w-4" />}
      action={<Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" aria-label="Refresh domain collection" onClick={() => void collection.refetch()} disabled={collection.isFetching || pending}><RefreshCw className={`h-4 w-4 ${collection.isFetching ? 'animate-spin' : ''}`} /></Button>}
    >
      <div className="space-y-3">
        <Label htmlFor="bluesky-name" className="text-xs font-medium">Domain</Label>
        {collection.isPending ? <div role="status" className="profile-editor-status"><Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" /><span>Loading your domain collection…</span></div> : null}
        {collection.isError ? <div role="alert" className="profile-editor-status" data-tone="error">{collection.error.message}</div> : null}
        {names.length > 0 ? <Select value={name} onValueChange={setName} disabled={pending || collection.isFetching || collection.isError}>
          <SelectTrigger id="bluesky-name" className="h-11"><SelectValue placeholder="Select a .vanity domain" /></SelectTrigger>
          <SelectContent className="z-[10050] rounded-xl">{names.map((n) => <SelectItem key={n} value={n} className="rounded-lg">{n}</SelectItem>)}</SelectContent>
        </Select> : !collection.isPending && !collection.isError ? <p className="profile-editor-subtle p-3 text-xs text-muted-foreground">No usable .vanity names found in this wallet{collection.hasNextPage ? ' on this page. Load more to continue.' : '.'}</p> : null}
        {collection.hasNextPage ? <Button size="sm" variant="outline" className="h-9 rounded-xl" disabled={collection.isFetching || pending} onClick={() => void collection.fetchNextPage()}>Load more domains</Button> : null}
        {handle ? <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3">
          <div className="min-w-0 flex-1"><p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Your new handle</p><p className="mt-1 break-all font-medium text-primary">{handle}</p></div>
          <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0 rounded-lg" aria-label="Copy Bluesky handle" onClick={() => void navigator.clipboard.writeText(handle).then(() => toast.success('Handle copied')).catch(() => toast.error('Could not copy the handle.'))}><Copy className="h-4 w-4" /></Button>
        </div> : null}
      </div>
    </ProfileEditorSection>

    {status.isPending ? <div role="status" className="profile-editor-status"><Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" /><span>Checking name verification…</span></div> : !enabled ? <div role="status" className="profile-editor-section space-y-2 p-4 text-xs text-muted-foreground">
      <p className="font-medium text-foreground">Name verification is not live yet</p>
      <p>The site's name service must be enabled before any handle can be saved. Do not change your Bluesky handle yet.</p>
      <Button variant="outline" size="sm" className="h-9 rounded-xl" onClick={() => void status.refetch()}>Check availability</Button>
    </div> : null}

    <ProfileEditorSection
      title="Bluesky record for your name"
      description="Paste the value shown in Bluesky's custom-domain settings."
      icon={<Link2 className="h-4 w-4" />}
    >
      <div className="space-y-4">
        <dl className="profile-editor-subtle grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 p-3 text-xs">
          <dt className="text-muted-foreground">Host</dt><dd className="font-mono">_atproto</dd>
          <dt className="text-muted-foreground">Type</dt><dd className="font-mono">TXT</dd>
          {handle ? <><dt className="text-muted-foreground">Record</dt><dd className="break-all font-mono">_atproto.{handle}</dd></> : null}
        </dl>
        <div className="profile-editor-field">
          <Label htmlFor="bluesky-account" className="text-xs font-medium">Value</Label>
          <Input id="bluesky-account" className="h-11" placeholder="did=did:plc:…" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={account} onChange={(e) => setAccount(e.target.value)} disabled={pending} />
          <p className="text-[11px] leading-relaxed text-muted-foreground">Paste the value Bluesky shows under Settings → Account → Handle → I have my own domain. Your current handle (you.bsky.social) works too.</p>
        </div>
      </div>
    </ProfileEditorSection>

    {error ? <div role="alert" className="profile-editor-status break-words" data-tone="error">{error}</div> : null}
    {!canSign ? <p className="px-1 text-[11px] leading-relaxed text-muted-foreground">{passkey ? 'Verify asks for your passkey on this device. No wallet needs to connect.' : iotaAddress ? 'Verify asks your connected IOTA wallet to approve. No other wallet needs to connect.' : 'Verify asks your connected wallet to approve.'}</p> : null}
    <Button className="h-11 w-full rounded-xl bg-primary font-semibold text-primary-foreground" disabled={!enabled || !names.includes(name) || !name || !account.trim() || pending || collection.isFetching || collection.isError} onClick={() => void act()}>{pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}Verify</Button>

    {(savedDid || verified) && enabled ? <ProfileEditorSection
      title={verified ? 'Public verification passed' : 'Saved Bluesky account'}
      description="Finish the handle change in your Bluesky settings."
      icon={<CheckCircle2 className="h-4 w-4" />}
    >
      <div className="space-y-3">
        <p className="profile-editor-subtle break-all p-3 font-mono text-[11px] text-muted-foreground">{verified ?? savedDid}</p>
        <Button variant="outline" size="sm" className="h-9 rounded-xl" onClick={() => void check()} disabled={pending}>Check again</Button>
        <ol className="profile-editor-subtle list-decimal space-y-2 p-3 pl-7 text-xs leading-relaxed text-muted-foreground"><li>Open Bluesky → Settings → Account → Handle → I have my own domain.</li><li>Enter <b className="text-foreground">{handle}</b> and press Verify DNS Record. If it is refused, switch to No DNS Panel and press Verify Text File.</li><li>Confirm the change in Bluesky. Verifying here alone does not change your account's handle.</li></ol>
        <a href="https://bsky.app/settings/account" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-xs font-medium text-primary hover:underline">Open Bluesky settings<ExternalLink className="h-3 w-3" /></a>
        {!removeConfirm ? <Button variant="ghost" size="sm" className="h-8 rounded-lg text-muted-foreground" onClick={() => setRemoveConfirm(true)} disabled={pending}>Remove saved link</Button> : <div className="space-y-3 border-t border-border/15 pt-3"><p className="text-xs leading-relaxed text-muted-foreground">Change your handle in Bluesky first. Removing this link makes {handle} fail verification.</p><div className="flex gap-2"><Button variant="destructive" size="sm" className="h-9 rounded-xl" disabled={pending} onClick={() => void act(true)}>Remove link</Button><Button variant="outline" size="sm" className="h-9 rounded-xl" onClick={() => setRemoveConfirm(false)} disabled={pending}>Cancel</Button></div></div>}
      </div>
    </ProfileEditorSection> : null}
  </div>;
}


function RedirectPanel({ address, name, setName, names, collection, approve }: {
  address: string; name: string; setName: (name: string) => void; names: string[];
  collection: { isPending: boolean; isError: boolean; error: Error | null; hasNextPage: boolean; isFetching: boolean; fetchNextPage: () => unknown; refetch: () => unknown };
  approve: (message: string) => Promise<object>;
}) {
  const [target, setTarget] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<false | 'save' | 'reset'>(false);
  const status = useQuery({ queryKey: ['vanity-redirect', name], enabled: !!name, retry: false, staleTime: 0,
    queryFn: async () => {
      const response = await fetch(`${HANDLE_API}/redirect/${encodeURIComponent(name)}`, { signal: AbortSignal.timeout(15000) });
      const body = await response.json();
      if (!response.ok || !body.ok || !body.enabled) throw new Error('Custom redirects are not available yet. Try again after the name service is updated.');
      return body as { target: string | null };
    },
  });
  useEffect(() => { setTarget(status.data?.target ?? ''); setError(null); setConfirm(false); }, [name, status.data?.target]);
  const save = async () => {
    if (collection.isFetching || collection.isError || !names.includes(name)) return;
    const next = confirm === 'reset' ? null : redirectTarget(target);
    if (confirm !== 'reset' && !next) { setError('Enter a public website address, such as https://google.com.'); setConfirm(false); return; }
    setPending(true); setError(null);
    try {
      const issuedAt = new Date().toISOString();
      const proof = await approve(redirectMessage({ label: vanityLabel(name)!, target: next, address, issuedAt }));
      const response = await fetch(`${HANDLE_API}/redirect`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, target: next, address, issuedAt, ...proof }), signal: AbortSignal.timeout(30000) });
      const body = await response.json();
      if (!response.ok || !body.ok) throw new Error(body.error === 'not_owner' ? 'Your wallet no longer holds this name. Refresh your collection.' : body.error === 'not_linked' ? 'Your connected wallet is not linked to this name holder.' : 'Your redirect could not be approved and saved. Please try again.');
      await status.refetch();
      setConfirm(false); toast.success(next ? 'Custom redirect saved.' : 'Default profile redirect restored.');
    } catch (e) { setError(e instanceof Error ? e.message : 'The redirect could not be saved.'); }
    finally { setPending(false); }
  };
  return <div className="space-y-4">
    <ProfileEditorSection title="Choose your .vanity domain" description="Your name opens its profile unless you save another destination." icon={<Globe2 className="h-4 w-4" />} action={<Button variant="ghost" size="icon" aria-label="Refresh domain collection" onClick={() => void collection.refetch()} disabled={collection.isFetching || pending}><RefreshCw className={`h-4 w-4 ${collection.isFetching ? 'animate-spin' : ''}`} /></Button>}>
      {collection.isPending ? <p role="status">Loading your domain collection…</p> : null}
      {collection.isError ? <p role="alert" className="text-sm text-destructive">{collection.error?.message}</p> : null}
      {names.length ? <><Label htmlFor="redirect-name">Domain</Label><Select value={name} onValueChange={setName} disabled={pending || collection.isFetching || collection.isError}><SelectTrigger id="redirect-name" className="mt-2 h-11"><SelectValue /></SelectTrigger><SelectContent className="z-[10050]">{names.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent></Select></> : !collection.isPending && !collection.isError ? <p className="text-sm text-muted-foreground">No usable .vanity names found in this wallet.</p> : null}
      {collection.hasNextPage ? <Button variant="outline" disabled={collection.isFetching || pending} onClick={() => void collection.fetchNextPage()}>Load more domains</Button> : null}
    </ProfileEditorSection>
    {name ? <ProfileEditorSection title={handleFor(vanityLabel(name)!)} description="Bluesky verification stays active independently of this redirect." icon={<ExternalLink className="h-4 w-4" />}>
      <div className="space-y-4">
        <div className="profile-editor-subtle break-all p-3 text-xs"><p className="mb-1 text-muted-foreground">Current destination</p>{status.data?.target ?? defaultNameRedirect(vanityLabel(name)!)}</div>
        {status.isError ? <div role="alert" className="profile-editor-status" data-tone="warning">{status.error.message}<Button variant="outline" size="sm" onClick={() => void status.refetch()}>Check again</Button></div> : null}
        <div className="profile-editor-field"><Label htmlFor="redirect-url">Website destination</Label><Input id="redirect-url" placeholder="https://google.com" value={target} onChange={e => setTarget(e.target.value)} disabled={pending || status.isPending} /><p className="text-xs text-muted-foreground">A website address without https:// will use HTTPS.</p></div>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        {!confirm ? <div className="flex flex-wrap gap-2"><Button disabled={pending || collection.isFetching || collection.isError || !status.data || !names.includes(name) || !target.trim()} onClick={() => { if (!redirectTarget(target)) setError('Enter a public website address, such as https://google.com.'); else { setError(null); setConfirm('save'); } }}>Save redirect</Button><Button variant="outline" disabled={pending || collection.isFetching || collection.isError || !status.data?.target || !names.includes(name)} onClick={() => setConfirm('reset')}>Use default profile</Button></div> : <div className="profile-editor-subtle space-y-3 p-4" role="group" aria-label="Confirm redirect"><p className="break-all text-sm">{handleFor(vanityLabel(name)!)} will open {confirm === 'reset' ? defaultNameRedirect(vanityLabel(name)!) : redirectTarget(target)}. This replaces its current destination.</p><div className="flex gap-2"><Button disabled={pending || collection.isFetching || collection.isError || !names.includes(name)} onClick={() => void save()}>{pending ? 'Approving…' : 'Confirm redirect'}</Button><Button variant="outline" disabled={pending} onClick={() => setConfirm(false)}>Cancel</Button></div></div>}
      </div>
    </ProfileEditorSection> : null}
  </div>;
}
