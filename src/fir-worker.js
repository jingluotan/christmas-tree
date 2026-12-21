import { buildFirData } from './fir-geometry.js';

self.onmessage = ({ data: phone }) => {
  const geometry = buildFirData(phone);
  self.postMessage(geometry, Object.values(geometry).map((attribute) => attribute.buffer));
};
