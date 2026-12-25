importScripts("lib/ort.wasm.min.js", "lib/piper_phonemize.js", "comum.js", "misaki.js", "motor.js");
let fila = Promise.resolve(); // uma síntese por vez
onmessage = ({ data: { id, texto, voz, vel } }) => {
  fila = fila.then(async () => {
    try {
      postMessage({ id, blob: await sintetizar(texto, voz, vel) });
    } catch (e) {
      postMessage({ id, erro: String(e?.message || e) });
    }
  });
};
