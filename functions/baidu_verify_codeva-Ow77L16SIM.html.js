export function onRequest() {
  return new Response('b3dbf4ec9a0510863203858a62d37ab8', {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
}
