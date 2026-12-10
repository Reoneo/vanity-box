import { useEffect } from "react";

/**
 * Shows the profile's avatar as the page icon while a profile is open, and puts
 * the site icon back on leaving. Phone share sheets take their small thumbnail
 * from the page icon, so a shared profile shows its avatar there, not the logo.
 */
export function useProfileFavicon(avatarUrl: string | null | undefined): void {
  useEffect(() => {
    if (!avatarUrl || !/^(https?:|data:image\/)/i.test(avatarUrl)) return undefined;
    const links = Array.from(
      document.head.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]'),
    );
    const saved = links.map((link) => ({
      link,
      href: link.getAttribute("href"),
      type: link.getAttribute("type"),
      sizes: link.getAttribute("sizes"),
    }));
    for (const link of links) {
      // The avatar's file type and size are unknown; let the browser read them.
      link.removeAttribute("type");
      link.removeAttribute("sizes");
      link.setAttribute("href", avatarUrl);
    }
    return () => {
      for (const { link, href, type, sizes } of saved) {
        if (href !== null) link.setAttribute("href", href);
        if (type !== null) link.setAttribute("type", type);
        if (sizes !== null) link.setAttribute("sizes", sizes);
      }
    };
  }, [avatarUrl]);
}
