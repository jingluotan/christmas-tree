import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';

const input = new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url);
const output = new URL('../public/vision/', import.meta.url);
const files = (await readdir(input)).filter((file) => /\.(js|wasm)$/.test(file));

await mkdir(output, { recursive: true });
await Promise.all(files.map((file) => copyFile(new URL(file, input), new URL(file, output))));
const bundle = await readFile(new URL('../vision_bundle.mjs', input), 'utf8');
await writeFile(new URL('vision_bundle.mjs', output), bundle.replace(/^\/\/# sourceMappingURL=.*$/m, ''));
