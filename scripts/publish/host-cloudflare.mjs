// Cloudflare Pages host: every gift lives in one local site folder that is uploaded with
// `wrangler pages deploy` (direct upload, never a git repository). Uploads are content-hashed,
// so redeploying only sends new files. Old deployments are deleted after an unpublish.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { cloudflareProject, home, readState, repo, writeState } from './store.mjs';

const site = join(home, 'site');
const wranglerBin = join(repo, 'node_modules/wrangler/bin/wrangler.js');

function wrangler(args, { capture = true } = {}) {
  if (!existsSync(wranglerBin)) throw new Error('Wrangler is not installed. Run the setup step in docs/publish.md.');
  // A fresh checkout can run login before any gift has been staged.
  mkdirSync(home, { recursive: true });
  const result = spawnSync(process.execPath, [wranglerBin, ...args], {
    cwd: home, encoding: 'utf8', stdio: capture ? ['inherit', 'pipe', 'pipe'] : 'inherit',
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
  });
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  if (capture) process.stdout.write(output);
  return { ok: result.status === 0, output };
}

function writeShell() {
  // The site root reveals nothing; unknown paths get a plain 404 rather than another gift.
  mkdirSync(site, { recursive: true });
  const blank = '<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Everlight</title><body style="background:#1e1421"></body>\n';
  writeFileSync(join(site, 'index.html'), blank);
  writeFileSync(join(site, '404.html'), blank);
  writeFileSync(join(site, '_headers'), '/*\n  X-Robots-Tag: noindex, nofollow\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n');
}

export function cloudflareHost(config) {
  const state = readState();
  const project = cloudflareProject(config, state);
  const need = () => {
    if (!project) throw new Error('No Cloudflare Pages project is set yet. Publish a gift first (npm run publish-gift), which asks for one.');
  };
  const baseUrl = () => {
    need();
    return state.cloudflareBase ?? `https://${project}.pages.dev`;
  };

  function ensureLogin() {
    if (!/not authenticated/i.test(wrangler(['whoami']).output)) return;
    console.log('Not logged in to Cloudflare yet: a browser window opens; click Allow, then come back.');
    if (!wrangler(['login'], { capture: false }).ok) throw new Error('Cloudflare login did not finish.');
  }

  function ensureProject() {
    need();
    ensureLogin();
    if (state.cloudflareProject === project) return;
    const created = wrangler(['pages', 'project', 'create', project, '--production-branch', 'main']);
    if (!created.ok) {
      if (/already exists|8000002/i.test(created.output)) {
        throw new Error('This project already exists. Restore the original .gifts folder and gift-host.json, or set a new, unused project name in gift-host.json.');
      }
      throw new Error(`Could not create the Cloudflare Pages project ${project}. Did you run wrangler login?`);
    }
    state.cloudflareProject = project;
    writeState(state);
  }

  function deploy(message) {
    need();
    writeShell();
    const result = wrangler(['pages', 'deploy', site, '--project-name', project, '--branch', 'main', '--commit-dirty=true', '--commit-message', message]);
    if (!result.ok) throw new Error('wrangler pages deploy failed (see the output above).');
    // "https://<hash>.<subdomain>.pages.dev": the production address is the subdomain itself.
    const preview = result.output.match(/https:\/\/[a-z0-9-]+\.([a-z0-9-]+\.pages\.dev)/i);
    if (preview) {
      state.cloudflareBase = `https://${preview[1]}`;
      writeState(state);
    }
  }

  function prune() {
    // Older deployments still contain removed gifts at their own preview addresses.
    const listed = wrangler(['pages', 'deployment', 'list', '--project-name', project, '--json'], { capture: true });
    let deployments = [];
    try { deployments = JSON.parse(listed.output.slice(listed.output.indexOf('['))); } catch { /* reported below */ }
    const ids = deployments.map((item) => item.Id ?? item.id).filter(Boolean);
    if (!ids.length) {
      console.warn('Could not list old deployments. Check Pages > ' + project + ' > Deployments in Cloudflare.');
      return;
    }
    for (const id of ids.slice(1)) wrangler(['pages', 'deployment', 'delete', id, '--project-name', project, '--force']);
  }

  return {
    name: 'cloudflare',
    describe: () => `Cloudflare Pages project ${project}`,
    urlFor: (id) => `${baseUrl()}/${id}/`,
    login: () => wrangler(['login'], { capture: false }).ok,
    stage(id, files) {
      for (const [name, bytes] of files) {
        const path = join(site, id, name);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, bytes);
      }
      return join(site, id);
    },
    publish(id) {
      ensureProject();
      deploy(`Publish gift ${id.slice(0, 4)}`);
      return `${baseUrl()}/${id}/`;
    },
    unstage(id) { rmSync(join(site, id), { recursive: true, force: true }); },
    unpublish(id, { dryRun } = {}) {
      if (dryRun) return;
      rmSync(join(site, id), { recursive: true, force: true });
      deploy(`Remove gift ${id.slice(0, 4)}`);
      prune();
    },
  };
}
