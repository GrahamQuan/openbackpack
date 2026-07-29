import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["packages/**/*.{test,spec}.?(c|m)[jt]s?(x)", "apps/**/*.{test,spec}.?(c|m)[jt]s?(x)"],
    passWithNoTests: true,
  },
});
