// 홈 화면 앱용: 항상 인터넷에서 최신 브리핑을 받고, 인터넷이 안 될 때만 마지막으로 본 브리핑을 보여 줍니다.
// 브리핑 화면과 종목 리포트(stocks/)는 8초 안에 답이 없으면 저장해 둔 것을 먼저 보여 줍니다 (언제 자료인지는 화면에 적혀 있음).
// build.txt(새 브리핑 확인용)는 저장하지 않고 늘 인터넷에서 받습니다.
const CACHE = "briefing-v1";
const NAV_TIMEOUT = 8000;
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

function saved(req) {
  return caches.match(req).then((hit) => hit || caches.match("./"));
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.endsWith("/build.txt")) return;
  const nav = req.mode === "navigate", stock = url.pathname.includes("/stocks/");
  let copy = null;
  const fresh = (nav ? fetch(req, { cache: "no-cache" }) : fetch(req)).then((res) => {
    if (res.ok) copy = res.clone();
    return res;
  });
  // 저장은 waitUntil 로 맡겨서, 화면을 보여 준 뒤에도 끝까지 저장되게 합니다
  e.waitUntil(fresh.then(() => copy && caches.open(CACHE).then((c) => c.put(req, copy))).catch(() => {}));
  if (!nav && !stock) {
    e.respondWith(fresh.catch(() => saved(req)));
    return;
  }
  const old = () => (nav ? saved(req) : caches.match(req));
  e.respondWith(new Promise((resolve) => {
    let done = false;
    const answer = (res) => { if (res && !done) { done = true; resolve(res); } };
    const timer = setTimeout(() => old().then(answer), NAV_TIMEOUT);   // 저장본이 없으면 계속 인터넷을 기다림
    fresh.then((res) => { clearTimeout(timer); answer(res); },
               () => { clearTimeout(timer); old().then((hit) => answer(hit || Response.error())); });
  }));
});
