import { useEffect, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useSignMessage } from 'wagmi';
import { useServerFn } from '@tanstack/react-start';
import { CheckCircle2, Copy, ExternalLink, Loader2, RefreshCw, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useWalletConnect, setEvmLinking } from '@/contexts/WalletConnectContext';
import { useIotaWallet } from '@/contexts/IotaWalletContext';
import { canSignForDns, dnsWalletAddress, fetchDnsLinkedWallet } from '@/lib/dnsWallet';
import { handleFor, linkMessage, vanityLabel } from '@/lib/blueskyHandle';
import { saveVanityHandle } from '@/lib/vanityBluesky';
import { getVanityNamePage, getVanityHandleStatus, getBlueskyAccount, checkVanityHandle } from '@/lib/vanityBluesky.functions';
import blueskyMark from '@/assets/bluesky-butterfly.png.asset.json';

/** DNS is reachable from both edit windows, regardless of the collection loader's state. */
export function ProfileDnsPanel({ preferredName }: { preferredName?: string | undefined }) {
  return <div className="space-y-4">
    <div><h2 className="text-base font-semibold">DNS</h2><p className="text-xs text-muted-foreground mt-1">Use your domain with connected services.</p></div>
    <Tabs defaultValue="bluesky">
      <TabsList><TabsTrigger value="bluesky" className="gap-2"><img src={blueskyMark.url} width={16} height={16} alt="" />Bluesky</TabsTrigger></TabsList>
      <TabsContent value="bluesky" className="mt-4"><VanityBlueskyPanel preferredName={preferredName} /></TabsContent>
    </Tabs>
  </div>;
}

/** Does not use wagmi hooks until the EVM provider is ready. */
export function VanityBlueskyPanel({ preferredName }: { preferredName?: string | undefined }) {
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
  if (!wallet.isReady) return <p role="status" className="text-sm text-muted-foreground">Preparing wallet connection…</p>;
  if (iota.isConnected && linked.isPending) return <p role="status" className="text-sm text-muted-foreground">Detecting your linked Ethereum wallet…</p>;
  if (iota.isConnected && linked.isError) return <div className="space-y-3"><p role="alert" className="text-sm text-destructive">{linked.error.message}</p><Button variant="outline" onClick={() => void linked.refetch()}>Retry linked wallet check</Button></div>;
  const address = dnsWalletAddress(iota.isConnected, linked.data, wallet.isConnected ? wallet.address : null);
  if (iota.isConnected && !address) return <p role="status" className="text-sm text-muted-foreground">No Ethereum wallet is linked to your connected IOTA wallet. Link it under Identity first to use its .vanity names.</p>;
  if (!address) return <div className="space-y-4 rounded-xl border border-border bg-muted/20 p-4">
    <h3 className="font-semibold">Use your .vanity name on Bluesky</h3>
    <p className="text-sm text-muted-foreground">Connect the Ethereum wallet that holds your .vanity collection. You do not need an IOTA wallet.</p>
    <Button onClick={wallet.openModal} className="bg-primary text-primary-foreground w-full"><Wallet className="h-4 w-4 mr-2" />Connect name holder wallet</Button>
  </div>;
  return <ConnectedPanel key={address} address={address} preferredName={preferredName} canSign={canSignForDns(address, wallet.isConnected ? wallet.address : null)} connectToSign={wallet.openModal} isLinked={iota.isConnected} />;
}

function ConnectedPanel({ address, preferredName, canSign, connectToSign, isLinked }: { address: string; preferredName?: string | undefined; canSign: boolean; connectToSign: () => void; isLinked: boolean }) {
  const { signMessageAsync } = useSignMessage();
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
    getNextPageParam: (page) => page.cursor ?? undefined, retry: false, staleTime: 60000,
  });
  const names = [...new Set(collection.data?.pages.flatMap((p) => p.names) ?? [])];
  const status = useQuery({ queryKey: ['vanity-handle-status', name], queryFn: () => readStatus({ data: { name: name || null } }), retry: false, staleTime: 30000 });
  useEffect(() => {
    if (!name && names.length) setName(names.includes(preferredName?.toLowerCase() ?? '') ? preferredName!.toLowerCase() : names[0]!);
  }, [name, preferredName, names.join('|')]);
  useEffect(() => { setError(null); setVerified(null); setRemoveConfirm(false); }, [name]);

  const handle = name ? handleFor(vanityLabel(name)!) : '';
  const enabled = status.data?.enabled === true;
  const savedDid = status.data?.did ?? null;
  const act = async (remove = false) => {
    if (!enabled || !names.includes(name)) return;
    if (!canSign) { setError('Connect the linked Ethereum wallet shown above to approve this change. Your passkey session will stay connected.'); connectToSign(); return; }
    setPending(true); setError(null); setVerified(null);
    try {
      const did = remove ? null : await resolveAccount({ data: { account } });
      const issuedAt = new Date().toISOString();
      const message = linkMessage({ label: vanityLabel(name)!, did, address, issuedAt });
      const signature = await signMessageAsync({ message, account: address as `0x${string}` });
      await saveVanityHandle({ name, did, address, issuedAt, signature });
      await status.refetch();
      if (did) {
        if (!(await verifyName({ data: { name, did } }))) throw new Error('Your link was saved, but its public verification did not pass. Retry the check before changing your Bluesky handle.');
        setVerified(did);
        toast.success('Name verification is ready. Finish changing your handle in Bluesky.');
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

  return <div className="space-y-4 text-sm">
    <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-2">
      <h3 className="font-semibold">Your .vanity name, your Bluesky handle</h3>
      <p className="text-muted-foreground text-xs leading-relaxed">Choose a name held by your connected wallet, enter your current Bluesky account, then sign to link it. Your posts and followers stay with your account.</p>
      <p className="text-muted-foreground text-xs leading-relaxed">Link the name here first. Then in Bluesky choose <b className="text-foreground">No DNS Panel</b>, not DNS Panel: these names are verified without a DNS record.</p>
      <p className="text-xs text-muted-foreground font-mono">Holder: {address.slice(0, 6)}…{address.slice(-4)}</p>
      {isLinked ? <p className="text-xs text-muted-foreground">Linked Ethereum wallet detected. Your passkey or IOTA wallet stays connected.</p> : null}
    </div>
    <div className="space-y-2">
      <div className="flex items-center justify-between"><Label htmlFor="bluesky-name">Choose your .vanity domain</Label><Button variant="ghost" size="icon" aria-label="Refresh domain collection" onClick={() => void collection.refetch()} disabled={collection.isFetching || pending}><RefreshCw className={`h-4 w-4 ${collection.isFetching ? 'animate-spin' : ''}`} /></Button></div>
      {collection.isPending ? <p role="status" className="flex gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading your domain collection…</p> : null}
      {collection.isError ? <p role="alert" className="text-destructive">{collection.error.message}</p> : null}
      {names.length > 0 ? <Select value={name} onValueChange={setName} disabled={pending}>
        <SelectTrigger id="bluesky-name"><SelectValue placeholder="Select a .vanity domain" /></SelectTrigger>
        <SelectContent className="z-[10050]">{names.map((n) => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent>
      </Select> : !collection.isPending && !collection.isError ? <p className="text-xs text-muted-foreground">No usable .vanity names found in this wallet{collection.hasNextPage ? ' on this page. Load more to continue.' : '.'}</p> : null}
      {collection.hasNextPage ? <Button size="sm" variant="outline" disabled={collection.isFetching || pending} onClick={() => void collection.fetchNextPage()}>Load more domains</Button> : null}
    </div>
    {handle ? <div className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 p-3">
      <div className="flex-1 min-w-0"><p className="text-xs text-muted-foreground">Your new handle</p><p className="font-medium break-all">{handle}</p></div>
      <Button variant="ghost" size="icon" aria-label="Copy Bluesky handle" onClick={() => void navigator.clipboard.writeText(handle).then(() => toast.success('Handle copied')).catch(() => toast.error('Could not copy the handle.'))}><Copy className="h-4 w-4" /></Button>
    </div> : null}
    {status.isPending ? <p role="status" className="text-xs text-muted-foreground">Checking name verification…</p> : !enabled ? <div role="status" className="rounded-xl border border-border p-3 text-xs text-muted-foreground space-y-2">
      <p className="font-medium text-foreground">Name verification is not live yet</p>
      <p>The site's name service must be enabled before any handle can be saved. Do not change your Bluesky handle yet.</p>
      <Button variant="outline" size="sm" onClick={() => void status.refetch()}>Check availability</Button>
    </div> : null}
    <div className="space-y-2"><Label htmlFor="bluesky-account">Current Bluesky handle or profile link</Label><Input id="bluesky-account" placeholder="you.bsky.social" value={account} onChange={(e) => setAccount(e.target.value)} disabled={pending} /><p className="text-xs text-muted-foreground">You can also paste the DID shown in Bluesky's custom-handle settings.</p></div>
    {error ? <p role="alert" className="text-sm text-destructive break-words">{error}</p> : null}
    {!canSign ? <p className="text-xs text-muted-foreground">You can browse your names without reconnecting. Saving or removing a handle requires approval from the Ethereum wallet that holds the name.</p> : null}
    <Button className="w-full bg-primary text-primary-foreground" disabled={!enabled || !name || !account.trim() || pending || collection.isError} onClick={() => void act()}>{pending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}{canSign ? 'Sign & link Bluesky handle' : 'Connect holder wallet to sign'}</Button>
    {(savedDid || verified) && enabled ? <div className="space-y-3 rounded-xl border border-border p-4">
      <p className="font-medium">{verified ? <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-primary" />Public verification passed</span> : 'This name has a saved Bluesky account'}</p>
      <p className="text-xs text-muted-foreground break-all">{verified ?? savedDid}</p>
      <Button variant="outline" size="sm" onClick={() => void check()} disabled={pending}>Verify name address</Button>
      <ol className="list-decimal pl-4 text-xs space-y-2 text-muted-foreground"><li>Open Bluesky → Settings → Account → Handle → I have my own domain.</li><li>Enter <b className="text-foreground">{handle}</b>, choose No DNS Panel, then Verify Text File.</li><li>Confirm the change in Bluesky. Linking here alone does not change your account's handle.</li></ol>
      <a href="https://bsky.app/settings/account" target="_blank" rel="noopener noreferrer" className="inline-flex gap-2 items-center text-primary text-xs font-medium">Open Bluesky settings<ExternalLink className="h-3 w-3" /></a>
      {!removeConfirm ? <Button variant="ghost" size="sm" onClick={() => setRemoveConfirm(true)} disabled={pending}>Remove saved link</Button> : <div className="space-y-2 border-t border-border pt-3"><p className="text-xs text-muted-foreground">Change your handle in Bluesky first. Removing this link makes {handle} fail verification.</p><div className="flex gap-2"><Button variant="destructive" size="sm" disabled={pending} onClick={() => void act(true)}>Sign & remove link</Button><Button variant="outline" size="sm" onClick={() => setRemoveConfirm(false)} disabled={pending}>Cancel</Button></div></div>}
    </div> : null}
  </div>;
}
