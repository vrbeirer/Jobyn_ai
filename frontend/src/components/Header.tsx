import { Loader2 } from "lucide-react";

interface HeaderProps {
  onSample: () => void;
  sampleLoading: boolean;
}

export default function Header({ onSample, sampleLoading }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between px-5 sm:px-8">
        <a href="#top" className="group flex items-baseline gap-2.5">
          <span className="font-display text-[22px] leading-none tracking-tight">jobyn</span>
          <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted">V2</span>
          <span className="mb-[3px] h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
        </a>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary">
          <a href="#intake" className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted transition-colors hover:text-ink">
            Analyse
          </a>
          <a href="#method" className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted transition-colors hover:text-ink">
            Method
          </a>
        </nav>

        <button
          type="button"
          onClick={onSample}
          disabled={sampleLoading}
          className="inline-flex items-center gap-2 border-b border-ink/30 pb-1 font-mono text-[11px] uppercase tracking-[0.16em] transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
        >
          {sampleLoading ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : null}
          Sample
        </button>
      </div>
    </header>
  );
}
