// The editor shows a draft. A gift or replay waits for an explicit request.
export function cardAfter(card, action) {
  const current = card === 'shown' ? 'shown' : 'hidden';
  if (action === 'show' || action === 'edit') return 'shown';
  if (action === 'hide' || action === 'intro') return 'hidden';
  return current;
}
