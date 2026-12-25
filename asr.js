// Whisper com o ONNX Runtime que já vem na extensão: som (16 kHz) -> texto
var ASR = (() => {
  const TRECHO = 30 * 16000; // o modelo ouve até 30 s por vez

  // ---- Espectrograma (80 faixas mel, sempre 3000 quadros) ----
  let filtros = null;
  function criarFiltros() {
    const paraMel = (f) => (f < 1000 ? (3 * f) / 200 : 15 + Math.log(f / 1000) / (Math.log(6.4) / 27));
    const paraHz = (m) => (m < 15 ? (200 * m) / 3 : 1000 * Math.exp((Math.log(6.4) / 27) * (m - 15)));
    const pontos = Array.from({ length: 82 }, (_, i) => paraHz((paraMel(8000) * i) / 81));
    return Array.from({ length: 80 }, (_, m) => {
      const [a, b, c] = pontos.slice(m, m + 3);
      return Float32Array.from({ length: 201 }, (_, k) =>
        Math.max(0, Math.min((k * 40 - a) / (b - a), (c - k * 40) / (c - b))) * (2 / (c - a)));
    });
  }
  function espectrograma(audio) {
    filtros = filtros || criarFiltros();
    const cos = Float64Array.from({ length: 400 }, (_, i) => Math.cos((2 * Math.PI * i) / 400));
    const sin = Float64Array.from({ length: 400 }, (_, i) => Math.sin((2 * Math.PI * i) / 400));
    const janela = Float64Array.from(cos, (c) => 0.5 - 0.5 * c);
    const som = new Float32Array(TRECHO + 400);
    som.set(audio.subarray(0, TRECHO), 200);
    for (let i = 1; i <= 200; i++) som[200 - i] = som[200 + i] || 0; // reflexo no começo
    const mel = new Float32Array(80 * 3000).fill(-10); // -10 = log10 do silêncio
    const comSom = Math.min(3000, Math.ceil((Math.min(audio.length, TRECHO) + 200) / 160));
    const q = new Float64Array(400), potencia = new Float64Array(201);
    let maior = -10;
    for (let t = 0; t < comSom; t++) {
      for (let n = 0; n < 400; n++) q[n] = som[t * 160 + n] * janela[n];
      for (let k = 0; k <= 200; k++) {
        let re = 0, im = 0;
        for (let n = 0; n < 400; n++) {
          const a = (k * n) % 400;
          re += q[n] * cos[a];
          im -= q[n] * sin[a];
        }
        potencia[k] = re * re + im * im;
      }
      filtros.forEach((f, m) => {
        let soma = 0;
        for (let k = 0; k <= 200; k++) soma += f[k] * potencia[k];
        const v = Math.log10(Math.max(soma, 1e-10));
        mel[m * 3000 + t] = v;
        if (v > maior) maior = v;
      });
    }
    return mel.map((v) => (Math.max(v, maior - 8) + 4) / 4);
  }

  // ---- Decodificação: uma peça de texto por vez, reaproveitando o cache ----
  async function gerar(dec, ouvido, m, maximo) {
    let cache = {};
    for (let i = 0; i < m.camadas; i++)
      for (const lado of ["decoder", "encoder"])
        for (const tipo of ["key", "value"])
          cache[`${i}.${lado}.${tipo}`] = new ort.Tensor("float32", new Float32Array(0), [1, m.cabecas, 0, m.dim]);
    let entrada = m.inicio;
    const ids = [];
    for (let n = 0; n < maximo; n++) {
      const feeds = {
        input_ids: new ort.Tensor("int64", BigInt64Array.from(entrada, BigInt), [1, entrada.length]),
        encoder_hidden_states: ouvido,
        use_cache_branch: new ort.Tensor("bool", [n > 0], [1]),
      };
      for (const k in cache) feeds["past_key_values." + k] = cache[k];
      const saida = await dec.run(feeds);
      const { data, dims } = saida.logits;
      const ultima = data.subarray((dims[1] - 1) * dims[2]);
      let melhor = 0;
      // o que vem depois do fim são marcas especiais, não texto
      for (let i = 1; i < m.fim; i++) if (ultima[i] > ultima[melhor]) melhor = i;
      if (ultima[m.fim] >= ultima[melhor]) break;
      ids.push(melhor);
      entrada = [melhor];
      // o cache do áudio só é calculado na primeira volta
      for (const k in cache) if (n === 0 || k.includes(".decoder.")) cache[k] = saida["present." + k];
    }
    return ids;
  }

  // ---- Peças de texto -> texto ----
  // O vocabulário guarda bytes (como o do GPT-2): monta os bytes e só então lê como UTF-8
  function paraTexto(vocab, ids) {
    const mapa = new Map();
    let extra = 0;
    for (let b = 0; b < 256; b++) {
      const visivel = (b >= 33 && b <= 126) || (b >= 161 && b <= 172) || b >= 174;
      mapa.set(String.fromCharCode(visivel ? b : 256 + extra++), b);
    }
    const bytes = ids.flatMap((id) => Array.from(vocab[id] ?? "", (c) => mapa.get(c) ?? 32));
    return new TextDecoder().decode(new Uint8Array(bytes)).trim();
  }

  async function transcrever(m, enc, dec, vocab, audio) {
    const textos = [];
    for (let i = 0; i < audio.length; i += TRECHO) {
      const trecho = audio.subarray(i, i + TRECHO);
      if (trecho.length < 1600) break; // menos de 0,1 s
      const entrada = { input_features: new ort.Tensor("float32", espectrograma(trecho), [1, 80, 3000]) };
      const saida = await enc.run(entrada);
      // limite proporcional à duração, para o modelo não ficar repetindo sem parar
      const maximo = Math.min(220, Math.ceil((trecho.length / 16000) * 6.5) + 6);
      textos.push(paraTexto(vocab, await gerar(dec, saida.last_hidden_state, m, maximo)));
    }
    return textos.join(" ").trim();
  }

  return { transcrever };
})();
