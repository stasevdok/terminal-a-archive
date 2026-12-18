import { base, readArchive, type Archive } from './model';
import { seed, withStories } from './stories';
const url = base + '/__archive';
const conflict = 'Архив изменился на другом устройстве. Обновите страницу перед сохранением.';
function openDB() {
  return new Promise<IDBDatabase>((ok, fail) => {
    const r = indexedDB.open('terminal-a-v1:' + base, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('archive');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
async function browser(data?: Archive) {
  const db = await openDB();
  return new Promise<Archive>((ok, fail) => {
    const tx = db.transaction('archive', data ? 'readwrite' : 'readonly'),
      store = tx.objectStore('archive');
    const r = store.get('current');
    let current = seed;
    tx.onabort = () => fail(new Error('Не удалось записать архив. Проверьте свободное место.'));
    tx.oncomplete = () => ok(current);
    r.onsuccess = () => {
      current = r.result ? withStories(r.result) : seed;
      if (!data) return;
      if (data.rev !== current.rev + 1) {
        fail(new Error(conflict));
        tx.abort();
        return;
      }
      current = data;
      store.put(data, 'current');
    };
    db.close();
  });
}
export async function connect() {
  const res = await fetch(base + '/runtime.json', { cache: 'no-store' });
  if (!res.ok) throw new Error('Не удалось определить хранилище');
  return (await res.json()).local === true;
}
export async function loadArchive(local: boolean, revision?: number): Promise<Archive | null> {
  if (!local) return browser();
  const r = await fetch(url, {
    cache: 'no-store',
    headers: revision === undefined ? {} : { 'If-None-Match': '"' + revision + '"' },
  });
  if (r.status === 304) return null;
  if (!r.ok) throw new Error('Локальное хранилище недоступно');
  return withStories(readArchive((await r.json()) ?? seed));
}
export async function saveArchive(local: boolean, next: Archive) {
  readArchive(next);
  if (!local) return browser(next);
  const r = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(next),
  });
  if (!r.ok)
    throw new Error(
      r.status === 409
        ? conflict
        : r.status === 413
          ? 'Архив превышает 150 МБ. Уменьшите размер изображений.'
          : 'Не удалось сохранить. Проверьте соединение с компьютером.',
    );
  return next;
}
export function download(archive: Archive) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(archive)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'terminal-a-' + new Date().toISOString().slice(0, 10) + '-v' + archive.rev + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function readPhoto(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type))
    throw new Error('Поддерживаются JPG, PNG, GIF и WebP.');
  if (file.size > 20 * 1024 * 1024) throw new Error('Выберите файл до 20 МБ.');
  const data = await new Promise<string>((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => fail(new Error('Ошибка чтения файла'));
    r.readAsDataURL(file);
  });
  const im = new Image();
  im.src = data;
  try {
    await im.decode();
  } catch {
    throw new Error('Изображение не открывается. Попробуйте другой файл.');
  }
  return { src: data, label: '' };
}
