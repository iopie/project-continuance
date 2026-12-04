const hutchSession = (() => {
  const make = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), n=>n.toString(16).padStart(2,'0')).join('');
  try { let id=sessionStorage.getItem('hutch-session-v2'); if(!/^[0-9a-f]{64}$/.test(id||'')){id=make();sessionStorage.setItem('hutch-session-v2',id);} return id; } catch {return make();}
})();
const hutchHeaders = {'Content-Type':'application/json','X-Hutch-Request':'1','X-Hutch-Session':hutchSession};
const hutchApi = route => new URL('https://unnameable.media/?um_continuance_api=1&route='+encodeURIComponent(route));
const hutchFetch = (url, options={}) => fetch(url, {...options,credentials:'omit',headers:{'X-Hutch-Request':'1','X-Hutch-Session':hutchSession,...options.headers}});
