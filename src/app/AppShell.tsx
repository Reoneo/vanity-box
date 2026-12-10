// Browser-only application shell: wallet kits, the splash cursor and every provider the
// pages need. Loaded lazily from src/routes/__root.tsx so the server never evaluates it.
import { useEffect, useState, lazy, Suspense, useMemo, type ReactNode } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { PetraWalletProvider } from "@/contexts/PetraWalletContext";
import { TonConnectProvider } from "@/contexts/TonConnectContext";
import { FarcasterAuthProvider } from "@/contexts/FarcasterAuthContext";
import { CryptoPriceProvider } from "@/contexts/CryptoPriceContext";
import { WalletConnectProvider } from "@/contexts/WalletConnectContext";
import { IotaWalletProvider } from "@/contexts/IotaWalletContext";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import "@mysten/dapp-kit/dist/index.css";
import { createNetworkConfig, SuiClientProvider, WalletProvider as SuiWalletProvider } from "@mysten/dapp-kit";
import { JsonRpcHTTPTransport, getJsonRpcFullnodeUrl } from "@mysten/sui/jsonRpc";
import { initMiniKit } from "@/lib/minikit";

const { networkConfig: suiNetworkConfig } = createNetworkConfig({
  mainnet: { network: "mainnet", transport: new JsonRpcHTTPTransport({ url: getJsonRpcFullnodeUrl("mainnet") }) },
  testnet: { network: "testnet", transport: new JsonRpcHTTPTransport({ url: getJsonRpcFullnodeUrl("testnet") }) },
});

// ported from main.tsx
const MINIKIT_APP_ID = "app_ed7e61cb0c52630464178eed59e3fbdd";

const SplashCursor = lazy(() => import("@/components/SplashCursor"));

// Hook: enable splash cursor on touchscreen devices (coarse pointer)
const useTouchDevice = () => {
  const [touch, setTouch] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
  });
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(pointer: coarse)");
    const handler = (e: MediaQueryListEvent) => setTouch(e.matches || "ontouchstart" in window);
    mq.addEventListener?.("change", handler);
    return () => mq.removeEventListener?.("change", handler);
  }, []);
  return touch;
};

const AppContent = ({ children }: { children: ReactNode }) => {
  const hasFinePointer = useTouchDevice();
  useEffect(() => {
    document.body.style.overscrollBehavior = "none";
    return () => {
      document.body.style.overscrollBehavior = "auto";
    };
  }, []);

  // ported from main.tsx: bootstrap MiniKit once on app load
  useEffect(() => {
    initMiniKit(MINIKIT_APP_ID).catch((e) => {
      console.warn("[App] MiniKit initialization failed:", e);
    });
  }, []);

  const splashSettings = useMemo(
    () => ({ DYE_RESOLUTION: 360, SIM_RESOLUTION: 48, PRESSURE_ITERATIONS: 10 }),
    [],
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      {hasFinePointer && (
        <Suspense fallback={null}>
          <SplashCursor
            enabled={true}
            DYE_RESOLUTION={splashSettings.DYE_RESOLUTION}
            SIM_RESOLUTION={splashSettings.SIM_RESOLUTION}
            PRESSURE_ITERATIONS={splashSettings.PRESSURE_ITERATIONS}
          />
        </Suspense>
      )}
      <CryptoPriceProvider>
        <LanguageProvider>
          <TonConnectProvider>
            <PetraWalletProvider>
              <FarcasterAuthProvider>
                <WalletConnectProvider>
                  <IotaWalletProvider>
                    <TooltipProvider>
                      <Toaster />
                      <Sonner />
                      {children}
                    </TooltipProvider>
                  </IotaWalletProvider>
                </WalletConnectProvider>
              </FarcasterAuthProvider>
            </PetraWalletProvider>
          </TonConnectProvider>
        </LanguageProvider>
      </CryptoPriceProvider>
    </ThemeProvider>
  );
};

export default function AppShell({ queryClient, children }: { queryClient: QueryClient; children: ReactNode }) {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <SuiClientProvider networks={suiNetworkConfig} defaultNetwork="mainnet">
          <SuiWalletProvider
            autoConnect={false}
            preferredWallets={["Nightly", "Slush", "Sui Wallet", "Suiet", "Phantom"]}
            slushWallet={{ name: "Vanity.box" }}
          >
            <AppContent>{children}</AppContent>
          </SuiWalletProvider>
        </SuiClientProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
