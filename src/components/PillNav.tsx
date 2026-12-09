import { Button } from '@/components/ui/button';

interface PillNavProps<T extends string> {
  items: readonly { label: string; value: T }[];
  activeValue: T | null;
  onSelect: (value: T) => void;
}

export default function PillNav<T extends string>({ items, activeValue, onSelect }: PillNavProps<T>) {
  return (
    <nav aria-label="Profile sections" className="profile-pill-nav">
      {items.map(({ label, value }) => (
        <Button
          key={value}
          variant="ghost"
          size="sm"
          aria-pressed={activeValue === value}
          onClick={() => onSelect(value)}
          className="profile-pill-nav-button"
        >
          <span className="profile-pill-nav-label">{label}</span>
          <span aria-hidden="true" className="profile-pill-nav-dot" />
        </Button>
      ))}
    </nav>
  );
}