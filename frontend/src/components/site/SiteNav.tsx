import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Menu, X } from "lucide-react";
import { motion } from "framer-motion";
import Logo from "../Logo";
import { scrollToSection } from "../../lib/useSmoothScroll";

const links = [
  ["The report", "report"],
  ["How it works", "how"],
  ["Privacy", "privacy"],
  ["FAQ", "faq"],
] as const;

export default function SiteNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [spotlight, setSpotlight] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const sections = links
      .map(([, id]) => document.getElementById(id))
      .filter((section): section is HTMLElement => Boolean(section));
    if (!sections.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-38% 0px -52% 0px", threshold: [0, 0.1, 0.5] },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function go(id: string) {
    setOpen(false);
    scrollToSection(id);
  }

  function trackPointer(event: MouseEvent<HTMLElement>) {
    const nav = navRef.current;
    if (!nav) return;
    const rect = nav.getBoundingClientRect();
    nav.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
  }

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        scrolled || open
          ? "border-b border-paper/10 bg-ink/95 backdrop-blur-md"
          : "border-b border-transparent bg-transparent"
      }`}
    >
      <div className="shell-wide relative flex h-[76px] items-center justify-between gap-4 max-[359px]:gap-2">
        <Logo
          reversed
          markClassName="h-[30px]"
          textClassName="text-[24px] text-paper"
          href="#top"
          label="jobyn.ai home"
        />

        <div
          ref={navRef}
          onMouseMove={trackPointer}
          onMouseEnter={() => setSpotlight(true)}
          onMouseLeave={() => {
            setSpotlight(false);
            setHovered(null);
          }}
          className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-7 lg:flex"
        >
          <span
            className="pointer-events-none absolute -inset-x-5 inset-y-0 rounded-full transition-opacity duration-300"
            style={{
              opacity: spotlight ? 1 : 0,
              background:
                "radial-gradient(120px circle at var(--spot-x, 50%) 50%, rgba(216,243,91,0.16), transparent 70%)",
            }}
            aria-hidden="true"
          />
          <nav className="relative flex items-center gap-7" aria-label="Primary">
            {links.map(([label, id]) => {
              const lit = (hovered ?? active) === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => go(id)}
                  onMouseEnter={() => setHovered(id)}
                  aria-current={active === id ? "true" : undefined}
                  className={`relative text-[15.5px] font-medium transition-colors ${
                    lit ? "text-paper" : "text-paper/65 hover:text-paper"
                  }`}
                >
                  {label}
                  {lit ? (
                    <motion.span
                      layoutId="nav-underline"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute -bottom-2.5 left-0 right-0 h-[2px] rounded-full bg-signal"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-paper/20 text-paper transition-colors hover:border-paper/45 lg:hidden"
          >
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open ? (
        <div id="mobile-menu" className="border-t border-paper/10 bg-ink px-5 pb-6 pt-2 lg:hidden">
          <nav className="flex flex-col" aria-label="Mobile">
            {links.map(([label, id]) => (
              <button
                key={id}
                type="button"
                onClick={() => go(id)}
                className="border-b border-paper/10 py-4 text-left text-[17px] font-medium text-paper/80 transition-colors hover:text-paper"
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
