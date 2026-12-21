// Hosted-site loader. Kept out of assets.js so the offline IIFE gift runtime
// never references import.meta.
export const siteAssets = {
  url: (path) => new URL(path, new URL(import.meta.env.BASE_URL, document.baseURI)).href,
  async blob(path) {
    const response = await fetch(this.url(path));
    if (!response.ok) throw new Error(`Could not load ${path}.`);
    return response.blob();
  },
};
