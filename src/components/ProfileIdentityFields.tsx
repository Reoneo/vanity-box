import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Check, RotateCcw } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { getVanityNamePage } from '@/lib/vanityBluesky.functions';
import { FRAME_PALETTE, DEFAULT_FRAME, frameColor, inkOn } from '@/lib/profileFrame';

const AUTO = 'auto';
const titleCase = (name: string) => name.split('.').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('.');

/** Lets the owner pick which of their .vanity names is shown as their profile ID. */
export function PrimaryNameField({ address, value, onChange }: { address?: string | null | undefined; value: string; onChange: (name: string) => void }) {
  const readPage = useServerFn(getVanityNamePage);
  const valid = !!address && /^0x[0-9a-f]{40}$/i.test(address);
  const names = useQuery({
    queryKey: ['primary-name-collection', address?.toLowerCase()],
    enabled: valid,
    staleTime: 0, gcTime: 0, refetchOnMount: 'always',
    retry: false,
    queryFn: async () => {
      const found: string[] = [];
      let cursor: string | null = null;
      // A handful of pages covers any realistic collection without an unbounded loop.
      for (let page = 0; page < 5; page += 1) {
        const result: { names: string[]; cursor?: string | null | undefined } = await readPage({ data: { address: address!, cursor } });
        for (const name of result.names) if (!found.includes(name)) found.push(name);
        cursor = result.cursor ?? null;
        if (!cursor) break;
      }
      return found;
    },
  });
  if (!valid) return <p className="text-xs text-muted-foreground">Link the Ethereum wallet that holds your .vanity names in the Link tab to choose a primary name.</p>;
  if (names.isPending) return <p role="status" className="text-xs text-muted-foreground">Finding your .vanity names…</p>;
  if (names.isError) return <p role="alert" className="text-xs text-destructive">Your .vanity names could not be loaded. Close and reopen Edit Profile to try again.</p>;
  if (!names.data.length) return <p className="text-xs text-muted-foreground">Your linked wallet does not hold a .vanity name yet.</p>;
  const options = names.data;
  return (
    <div className="profile-editor-field">
      <Label htmlFor="primary-name" className="text-xs font-medium">Primary name</Label>
      <Select disabled={names.isFetching} value={options.includes(value) ? value : AUTO} onValueChange={(next) => onChange(next === AUTO ? '' : next)}>
        <SelectTrigger id="primary-name" className="h-11 text-sm"><SelectValue /></SelectTrigger>
        <SelectContent className="z-[10002]">
          <SelectItem value={AUTO}>Automatic (first name in your wallet)</SelectItem>
          {options.map((name) => <SelectItem key={name} value={name}>{titleCase(name)}</SelectItem>)}
        </SelectContent>
      </Select>
      <p className="text-[11px] text-muted-foreground">Shown as your profile ID when someone searches your wallet. It only applies while your wallet holds the name.</p>
    </div>
  );
}

/** Colour swatches for the header, footer and border everyone sees on the owner's profile. */
export function FrameColorField({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  const selected = frameColor(value);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <span className="h-6 w-6 shrink-0 rounded-full border border-border/40" style={{ background: selected ?? DEFAULT_FRAME.accent }} />
          <span className="truncate">{selected ? `Custom colour ${selected.toUpperCase()}` : 'Vanity gold (default)'}</span>
        </div>
        <button type="button" onClick={() => onChange('')} disabled={!selected} className="flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 disabled:opacity-40">
          <RotateCcw className="h-3.5 w-3.5" />Use default gold
        </button>
      </div>
      <div role="group" aria-label="Profile colour" className="space-y-1.5">
        {FRAME_PALETTE.map((row) => (
          <div key={row.name} className="grid grid-cols-10 overflow-hidden rounded-lg">
            {row.shades.map((shade) => (
              <button
                key={shade}
                type="button"
                aria-label={`${row.name} ${shade.toUpperCase()}`}
                aria-pressed={selected === shade}
                onClick={() => onChange(shade)}
                className="flex h-8 items-center justify-center outline-hidden transition-transform focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring sm:h-9"
                style={{ background: shade, color: inkOn(shade) }}
              >
                {selected === shade ? <Check className="h-4 w-4" aria-hidden /> : null}
              </button>
            ))}
          </div>
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground">Everyone who opens your profile sees this colour on the header, footer and border, in light and dark mode. The preview updates as you choose; press Save to keep it.</p>
    </div>
  );
}
