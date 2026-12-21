// Start at one release's HTML, not the contents of its assets directory.
// Older Pages commits can themselves contain files kept for previous tabs.
export function referencedAssets(read) {
  const files = new Set();
  const pending = ['index.html'];
  while (pending.length) {
    const source = read(pending.pop());
    // Match Vite's eight-character hashes, never paths inside the gift HTML.
    for (const [, name] of source.matchAll(/(?:assets\/|\.\/)([\w-]+-[\w-]{8}\.(?:js|css|wasm))["']/g)) {
      const path = 'assets/' + name;
      if (files.has(path)) continue;
      files.add(path);
      if (name.endsWith('.js')) pending.push(path);
    }
  }
  return files;
}
