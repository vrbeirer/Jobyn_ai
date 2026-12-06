import { motion, useScroll } from "framer-motion";
import SiteNav from "./SiteNav";
import Hero from "./Hero";
import Facts from "./Facts";
import Features from "./Features";
import HowItWorks from "./HowItWorks";
import Privacy from "./Privacy";
import FAQ from "./FAQ";
import FinalCTA from "./FinalCTA";
import SiteFooter from "./SiteFooter";
import { useSmoothScroll } from "../../lib/useSmoothScroll";

export default function SitePage({
  onStart,
  onSample,
}: {
  onStart: () => void;
  onSample: () => void;
}) {
  useSmoothScroll();
  const { scrollYProgress } = useScroll();

  return (
    <div className="min-h-screen bg-paper">
      <motion.div
        style={{ scaleX: scrollYProgress }}
        className="fixed inset-x-0 top-0 z-[60] h-[2px] origin-left bg-signal"
        aria-hidden="true"
      />
      <SiteNav />
      <main>
        <Hero onStart={onStart} />
        <Facts />
        <Features onSample={onSample} />
        <HowItWorks onStart={onStart} />
        <Privacy />
        <FAQ onSample={onSample} />
        <FinalCTA onStart={onStart} />
      </main>
      <SiteFooter onStart={onStart} onSample={onSample} />
    </div>
  );
}
