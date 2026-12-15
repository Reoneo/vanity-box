import * as Dialog from "@radix-ui/react-dialog";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import FlowingMenu, { type FlowingMenuItem } from "./FlowingMenu";
import logo from "@/assets/vanity-v-menu.png.asset.json";

export const SITE_MENU_ITEMS: FlowingMenuItem[] = [
  { text: "How this works", image: logo.url },
  { text: "Integrations", image: logo.url },
  { text: "Contact (r@vanity.box)", link: "mailto:r@vanity.box", marquee: "r@vanity.box", image: logo.url },
];

/**
 * The window behind the header's menu button. Rendered inside the header's dialog root; it starts
 * below the glass bar and leaves the gold side borders uncovered.
 */
export function SiteMenu({ onClose }: { onClose: () => void }) {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return (
    <Dialog.Portal>
      <Dialog.Content
        aria-describedby={undefined}
        // The menu button sits outside this window and closes it itself; an outside press must not
        // close it first, or the same tap would open it again.
        onInteractOutside={(event) => event.preventDefault()}
        className="fixed top-[38px] bottom-0 left-[2px] right-[2px] z-[90] bg-background text-foreground outline-hidden data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0"
      >
        <Dialog.Title className="sr-only">Menu</Dialog.Title>
        <FlowingMenu
          className="site-menu"
          items={SITE_MENU_ITEMS}
          speed={60}
          stretch={0.6}
          magnet={0.25}
          followCursor={0.4}
          textColor="hsl(var(--foreground))"
          bgColor="hsl(var(--background))"
          marqueeBgColor="hsl(var(--primary))"
          marqueeTextColor="hsl(var(--primary-foreground))"
          borderColor="hsl(var(--foreground) / 0.14)"
          ariaLabel="Site menu"
          onItemClick={(item) => {
            if (item.link) onClose();
          }}
        />
        <button
          type="button"
          onClick={() => setTheme(dark ? "light" : "dark")}
          aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
          className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-foreground/15 bg-background/70 text-foreground backdrop-blur-sm"
        >
          {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
