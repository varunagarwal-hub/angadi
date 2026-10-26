/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    fontSize: {
      xs: ["12px", { lineHeight: "16px" }],
      sm: ["14px", { lineHeight: "20px" }],
      base: ["16px", { lineHeight: "24px" }],
      body: ["15px", { lineHeight: "1.5" }],
      lg: ["20px", { lineHeight: "28px" }],
      xl: ["28px", { lineHeight: "34px" }],
      "2xl": ["40px", { lineHeight: "44px" }],
    },
    extend: {
      colors: {
        ink: "var(--ink)",
        "ink-2": "var(--ink-2)",
        paper: "var(--paper)",
        surface: "var(--surface)",
        rule: "var(--rule)",
        approved: "var(--approved)",
        conditional: "var(--conditional)",
        "conditional-text": "var(--conditional-text)",
        hold: "var(--hold)",
        waitlist: "var(--waitlist)",
        declined: "var(--declined)",
        postal: "var(--postal)",
      },
      fontFamily: {
        display: ['"Archivo"', '"IBM Plex Sans Devanagari"', '"Noto Sans Devanagari"', '"Noto Sans Kannada"', "system-ui", "sans-serif"],
        sans: ['"IBM Plex Sans"', '"IBM Plex Sans Devanagari"', '"Noto Sans Devanagari"', '"Noto Sans Kannada"', "system-ui", "sans-serif"],
        kn: ['"Noto Sans Kannada"', '"IBM Plex Sans"', "sans-serif"],
        hi: ['"IBM Plex Sans Devanagari"', '"Noto Sans Devanagari"', '"IBM Plex Sans"', "sans-serif"],
      },
      borderRadius: { ctl: "6px", panel: "10px", pin: "2px" },
    },
  },
  plugins: [],
};
