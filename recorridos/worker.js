// Only public, read-only resources of the Venecia viewer. Never forward cookies.
// Native balcony faces and first-view tiles are packaged with Pages.
const balconyAssets = ["05b287eea19eac300521b81c", "0e80572a5519defbdd2cf813", "0ea49b276d32cdd6160147fb", "70066c5b4e92df9ad944e05f", "9fdc60646b1bf04fa557af46", "b1a871d93c531479f099837e", "e072ae933ecfe72fcd4763cd", "f96569a54ca2fc24a1c4d0ee"];
const localBalcony = pathname.startsWith('/showrooms/venecia/media/') && balconyAssets.includes(pathname.split('/')[4]);
const engineMedia = pathname.startsWith('/showrooms/venecia/media/') || pathname.startsWith('/showrooms/venecia/audio/');
if (!localBalcony && (engineMedia || pathname.startsWith('/recorridos/')) && (request.method === 'GET' || request.method === 'HEAD')) {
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
    // Solo caras públicas completas. Las peticiones de rangos y las condicionales
    // deben seguir llegando al origen con sus cabeceras intactas.
    const shared = engineMedia && request.method === 'GET' && !Array.from(headers.keys()).length &&
      /^\/media\/[a-f0-9]{24}\/(?:[frblud]|tiles\/1\/[frblud]0_0)\.jpg$/.test(resource)
      && typeof caches !== 'undefined' && caches.default;
    const key = shared && new Request(new URL(pathname,request.url).href);
    if (shared) {
      const cached = await shared.match(key).catch(()=>null);
      if (cached) {
        const h = new Headers(cached.headers);
        h.set('X-Venecia-Cache','HIT');
        return new Response(cached.body,{status:200,headers:h});
      }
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
    const response = new Response(upstream.body,{status:upstream.status,headers:result});
    if (shared && upstream.status === 200 && /^image\/jpeg/i.test(result.get('content-type')||'')) {
      response.headers.set('X-Venecia-Cache','MISS');
      const store = shared.put(key,response.clone()).catch(()=>{});
      if (typeof ctx !== 'undefined' && ctx?.waitUntil) ctx.waitUntil(store);
    }
    return response;
  }
}
