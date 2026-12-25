// Paradee dentro da extensão: texto -> fonemas -> rede neural -> WAV
ort.env.wasm.numThreads = 1;
const LIB = new URL("lib/", self.location.href).href;
ort.env.wasm.wasmPaths = LIB;
async function fonemas(texto, lingua, campo = "phoneme_ids") {
  const ids = [];
  const m = await createPiperPhonemize({
    print: (linha) => { ids.push(...JSON.parse(linha)[campo]); },
    printErr: console.warn,
    locateFile: (f) => LIB + f,
  });
  m.callMain(["-l", lingua, "--input", JSON.stringify([{ text: texto }]), "--espeak_data", "/espeak-ng-data"]);
  return ids;
}

function wav(amostras, taxa) {
  const v = new DataView(new ArrayBuffer(44 + amostras.length * 2));
  const txt = (p, s) => [...s].forEach((ch, i) => v.setUint8(p + i, ch.charCodeAt(0)));
  txt(0, "RIFF"); v.setUint32(4, 36 + amostras.length * 2, true); txt(8, "WAVEfmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, taxa, true); v.setUint32(28, taxa * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  txt(36, "data"); v.setUint32(40, amostras.length * 2, true);
  amostras.forEach((a, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, a)) * 32767, true));
  return new Blob([v], { type: "audio/wav" });
}

let paradee = null, vocab = null;

// Os fonemas vêm do eSpeak NG (lib/piper_phonemize.*, nome do pacote de onde ele veio)
async function sintetizar(texto, voz, vel) {
  if (!paradee) {
    const modelo = await (await caches.open(CACHE)).match(MODELO_VOZ);
    if (!modelo) throw new Error("Baixe o modelo de voz em ⚙︎.");
    paradee = await ort.InferenceSession.create(await modelo.arrayBuffer());
  }
  vocab = vocab || (await (await fetch("lib/kokoro-vocab.json")).json());
  const nome = voz.slice(8), britanica = nome.startsWith("b");
  const lidos = await fonemas(texto, britanica ? "en-gb-x-rp" : "en-us", "phonemes");
  const fon = toMisaki(lidos.join("").normalize("NFD"), britanica);
  const ids = [...fon].map((c) => vocab[c]).filter((x) => x !== undefined).slice(0, 510);
  const saida = await paradee.run({
    input_ids: new ort.Tensor("int64", BigInt64Array.from([0, ...ids, 0], BigInt), [1, ids.length + 2]),
    speed: new ort.Tensor("float32", [vel], [1]),
    voice: new ort.Tensor("int64", BigInt64Array.from([BigInt(VOZES_PARADEE.indexOf(nome))]), [1]),
  });
  return wav(saida[paradee.outputNames[0]].data, 24000);
}
