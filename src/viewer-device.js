export function isMobileDevice() {
  // OS identity stays stable when a phone rotates, a desktop window narrows,
  // or a Windows convertible switches from mouse to touch.
  return navigator.userAgentData?.mobile === true || /Android|iPhone|iPad|iPod|Windows Phone/i.test(navigator.userAgent)
    || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
}
