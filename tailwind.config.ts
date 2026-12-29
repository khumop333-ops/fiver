import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#FFFFFF",
        surface: "#F7F7F5",
        ink: "#111111",
        "ink-hover": "#2B2B2B",
        muted: "#5A5A58",
        line: "#E5E5E0",
        teal: {
          DEFAULT: "#0F766E",
          foreground: "#FFFFFF",
          soft: "#E6F4F2",
        },
        amber: {
          DEFAULT: "#B45309",
          foreground: "#FFFFFF",
          soft: "#FBF3E4",
        },
        crimson: {
          DEFAULT: "#B91C1C",
          foreground: "#FFFFFF",
          soft: "#FBEAEA",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        tabular: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      borderRadius: {
        sm: "4px",
        DEFAULT: "6px",
        md: "8px",
        lg: "10px",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
      },
      animation: {
        "fade-in": "fade-in 150ms ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
