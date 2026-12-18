import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#0A0A0B",
        coal: "#111113",
        smoke: "#1A1A1D",
        emerald: "#10FFA0",
        acid: "#FF0055",
        bone: "#EDEDED",
        ash: "#8A8A93",
      },
      fontFamily: {
        display: ["Unbounded", "sans-serif"],
        body: ["Space Grotesk", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      animation: {
        marquee: "marquee 28s linear infinite",
        spinSlow: "spin 50s linear infinite",
        pulseGlow: "pulseGlow 2.4s ease-in-out infinite",
      },
      keyframes: {
        marquee: { "0%": { transform: "translateX(0)" }, "100%": { transform: "translateX(-50%)" } },
        pulseGlow: { "0%,100%": { opacity: "1" }, "50%": { opacity: "0.45" } },
      },
    },
  },
  plugins: [],
};
export default config;
