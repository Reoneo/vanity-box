import React, { useState, useEffect } from "react";
import { useLocation, useParams } from "@/lib/router-compat";
import { Header } from "@/components/Header";
import { SearchInterface } from "@/components/SearchInterface";
import { PersonalizedHeader } from "@/components/PersonalizedHeader";
import { LanguageSelector } from "@/components/LanguageSelector";
import { Sun, Moon } from "lucide-react";
import patternTiles from "@/assets/pattern-tiles.jpeg";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { useWalletConnect } from "@/contexts/WalletConnectContext";
import { NetworkIcon } from "@/components/NetworkIcon";
import { syncVanityDns } from "@/lib/vanityDnsSync";
import { DEFAULT_FRAME, useProfileFrame } from "@/lib/profileFrame";

const Index = () => {
  const { theme, setTheme } = useTheme();
  const location = useLocation();
  const { username } = useParams<{ username?: string }>();
  const [user, setUser] = useState<{ username?: string; walletAddress?: string } | null>(null);
  const { isConnected: walletConnected, openChainModal } = useWalletConnect();

  // Profile-specific theme overrides
  const isPoap = username?.toLowerCase() === "poap.eth";
  // A profile owner's chosen colour replaces the site gold for everyone viewing that profile.
  const frame = useProfileFrame();
  const custom = frame.accent !== DEFAULT_FRAME.accent;
  const accentColor = custom ? frame.accent : isPoap ? "#B8B8E8" : frame.accent;
  const accentLight = custom ? frame.light : isPoap ? "#D0D0F0" : frame.light;
  const frameInk = {
    "--frame-ink": frame.ink,
    "--frame-edge-ink": frame.edgeInk,
    "--profile-accent": accentColor,
    "--profile-accent-light": accentLight,
    "--profile-button-ink": "#ffffff",
    "--profile-dock-ink": username ? "#ffffff" : accentColor,
  } as React.CSSProperties;

  // Listen for wallet connection events
  useEffect(() => {
    const handleWalletChange = (event: CustomEvent) => {
      setUser(event.detail);
    };

    window.addEventListener("wallet-connected", handleWalletChange as EventListener);
    window.addEventListener("wallet-disconnected", () => setUser(null));

    return () => {
      window.removeEventListener("wallet-connected", handleWalletChange as EventListener);
      window.removeEventListener("wallet-disconnected", () => setUser(null));
    };
  }, []);

  // Shared, non-blocking maintenance with the header's background sync.
  useEffect(() => {
    void syncVanityDns();
  }, []);

  return (
    <div className="min-h-screen h-full bg-background flex flex-col relative overflow-x-hidden" style={frameInk}>
      {/* Gold border wrapper (top and sides; the footer closes the bottom) - fixed position z-50 to appear over everything including infinite menu */}
      <div className="fixed inset-0 border-t-2 border-l-2 border-r-2 pointer-events-none z-50" style={{ borderColor: accentColor }} />

      {/* Content wrapper */}
      <div className="min-h-screen h-full flex flex-col relative z-40">
        {/* Blur overlay when language selector is open */}
        <div className="fixed inset-0 z-[9998] pointer-events-none">
          <div className="absolute inset-0" id="page-blur-target"></div>
        </div>

        <div className="pointer-events-auto shrink-0">
          <Header accentColor={accentColor} accentLight={accentLight} />
        </div>

        {/* Hero Section - Takes remaining space between header and footer */}
        <main className="flex-1 relative z-10 flex items-center justify-center pointer-events-auto overflow-x-hidden bg-background">
          <article className="w-full h-full bg-background">
            <SearchInterface />
          </article>
        </main>

        <footer className="fixed bottom-0 left-0 right-0 py-1 border-t-2 z-[9999] pointer-events-auto" style={{ background: `linear-gradient(to right, ${accentColor}, ${accentLight}, ${accentColor})`, borderColor: accentColor }}>
          <div className="container mx-auto px-4 flex items-center justify-between text-xs">
            {/* Language Selector on Left */}
            <div className="flex items-center gap-1.5">
              <LanguageSelector />
            </div>

            {/* Copyright Centered */}
            <div className="text-(--frame-ink) absolute left-1/2 transform -translate-x-1/2 font-normal whitespace-nowrap">
              © 2026 vanity.box. All rights reserved.
            </div>

            {/* Network Switch and Theme Toggle on Right */}
            <div className="flex items-center gap-3 text-(--frame-edge-ink)">
              {/* Network Switch - only show when wallet is connected */}
              {walletConnected && (
                <button
                  onClick={openChainModal}
                  className="hover:opacity-70 transition-opacity"
                  aria-label="Switch Network"
                >
                  <NetworkIcon size={20} />
                </button>
              )}
              
              {/* Theme Toggle */}
              <button
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                className="hover:opacity-70 transition-opacity"
                aria-label="Toggle theme"
              >
                {theme === "dark" ? <Sun className="w-6 h-6" /> : <Moon className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default Index;
