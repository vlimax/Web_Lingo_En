// Só injeta o painel quando você clica no ícone: nada roda em segundo plano nas páginas.
browser.action.onClicked.addListener((tab) => {
  browser.scripting
    .executeScript({ target: { tabId: tab.id }, files: ["comum.js", "leitor.js"] })
    .catch((e) => console.warn("Não dá para usar o leitor nesta página:", e.message));
});

// Botão direito sobre o texto selecionado: o próprio Firefox entrega o texto,
// mesmo quando a página o esconde em iframes ou shadow DOM.
// O Firefox para Android não tem menu de botão direito para extensões
if (browser.menus) {
browser.runtime.onInstalled.addListener(() => {
  browser.menus.create({ id: "ler", title: "Praticar idioma", contexts: ["selection"] });
});

browser.menus.onClicked.addListener(async (info, tab) => {
  const target = { tabId: tab.id };
  try {
    const [r] = await browser.scripting.executeScript({ target, func: () => !!window.__leitor });
    if (!r.result) await browser.scripting.executeScript({ target, files: ["comum.js", "leitor.js"] });
    await browser.scripting.executeScript({
      target, args: [info.selectionText], func: (texto) => window.__leitor.preparar(texto),
    });
  } catch (e) {
    console.warn("Leitura Guiada:", e.message);
  }
});
}

// Áudio: toca aqui, fora da página, para o site não bloquear.
let audio = null, pedido = 0, soltar = null;
// A síntese roda num worker: assim ela não trava o áudio que está tocando.
// Só um pedido por vez vai para o worker; os que ainda esperam podem ser trocados.
const prontos = new Map(); // chave -> pedido (na fila, gerando ou pronto)
let fila = [];             // chaves que ainda não foram para o worker
let worker = null, gerando = null;

function criarWorker() {
  worker = new Worker("tts-worker.js");
  worker.onmessage = ({ data }) => {
    const p = prontos.get(data.id);
    gerando = null;
    if (p) {
      if (data.erro) {
        prontos.delete(data.id);
        p.erro(new Error(data.erro));
      } else {
        p.feito = true;
        p.ok(data.blob);
      }
    }
    bombear();
  };
  worker.onerror = (e) => zerar(e.message || "o motor de voz parou");
}

function bombear() {
  if (gerando || !fila.length) return;
  if (!worker) criarWorker();
  gerando = fila.shift();
  worker.postMessage({ id: gerando, ...prontos.get(gerando).dados });
}

// Recebe os trechos na ordem de prioridade. O que estava na fila e não está aqui é descartado.
function planejar(itens, voz, vel) {
  const novos = itens.map((texto) => {
    const dados = { texto, voz, vel };
    return [JSON.stringify(dados), dados];
  });
  const querer = new Set(novos.map(([chave]) => chave));
  for (const chave of fila) {
    if (querer.has(chave)) continue;
    prontos.get(chave).erro(new Error("descartado"));
    prontos.delete(chave);
  }
  for (const [chave, dados] of novos) {
    if (prontos.has(chave)) continue;
    const p = { dados, feito: false };
    p.audio = new Promise((ok, erro) => Object.assign(p, { ok, erro }));
    p.audio.catch(() => {});
    prontos.set(chave, p);
  }
  fila = [...querer].filter((chave) => !prontos.get(chave).feito && chave !== gerando);
  const pedidos = novos.map(([chave]) => prontos.get(chave));
  // guarda no máximo 16 áudios, apagando primeiro os mais antigos que não serão usados agora
  for (const [chave, p] of prontos) {
    if (prontos.size <= 16) break;
    if (p.feito && !querer.has(chave)) prontos.delete(chave);
  }
  bombear();
  return pedidos;
}

// Esquece o modelo de voz e os áudios
function zerar(motivo = "zerado") {
  if (worker) worker.terminate();
  worker = gerando = null;
  fila = [];
  prontos.forEach((p) => p.erro(new Error(motivo)));
  prontos.clear();
}

function calar() {
  pedido++;
  if (audio) audio.pause();
  if (soltar) soltar();
  audio = soltar = null;
}

const avisar = (sender, msg) => browser.tabs.sendMessage(sender.tab.id, msg, { frameId: 0 }).catch(() => {});

browser.runtime.onMessage.addListener(async (msg, sender) => {
  if (msg.tipo === "ehAndroid") return (await browser.runtime.getPlatformInfo()).os === "android";
  if (msg.tipo === "abrir") {
    // abre o painel; se já estiver aberto, fecha
    return browser.scripting.executeScript({ target: { tabId: sender.tab.id }, files: ["comum.js", "leitor.js"] });
  }
  if (msg.tipo === "vigiar" || msg.tipo === "selecao") {
    // injeta também nos quadros que o site criou depois
    await browser.scripting.executeScript({ target: { tabId: sender.tab.id, allFrames: true }, files: ["vigia.js"] });
  }
  if (msg.tipo === "vigiar") return true;
  if (msg.tipo === "nova") {
    return browser.tabs.sendMessage(sender.tab.id, msg, { frameId: 0 }).catch(() => {});
  }
  if (msg.tipo === "selecao") {
    const res = await browser.scripting.executeScript({
      target: { tabId: sender.tab.id, allFrames: true }, func: () => window.__lerSelecao(),
    });
    return res.map((r) => r.result || "").sort((a, b) => b.length - a.length)[0] || "";
  }
  if (msg.tipo === "ping") return true; // mantém a extensão acordada

  // Modelos (baixados e removidos pelo próprio painel)
  if (msg.tipo === "estado") {
    const c = await caches.open(CACHE);
    return {
      voz: !!(await c.match(MODELO_VOZ)), progresso, erro: erroDownload,
      pronuncia: await estadoPronuncia(),
    };
  }
  if (msg.tipo === "baixarVoz") { baixar(); return true; }
  if (msg.tipo === "removerVoz") {
    calar(); zerar("modelo removido");
    return (await caches.open(CACHE)).delete(MODELO_VOZ);
  }
  if (msg.tipo === "prepararPron") { baixarPronuncia(msg.modelo).catch((e) => { erroDownload = e.message; }); return true; }
  if (msg.tipo === "removerPron") return removerPronuncia(msg.modelo);
  if (msg.tipo === "avaliar") return avaliar(msg.audio, msg.modelo);

  if (msg.tipo === "amostra") {
    calar();
    const meu = pedido;
    const a = (audio = new Audio(amostraDe(msg.voz)));
    await a.play();
    setTimeout(() => { if (meu === pedido) a.pause(); }, 5000);
    return true;
  }
  calar();
  if (msg.tipo !== "falar") return;
  const meu = pedido;
  // a frase atual e a seguinte, que vai sendo preparada enquanto esta toca
  const [pedido1] = planejar([msg.texto, ...msg.depois], msg.voz, msg.vel);
  if (!pedido1.feito) avisar(sender, { tipo: "gerando", n: msg.n });
  let blob;
  try {
    blob = await pedido1.audio;
  } catch (e) {
    if (meu !== pedido) return;
    throw e;
  }
  if (meu !== pedido) return;
  const url = URL.createObjectURL(blob);
  audio = new Audio(url);
  audio.onplaying = () => {
    if (meu === pedido) avisar(sender, { tipo: "tocou", n: msg.n }); // o painel apaga o "gerando"
  };
  try {
    await new Promise((ok, erro) => {
      soltar = ok;
      audio.onended = ok;
      audio.onerror = erro;
      audio.play().catch(erro);
    });
  } finally {
    URL.revokeObjectURL(url);
  }
});

// Download do modelo de voz
let progresso = null, erroDownload = "";

async function baixar() {
  if (progresso !== null) return;
  progresso = 0;
  erroDownload = "";
  try {
    const r = await fetch(MODELO_VOZ);
    if (!r.ok) throw new Error("o download falhou (" + r.status + ")");
    const total = Number(r.headers.get("content-length"));
    const partes = [];
    let lido = 0;
    for await (const parte of r.body) {
      partes.push(parte);
      lido += parte.length;
      if (total) progresso = Math.min(100, Math.round((100 * lido) / total));
    }
    await (await caches.open(CACHE)).put(MODELO_VOZ, new Response(new Blob(partes)));
  } catch (e) {
    erroDownload = e.message;
  }
  progresso = null;
}

// Apaga modelos de versões antigas (Piper, Kokoro, Paradee 1.0) para liberar espaço
caches.open(CACHE).then(async (c) => {
  for (const r of await c.keys()) if (r.url !== MODELO_VOZ) await c.delete(r);
});

// Pronúncia: o painel grava o áudio e o modelo escolhido reconhece num worker.
// Os arquivos dos modelos ficam num cache próprio.
const baixando = new Map(); // id do modelo -> { pct, promessa }

async function temPronuncia(m) {
  const c = await caches.open(CACHE_PRON);
  return (await Promise.all(m.arquivos.map((a) => c.match(m.base + a)))).every(Boolean);
}

function baixarPronuncia(id) {
  const m = acharModelo(id);
  if (baixando.has(m.id)) return baixando.get(m.id).promessa;
  const estado = { pct: 0 };
  baixando.set(m.id, estado);
  erroDownload = "";
  estado.promessa = (async () => {
    const c = await caches.open(CACHE_PRON);
    let lido = 0;
    for (const a of m.arquivos) {
      const guardado = await c.match(m.base + a);
      if (guardado) { lido += (await guardado.blob()).size; continue; }
      const r = await fetch(m.base + a);
      if (!r.ok) throw new Error("o download falhou (" + r.status + ")");
      const partes = [];
      for await (const parte of r.body) {
        partes.push(parte);
        lido += parte.length;
        estado.pct = Math.min(99, Math.round(lido / (m.mb * 1e4))); // tamanho aproximado
      }
      await c.put(m.base + a, new Response(new Blob(partes)));
    }
  })().finally(() => baixando.delete(m.id));
  return estado.promessa;
}

async function estadoPronuncia() {
  const tudo = {};
  for (const m of MODELOS_PRON) {
    const b = baixando.get(m.id);
    tudo[m.id] = { tem: !b && (await temPronuncia(m)), baixando: !!b, pct: b?.pct };
  }
  return tudo;
}

let asr = null, numeroAsr = 0;
const esperando = new Map();

function pararAsr(motivo) {
  if (asr) asr.terminate();
  asr = null;
  esperando.forEach((p) => p.erro(new Error(motivo)));
  esperando.clear();
}

function reconhecer(id, audio) {
  if (!asr) {
    asr = new Worker("asr-worker.js");
    asr.onmessage = ({ data }) => {
      const p = esperando.get(data.n);
      esperando.delete(data.n);
      if (data.erro) p?.erro(new Error(data.erro));
      else p?.ok(data.texto);
    };
    asr.onerror = (e) => pararAsr(e.message || "o reconhecedor parou");
  }
  return new Promise((ok, erro) => {
    const n = ++numeroAsr;
    esperando.set(n, { ok, erro });
    asr.postMessage({ n, id, audio }, [audio.buffer]);
  });
}

// Devolve as palavras ouvidas
async function avaliar(blob, id) {
  const audioLido = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await blob.arrayBuffer());
  await baixarPronuncia(id);
  const texto = await reconhecer(id, audioLido.getChannelData(0).slice());
  return texto.split(/\s+/).filter((p) => /[a-z0-9]/i.test(p));
}

async function removerPronuncia(id) {
  const m = acharModelo(id);
  pararAsr("modelo removido");
  const c = await caches.open(CACHE_PRON);
  await Promise.all(m.arquivos.map((a) => c.delete(m.base + a)));
  return true;
}

// Apaga o que sobrou dos modelos de pronúncia de versões anteriores (Vosk e Moonshine)
indexedDB.deleteDatabase("/vosk");
browser.storage.local.remove("temPronuncia");
caches.open(CACHE_PRON).then(async (c) => {
  for (const r of await c.keys()) if (!MODELOS_PRON.some((m) => r.url.startsWith(m.base))) await c.delete(r);
});
