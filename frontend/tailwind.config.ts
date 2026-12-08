import type { Config } from "tailwindcss";

/**
 * BLECA design tokens.
 * - brand: a deep forest green (trust, growth). 700 is the main action colour.
 * - slate: re-tuned to warm "paper" neutrals so every existing slate-* class picks up the
 *   new tone. 500 and darker meet WCAG AA as text on white and on the paper background.
 * - sun: marigold accent, used sparingly for highlights and achievements (never for body text).
 * Each colour has a light and a dark value (CSS variables in app/globals.css).
 */
const color = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
const scale = (name: string) =>
  Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((step) => [step, color(`${name}-${step}`)]));

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // Values live in app/globals.css as CSS variables, with a light and a dark set.
      colors: {
        brand: scale("brand"), slate: scale("slate"), sun: scale("sun"),
        red: scale("red"), amber: scale("amber"), sky: scale("sky"), violet: scale("violet"),
        white: color("white"), paper: color("paper"), ink: color("ink"),
        // Stays dark in both themes, e.g. for text on the marigold accent.
        night: "#13201a",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Arial", "sans-serif"],
        display: ["var(--font-display)", "ui-serif", "Georgia", "Cambria", "Times New Roman", "serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(27, 26, 23, 0.04), 0 1px 1px rgba(27, 26, 23, 0.03)",
        lift: "0 1px 2px rgba(27, 26, 23, 0.05), 0 8px 24px -8px rgba(27, 26, 23, 0.14)",
        pop: "0 2px 4px rgba(27, 26, 23, 0.06), 0 16px 40px -12px rgba(27, 26, 23, 0.25)",
        "inset-top": "inset 0 1px 0 rgba(255, 255, 255, 0.14)",
      },
      keyframes: {
        "fade-in": { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        "scale-in": { from: { opacity: "0", transform: "translateY(4px) scale(0.97)" }, to: { opacity: "1", transform: "translateY(0) scale(1)" } },
        "slide-in-left": { from: { transform: "translateX(-100%)" }, to: { transform: "translateX(0)" } },
        "slide-in-right": { from: { opacity: "0", transform: "translateX(12px)" }, to: { opacity: "1", transform: "translateX(0)" } },
        "dot-bounce": { "0%, 80%, 100%": { transform: "scale(0.6)", opacity: "0.4" }, "40%": { transform: "scale(1)", opacity: "1" } },
        pop: { "0%": { transform: "scale(0.6)", opacity: "0" }, "60%": { transform: "scale(1.12)", opacity: "1" }, "100%": { transform: "scale(1)" } },
        shimmer: { from: { backgroundPosition: "200% 0" }, to: { backgroundPosition: "-200% 0" } },
        "draw-line": { from: { strokeDashoffset: "var(--len, 1000)" }, to: { strokeDashoffset: "0" } },
        // Uncovers an element from the bottom up, like a route being climbed.
        "reveal-up": { from: { clipPath: "inset(100% 0 0 0)" }, to: { clipPath: "inset(0 0 0 0)" } },
        float: { "0%, 100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-6px)" } },
        // Each confetti piece sets --dx (sideways drift) and --spin through inline style.
        "confetti-fall": {
          "0%": { transform: "translate3d(0, -10vh, 0) rotate(0deg)", opacity: "1" },
          "100%": { transform: "translate3d(var(--dx), 105vh, 0) rotate(var(--spin))", opacity: "0.9" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.25s cubic-bezier(0.2, 0.7, 0.2, 1)",
        "scale-in": "scale-in 0.18s cubic-bezier(0.2, 0.7, 0.2, 1)",
        "slide-in-left": "slide-in-left 0.24s cubic-bezier(0.2, 0.7, 0.2, 1)",
        "slide-in-right": "slide-in-right 0.25s cubic-bezier(0.2, 0.7, 0.2, 1)",
        "dot-bounce": "dot-bounce 1.2s infinite ease-in-out",
        pop: "pop 0.35s ease-out both",
        shimmer: "shimmer 1.6s linear infinite",
        "draw-line": "draw-line 1.6s cubic-bezier(0.4, 0, 0.2, 1) 0.2s both",
        "reveal-up": "reveal-up 1.1s cubic-bezier(0.4, 0, 0.2, 1) 0.15s both",
        float: "float 6s ease-in-out infinite",
        "confetti-fall": "confetti-fall var(--duration) cubic-bezier(0.25, 0.6, 0.45, 1) var(--delay) both",
      },
    },
  },
  plugins: [],
};
export default config;
