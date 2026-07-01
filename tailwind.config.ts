import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        ink: "#08182e",
        court: "#0b6f72",
        mint: "#9ad7c6",
        sun: "#ffd56a",
        clay: "#f47450",
        cream: "#f9f5ee"
      },
      boxShadow: {
        quiz: "0 24px 80px rgba(4, 16, 32, 0.34)"
      },
      fontFamily: {
        sans: ["var(--font-ui)", "Arial", "Helvetica", "sans-serif"]
      }
    }
  },
  plugins: []
};

export default config;
