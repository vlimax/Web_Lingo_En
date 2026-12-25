importScripts("lib/ort.wasm.min.js", "comum.js", "asr.js");
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL("lib/", self.location.href).href;

let atual = null; // só um modelo fica na memória

async function carregar(m) {
  if (atual?.id === m.id) return atual;
  if (atual) {
    await atual.enc.release();
    await atual.dec.release();
    atual = null;
  }
  const cache = await caches.open(CACHE_PRON);
  const [enc, dec, voc] = await Promise.all(m.arquivos.map(async (a) => {
    const r = await cache.match(m.base + a);
    if (!r) throw new Error("baixe o modelo de pronúncia em ⚙︎.");
    return r;
  }));
  const vocab = [];
  for (const [peca, n] of Object.entries(await voc.json())) vocab[n] = peca;
  const sessao = async (r) => ort.InferenceSession.create(await r.arrayBuffer());
  atual = { id: m.id, enc: await sessao(enc), dec: await sessao(dec), vocab };
  return atual;
}

let fila = Promise.resolve();
onmessage = ({ data: { n, id, audio } }) => {
  fila = fila.then(async () => {
    try {
      const m = acharModelo(id);
      const { enc, dec, vocab } = await carregar(m);
      postMessage({ n, texto: await ASR.transcrever(m, enc, dec, vocab, audio) });
    } catch (e) {
      postMessage({ n, erro: String(e?.message || e) });
    }
  });
};
