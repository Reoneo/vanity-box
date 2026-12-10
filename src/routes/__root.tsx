import { Suspense, useEffect, type ReactNode } from "react";
import type { QueryClient } from "@tanstack/react-query";
import {
  ClientOnly,
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  type ErrorComponentProps,
  useRouter,
} from "@tanstack/react-router";
import appCss from "../styles.css?url";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import { pageHead } from "@/lib/seo";
import { AppShell, NotFoundPage } from "@/app/clientPages";

// The wallet kits, 3D scenes and every provider touch the browser as soon as they load, so the
// whole shell and the pages inside it load in the browser only. The server sends the document
// head (title, preview and search tags) and this placeholder.

const STRUCTURED_DATA = [
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": "https://vanity.box/#website",
    name: "Vanity.box",
    description:
      "Vanity connects blockchain wallets, readable names and digital ID profiles for decentralised Web3 identity.",
    inLanguage: "en-GB",
    publisher: { "@id": "https://vanity.box/#organization" },
    alternateName: ["Vanity", "Vanity Wallet", "Vanity ID", "Vanity Web3"],
    url: "https://vanity.box/",
  },
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": "https://vanity.box/#organization",
    name: "Vanity.box",
    alternateName: "Vanity",
    url: "https://vanity.box/",
    logo: "https://vanity.box/vanity-box-logo.png",
    sameAs: ["https://twitter.com/vanitybox"],
  },
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": "https://vanity.box/#app",
    publisher: { "@id": "https://vanity.box/#organization" },
    name: "Vanity.box",
    url: "https://vanity.box/",
    description:
      "Vanity Wallet and Vanity ID connect readable names with blockchain wallets and decentralised Web3 identity profiles.",
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web",
    featureList: [
      "Blockchain wallet linking",
      "Vanity ID profiles",
      "ENS .eth and .box name resolution",
      "Cross-chain Web3 profiles",
      "Tokens, NFT collections and wallet activity",
    ],
    about: [
      { "@type": "Thing", name: "Blockchain" },
      { "@type": "Thing", name: "Decentralised identity" },
      { "@type": "Thing", name: "Web3 wallets" },
    ],
  },
];

// www.vanity.box may serve pages directly (so link previews need no redirect); visitors are moved to vanity.box here.
// ported from main.tsx: any <name>.vanity.box address opens vanity.box/<name>.vanity.
// The .well-known endpoint on those hosts is served by the Cloudflare Worker, so it is skipped.
const SUBDOMAIN_REDIRECT = `(function(){try{var h=location.hostname;if(h==="www.vanity.box"){location.replace("https://vanity.box"+location.pathname+location.search+location.hash);return;}var S=["www","app","api","get","id-preview","preview","staging"];if(h.slice(-11)===".vanity.box"){var s=h.slice(0,-11);if(s&&s.indexOf(".")<0&&S.indexOf(s)<0&&s.indexOf("id-preview")!==0){if(location.pathname.indexOf("/.well-known/")===0)return;var p=location.pathname==="/"?"":location.pathname;location.replace("https://vanity.box/"+s+".vanity"+p+location.search+location.hash);}}}catch(e){}})();`;

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => {
    const home = pageHead("/");
    return {
      meta: [
        { charSet: "utf-8" },
        {
          name: "viewport",
          content:
            "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover",
        },
        // Each page sends its own description; a profile without a bio must end up with none at all.
        ...home.meta.filter((m) => !/description$/.test(String(("name" in m && m.name) || ("property" in m && m.property) || ""))),
        { property: "og:site_name", content: "Vanity.box" },
        { property: "og:locale", content: "en_GB" },
        { name: "twitter:site", content: "@vanitybox" },
        { name: "author", content: "Vanity.box" },
        { name: "application-name", content: "Vanity.box" },
        { name: "minikit-app-id", content: "app_ed7e61cb0c52630464178eed59e3fbdd" },
        { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1" },
        { name: "theme-color", content: "#D4AF37" },
        { name: "apple-mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
        { name: "apple-mobile-web-app-title", content: "Vanity.box" },
      ],
      links: [
        { rel: "stylesheet", href: appCss },
        { rel: "icon", href: "/vanity-search-icon.png", type: "image/png", sizes: "64x64" },
        { rel: "apple-touch-icon", href: "/vanity-search-icon.png" },
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
        { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=Inter:wght@300;400;500;600;700&display=swap",
        },
      ],
      scripts: [
        { children: SUBDOMAIN_REDIRECT },
        { type: "application/ld+json", children: JSON.stringify(STRUCTURED_DATA) },
      ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundPage,
  errorComponent: RootError,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

const shellFallback = <div className="min-h-screen bg-background" />;

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <ClientOnly fallback={shellFallback}>
      <Suspense fallback={shellFallback}>
        <AppShell queryClient={queryClient}>
          <Suspense fallback={shellFallback}>
            <Outlet />
          </Suspense>
        </AppShell>
      </Suspense>
    </ClientOnly>
  );
}

function RootError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground">
      <h1 className="text-2xl font-semibold">This page didn't load</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        Something went wrong while opening this page. You can try again or go back to the homepage.
      </p>
      <div className="flex gap-3">
        <button
          type="button"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
          onClick={() => {
            router.invalidate();
            reset();
          }}
        >
          Try again
        </button>
        <Link to="/" className="rounded-md border border-border px-4 py-2 text-sm font-medium">
          Go home
        </Link>
      </div>
    </div>
  );
}
