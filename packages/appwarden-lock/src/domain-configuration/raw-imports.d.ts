// Vite inlines `?raw` imports as a string at build time, which is how this module's
// tests read their YAML fixtures without a filesystem in the Workers test pool.
declare module "*.yml?raw" {
  const content: string
  export default content
}
