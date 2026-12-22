import React, { useState, useEffect } from 'react';
import { callEdge } from '@/lib/supaInvoke';
import { MiniKit } from '@worldcoin/minikit-js';
import { Button } from '@/components/ui/button';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LogOut, Globe } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';
import wldLogo from '@/assets/wld-logo.png';
import petraIcon from '@/assets/petra-icon.png';
import iotaLogo from '@/assets/vanity-iota-avatar.png';
import { isTelegramWebView } from '@/lib/telegram';
import { useTonConnectUI } from '@tonconnect/ui-react';
import { usePetraWallet } from '@/hooks/use-petra-wallet';
import { toast } from 'sonner';
import { useWalletConnect } from '@/contexts/WalletConnectContext';
import { ConnectModal } from '@iota/dapp-kit';
import { useIotaAccountSafe, useIotaDisconnectSafe } from '@/hooks/use-iota-wallet-safe';
import { isValidIotaAddress } from '@/hooks/usePasskeyWallet';
import { useIotaWallet } from '@/contexts/IotaWalletContext';

interface User {
  walletAddress?: string | undefined;
  username?: string | undefined;
}

interface WalletConnectionProps {
  className?: string | undefined;
}

export const WalletConnection: React.FC<WalletConnectionProps> = ({ className }) => {
  const { t } = useLanguage();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [tonConnectUI] = useTonConnectUI();
  const { account: petraAccount, network: petraNetwork, isConnected: petraConnected, disconnect: disconnectPetra } = usePetraWallet();
  
  // Use our context wrapper for RainbowKit - handles loading state safely
  const { 
    isConnected: walletConnectConnected, 
    address: walletConnectAddress, 
    chainId: walletConnectChainId,
    openModal: openConnectModal,
    openChainModal,
    disconnect: wagmiDisconnect,
    isReady: walletConnectReady
  } = useWalletConnect();
  
  const PASSKEY_IOTA_SESSION_KEY = 'vanity_passkey_iota_address';
  const [walletType, setWalletType] = useState<'worldchain' | 'petra' | 'walletconnect' | 'iota' | null>(null);
  const [iotaConnectionSource, setIotaConnectionSource] = useState<'extension' | 'passkey' | null>(null);
  const [aptBalance, setAptBalance] = useState<number>(0);

  // Unified IOTA wallet context (extension + passkey)
  const { address: iotaCtxAddress, isConnected: iotaCtxConnected, connectionSource: iotaCtxSource, disconnect: iotaCtxDisconnect } = useIotaWallet();
  const [usdcBalance, setUsdcBalance] = useState<number>(0);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [activeNetwork, setActiveNetwork] = useState<string>('mainnet');
  const [ensName, setEnsName] = useState<string | null>(null);
  const [ensLoading, setEnsLoading] = useState(false);
  const [showIotaModal, setShowIotaModal] = useState(false);

  // Check if we're in a special app (Telegram, World App) - these have their own wallet flows
  // Mobile browsers now support IOTA wallet connection
  const isInSpecialApp = !!(window as any).Telegram?.WebApp || 
    typeof (window as any).WorldApp !== 'undefined' || 
    MiniKit.isInstalled();
  
  // IOTA wallet is available in any browser (desktop or mobile) except special apps
  const isIotaWalletAvailable = typeof window !== 'undefined' && !isInSpecialApp;

  // IOTA wallet state (desktop only) - uses safe hooks that return null on mobile
  // isIotaAvailable is computed at module level, so it's stable across renders
  const iotaAccount = useIotaAccountSafe();
  const iotaDisconnectResult = useIotaDisconnectSafe();
  const disconnectIota = iotaDisconnectResult.mutate;
  const iotaConnected = !!iotaAccount?.address;

  // Helper to format balance with proper decimals
  const formatBalance = (value: number, decimals = 6): string => {
    if (!isFinite(value) || value <= 0) return "0";
    const threshold = Math.pow(10, -decimals);
    if (value < threshold) return `<${threshold.toFixed(decimals)}`;
    return value.toFixed(decimals);
  };

  // Handle WalletConnect connection — but don't override IOTA wallet
  useEffect(() => {
    if (walletConnectConnected && walletConnectAddress) {
      // If IOTA is already the active wallet (extension or passkey) OR EVM linking is in progress, don't switch
      if ((walletType === 'iota') || (window as any).__VANITY_EVM_LINKING) {
        console.log('[WalletConnection] Ignoring WalletConnect — IOTA wallet is active or EVM linking in progress');
        return;
      }
      console.log('[WalletConnection] WalletConnect connected:', walletConnectAddress);
      setWalletType('walletconnect');
      
      // Fetch ENS name first, then set user and dispatch event
      const initWalletConnect = async () => {
        const resolvedEns = await fetchEnsNameAsync(walletConnectAddress);
        const displayName = resolvedEns || formatAddress(walletConnectAddress);
        
        setUser({
          walletAddress: walletConnectAddress,
          username: displayName
        });
        setIsLoading(false);
        
        // Dispatch wallet-connected event with the resolved ENS name
        window.dispatchEvent(new CustomEvent('wallet-connected', { 
          detail: { 
            walletAddress: walletConnectAddress, 
            username: resolvedEns,
            walletType: 'walletconnect' 
          } 
        }));
        console.log('[WalletConnection] Dispatched wallet-connected event with ENS:', resolvedEns);
      };
      
      initWalletConnect();
    }
  }, [walletConnectConnected, walletConnectAddress]);

  useEffect(() => {
    // Check Petra wallet connection and network changes
    if (petraConnected && petraAccount) {
      setWalletType('petra');
      const networkName = petraNetwork?.name?.toLowerCase() || 'mainnet';
      setActiveNetwork(networkName);
      window.dispatchEvent(new CustomEvent('wallet-connected', { 
        detail: { walletType: 'petra' } 
      }));
      fetchAptosBalance();
      if (petraAccount.address) {
        fetchEnsName(petraAccount.address);
      }
    }
  }, [petraConnected, petraAccount, petraNetwork]);

  // Handle IOTA wallet connection via unified context (extension or passkey)
  useEffect(() => {
    if (iotaCtxConnected && iotaCtxAddress) {
      // Don't override if walletconnect is already active and this is just context noise
      if (walletType === 'walletconnect') return;
      console.log('[WalletConnection] IOTA context connected:', iotaCtxAddress, 'source:', iotaCtxSource);
      setWalletType('iota');
      setIotaConnectionSource(iotaCtxSource);
      setIsLoading(true);

      // Resolve IOTA address to .iota name
      const resolveIotaName = async () => {
        try {
          const data = await callEdge<any>("resolve-iota-address", { address: iotaCtxAddress });
          const iotaName = typeof data?.name === 'string' ? data.name : null;
          setUser({ walletAddress: iotaCtxAddress, username: iotaName || formatAddress(iotaCtxAddress) });
        } catch {
          setUser({ walletAddress: iotaCtxAddress, username: formatAddress(iotaCtxAddress) });
        } finally {
          setIsLoading(false);
        }
      };
      resolveIotaName();
    } else if (!iotaCtxConnected && walletType === 'iota') {
      // Context disconnected — clear state
      setUser(null);
      setWalletType(null);
      setIotaConnectionSource(null);
    }
  }, [iotaCtxConnected, iotaCtxAddress, iotaCtxSource]);

  // Passkey wallet-connected events are now handled by IotaWalletContext.
  // We only listen for passkey events to update local display state (username resolution).
  useEffect(() => {
    const handlePasskeyConnect = (event: Event) => {
      const detail = (event as CustomEvent)?.detail;
      if (detail?.walletType === 'iota' && detail?.source === 'passkey' && detail?.walletAddress) {
        const addr = detail.walletAddress;
        if (!isValidIotaAddress(addr)) return;
        // Context already tracks the address; just ensure local display state is set
        setWalletType('iota');
        setIotaConnectionSource('passkey');
        setUser({ walletAddress: addr, username: formatAddress(addr) });
        setIsLoading(false);
      }
    };
    window.addEventListener('wallet-connected', handlePasskeyConnect as EventListener);
    return () => window.removeEventListener('wallet-connected', handlePasskeyConnect as EventListener);
  }, []);

  useEffect(() => {
    console.log('🌍 Environment check on mount:');
    console.log('  - Telegram WebView:', isTelegramWebView());
    console.log('  - World App:', MiniKit.isInstalled());
    console.log('  - User Agent:', navigator.userAgent.substring(0, 150));

    const handleTriggerConnect = () => {
      if (!user && !petraConnected && !walletConnectConnected && !iotaConnected) {
        if (isTelegramWebView()) {
          console.log('🔄 Trigger: Connecting via Telegram');
          handleTelegramConnect();
        } else if (MiniKit.isInstalled()) {
          console.log('🔄 Trigger: Connecting via World App');
          handleConnect();
        } else {
          // Both desktop and mobile browser -> show IOTA modal
          // On mobile, the modal will show "Desktop Required" message
          console.log('🔄 Trigger: Opening IOTA wallet modal');
          setShowIotaModal(true);
        }
      }
    };

    window.addEventListener('trigger-wallet-connect', handleTriggerConnect);
    return () => {
      window.removeEventListener('trigger-wallet-connect', handleTriggerConnect);
    };
  }, [user, petraConnected, walletConnectConnected, iotaConnected]);

  // Fetch Aptos balance with network awareness
  const fetchAptosBalance = async () => {
    if (!petraAccount?.address) return;
    
    setBalanceLoading(true);
    const networkName = petraNetwork?.name?.toLowerCase() || 'mainnet';
    const network = (networkName === 'testnet' || networkName === 'devnet') ? networkName : 'mainnet';
    
    try {
      console.log(`[WalletConnection] Fetching balance for ${petraAccount.address} on ${network}`);
      const balanceData = await callEdge<any>("get-aptos-balance", {
        address: petraAccount.address,
        network,
      });

      if (balanceData.success) {
        setAptBalance(balanceData.aptBalance || 0);
        setUsdcBalance(balanceData.usdcBalance || 0);
        setActiveNetwork(network);
      }
    } catch (error) {
      console.error("[Aptos] Failed to load balance:", error);
    } finally {
      setBalanceLoading(false);
    }
  };

  // Fetch ENS name for connected wallet (async version that returns the result)
  const fetchEnsNameAsync = async (address: string): Promise<string | null> => {
    try {
      const response = await fetch(`https://api.ensideas.com/ens/resolve/${address}`);
      if (response.ok) {
        const data = await response.json();
        if (data.name) {
          setEnsName(data.name);
          return data.name;
        }
      }
      
      if (walletType === 'worldchain') {
        const worldEns = await getWorldChainENS(address);
        if (worldEns) {
          setEnsName(worldEns);
          return worldEns;
        }
      }
      
      setEnsName(null);
      return null;
    } catch (error) {
      console.error('Failed to fetch ENS:', error);
      setEnsName(null);
      return null;
    }
  };

  // Fetch ENS name for connected wallet (sets loading state)
  const fetchEnsName = async (address: string) => {
    setEnsLoading(true);
    try {
      await fetchEnsNameAsync(address);
    } finally {
      setEnsLoading(false);
    }
  };

  // Handle WalletConnect modal open - uses context wrapper
  const handleWalletConnectOpen = () => {
    console.log('[WalletConnection] Opening RainbowKit modal...');
    if (walletConnectReady && openConnectModal) {
      openConnectModal();
    } else {
      console.warn('[WalletConnection] Connect modal not ready yet');
      toast.error('Wallet connection is initializing. Please try again.');
    }
  };

  const handleConnect = async () => {
    if (petraConnected) return;

    if (!MiniKit.isInstalled()) {
      console.log('Not in World App - redirecting to World App ecosystem page');
      window.open('https://world.org/ecosystem/app_ed7e61cb0c52630464178eed59e3fbdd', '_blank');
      return;
    }

    setIsLoading(true);
    try {
      console.log('🔄 Initiating wallet authentication with World App native UI...');
      
      const nonce = generateNonce();
      console.log('🎲 Generated nonce:', nonce);
      
      const authParams = {
        nonce,
        requestId: 'vanity-box-auth-' + Date.now(),
        expirationTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        notBefore: new Date(Date.now() - 60 * 1000),
        statement: 'Sign in to Vanity.box to access your World ID domains and personalized features.'
      };
      
      console.log('📝 Auth parameters:', authParams);
      
      const result = await MiniKit.commandsAsync.walletAuth(authParams);
      const { commandPayload, finalPayload } = result;

      console.log('📦 Wallet auth response:', { commandPayload, finalPayload, fullResult: result });

      if (finalPayload?.status === 'success' && finalPayload.address) {
        console.log('✅ Authentication successful, fetching ENS...');
        const ensName = await getWorldChainENS(finalPayload.address);
        const userData = {
          walletAddress: finalPayload.address,
          username: ensName
        };
        setUser(userData);
        setWalletType('worldchain');
        sessionStorage.removeItem('skipAutoAuth');
        
        fetchEnsName(finalPayload.address);
        
        window.dispatchEvent(new CustomEvent('wallet-connected', { detail: { ...userData, walletType: 'worldchain' } }));
        
        console.log('✅ User authenticated successfully:', userData);
      } else {
        console.error('❌ Authentication failed:', { commandPayload, finalPayload });
        if (finalPayload?.status === 'error') {
          throw new Error(`Authentication failed: ${JSON.stringify(finalPayload)}`);
        } else {
          throw new Error('Authentication failed - no success status received');
        }
      }
    } catch (error) {
      console.error('❌ Error during wallet authentication:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      alert(`Failed to connect wallet: ${errorMessage}\n\nPlease ensure you're using the latest version of World App and try again.`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleTelegramConnect = async () => {
    if (isTelegramWebView()) {
      try {
        setIsLoading(true);
        console.log('🔄 Connecting TON wallet in Telegram mini app...');
        
        if (tonConnectUI.wallet) {
          const userData = {
            walletAddress: tonConnectUI.wallet.account.address,
            username: formatAddress(tonConnectUI.wallet.account.address)
          };
          setUser(userData);
          setWalletType('worldchain');
          window.dispatchEvent(new CustomEvent('wallet-connected', { detail: userData }));
          setIsLoading(false);
          toast.success('TON wallet connected!');
          return;
        }

        await tonConnectUI.connectWallet();
        
        // The wallet is set by connectWallet(); re-read it so the earlier check does not narrow it away.
        const connectedTon = tonConnectUI.wallet as { account: { address: string } } | null;
        if (connectedTon) {
          const userData = {
            walletAddress: connectedTon.account.address,
            username: formatAddress(connectedTon.account.address)
          };
          setUser(userData);
          setWalletType('worldchain');
          
          window.dispatchEvent(new CustomEvent('wallet-connected', { 
            detail: userData
          }));
          
          console.log('✅ TON wallet connected:', userData);
          toast.success('TON wallet connected!');
        } else {
          throw new Error('No wallet connected after connection attempt');
        }
        
        setIsLoading(false);
      } catch (error) {
        console.error('❌ TON wallet connection failed:', error);
        setIsLoading(false);
        
        if (error instanceof Error && !error.message.toLowerCase().includes('user')) {
          toast.error('Failed to connect TON wallet. Please try again.');
        }
      }
    } else {
      window.open('https://t.me/vanitybox_bot/vanity', '_blank');
    }
  };

  const handleDisconnect = () => {
    if (walletType === 'petra') {
      disconnectPetra();
      setWalletType(null);
      setEnsName(null);
    } else if (walletType === 'walletconnect') {
      wagmiDisconnect();
      setUser(null);
      setWalletType(null);
      setEnsName(null);
      window.dispatchEvent(new CustomEvent('wallet-disconnected'));
    } else if (walletType === 'iota') {
      // Use unified context disconnect (handles both extension + passkey cleanup)
      iotaCtxDisconnect();
      setUser(null);
      setWalletType(null);
      setIotaConnectionSource(null);
      setEnsName(null);
    } else if (walletType === 'worldchain') {
      setUser(null);
      setWalletType(null);
      setEnsName(null);
      sessionStorage.setItem('skipAutoAuth', '1');
      window.dispatchEvent(new CustomEvent('wallet-disconnected'));
    }
    
    const backdrop = document.getElementById('wallet-dropdown-backdrop');
    if (backdrop) backdrop.remove();
    document.body.style.overflow = '';
  };

  const generateNonce = (): string => {
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  };

  const getWorldChainENS = async (address: string): Promise<string | undefined> => {
    console.log('🔍 Fetching World ID ENS for address:', address);

    const normalize = (u?: string | null): string | undefined => {
      if (!u) return undefined;
      const lower = String(u).toLowerCase();
      return lower.endsWith('.world.id') ? lower : `${lower}.world.id`;
    };
    
    const cacheKey = `worldid_domain_${address.toLowerCase()}`;
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) {
      console.log('✅ Using cached domain:', cached);
      return cached;
    }

    try {
      const mkAny = MiniKit as any;
      if (mkAny?.getUserByAddress) {
        console.log('🌍 Using MiniKit.getUserByAddress...');
        const worldIdUser = await mkAny.getUserByAddress(address);
        const mkDomain = normalize(worldIdUser?.username || worldIdUser?.handle || worldIdUser?.name);
        if (mkDomain) {
          sessionStorage.setItem(cacheKey, mkDomain);
          console.log('✅ Found username from MiniKit.getUserByAddress:', mkDomain);
          return mkDomain;
        }
      }
      const inlineUsername = (MiniKit as any)?.user?.username;
      const inlineDomain = normalize(inlineUsername);
      if (inlineDomain) {
        sessionStorage.setItem(cacheKey, inlineDomain);
        console.log('✅ Found username from MiniKit.user:', inlineDomain);
        return inlineDomain;
      }
    } catch (e) {
      console.error('❌ MiniKit username lookup failed:', e);
    }

    try {
      console.log('🌐 Fetching from World Bridge API...');
      const worldBridgeResp = await fetch(`https://usernames.worldcoin.org/v1/addresses/${address.toLowerCase()}`);
      if (worldBridgeResp.ok) {
        const data = await worldBridgeResp.json();
        const bridgeDomain = normalize(data?.username || data?.handle || data?.name);
        if (bridgeDomain) {
          sessionStorage.setItem(cacheKey, bridgeDomain);
          console.log('✅ Found username from usernames service:', bridgeDomain);
          return bridgeDomain;
        }
      }
    } catch (e) {
      console.error('❌ World usernames service lookup failed:', e);
    }

    try {
      console.log('🔄 Trying legacy World Bridge endpoint...');
      const legacyResp = await fetch(`https://bridge.worldcoin.org/v1/id/${address.toLowerCase()}`);
      if (legacyResp.ok) {
        const legacyData = await legacyResp.json();
        const legacyDomain = normalize(legacyData?.username || legacyData?.handle);
        if (legacyDomain) {
          sessionStorage.setItem(cacheKey, legacyDomain);
          console.log('✅ Found legacy World Bridge username:', legacyDomain);
          return legacyDomain;
        }
      }
    } catch (e) {
      console.error('❌ Legacy World Bridge lookup failed:', e);
    }

    try {
      console.log('⏳ Retrying MiniKit.user after delay...');
      await new Promise((r) => setTimeout(r, 1200));
      const retryInline = normalize((MiniKit as any)?.user?.username);
      if (retryInline) {
        sessionStorage.setItem(cacheKey, retryInline);
        console.log('✅ Found username on retry:', retryInline);
        return retryInline;
      }
    } catch (e) {
      console.error('❌ Retry MiniKit.user failed:', e);
    }

    console.log('❌ No World ID domain found for address:', address);
    return undefined;
  };

  const formatAddress = (address: string): string => {
    return address.slice(0, 6) + '...' + address.slice(-4);
  };

  // Not connected - show connect button
  // Check for passkey session too
  const hasPasskeySession = !!sessionStorage.getItem(PASSKEY_IOTA_SESSION_KEY);
  if (!user && !petraConnected && !walletConnectConnected && !iotaConnected && !hasPasskeySession) {
    // Hide connect button — only show wallet UI when already connected (e.g. passkey)
    return null;
  }

  // Get display info based on wallet type
  const displayAddress = walletType === 'petra' && petraAccount 
    ? petraAccount.address 
    : walletType === 'walletconnect' && walletConnectAddress
    ? walletConnectAddress
    : walletType === 'iota' && iotaAccount?.address
    ? iotaAccount.address
    : user?.walletAddress || '';
  // Ensure display never shows "passkey" as address
  const rawDisplayUsername = walletType === 'petra' 
    ? formatAddress(petraAccount?.address || '')
    : walletType === 'walletconnect' && walletConnectAddress
    ? ensName || formatAddress(walletConnectAddress)
    : walletType === 'iota' && iotaAccount?.address
    ? formatAddress(iotaAccount.address)
    : user?.username || formatAddress(user?.walletAddress || '');
  const displayUsername = /^passke/i.test(rawDisplayUsername) ? formatAddress(user?.walletAddress || displayAddress) : rawDisplayUsername;
  const walletIcon = walletType === 'petra' ? petraIcon : walletType === 'iota' ? iotaLogo : wldLogo;
  // Ethereum (WalletConnect) wallets get the same ETH mark used in the Tokens list
  const ETH_TOKEN_ICON_URL = 'https://cdn.zerion.io/eth.png';
  const headerWalletIcon =
    walletType === 'walletconnect' ? ETH_TOKEN_ICON_URL : walletIcon;

  return (
    <DropdownMenu onOpenChange={(open) => {
      if (open) {
        if (walletType === 'petra') {
          fetchAptosBalance();
        }
        document.body.style.overflow = 'hidden';
        const backdrop = document.createElement('div');
        backdrop.id = 'wallet-dropdown-backdrop';
        backdrop.className = 'fixed inset-0 bg-black/50 backdrop-blur-xs z-[9999]';
        document.body.appendChild(backdrop);
      } else {
        document.body.style.overflow = '';
        const backdrop = document.getElementById('wallet-dropdown-backdrop');
        if (backdrop) backdrop.remove();
      }
    }}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label={`Connected wallet ${displayUsername}`}
          className={cn(
            "h-7 max-w-[10.5rem] gap-1.5 rounded-full border border-black/20 bg-black px-2.5 text-[11px] leading-none font-semibold text-white shadow-xs hover:bg-black/85 hover:text-white transition-all duration-300",
            className
          )}
        >
          <img
            src={headerWalletIcon}
            alt=""
            aria-hidden="true"
            className="h-3.5 w-3.5 shrink-0 rounded-full object-contain"
          />
          <span className="min-w-0 truncate font-bold text-white">
            {displayUsername}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} collisionPadding={12} style={{ zIndex: 10000 }} className="w-72 max-w-[calc(100vw-24px)] rounded-2xl border border-primary/20 bg-popover p-2 text-popover-foreground shadow-xl z-[10000]">
        <div className="flex items-center gap-3 px-2 py-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10">
            <img src={headerWalletIcon} alt="" className="h-7 w-7 rounded-full object-contain" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Connected wallet</p>
            <p className="mt-1 truncate text-sm font-semibold" title={displayAddress}>{displayUsername}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{walletType === 'iota' ? (iotaConnectionSource === 'passkey' ? 'IOTA · Passkey' : 'IOTA wallet') : walletType === 'walletconnect' ? 'Ethereum wallet' : walletType === 'petra' ? 'Aptos wallet' : 'World wallet'}</p>
          </div>
        </div>
        
        {/* Show balance for Petra wallet */}
        {walletType === 'petra' && (
          <>
            <DropdownMenuSeparator />
            <div className="px-2 py-3 text-sm">
              <div className="text-muted-foreground mb-2">Wallet Balance</div>
              {balanceLoading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  <span className="text-foreground">Loading...</span>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="text-foreground font-medium">APT</span>
                    <span className="text-foreground font-bold">{formatBalance(aptBalance, 5)}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-foreground font-medium">USDC</span>
                    <span className="text-foreground font-bold">{formatBalance(usdcBalance, 5)}</span>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        <DropdownMenuSeparator />
        <div className="pt-1">
          <Button
            variant="ghost"
            className="h-11 w-full justify-start gap-3 rounded-xl bg-destructive/10 px-3 text-destructive hover:bg-destructive/20 hover:text-destructive motion-safe:transition-colors"
            onClick={handleDisconnect}
          >
            <LogOut className="h-4 w-4" />
            <span className="capitalize">{t('disconnect')}</span>
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
