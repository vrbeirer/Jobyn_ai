export default function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-[1180px] flex-col gap-6 px-5 py-10 sm:flex-row sm:items-end sm:justify-between sm:px-8">
        <div>
          <p className="font-display text-2xl leading-none">jobyn<span className="text-accent">.</span>ai</p>
          <p className="mt-3 max-w-md text-[12px] leading-relaxed text-muted">
            Evidence intelligence for technical claims. Built with a compact local classifier,
            lightweight retrieval and an optional OpenRouter explanation layer.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
            No accounts · No stored resumes · No ranking
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
            V2 · Evidence, not adjectives
          </span>
        </div>
      </div>
    </footer>
  );
}
