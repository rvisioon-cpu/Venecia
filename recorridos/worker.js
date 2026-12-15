// Only public, read-only resources of the Venecia viewer. Never forward cookies.
const engineMedia = pathname.startsWith('/showrooms/venecia/media/') || pathname.startsWith('/showrooms/venecia/audio/');
if ((engineMedia || pathname.startsWith('/recorridos/')) && (request.method === 'GET' || request.method === 'HEAD')) {
  const isTour = /^\/recorridos\/(edificio|[2-8]0[12])\/?$/.test(pathname);
  const isScript = pathname === '/recorridos/visor/pantalla35.js';
  if (isTour || isScript) {
    const body = isTour ? __VENECIA_HTML__ : __VENECIA_JS__;
    return new Response(request.method === 'HEAD' ? null : body, { headers: {
      'content-type': (isTour ? 'text/html' : 'application/javascript') + '; charset=utf-8',
      'cache-control': 'no-cache',
      'permissions-policy': 'xr-spatial-tracking=(self)',
      'x-content-type-options': 'nosniff'
    }});
  }
  const resource = engineMedia
    ? pathname.slice('/showrooms/venecia'.length).replace(/^\/audio\//, '/media/audio/')
    : pathname.slice('/recorridos'.length);
  const viewerAsset = /^\/visor\/(?:lib\/)?[\w-]+(?:\.[\w-]+)*\.(?:css|js|glb|png|svg|webp|woff2?)$/.test(resource);
  const mediaAsset = /^\/media\/(?:[a-f0-9]{24}\/(?:tiles\/\d+\/)?[\w-]+\.(?:jpg|webp)|audio\/(?:edificio|[2-8]0[12])\.mp3)$/.test(resource);
  if ((!engineMedia && viewerAsset) || mediaAsset) {
    const headers = new Headers();
    for (const name of ['range','if-none-match','if-modified-since','if-range']) {
      const value = request.headers.get(name);
      if (value) headers.set(name,value);
    }
    const upstream = await fetch('https://venecia.srv2057257.hstgr.cloud' + resource, {
      method: request.method, headers, redirect: 'manual'
    });
    if (![200,206,304,416].includes(upstream.status)) {
      return new Response(null,{status:upstream.status===404 ? 404 : 502});
    }
    const result = new Headers();
    for (const name of ['content-type','content-length','content-range','accept-ranges','etag','last-modified','content-encoding']) {
      const value = upstream.headers.get(name);
      if (value) result.set(name,value);
    }
    result.set('cache-control',mediaAsset?'public,max-age=86400':'public,max-age=3600');
    result.set('x-content-type-options','nosniff');
    return new Response(upstream.body,{status:upstream.status,headers:result});
  }
}