// QUICKROOT 서비스워커: 화면 뼈대를 폰에 저장해 서버가 늦게 깨어나도 UI가 바로 열리게 해요.
// API(/api/*)와 로그인 화면은 절대 저장하지 않아요(실시간 교통·인증 정보).
const VER = "qr-v1";
const SHELL = ["/", "/maps.js", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VER).then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { credentials: "same-origin" })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VER).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const isShellHtml = (text) => text.includes('id="emptyHint"'); // 로그인 화면은 저장하지 않기 위한 표식

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (req.mode === "navigate") {
    // 화면: 네트워크 우선(최신 코드), 서버가 안 깨어나면 저장본을 먼저 보여줘요.
    e.respondWith((async () => {
      const cache = await caches.open(VER);
      const cached = await cache.match("/");
      const net = fetch(req).then(async (res) => {
        if (res.ok && (res.headers.get("content-type") || "").includes("text/html")) {
          const copy = res.clone();
          copy.text().then((t) => { if (isShellHtml(t)) cache.put("/", new Response(t, { headers: { "Content-Type": "text/html; charset=utf-8" } })); });
        }
        return res;
      });
      if (!cached) return net;
      // 저장본이 있으면 2.5초 안에 서버가 답하지 않을 때 저장본을 먼저 보여줘요.
      return Promise.race([net.catch(() => cached), new Promise((r) => setTimeout(() => r(cached), 2500))]);
    })());
    return;
  }
  // 정적 파일: 저장본 먼저, 뒤에서 갱신
  if (/^\/(maps\.js|manifest\.webmanifest|icons\/)/.test(url.pathname)) {
    e.respondWith(caches.open(VER).then(async (c) => {
      const hit = await c.match(req);
      const net = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
