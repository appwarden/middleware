import { defineConfig } from "tsup"

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  outDir: "build",
  minify: false,
  clean: true,
  treeshake: false, // Disable tree-shaking to preserve HTTP/2 setup code
})
