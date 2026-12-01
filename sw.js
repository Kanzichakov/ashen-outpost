/* Неоновый Ломбард — Service Worker
 * Стратегия: Network-First (сначала сеть, при отсутствии интернета — кэш).
 * Версии вручную менять не нужно: при каждом открытии игры файлы берутся
 * из сети (в обход HTTP-кэша GitHub Pages) и кэш обновляется сам.
 * Если изменился сам sw.js, браузер ставит новый воркер, он активируется
 * мгновенно (skipWaiting + clients.claim), а страница перезагружается.
 */

const CACHE_NAME = 'neon-pawn-cache';

const PROJECT_FILES = [
  './',
  './index.html',
  './style.css',
  './data.js',
  './audio.js',
  './storage.js',
  './slots.js',
  './main.js',
  './manifest.json',
  './icon.png'
];

/* Установка: сразу активируемся и пытаемся заранее наполнить кэш.
 * Каждый файл кэшируется отдельно, чтобы один недоступный файл
 * не ломал установку всего воркера. */
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        PROJECT_FILES.map((url) =>
          fetch(new Request(url, { cache: 'reload' }))
            .then((response) => (response && response.ok ? cache.put(url, response) : null))
            .catch(() => null)
        )
      )
    )
  );
});

/* Активация: забираем управление вкладками и чистим все старые кэши. */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

/* Network-First: сеть → обновляем кэш; нет сети → отдаём из кэша. */
self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(request, { cache: 'no-cache' })
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const copy = response.clone();
          event.waitUntil(
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(request, copy))
              .catch(() => {})
          );
        }
        return response;
      })
      .catch(() =>
        caches.match(request, { ignoreSearch: true }).then((cached) => {
          if (cached) return cached;
          if (request.mode === 'navigate') {
            return caches
              .match('./index.html')
              .then((page) => page || caches.match('./'))
              .then((page) => page || Response.error());
          }
          return Response.error();
        })
      )
  );
});
