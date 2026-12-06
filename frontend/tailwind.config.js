import animate from "tailwindcss-animate";

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F3EEE3",
        paper2: "#E8E1D2",
        surface: "#FBF8F1",
        ink: "#12211C",
        ink2: "#1B2F28",
        muted: "#59665E",
        line: "#D9D1C0",
        accent: "#D98A2B",
        "accent-deep": "#8E5310",
        signal: "#D8F35B",
        "signal-deep": "#4F6B00",
        "signal-dim": "#B8CF4A",
        verified: "#2C6B4C",
        partial: "#8A5A0F",
        insufficient: "#6B685D",
        contradicted: "#A23A29",
      },
      fontFamily: {
        display: ["Space Grotesk Variable", "system-ui", "sans-serif"],
        sans: ["Manrope Variable", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono Variable", "ui-monospace", "monospace"],
        brand: ["Space Grotesk Variable", "system-ui", "sans-serif"],
        editorial: ["Space Grotesk Variable", "system-ui", "sans-serif"],
      },
      fontSize: {
        "2xs": ["0.8125rem", { lineHeight: "1.4" }],
        xs: ["0.875rem", { lineHeight: "1.45" }],
        sm: ["0.9375rem", { lineHeight: "1.5" }],
        base: ["1.0625rem", { lineHeight: "1.6" }],
      },
      letterSpacing: {
        tightest: "-0.05em",
      },
      transitionTimingFunction: {
        smooth: "cubic-bezier(0.16, 1, 0.3, 1)",
      },
      maxWidth: {
        shell: "1240px",
        wide: "1400px",
      },
      boxShadow: {
        card: "0 1px 2px rgba(18, 33, 28, 0.04), 0 1px 0 rgba(18, 33, 28, 0.03)",
        lift: "0 40px 90px -50px rgba(18, 33, 28, 0.55)",
        preview: "0 2px 4px rgba(0, 0, 0, 0.16), 0 50px 120px -40px rgba(0, 0, 0, 0.6)",
        button: "0 1px 0 rgba(18, 33, 28, 0.12), 0 10px 24px -16px rgba(18, 33, 28, 0.5)",
      },
      keyframes: {
        rise: {
          "0%": { transform: "translateY(112%)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        "fade-up": {
          "0%": { transform: "translateY(20px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
        "bar-fill": {
          "0%": { transform: "scaleX(0)" },
          "100%": { transform: "scaleX(1)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
      },
      animation: {
        rise: "rise 1s cubic-bezier(.16,1,.3,1) both",
        "fade-up": "fade-up .8s cubic-bezier(.16,1,.3,1) both",
        "fade-in": "fade-in .6s ease both",
        float: "float 7s ease-in-out infinite",
        "bar-fill": "bar-fill 1.1s cubic-bezier(.65,0,.35,1) both",
      },
    },
  },
  plugins: [animate],
};
