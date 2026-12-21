const DATABASE = 'everlight-card';
const STORE = 'photos';
const MEDIA = 'media';
let database;

function openDatabase() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 2);
    request.onupgradeneeded = (event) => {
      if (event.oldVersion < 1) request.result.createObjectStore(STORE, { keyPath: 'id' });
      if (event.oldVersion < 2) request.result.createObjectStore(MEDIA);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    database = null;
    throw error;
  });
  return database;
}

async function withStore(mode, callback, name = STORE) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(name, mode);
    const request = callback(transaction.objectStore(name));
    transaction.oncomplete = () => resolve(request?.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

export function readPhotos() {
  return withStore('readonly', (store) => store.getAll());
}

export function savePhotos(photos) {
  return withStore('readwrite', (store) => photos.forEach((photo) => store.put(photo)));
}

export function deletePhoto(id) {
  return withStore('readwrite', (store) => store.delete(id));
}

export function clearPhotos() {
  return withStore('readwrite', (store) => store.clear());
}

export function readBackground() {
  return withStore('readonly', (store) => store.get('background'), MEDIA);
}

export function saveBackground(blob) {
  return withStore('readwrite', (store) => store.put(blob, 'background'), MEDIA);
}

export function deleteBackground() {
  return withStore('readwrite', (store) => store.delete('background'), MEDIA);
}

export function readMusic() {
  return withStore('readonly', (store) => store.get('music'), MEDIA);
}

export function saveMusic(record) {
  return withStore('readwrite', (store) => store.put(record, 'music'), MEDIA);
}

export async function prepareImage(file, maxEdge) {
  if (file.type && !file.type.startsWith('image/')) throw new Error('Not an image');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.87));
  if (!blob) throw new Error('Photo encoding failed');
  return blob;
}

export async function preparePhoto(file, order) {
  const blob = await prepareImage(file, 1600);
  const id = Array.from(crypto.getRandomValues(new Uint32Array(4)), (v) => v.toString(16)).join('-');
  return { id, name: file.name, order, blob, caption: '' };
}
