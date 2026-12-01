import { useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import Header from "./components/Header";
import Hero from "./components/Hero";
import IntakeForm from "./components/IntakeForm";
import Processing from "./components/Processing";
import Results from "./components/Results";
import Method from "./components/Method";
import Footer from "./components/Footer";
import { ApiError, analyze, getSample } from "./lib/api";
import type { AnalysisResult } from "./lib/types";

export default function App() {
  const reduce = useReducedMotion();
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [sampleLoading, setSampleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState(0);
  const resultsRef = useRef<HTMLDivElement>(null);

  function scrollToResults() {
    window.setTimeout(() => {
      resultsRef.current?.scrollIntoView({
        behavior: reduce ? "auto" : "smooth",
        block: "start",
      });
    }, 80);
  }

  async function handleAnalyze(file: File, repos: string[]) {
    setError(null);
    setLoading(true);
    setStage(0);
    const timer = window.setInterval(() => {
      setStage((current) => Math.min(current + 1, 3));
    }, 1700);
    try {
      const data = await analyze(file, repos);
      setResult(data);
      scrollToResults();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong while analysing.");
    } finally {
      window.clearInterval(timer);
      setLoading(false);
      setStage(0);
    }
  }

  async function handleSample() {
    setError(null);
    setSampleLoading(true);
    try {
      const data = await getSample();
      setResult(data);
      scrollToResults();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the sample analysis.");
    } finally {
      setSampleLoading(false);
    }
  }

  return (
    <div id="top" className="min-h-screen">
      <Header onSample={handleSample} sampleLoading={sampleLoading} />
      <main>
        <Hero onSample={handleSample} sampleLoading={sampleLoading} />
        <IntakeForm
          onSubmit={handleAnalyze}
          onSample={handleSample}
          loading={loading}
          sampleLoading={sampleLoading}
          error={error}
        />
        {loading ? <Processing stage={stage} /> : null}
        {result && !loading ? (
          <div ref={resultsRef} className="scroll-mt-20">
            <Results result={result} />
          </div>
        ) : null}
        <Method />
      </main>
      <Footer />
    </div>
  );
}
