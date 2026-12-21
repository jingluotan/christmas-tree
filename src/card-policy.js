// The editor shows a draft. A gift or replay waits for an explicit request.
export function cardAfter(card, action) {
  const current = card === 'shown' ? 'shown' : 'hidden';
  if (action === 'show' || action === 'edit') return 'shown';
  if (action === 'hide' || action === 'intro') return 'hidden';
  return current;
}

// A card the hand asked for always finishes writing. Releasing it early waits for the
// last character, keeps the full card up for HOLD_MS, then lets it fade.
const HOLD_MS = 1000;
export class CardRelease {
  constructor() { this.at = undefined; }
  cancel() { this.at = undefined; }
  get pending() { return this.at !== undefined; }
  // True when the card may hide at once; otherwise it hides after writing.
  request(writing) {
    this.at = writing ? Infinity : undefined;
    return !writing;
  }
  written(now) {
    if (this.at === Infinity) this.at = now + HOLD_MS;
  }
  due(now) {
    if (this.at === undefined || now < this.at) return false;
    this.at = undefined;
    return true;
  }
}
