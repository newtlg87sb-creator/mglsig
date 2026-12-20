module.exports = {
  content: [
    "./index.html",
    "./static/js/header.js",
    "./static/js/footer.js",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          dark: "#05070a",
          "dark-blue": "#0f1217",
          gold: "rgb(var(--site-accent-rgb) / <alpha-value>)",
          border: "#1f242d",
        },
      },
      fontFamily: {
        inter: ["Inter", "sans-serif"],
      },
    },
  },
  plugins: [],
};
