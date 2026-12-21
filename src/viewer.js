import { mediansPath } from './assets.js';
import { siteAssets } from './site-assets.js';
import { mountGift } from './gift-view.js';
import { readMedians } from './ink.js';
import { profileOptions } from './profile.js';

const language = (new URLSearchParams(location.search).get('lang') ?? navigator.language).startsWith('zh') ? 'zh' : 'en';
const view = mountGift(document.getElementById('app'), { language }, siteAssets, { hosted: true, ...profileOptions() });
if (language === 'zh') {
  void siteAssets.blob(mediansPath).then(readMedians).then(view.setMedians).catch(() => {});
}
