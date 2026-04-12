/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Iosevka Charon", "system-ui", "sans-serif"],
        display: ["TAY Flapjack", "system-ui", "sans-serif"],
        mono: ["TAY Wingman", "Cascadia Code", "ui-monospace", "monospace"],
      },
      colors: {
        background: "#f7f2ed",
        surface: "#ffffff",
        border: "#d7d2cc",
        "text-primary": "#424242",
        "text-secondary": "#757575",
        primary: {
          DEFAULT: "#0d7575",
          hover: "#0a5c5c",
          subtle: "#e0f7f7",
        },
        accent: {
          DEFAULT: "#b6573d",
          subtle: "#f9ebe6",
        },
        secondary: {
          DEFAULT: "#7c9b70",
          subtle: "#ecf1ea",
        },
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "slide-up": {
          "0%": { opacity: "0", transform: "translateY(20px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "slide-down": {
          "0%": { opacity: "0", transform: "translateY(-20px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "scale-in": {
          "0%": { opacity: "0", transform: "scale(0.95)" },
          "100%": { opacity: "1", transform: "scale(1)" },
        },
        "slide-in-right": {
          "0%": { opacity: "0", transform: "translateX(-20px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.5s ease-out",
        "slide-up": "slide-up 0.5s ease-out",
        "slide-down": "slide-down 0.5s ease-out",
        "scale-in": "scale-in 0.3s ease-out",
        "slide-in-right": "slide-in-right 0.5s ease-out",
        "blink": "blink 1.5s step-start infinite",
      },
    },
  },
  plugins: [],
};
