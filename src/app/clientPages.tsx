// Browser-only pieces of the app. The wallet kits and 3D scenes behind them cannot be bundled
// for or evaluated on the server, so the server build gets an empty stand-in (it only sends the
// document head and a placeholder) and the real modules load in the browser.
import { lazy, type ComponentType, type ReactNode } from "react";
import type { QueryClient } from "@tanstack/react-query";

// The Buffer polyfill is installed before any browser-only module evaluates.
const client = <T,>(load: () => Promise<T>) => () => import("@/app/bufferPolyfill").then((polyfill) => { polyfill.installBuffer(); return load(); });

const none = () => Promise.resolve({ default: (() => null) as ComponentType<any> });

export const AppShell = lazy<ComponentType<{ queryClient: QueryClient; children: ReactNode }>>(
  import.meta.env.SSR ? none : client(() => import("@/app/AppShell")),
);
export const IndexPage = lazy<ComponentType>(import.meta.env.SSR ? none : client(() => import("@/pages/Index")));
export const MessagesPage = lazy<ComponentType>(import.meta.env.SSR ? none : client(() => import("@/pages/Messages")));
export const PrivacyPolicyPage = lazy<ComponentType>(
  import.meta.env.SSR ? none : client(() => import("@/pages/PrivacyPolicy")),
);
export const TermsOfUsePage = lazy<ComponentType>(import.meta.env.SSR ? none : client(() => import("@/pages/TermsOfUse")));
export const UdRedirectPage = lazy<ComponentType>(import.meta.env.SSR ? none : client(() => import("@/pages/UdRedirect")));
export const NotFoundPage = lazy<ComponentType>(import.meta.env.SSR ? none : client(() => import("@/pages/NotFound")));
