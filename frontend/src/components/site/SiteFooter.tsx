import { ArrowUpRight, Globe2, Linkedin, Mail } from "lucide-react";
import Logo from "../Logo";
import { scrollToSection } from "../../lib/useSmoothScroll";

const product = [
  ["The report", "report"],
  ["How it works", "how"],
  ["Privacy", "privacy"],
  ["FAQ", "faq"],
] as const;

export default function SiteFooter({
  onStart,
  onSample,
}: {
  onStart: () => void;
  onSample: () => void;
}) {
  return (
    <footer className="bg-ink text-paper">
      <div className="shell-wide pb-8 pt-14 sm:pt-16">
        <div className="grid gap-10 lg:grid-cols-[1.3fr_0.7fr_0.7fr_0.9fr]">
          <div>
            <Logo reversed markClassName="h-8" textClassName="text-[26px] text-paper" href="#top" />
            <p className="mt-4 max-w-[330px] text-[15.5px] leading-relaxed text-paper/55">
              Evidence reports for engineering résumés. See what your work can prove before
              someone else decides for you.
            </p>
            <button
              type="button"
              onClick={onStart}
              className="group mt-6 inline-flex items-center gap-2 text-[15px] font-semibold text-signal transition-colors hover:text-paper"
            >
              Check my résumé
              <ArrowUpRight
                className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </div>

          <nav aria-label="Product">
            <p className="text-[13.5px] font-semibold text-paper/60">Product</p>
            <ul className="mt-4 space-y-2.5">
              {product.map(([label, id]) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => scrollToSection(id)}
                    className="text-[15px] text-paper/65 transition-colors hover:text-paper"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <p className="text-[13.5px] font-semibold text-paper/60">Try it</p>
            <ul className="mt-4 space-y-2.5">
              <li>
                <button
                  type="button"
                  onClick={onSample}
                  className="text-[15px] text-paper/65 transition-colors hover:text-paper"
                >
                  Sample report
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onStart}
                  className="text-[15px] text-paper/65 transition-colors hover:text-paper"
                >
                  Check a résumé
                </button>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-[13.5px] font-semibold text-paper/60">Connect</p>
            <ul className="mt-4 space-y-2.5">
              <li>
                <a
                  href="mailto:pranavp4.work@gmail.com"
                  className="flex items-start gap-2 text-[15px] text-paper/65 transition-colors hover:text-paper"
                >
                  <Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="break-all">pranavp4.work@gmail.com</span>
                </a>
              </li>
              <li>
                <a
                  href="https://pranavp-portfolio.vercel.app/"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-2 text-[15px] text-paper/65 transition-colors hover:text-paper"
                >
                  <Globe2 className="h-4 w-4" aria-hidden="true" />
                  Portfolio
                  <ArrowUpRight className="h-3.5 w-3.5 opacity-50" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href="https://www.linkedin.com/in/patil04"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-2 text-[15px] text-paper/65 transition-colors hover:text-paper"
                >
                  <Linkedin className="h-4 w-4" aria-hidden="true" />
                  LinkedIn
                  <ArrowUpRight className="h-3.5 w-3.5 opacity-50" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-paper/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[14px] text-paper/55">© 2026 Designed and Developed by Pranav</p>
          <p className="text-[13.5px] text-paper/60">
            jobyn.ai · Receipts, not adjectives.
          </p>
        </div>
      </div>
    </footer>
  );
}
