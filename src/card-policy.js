// Whether the blessing card is up. Only an explicit request shows it: the first-open show,
// three fingers, a phone swipe up, or the card button. Re-forming the tree (fist gather,
// heart back to tree) keeps whatever state the card had.
export function cardAfter(card, action) {
  const current = card === 'shown' ? 'shown' : 'hidden';
  if (action === 'show') return 'shown';
  if (action === 'hide') return 'hidden';
  return current;
}
