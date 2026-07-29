export default {
  "*.{js,cjs,mjs,ts,tsx,jsx,json,jsonc,md,mdx,yml,yaml,css,scss,html}": "oxfmt --write",
  "*.{js,cjs,mjs,ts,tsx,jsx}": "oxlint --fix --deny-warnings",
};
