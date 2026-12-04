/* Bridge the terminal to the HUTCH-1 inference router. */
let active, session;
const api = route => `https://unnameable.media/?um_continuance_api=1&route=${encodeURIComponent(route)}`;
const headers = () => ({'X-Hutch-Request':'1','X-Hutch-Session':session});
const send = (type, detail = {}) => self.postMessage({ type, ...detail });

async function load() {
  send('progress', { progress: { status: 'done' } });
  try {
    const response = await fetch(api('health'), {cache:'no-store',credentials:'omit',headers:headers()});
    const state = await response.json().catch(() => null);
    if (!response.ok || !state) {
      throw new Error(state?.error || 'The HUTCH-1 PHP router is unavailable.');
    }
    if (!state.ready) throw new Error('The router health check has not passed.');
    send('ready', { device: state.device, dtype: state.dtype, contextCards: state.contextCards });
  } catch (error) {
    send('error', { phase: 'load', message: error.message });
  }
}

async function generate({ id, messages, maxTokens, task, kind, fallbackContext, selection }) {
  // A new request supersedes a stale one instead of being silently dropped (which left the
  // terminal stuck on PROCESSING).
  active?.abort();
  const controller = new AbortController();
  active = controller;
  try {
    const response = await fetch(api('generate'), {
      credentials:'omit',
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers() },
      body: JSON.stringify({ messages, maxTokens, task, kind, fallbackContext, selection }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => null);
      throw new Error(detail?.error || `HUTCH-1 returned HTTP ${response.status}.`);
    }
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let tail = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) throw new Error('The inference connection closed before the reply finished.');
      tail += value;
      const lines = tail.split('\n');
      tail = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.type === 'provider') send('provider', { provider: event.provider, model: event.model, id });
        if (event.type === 'references') send('references', { records: event.records, id });
        if (event.type === 'token') send('token', { text: event.text, id });
        if (event.type === 'error') throw new Error(event.message);
        if (event.type === 'done') {
          await reader.cancel();
          if (active === controller) active = null;
          send('done', { id });
          return;
        }
      }
    }
  } catch (error) {
    if (controller.signal.aborted) { if (active === controller || active === null) send('done', { id }); }
    else send('error', { phase: 'generate', message: error.message, id });
  } finally {
    if (active === controller) active = null;
  }
}

self.onmessage = ({ data }) => {
  if (data.type === 'load') { session=data.session; load(); }
  if (data.type === 'generate') generate(data);
  if (data.type === 'interrupt') active?.abort();
};
