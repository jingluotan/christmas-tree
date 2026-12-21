import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { referencedAssets } from './pages-assets.mjs';

const source = 'jingluotan/christmas-tree';
const pages = 'jingluotan/everlight';
const root = fileURLToPath(new URL('../', import.meta.url));
const credential = ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential'];
const audioFiles = ['audio/jingle-bells.mp3', 'audio/silent-night.mp3', 'audio/away-in-a-manger.mp3', 'audio/o-christmas-tree.mp3'];
const thumbnails = ['art/snow-thumb.webp', 'art/night-thumb.webp', 'art/cabin-thumb.webp'];
const originalFiles = [
  '.nojekyll',
  'index.html',
  ...audioFiles,
  ...thumbnails,
  ...['cabin.webp', 'favicon.svg', 'night.webp', 'snow.webp'].map((name) => `art/${name}`),
  ...[
    'cormorant-italic.woff2', 'cormorant.woff2', 'cormorantgaramond-OFL.txt',
    'dm-sans.woff2', 'dmsans-OFL.txt', 'tangerine.woff2', 'tangerine-OFL.txt',
  ].map((name) => `fonts/${name}`),
  ...[
    'hand-worker.mjs', 'hand_landmarker.task', 'vision_bundle.mjs',
    'vision_wasm_internal.js', 'vision_wasm_internal.wasm',
    'vision_wasm_nosimd_internal.js', 'vision_wasm_nosimd_internal.wasm',
  ].map((name) => `vision/${name}`),
  /^assets\/index-[\w-]+\.css$/,
  /^assets\/index-[\w-]+\.js$/,
  /^assets\/three-core-[\w-]+\.js$/,
  /^assets\/three-renderer-[\w-]+\.js$/,
  // Desktop studio and phone viewer entries, split by device, and the scene chunk they share.
  /^assets\/studio-[\w-]+\.js$/,
  /^assets\/studio-[\w-]+\.css$/,
  /^assets\/viewer-[\w-]+\.js$/,
  /^assets\/profile-[\w-]+\.js$/,
];
const folderFiles = [
  'gift-runtime.js',
  'vision/offline-worker.js',
  'launchers.zip',
  'fonts/great-vibes.woff2',
  'fonts/slide-xia-xing.ttf',
  'fonts/hanzi-medians.bin',
  ...['arphic', 'cc0', 'fflate', 'greatvibes', 'harfbuzz', 'harfbuzzjs', 'makemeahanzi',
    'mediapipe', 'three', 'slidefont-ofl', 'go'].map((name) => `licenses/${name}.txt`),
  /^assets\/hand-model-[\w-]+\.js$/,
  /^assets\/harfbuzz-subset-[\w-]+\.wasm$/,
];
const expectedFiles = [...originalFiles, ...folderFiles];
const cacheableAssets = [
  ...expectedFiles.filter((entry) => entry instanceof RegExp),
  /^assets\/export-folder-[\w-]+\.js$/, // Lazy packer used before it became part of Studio.
];
// Files an earlier deployment may still contain; the publish replaces them.
const retiredFiles = ['art/parchment.webp', 'fonts/zhi-mang-xing.ttf', 'licenses/zhimangxing.txt', /^assets\/[\w-]+\.(js|css|wasm)$/];

function run(program, args, cwd = root) {
  return execFileSync(program, args, { cwd, encoding: 'utf8' }).trim();
}

function api(path) {
  return JSON.parse(run('gh', ['api', '--hostname', 'github.com', path]));
}

function verifyAccount() {
  if (api('user').login !== 'jingluotan') throw new Error('Sign in to GitHub CLI as jingluotan.');
}

function verifyRepo(name, visibility) {
  const repo = api(`repos/${name}`);
  if (repo.full_name !== name || repo.visibility !== visibility || repo.default_branch !== 'main') {
    throw new Error(`Expected ${name} to be ${visibility} with main as its default branch.`);
  }
  return repo;
}

function listFiles(directory, prefix = '') {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = `${prefix}${entry.name}`;
    if (entry.isDirectory()) return listFiles(join(directory, entry.name), `${path}/`);
    if (entry.isFile()) return [path];
    throw new Error(`Unexpected filesystem entry in dist: ${path}`);
  });
}

function verifyFiles(files, existing = false) {
  const matches = (expected, path) => typeof expected === 'string' ? expected === path : expected.test(path);
  if (existing) {
    const known = [...expectedFiles, ...retiredFiles];
    const unknown = files.filter((path) => !known.some((expected) => matches(expected, path)));
    if (unknown.length) throw new Error(`Unexpected deployed paths: ${unknown.join(', ')}`);
    return;
  }
  const previous = existing && !files.includes('gift-runtime.js');
  const baseline = previous ? originalFiles : expectedFiles;
  const extra = files.filter((path) => !baseline.some((expected) => matches(expected, path)));
  if (extra.length) throw new Error(`Unexpected deployment paths: ${extra.join(', ')}`);
  const legacy = existing && ![...audioFiles, ...thumbnails].some((path) => files.includes(path));
  const required = legacy ? baseline.filter((path) => !audioFiles.includes(path) && !thumbnails.includes(path))
    : baseline;
  for (const expected of required) {
    if (files.filter((path) => matches(expected, path)).length !== 1) {
      throw new Error(`Expected exactly one deployment file matching ${expected}.`);
    }
  }
}

verifyAccount();
const sourceRepo = verifyRepo(source, 'public');
const publicRepo = verifyRepo(pages, 'public');
const head = run('git', ['rev-parse', 'HEAD']);
const publishedSource = api(`repos/${source}/git/ref/heads/main`).object.sha;
if (head !== publishedSource || run('git', ['status', '--porcelain'])) {
  throw new Error(`Deploy from a clean checkout of ${source} main at ${publishedSource}.`);
}

const tempRoot = realpathSync(tmpdir());
const workspace = mkdtempSync(join(tempRoot, 'everlight-deploy-'));
const build = join(workspace, 'source');
const dist = join(build, 'dist');
const checkout = join(workspace, 'pages');
const git = (...args) => run('git', ['-c', 'core.autocrlf=false', ...credential, ...args], checkout);
try {
  const archive = join(workspace, 'source.tar');
  mkdirSync(build);
  run('git', ['-c', 'core.autocrlf=false', 'archive', '--format=tar', `--output=${archive}`, head]);
  run('tar', ['-xf', archive], build);
  for (const args of [['ci'], ['run', 'build']]) {
    execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd: build, stdio: 'inherit' });
  }
  const files = listFiles(dist);
  verifyFiles(files);
  console.log(`Verified ${files.length} deployment files:\n${files.sort().join('\n')}`);

  mkdirSync(checkout);
  git('clone', '--no-tags', `https://github.com/${pages}.git`, '.');
  const branch = git('symbolic-ref', '--short', 'HEAD');
  const tracked = git('ls-files');
  if (tracked) {
    if (branch !== 'main') throw new Error('Expected an existing main deployment branch.');
    verifyFiles(tracked.split('\n'), true);
    git('rm', '-r', '--', '.');
  } else {
    if (git('for-each-ref', '--format=%(refname)')) throw new Error('Expected an empty deployment repository.');
    git('symbolic-ref', 'HEAD', 'refs/heads/main');
  }
  cpSync(dist, checkout, { recursive: true });
  git('add', '--force', '--', '.');
  verifyFiles(git('ls-files').split('\n'));
  // The two previous pages may still be open or cached. Keep only their
  // reachable, public build assets. Never overwrite files in the new build.
  if (tracked) {
    const html = readFileSync(join(dist, 'index.html'), 'utf8').trim();
    const versions = git('log', '-3', '--format=%H', '--', 'index.html').split('\n')
      .filter((rev) => rev && git('show', rev + ':index.html') !== html).slice(0, 2);
    const included = new Set(files);
    for (const rev of versions) {
      const assets = referencedAssets((path) => git('show', rev + ':' + path));
      const keep = [...assets].filter((path) => !included.has(path) && cacheableAssets.some((re) => re.test(path)));
      if (!keep.length) continue;
      git('restore', '--source=' + rev, '--staged', '--worktree', '--', ...keep);
      for (const path of keep) included.add(path);
      console.log('Kept assets for cached pages:', keep.join(', '));
    }
  }
  if (!git('status', '--porcelain')) {
    console.log(`Everlight is already up to date at ${git('rev-parse', 'HEAD')}.`);
  } else {
    const name = run('git', ['config', '--get', 'user.name']);
    const email = run('git', ['config', '--get', 'user.email']);
    git('-c', `user.name=${name}`, '-c', `user.email=${email}`, 'commit', '-m', 'Publish Everlight');
    verifyAccount();
    if (verifyRepo(pages, 'public').id !== publicRepo.id) throw new Error('The Pages repository changed.');
    if (verifyRepo(source, 'public').id !== sourceRepo.id) throw new Error('The source repository changed.');
    if (api(`repos/${source}/git/ref/heads/main`).object.sha !== head) {
      throw new Error('Source main changed during the build. Run the deploy again from the new main.');
    }
    git('push', 'origin', 'HEAD:refs/heads/main');
    console.log(`Published ${git('rev-parse', 'HEAD')} to https://jingluotan.github.io/everlight/`);
  }
} finally {
  if (dirname(workspace) === tempRoot && realpathSync(workspace) === workspace) {
    rmSync(workspace, { recursive: true, force: true });
  }
}
