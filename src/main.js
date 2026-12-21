import { isMobileDevice } from './viewer-device.js';
import './gift.css';

const params = new URLSearchParams(location.search);
if (isMobileDevice() || params.get('view') === 'gift') void import('./viewer.js');
else void import('./studio.js');
