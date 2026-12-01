const levels = [
  ["Implemented", "A distinctive pattern exists in source: retrieval + generation, a fallback path, a query layer."],
  ["Used", "The technology appears in working source code, without a distinctive implementation pattern."],
  ["Documented", "Described in a README or docs, but not found in source."],
  ["Declared", "Present only as a dependency or configuration entry. A declaration, not proof."],
  ["Inferred", "Adjacent to a demonstrated skill. Always labelled as inference, never as evidence."],
];

const labels = [
  ["Supported", "Source evidence directly matches the claim's technology and behaviour."],
  ["Partial", "Some evidence matches, but the claim's scope is broader than what was found."],
  ["Insufficient", "The supplied repositories do not establish the claim either way."],
  ["Contradicted", "Evidence conflicts with the claim — a stub, explicit negation or removed behaviour."],
];

export default function Method() {
  return (
    <section id="method" className="scroll-mt-20 border-t border-line">
      <div className="mx-auto max-w-[1180px] px-5 py-20 sm:px-8 lg:py-24">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="section-number">Method</p>
            <h2 className="display mt-4 text-4xl leading-[1.02] text-balance sm:text-5xl">
              What the engine
              <br />
              can and cannot say.
            </h2>
            <p className="mt-5 max-w-sm text-[14px] leading-relaxed text-muted">
              Two vocabularies keep the result honest: how strong the evidence is, and how
              far the classifier is willing to go. Neither is a proficiency score.
            </p>
          </div>

          <div className="grid gap-10 sm:grid-cols-2 lg:col-span-8">
            <div>
              <h3 className="eyebrow border-b border-line pb-3">Evidence strength</h3>
              <ol className="mt-1">
                {levels.map(([title, body], index) => (
                  <li key={title} className="grid grid-cols-[28px_1fr] gap-3 border-b border-line/70 py-4">
                    <span className="font-mono text-[10px] text-muted">0{index + 1}</span>
                    <div>
                      <p className="font-display text-lg leading-tight">{title}</p>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div>
              <h3 className="eyebrow border-b border-line pb-3">Claim assessment</h3>
              <ol className="mt-1">
                {labels.map(([title, body], index) => (
                  <li key={title} className="grid grid-cols-[28px_1fr] gap-3 border-b border-line/70 py-4">
                    <span className="font-mono text-[10px] text-muted">0{index + 1}</span>
                    <div>
                      <p className="font-display text-lg leading-tight">{title}</p>
                      <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>

        <div className="mt-14 grid gap-6 border-t border-line pt-8 sm:grid-cols-3">
          <p className="text-[12.5px] leading-relaxed text-muted">
            <span className="font-medium text-ink">Missing evidence is not proof of a lie.</span>{" "}
            It means the supplied repositories did not establish the claim. The engine never
            accuses a candidate of dishonesty.
          </p>
          <p className="text-[12.5px] leading-relaxed text-muted">
            <span className="font-medium text-ink">A classifier is not a proficiency score.</span>{" "}
            Confidence describes this model's certainty about the evidence match, not the
            person's professional ability.
          </p>
          <p className="text-[12.5px] leading-relaxed text-muted">
            <span className="font-medium text-ink">This is not a hiring decision.</span>{" "}
            Jobyn is an evidence reader for a portfolio project. It does not rank, reject or
            recommend candidates.
          </p>
        </div>
      </div>
    </section>
  );
}
