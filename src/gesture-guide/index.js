import copy from './guide-copy.json';
import { icon } from '../icons.js';
import frame10 from './gesture-1-a.svg?raw';
import frame11 from './gesture-1-b.svg?raw';
import frame20 from './gesture-2-a.svg?raw';
import frame21 from './gesture-2-b.svg?raw';
import frame30 from './gesture-3-a.svg?raw';
import frame31 from './gesture-3-b.svg?raw';
import frame40 from './gesture-4-a.svg?raw';
import frame41 from './gesture-4-b.svg?raw';
import frame50 from './gesture-5-a.svg?raw';
import frame51 from './gesture-5-b.svg?raw';
import frame60 from './gesture-6-a.svg?raw';
import frame61 from './gesture-6-b.svg?raw';
import frame70 from './gesture-7-a.svg?raw';
import frame71 from './gesture-7-b.svg?raw';
import frame80 from './gesture-8-a.svg?raw';
import frame81 from './gesture-8-b.svg?raw';

// Inline the two frames so the guide also works from an extracted file:// gift.
const frames = [[frame10, frame11], [frame20, frame21], [frame30, frame31], [frame40, frame41], [frame50, frame51], [frame60, frame61],
  [frame70, frame71], [frame80, frame81]];

export function mountGuide(root, hint, onOpen) {
  const button = root.querySelector('#gesture-help');
  const dialog = document.createElement('dialog');
  dialog.id = 'gesture-guide';
  dialog.setAttribute('aria-labelledby', 'guide-title');
  root.append(dialog);
  let language;
  function translate(lang) {
    language = lang;
    button.textContent = copy.buttonLabel[lang];
    if (dialog.open) render(lang);
  }
  function render(lang) {
    dialog.lang = lang === 'zh' ? 'zh-CN' : 'en';
    dialog.innerHTML = `
      <div class="guide-inner">
        <header>
          <h2 id="guide-title">${copy.title[lang]}</h2>
          <button type="button" id="guide-language">${lang === 'zh' ? 'English' : '中文'}</button>
          <button type="button" autofocus id="guide-close" aria-label="${copy.closeLabel[lang]}">${icon('close')}</button>
        </header>
        <div class="guide-body" tabindex="0">
          <p>${copy[hint][lang]}</p>
          <ul>${copy.gestures.map(({ title, desc }, i) => `<li>
            <div aria-hidden="true" class="guide-frames">${frames[i].join('')}</div>
            <div><strong>${title[lang]}</strong><p>${desc[lang]}</p></div>
          </li>`).join('')}</ul>
        </div>
      </div>`;
    dialog.querySelector('#guide-language').onclick = () => {
      render(lang === 'zh' ? 'en' : 'zh');
      dialog.querySelector('#guide-language').focus();
    };
    dialog.querySelector('#guide-close').onclick = () => dialog.close();
  }
  button.addEventListener('click', () => {
    onOpen();
    render(language);
    dialog.showModal();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    dialog.replaceChildren();
    button.focus({ preventScroll: true });
  });
  return { dialog, translate };
}
