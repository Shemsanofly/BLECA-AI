import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#ecfdf5", 100: "#d1fae5", 200: "#a7f3d0", 300: "#6ee7b7", 400: "#34d399",
          500: "#10b981", 600: "#059669", 700: "#047857", 800: "#065f46", 900: "#064e3b",
        },
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"],
      },
      keyframes: {
        "fade-in": { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        "dot-bounce": { "0%, 80%, 100%": { transform: "scale(0.6)", opacity: "0.4" }, "40%": { transform: "scale(1)", opacity: "1" } },
        pop: { "0%": { transform: "scale(0.6)", opacity: "0" }, "60%": { transform: "scale(1.12)", opacity: "1" }, "100%": { transform: "scale(1)" } },
        // Each confetti piece sets --dx (sideways drift) and --spin through inline style.
        "confetti-fall": {
          "0%": { transform: "translate3d(0, -10vh, 0) rotate(0deg)", opacity: "1" },
          "100%": { transform: "translate3d(var(--dx), 105vh, 0) rotate(var(--spin))", opacity: "0.9" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.2s ease-out",
        "dot-bounce": "dot-bounce 1.2s infinite ease-in-out",
        pop: "pop 0.35s ease-out both",
        "confetti-fall": "confetti-fall var(--duration) cubic-bezier(0.25, 0.6, 0.45, 1) var(--delay) both",
      },
    },
  },
  plugins: [],
};
export default config;
