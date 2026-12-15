import React, { useState, useEffect } from "react";
import { WalletConnection } from "./WalletConnection";
import { SpotifyPauseButton } from "./SpotifyPauseButton";
import vanityLogo from "../assets/vanity-v-header-logo.png";
import worldAppIcon from "@/assets/world-app-icon.png";
import telegramIcon from "@/assets/telegram-icon.png";
import petraIcon from "@/assets/petra-icon.png";
import { Sheet, SheetTrigger, SheetClose } from "@/components/ui/sheet";
import { SiteMenu } from "./SiteMenu";
import { Button } from "@/components/ui/button";
import { Search } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { Link } from "@/lib/router-compat";
import { MiniKit } from "@worldcoin/minikit-js";
import { isTelegramWebView } from "@/lib/telegram";
import { toast } from "sonner";
import { syncVanityDns } from "@/lib/vanityDnsSync";

export const Header: React.FC<{ accentColor?: string; accentLight?: string }> = ({ accentColor }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const lastSyncClickRef = React.useRef<number>(0);

  const handleLogoSync = async () => {
    const now = Date.now();
    if (now - lastSyncClickRef.current < 30_000) return;
    if (isSyncing) return;
    lastSyncClickRef.current = now;
    setIsSyncing(true);
    try {
      await syncVanityDns();
    } catch (e) {
      console.error("[logo-sync] error", e);
    } finally {
      setIsSyncing(false);
    }
  };

  const [showSearchIcon, setShowSearchIcon] = useState(false);
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [isMintWindowOpen, setIsMintWindowOpen] = useState(false);
  const [isWalletConnected, setIsWalletConnected] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return !!sessionStorage.getItem('vanity_passkey_iota_address');
    } catch {
      return false;
    }
  });
  const [isPetraConnected, setIsPetraConnected] = useState(false);
  const [showMyIds, setShowMyIds] = useState(false);
  const [hasProfile, setHasProfile] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      // Show search icon when user has scrolled past the search bar area
      const searchBarArea = 200; // Approximate height where search bar becomes out of view
      setShowSearchIcon(window.scrollY > searchBarArea);
    };

    const handleMintOpen = () => setIsMintWindowOpen(true);
    const handleMintClose = () => setIsMintWindowOpen(false);

    const handleWalletConnected = (e?: CustomEvent) => {
      const incomingType = e?.detail?.walletType;
      // If we're already connected and IOTA is primary, ignore walletconnect events
      if (isWalletConnected && incomingType === 'walletconnect') {
        return;
      }
      setIsWalletConnected(true);
      if (incomingType === "petra") {
        setIsPetraConnected(true);
      }
    };
    const handleWalletDisconnected = (e?: Event) => {
      const detail = (e as CustomEvent)?.detail;
      const disconnectedType = detail?.walletType;
      // If a walletType is provided and it's walletconnect, don't clear primary state
      if (disconnectedType === 'walletconnect' && isWalletConnected) {
        return;
      }
      setIsWalletConnected(false);
      setIsPetraConnected(false);
    };

    const handleShowMyIds = () => setShowMyIds(true);
    const handleHideMyIds = () => setShowMyIds(false);

    const handleProfileLoaded = () => setHasProfile(true);
    const handleProfileCleared = () => {
      setHasProfile(false);
      setShowSearchBar(false);
    };

    window.addEventListener("scroll", handleScroll);
    window.addEventListener("mint-window-open", handleMintOpen);
    window.addEventListener("mint-window-close", handleMintClose);
    window.addEventListener("wallet-connected", handleWalletConnected as EventListener);
    window.addEventListener("wallet-disconnected", handleWalletDisconnected);
    window.addEventListener("show-my-ids", handleShowMyIds);
    window.addEventListener("back-to-domains", handleHideMyIds);
    window.addEventListener("profile-loaded", handleProfileLoaded);
    window.addEventListener("profile-cleared", handleProfileCleared);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("mint-window-open", handleMintOpen);
      window.removeEventListener("mint-window-close", handleMintClose);
      window.removeEventListener("wallet-connected", handleWalletConnected as EventListener);
      window.removeEventListener("wallet-disconnected", handleWalletDisconnected);
      window.removeEventListener("show-my-ids", handleShowMyIds);
      window.removeEventListener("back-to-domains", handleHideMyIds);
      window.removeEventListener("profile-loaded", handleProfileLoaded);
      window.removeEventListener("profile-cleared", handleProfileCleared);
    };
  }, []);

  const toggleSearchBar = () => {
    setShowSearchBar(!showSearchBar);
    window.dispatchEvent(new CustomEvent("toggle-search-bar", { detail: { show: !showSearchBar } }));
  };

  const scrollToSearch = () => {
    // If mint window is open, just close it and stay on search results
    if (isMintWindowOpen) {
      window.dispatchEvent(new Event("mint-window-close"));
      setIsMintWindowOpen(false);
      return;
    }

    // Otherwise, reset to main page state
    setShowMyIds(false);
    window.dispatchEvent(new Event("back-to-domains"));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const TriggerOrClose = menuOpen ? SheetClose : SheetTrigger;
  return (
    <Sheet open={menuOpen} onOpenChange={setMenuOpen} modal={false}>
      <header className="site-glass-header fixed top-0 left-0 right-0 z-[100] w-full pt-safe-area-inset-top backdrop-blur-[6px]">
        {/* Preload the logo */}
        <link rel="preload" as="image" href={vanityLogo} />

        {/* Content */}
        <div className="relative z-10 container mx-auto px-4 h-[38px] flex items-center justify-between">
          {hasProfile ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleLogoSync}
                aria-label="Vanity.box"
                className="relative flex items-center justify-center h-10 -ml-2 bg-transparent"
              >
                <img
                  src={vanityLogo}
                  alt="Vanity.box Logo"
                  className="h-8 w-8 object-contain"
                  loading="eager"
                  fetchPriority="high"
                />
              </button>
              <TriggerOrClose asChild>
                <button
                  type="button"
                  aria-label="Toggle menu"
                  className="w-10 h-10 flex items-center justify-center bg-transparent"
                >
                  <div className="relative w-5 h-5">
                    <span className="absolute left-0 top-0 w-5 h-px bg-foreground" />
                    <span className="absolute left-0 top-2 w-5 h-px bg-foreground" />
                    <span className="absolute left-0 top-4 w-5 h-px bg-foreground" />
                  </div>
                </button>
              </TriggerOrClose>
              <button
                type="button"
                aria-label="Search"
                onClick={toggleSearchBar}
                className="w-10 h-10 flex items-center justify-center bg-transparent hover:bg-black/10 rounded-md"
              >
                <Search className="w-5 h-5 text-black" />
              </button>
            </div>
          ) : (<>
          {/* Mobile: Show left-aligned controls when wallet is connected */}
          {isWalletConnected && (
            <div className="flex items-center gap-1 md:hidden">
              {/* Logo - positioned at far left, moved slightly left - NO CLICK */}
              <div
                className={cn(
                  "flex items-center -ml-2 transition-all duration-500",
                  isPetraConnected && "animate-[wiggle_0.5s_ease-in-out]",
                )}
              >
                <button
                  type="button"
                  onClick={handleLogoSync}
                  aria-label="Vanity.box"
                  className="relative flex items-center justify-center h-10 bg-transparent"
                >
                  <img
                    src={vanityLogo}
                    alt="Vanity.box Logo"
                    className="h-8 w-8 object-contain"
                    loading="eager"
                    fetchPriority="high"
                  />
                </button>

              </div>

              {/* Menu Button */}
              <TriggerOrClose asChild>
                <button
                  type="button"
                  aria-label="Toggle menu"
                  className="w-10 h-10 flex items-center justify-center bg-transparent transition-all duration-300"
                >
                  <div className="relative w-5 h-5">
                    <span className="absolute left-0 top-0 w-5 h-px bg-foreground" />
                    <span className="absolute left-0 top-2 w-5 h-px bg-foreground" />
                    <span className="absolute left-0 top-4 w-5 h-px bg-foreground" />
                  </div>
                </button>
              </TriggerOrClose>

              {/* Spotify Pause & Search Icon - only show when scrolled, NOT on mint or my ids pages */}
              {showSearchIcon && !isMintWindowOpen && !showMyIds && !hasProfile && (
                <>
                  <SpotifyPauseButton />
                  <button
                    type="button"
                    aria-label="Scroll to search"
                    onClick={scrollToSearch}
                    className="w-10 h-10 flex items-center justify-center bg-transparent hover:bg-black/10 rounded-md transition-all duration-300"
                  >
                    <Search className="w-5 h-5 text-black" />
                  </button>
                </>
              )}
            </div>
          )}

          {/* Mobile: Show centered logo when wallet is NOT connected (desktop/tablet mode) */}
          {!isWalletConnected && (
            <>
              {/* Left Side Controls */}
              <div className="flex items-center gap-2 md:hidden">
                <TriggerOrClose asChild>
                  <button
                    type="button"
                    aria-label="Toggle menu"
                    className="w-10 h-10 flex items-center justify-center bg-transparent transition-all duration-300"
                  >
                    <div className="relative w-5 h-5">
                      <span className="absolute left-0 top-0 w-5 h-px bg-foreground" />
                      <span className="absolute left-0 top-2 w-5 h-px bg-foreground" />
                      <span className="absolute left-0 top-4 w-5 h-px bg-foreground" />
                    </div>
                  </button>
                </TriggerOrClose>

                {/* Spotify Pause & Search Icon - only show when scrolled, NOT on mint or my ids pages */}
                {showSearchIcon && !isMintWindowOpen && !showMyIds && !hasProfile && (
                  <>
                    <SpotifyPauseButton />
                    <button
                      type="button"
                      aria-label="Scroll to search"
                      onClick={scrollToSearch}
                      className="w-10 h-10 flex items-center justify-center bg-transparent hover:bg-black/10 rounded-md transition-all duration-300"
                    >
                      <Search className="w-5 h-5 text-black" />
                    </button>
                  </>
                )}

                {/* Spotify Pause when search icon is not visible */}
                {!showSearchIcon && <SpotifyPauseButton />}
              </div>

              {/* Centered Logo (Mobile when wallet disconnected) */}
              <div className="flex items-center absolute left-1/2 transform -translate-x-1/2 md:hidden">
                <button
                  type="button"
                  onClick={handleLogoSync}
                  aria-label="Vanity.box"
                  className="relative flex items-center justify-center h-10 bg-transparent"
                >
                  <img
                    src={vanityLogo}
                    alt="Vanity.box Logo"
                    className="h-8 w-8 object-contain"
                    loading="eager"
                    fetchPriority="high"
                  />
                </button>
              </div>

            </>
          )}

          {/* Desktop/Tablet: Left Side Controls */}
          <div className="hidden md:flex items-center gap-2">
            <TriggerOrClose asChild>
              <button
                type="button"
                aria-label="Toggle menu"
                className="w-10 h-10 flex items-center justify-center bg-transparent transition-all duration-300"
              >
                <div className="relative w-5 h-5">
                  <span className="absolute left-0 top-0 w-5 h-px bg-foreground" />
                  <span className="absolute left-0 top-2 w-5 h-px bg-foreground" />
                  <span className="absolute left-0 top-4 w-5 h-px bg-foreground" />
                </div>
              </button>
            </TriggerOrClose>

            {/* Spotify Pause & Search Icon - only show when scrolled, NOT on mint or my ids pages */}
            {showSearchIcon && !isMintWindowOpen && !showMyIds && !hasProfile && (
              <>
                <SpotifyPauseButton />
                <button
                  type="button"
                  aria-label="Scroll to search"
                  onClick={scrollToSearch}
                  className="w-10 h-10 flex items-center justify-center bg-transparent hover:bg-black/10 rounded-md transition-all duration-300"
                >
                  <Search className="w-5 h-5 text-black" />
                </button>
              </>
            )}

            {/* Spotify Pause when search icon is not visible */}
            {!showSearchIcon && <SpotifyPauseButton />}
          </div>

          {/* Desktop/Tablet: Centered Logo */}
          <div className="hidden md:flex items-center absolute left-1/2 transform -translate-x-1/2">
            <button
              type="button"
              onClick={handleLogoSync}
              aria-label="Vanity.box"
              className="relative flex items-center justify-center h-10 bg-transparent"
            >
              <img
                src={vanityLogo}
                alt="Vanity.box Logo"
                className="h-8 w-8 object-contain"
                loading="eager"
                fetchPriority="high"
              />
            </button>
          </div>


          </>)}

          {/* Wallet Connection - Right Side (hidden on profiles, kept mounted for wallet state) */}
          <div className={cn("flex items-center", hasProfile && "hidden")}>
            <WalletConnection />
          </div>
        </div>
      </header>

      {/* Menu window */}
      <SiteMenu onClose={() => setMenuOpen(false)} />
    </Sheet>
  );
};
