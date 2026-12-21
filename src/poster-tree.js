// Centre-crop the transparent artwork by height. Both the original and wide
// framing use the same camera. The gift's backdrop is a separate DOM layer.
export const SAMPLE_WIDTH = 128;
export const SAMPLE_HEIGHT = 160;

export function hasPosterCanopy(rgba) {
  if (rgba.length !== SAMPLE_WIDTH * SAMPLE_HEIGHT * 4) return false;
  const centre = SAMPLE_WIDTH / 2;
  let detail = 0;
  let samples = 0;
  // Follow the widening fir, well below the topper and above the gifts. Require
  // dense branches on both sides at each height, with clear sky farther out.
  for (const [row, radius] of [[48, 6], [65, 11], [84, 16], [101, 22]]) {
    for (const side of [-1, 1]) {
      let dense = 0;
      let sky = 0;
      for (let y = row - 7; y < row + 7; y++) {
        const origin = y * SAMPLE_WIDTH + centre + (side < 0 ? -1 : 0);
        for (let x = 0; x < radius; x++) {
          const i = (origin + side * x) * 4;
          if (rgba[i + 3] >= 180) dense++;
          if (rgba[(origin + side * (centre - 1 - x)) * 4 + 3] < 100) sky++;
          // Reject a solid block even if it has transparent margins. No hue
          // or brightness requirement, including for black and white palettes.
          if (Math.abs(rgba[i] - rgba[i - 4]) >= 8 || Math.abs(rgba[i + 1] - rgba[i - 3]) >= 8
            || Math.abs(rgba[i + 2] - rgba[i - 2]) >= 8) detail++;
        }
      }
      const count = radius * 14;
      if (dense < count * .45 || sky < count * .60) return false;
      samples += count;
    }
  }
  return detail >= samples * .1;
}

export async function checkPosterBlob(blob) {
  if (!blob?.size) throw new Error('Empty tree capture.');
  // Check the encoded PNG, including failures after WebGL submitted the draw.
  const image = new Image();
  image.src = URL.createObjectURL(blob);
  try {
    await image.decode();
    const sample = document.createElement('canvas');
    sample.width = SAMPLE_WIDTH;
    sample.height = SAMPLE_HEIGHT;
    const ctx = sample.getContext('2d');
    const width = image.naturalWidth * SAMPLE_HEIGHT / image.naturalHeight;
    ctx.drawImage(image, (SAMPLE_WIDTH - width) / 2, 0, width, SAMPLE_HEIGHT);
    if (!hasPosterCanopy(ctx.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT).data)) {
      throw new Error('Missing branches in the tree capture.');
    }
  } finally {
    URL.revokeObjectURL(image.src);
  }
}
