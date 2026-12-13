// Cloudflare Worker — 공공데이터포털(apis.data.go.kr) CORS 프록시
// 배포: Cloudflare 대시보드 → Workers & Pages → Create Worker → 이 코드 붙여넣기 → Deploy
// 보안: ALLOW_ORIGIN 을 본인 PWA 주소로 바꾸세요. (예: https://samdori93.github.io)
const ALLOW_ORIGIN = '*';
const UPSTREAM = 'https://apis.data.go.kr';

export default {
  async fetch(req) {
    const cors = {
      'Access-Control-Allow-Origin': ALLOW_ORIGIN,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': '*'
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'GET') return new Response('Method Not Allowed', { status: 405, headers: cors });
    const u = new URL(req.url);
    if (!u.pathname.startsWith('/B551015/')) return new Response('Forbidden', { status: 403, headers: cors }); // 한국마사회 API만 허용
    const r = await fetch(UPSTREAM + u.pathname + u.search, { headers: { Accept: 'application/json' } });
    const h = new Headers(r.headers);
    Object.entries(cors).forEach(([k, v]) => h.set(k, v));
    return new Response(r.body, { status: r.status, headers: h });
  }
};
