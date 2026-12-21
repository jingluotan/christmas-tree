// npm run unpublish-gift -- <gift id | link> [--dry-run]
// npm run unpublish-gift -- --expired      removes every gift past its expiry date
// npm run unpublish-gift -- --list         shows the local gift index
import { giftHost } from './publish/hosts.mjs';
import { readIndex, writeIndex } from './publish/store.mjs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const index = readIndex();
const { host } = giftHost();

if (args.includes('--list') || !args.length) {
  if (!index.gifts.length) console.log('No published gifts.');
  for (const gift of index.gifts) {
    console.log(`${gift.id}  ${gift.label}  ${gift.created.slice(0, 10)} → ${gift.expires.slice(0, 10)}  ${gift.url}`);
  }
  if (!args.length) console.log('\nUsage: npm run unpublish-gift -- <gift id | link> | --expired | --list');
  process.exit(0);
}

const now = Date.now();
const wanted = args.includes('--expired')
  ? index.gifts.filter((gift) => Date.parse(gift.expires) < now)
  : index.gifts.filter((gift) => args.some((arg) => arg === gift.id || arg.replace(/\/?$/, '/') === gift.url));
if (!wanted.length) {
  console.error(args.includes('--expired') ? 'No expired gifts.' : `No published gift matches ${args.filter((arg) => !arg.startsWith('--')).join(' ')}.`);
  process.exit(args.includes('--expired') ? 0 : 1);
}
try {
  // Remove every chosen gift locally, then redeploy once.
  if (!dryRun) for (const gift of wanted.slice(0, -1)) host.unstage(gift.id);
  host.unpublish(wanted.at(-1).id, { dryRun });
  if (!dryRun) {
    index.gifts = index.gifts.filter((gift) => !wanted.includes(gift));
    writeIndex(index);
  }
  for (const gift of wanted) console.log(`${dryRun ? 'Would remove' : 'Removed'} ${gift.id} (${gift.label}) ${gift.url}`);
} catch (error) {
  console.error(`Unpublish failed: ${error.message}`);
  process.exit(1);
}
