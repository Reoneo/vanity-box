/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  readonly VITE_SUPABASE_PROJECT_ID: string;
  readonly VITE_APTOS_CONNECT_DAPP_ID?: string | undefined;
  readonly VITE_IOTA_NETWORK?: string | undefined;
}

interface TelegramWebApp {
  ready: () => void;
  expand: () => void;
  requestWalletAccess?: ((callback: (result: any) => void) => void) | undefined;
  initDataUnsafe: {
    user?: {
      id: number;
      username?: string | undefined;
      first_name?: string | undefined;
    };
  };
}

interface Window {
  Telegram?: {
    WebApp: TelegramWebApp;
  };
}
