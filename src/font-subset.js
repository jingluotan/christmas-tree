import wasmUrl from 'harfbuzzjs/dist/harfbuzz-subset.wasm?url';

let modulePromise;
async function loadSubsetter() {
  modulePromise ??= WebAssembly.instantiateStreaming(fetch(wasmUrl))
    .catch(async () => {
      const response = await fetch(wasmUrl);
      if (!response.ok) throw new Error('Font subsetter could not be loaded.');
      return WebAssembly.instantiate(await response.arrayBuffer());
    })
    .then(({ instance }) => {
      instance.exports._initialize();
      return instance.exports;
    }).catch((error) => {
      modulePromise = undefined;
      throw error;
    });
  return modulePromise;
}

export async function subsetFont(blob, text) {
  const [hb, source] = await Promise.all([loadSubsetter(), blob.arrayBuffer()]);
  const data = new Uint8Array(source);
  const codepoints = new Set(Array.from(text, (letter) => letter.codePointAt(0)));
  const input = hb.hb_subset_input_create_or_fail();
  const address = hb.malloc(data.length);
  let sourceBlob, face, result, output;
  try {
    new Uint8Array(hb.memory.buffer, address, data.length).set(data);
    // READONLY keeps ownership of this buffer with the caller until the face is released.
    sourceBlob = hb.hb_blob_create(address, data.length, 1, 0, 0);
    face = hb.hb_face_create(sourceBlob, 0);
    const requested = hb.hb_subset_input_unicode_set(input);
    for (const point of codepoints) hb.hb_set_add(requested, point);
    result = hb.hb_subset_or_fail(face, input);
    if (!result) throw new Error('The gift font subset could not be created.');
    output = hb.hb_face_reference_blob(result);
    const size = hb.hb_blob_get_length(output);
    const pointer = hb.hb_blob_get_data(output, 0);
    if (size === 0) throw new Error('The gift font subset was empty.');
    return new Blob([new Uint8Array(hb.memory.buffer, pointer, size)], { type: 'font/ttf' });
  } finally {
    if (output) hb.hb_blob_destroy(output);
    if (result) hb.hb_face_destroy(result);
    if (face) hb.hb_face_destroy(face);
    if (sourceBlob) hb.hb_blob_destroy(sourceBlob);
    if (input) hb.hb_subset_input_destroy(input);
    hb.free(address);
  }
}
