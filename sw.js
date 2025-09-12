const CACHE_NAME = 'storybook-v1.1.0';
const PRECACHE = [
  './',              // GitHub Pages에서는 상대경로 사용
  './index.html',
  './icon-192.png',
  './icon-512.png',
  // 필요한 정적 자산(css/js)이 있다면 ./경로로 추가
];

// 설치 시 선캐시
self.addEventListener('install', (event) => {
  self.skipWaiting(); // 새 SW 즉시 대기 해제
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE))
  );
});

// 활성화 시 이전 캐시 정리
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((key) => {
        if (key !== CACHE_NAME) return caches.delete(key);
      }))
    ).then(() => self.clients.claim()) // 새 SW 즉시 컨트롤
  );
});

// 요청 처리: HTML은 캐시 우선(오프라인 대비) + 기타는 캐시→네트워크
self.addEventListener('fetch', (event) => {
  const req = event.request;

  // 외부 CDN 같은 교차출처는 선캐시 대상에서 제외했으니, 런타임 캐시로만 처리(선택)
  const isCrossOrigin = new URL(req.url).origin !== self.location.origin;

  // HTML 문서 요청은 index.html 캐시로 대응(오프라인 내비게이션 대비)
  const acceptsHTML = req.headers.get('accept')?.includes('text/html');

  if (acceptsHTML && !isCrossOrigin) {
    event.respondWith(
      caches.match('./index.html').then((resp) => resp || fetch(req))
    );
    return;
  }

  // 그 외: 캐시 먼저, 없으면 네트워크
  event.respondWith(
    caches.match(req).then((resp) => {
      if (resp) return resp;
      return fetch(req).then((networkResp) => {
        // 동일 출처만 런타임 캐시에 저장(외부는 생략)
        if (!isCrossOrigin && networkResp && networkResp.status === 200) {
          const clone = networkResp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return networkResp;
      }).catch(() => {
        // 네트워크 오류시 필요한 경우 대체 리소스 반환 가능
        // 예: return caches.match('./offline.html');
      });
    })
  );
});
