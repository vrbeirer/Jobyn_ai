const facts = [
  ["Input", "PDF, TXT or Markdown"],
  ["Sources", "Up to five repositories"],
  ["Evidence", "File and line citations"],
  ["Access", "Read-only GitHub"],
] as const;

export default function Facts() {
  return (
    <section className="border-b border-line bg-paper">
      <div className="shell-wide">
        <div className="grid grid-cols-1 gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label} className="bg-paper py-7 pr-6 sm:px-8 sm:py-8 sm:first:pl-0 sm:last:pr-0">
              <p className="text-[13.5px] font-medium text-muted">{label}</p>
              <p className="mt-2 text-[17px] font-semibold leading-snug tracking-[-0.01em] text-ink">
                {value}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
