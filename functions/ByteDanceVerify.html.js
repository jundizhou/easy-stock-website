export function onRequest() {
  return new Response('ER1zd2XlLBNTYJKpPG5l', {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
}
