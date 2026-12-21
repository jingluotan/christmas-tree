import { tracks } from './config.js';

export const palettes = {
  rose: ['#6f505b', '#d4a6b0'],
  gold: ['#8c6a3a', '#e8c98a'],
  ice: ['#355473', '#a9cbe6'],
  aurora: ['#4de4c2', '#c5a5ff'],
};
// Preset colours for the floating handwriting.
export const inks = { gold: '#f4c978', rose: '#f7a9bd', ice: '#eaf4ff', champagne: '#efd9b0' };
export const backdrops = { night: 'art/night.webp', snow: 'art/snow.webp', cabin: 'art/cabin.webp' };
export { tracks };

export const copy = {
  subtitle: ['Gift studio', '贺卡工作室'],
  dedication: ['For someone special', '送给特别的你'],
  blessing: ['May the quiet glow of Christmas stay with you long after the snow has melted.', '愿圣诞的暖光长伴你左右，即使冬雪融化，心中依然温柔明亮。'],
  signature: ['With love', '带着爱'],
  address: ['Dear', '亲爱的'],
  friend: ['friend', '朋友'],
  edition: ['A Christmas letter', '一封圣诞来信'],
  card: ['Card', '贺卡'],
  settings: ['Settings', '设置'],
  color: ['Tree colour', '圣诞树颜色'],
  background: ['Background', '背景'],
  music: ['Music', '音乐'],
  rose: ['Rose', '玫瑰'],
  gold: ['Gold', '香槟金'],
  ice: ['Ice', '冰蓝'],
  aurora: ['Aurora', '极光'],
  custom: ['Custom', '自定义'],
  night: ['Starlight', '星夜'],
  snow: ['Snow', '雪景'],
  cabin: ['Cabin', '木屋'],
  track1: ['Jingle Bells', '铃儿响叮当'],
  track2: ['Silent Night', '平安夜'],
  track3: ['Away in a Manger', '马槽圣婴'],
  track4: ['O Christmas Tree', '圣诞树'],
  customMusic: ['Choose audio…', '选择音频…'],
  customBackground: ['Choose image…', '选择图片…'],
  low: ['First colour', '起始颜色'],
  high: ['Second colour', '末端颜色'],
  camera: ['Hand gestures', '手势控制'],
  meteor: ['Shooting stars', '流星'],
  openGift: ['Click to open your gift', '点击开启礼物'],
  tapGift: ['Tap to open your gift', '点击开启礼物'],
  ink: ['Text colour', '文字颜色'],
  champagne: ['Champagne', '香槟'],
  inkGold: ['Warm gold', '暖金'],
  inkRose: ['Rose', '玫瑰'],
  inkIce: ['Ice white', '冰白'],
  swipeUp: ['Swipe up for your letter', '上滑查看祝福'],
  swipeDown: ['Swipe down to hide the letter', '下滑收起祝福'],
  posesShort: ['Ready: palm scatters · fist gathers · peace makes a heart', '已就绪：张手散开 · 握拳聚拢 · 比耶爱心'],
  cameraTouchOnly: ['Camera gestures are unavailable here; touch still works.', '此处无法使用摄像头手势，触摸操作仍可使用。'],
  wechatIos: ['Tap ··· in the top-right corner and choose "Open in Safari" for the full experience (music and gestures).', '点击右上角 ··· ，选择「在 Safari 中打开」，体验完整效果（音乐与手势）'],
  wechatAndroid: ['Tap ··· in the top-right corner and choose "Open in Browser" for the full experience (music and gestures).', '点击右上角 ··· ，选择「在浏览器打开」，体验完整效果（音乐与手势）'],
  wechatStay: ['Keep watching in WeChat', '继续在微信中观看'],
  motionPause: ['Pause motion', '暂停动画'], motionPlay: ['Resume motion', '继续动画'],
  touchHints: ['Drag to turn · Pinch to zoom · Double-tap to scatter', '拖动旋转 · 双指缩放 · 双击散开'],
  cameraTitle: ['Turn on hand gestures?', '启用手势控制？'],
  cameraNote: ['Video is processed on this device. Move one hand to orbit or use both hands to resize.', '视频仅在本机处理。移动一只手可旋转，双手开合可缩放。'],
  cameraPoses: ['Palm to scatter, fist to gather, peace sign for a heart, point to select a photo.', '张手散开，握拳聚拢，比耶变成爱心，伸出食指选择照片。'],
  enable: ['Enable camera', '启用摄像头'],
  stop: ['Stop camera', '关闭摄像头'],
  starting: ['Starting camera…', '正在启动摄像头…'],
  ready: ['Hand gestures active', '手势控制已开启'],
  cameraFile: ['For hand gestures, open the tree launcher (Everlight.exe or Everlight.app) in the extracted folder. You can use your mouse here.', '要使用手势，请打开解压文件夹中的圣诞树启动器（Everlight.exe 或 Everlight.app）。当前页面可使用鼠标。'],
  cameraDenied: ['Camera blocked. Allow access in browser and system settings, then tap the hand to retry.', '摄像头权限被拒绝。请在浏览器和系统设置中允许访问，再点手形按钮重试。'],
  cameraPhoneError: ['Gestures unavailable. Open this link in Safari or Chrome and tap the hand to retry. Touch still works.', '手势暂不可用。请用 Safari 或 Chrome 打开链接，点手形按钮重试。仍可触摸操作。'],
  cameraUnavailable: ['The camera could not open. Check that it is connected and free, or keep using your mouse.', '无法打开摄像头。请检查是否已连接或被占用，也可以继续使用鼠标。'],
  cameraUnsupported: ['This browser cannot request a camera here. Open the tree launcher for an extracted gift, or keep using your mouse.', '当前浏览器无法在此申请摄像头权限。请使用解压后的圣诞树启动器，或继续使用鼠标。'],
  cameraModelError: ['Hand gesture model failed to load. Check that the entire gift is extracted, then reopen the tree launcher. You can keep using your mouse.', '手势模型加载失败。请确认已完整解压礼物，然后重新打开圣诞树启动器。你仍可使用鼠标。'],
  play: ['Play music', '播放音乐'],
  pause: ['Pause music', '暂停音乐'],
  muteError: ['Audio could not be played.', '无法播放该音频。'],
  heart: ['Heart', '爱心'],
  burst: ['Scatter', '散开'],
  gather: ['Gather', '聚拢'],
  reset: ['Reset view', '重置视角'],
  close: ['Close', '关闭'],
  previous: ['Previous photo', '上一张照片'],
  next: ['Next photo', '下一张照片'],
  photo: ['Photo', '照片'],
  hints: ['Drag to orbit · Scroll to zoom · Double-click to scatter', '拖动旋转 · 滚轮缩放 · 双击散开'],
  replay: ['Replay', '重播'],
  skip: ['Skip animation', '跳过动画'],
  webgl: ['The tree needs WebGL 2. Your letter is still here.', '圣诞树需要 WebGL 2，仍可阅读贺卡。'],
  credit: ['Made by Jingluoyun', 'Jingluoyun 出品'],
  // Fixed brand line: no card field feeds it, and every gift and the studio show it.
  brandCredit: ['Everlight by jingluoyun. Original work, all rights reserved. Non-commercial use only.',
    'Everlight · 鲸落云 jingluoyun 原创作品，保留所有权利，仅限非商业用途。'],
  gestureHint: ['Tap {hand} to control with hand gestures', '点击 {hand} 开启手势控制'],
  back: ['Back to studio', '返回工作室'],
  licenses: ['Licences', '许可协议'],
};

export function t(language, key) {
  return copy[key]?.[language === 'zh' ? 1 : 0] ?? '';
}

export function letterContent(data) {
  const lang = data.language;
  return [
    { role: 'title', text: 'Merry Christmas' },
    // Every blessing opens with the script "Dear" and the recipient from the To field, in either language.
    { role: 'to', text: `Dear ${data.to || t(lang, 'friend')},` },
    { role: 'message', text: data.message || t(lang, 'blessing') },
    { role: 'from', text: data.signature || t(lang, 'signature') },
  ];
}

export const MAX_CAPTION = 20;
const clean = (value, length) => typeof value === 'string'
  ? value.normalize('NFC').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/gu, '').trim().slice(0, length) : '';
export function clampCaption(value) {
  if (typeof value !== 'string') return '';
  return Array.from(value.normalize('NFC').replace(/[\u0000-\u001F\u007F]/gu, '')).slice(0, MAX_CAPTION).join('');
}
export const cleanCaption = (value) => clampCaption(value).trim();
const has = (record, key) => typeof key === 'string' && Object.hasOwn(record, key);
const topKeys = ['star', 'heart', 'snowflake', 'custom'];

export function giftData(source = {}) {
  const custom = Array.isArray(source.shape) ? source.shape.slice(0, 5184).filter((point) =>
    Array.isArray(point) && point.length === 2 && point.every((coordinate) =>
      Number.isFinite(coordinate) && Math.abs(coordinate) <= 1)) : [];
  const topper = topKeys.includes(source.topper) && (source.topper !== 'custom' || custom.length)
    ? source.topper : 'star';
  const colors = Array.isArray(source.colors) && source.colors.length === 2
    && source.colors.every((value) => /^#[0-9a-f]{6}$/i.test(value)) ? [...source.colors] : palettes.rose;
  const photos = Array.isArray(source.photos) ? source.photos.filter((key) => /^photo-\d+$/u.test(key)) : [];
  const captions = Array.isArray(source.captions) ? source.captions.slice(0, Math.max(photos.length, source.captions.length)).map((c) => cleanCaption(c)) : [];
  return {
    version: 1,
    language: source.language === 'zh' ? 'zh' : 'en',
    to: clean(source.to, 64),
    message: clean(source.message, 600),
    signature: clean(source.signature, 64),
    topper,
    shape: custom,
    colors,
    palette: has(palettes, source.palette) ? source.palette : source.palette === 'custom' ? 'custom' : 'rose',
    background: has(backdrops, source.background) || source.background === 'custom' ? source.background : 'night',
    track: has(tracks, source.track) || source.track === 'custom' ? source.track : 'track1',
    ink: typeof source.ink === 'string' && /^#[0-9a-f]{6}$/i.test(source.ink) ? source.ink.toLowerCase() : inks.gold,
    photos,
    captions,
  };
}
