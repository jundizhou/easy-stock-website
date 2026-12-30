export function onRequest() {
  return new Response('google-site-verification: googled7c6a0fa183dd0fe.html', {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
}
