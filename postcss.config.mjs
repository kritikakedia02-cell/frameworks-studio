// Tailwind CSS v4 runs as a PostCSS plugin in Next.js. daisyUI 5 loads from the CSS (@plugin), not here.
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
