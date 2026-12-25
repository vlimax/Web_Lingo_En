(() => {
  // Segundo clique no ícone fecha o painel
  if (window.__leitor) { window.__leitor.fechar(); return; }

  let selecionado = "";   // último texto selecionado na página
  let frases = [];
  let atual = 0;
  let sessao = 0;         // invalida eventos de falas canceladas

  const movel = window.matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 700;
  const host = document.createElement("div");
  host.style.cssText = "all:initial;position:fixed;z-index:2147483647;user-select:none";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `
    <style>
      .p{box-sizing:border-box;display:flex;flex-direction:column;background:#000;color:#fff;font:14px/1.4 system-ui,sans-serif;
         width:440px;height:260px;min-width:320px;min-height:170px;max-width:calc(100vw - 8px);max-height:calc(100vh - 8px);
         resize:both;overflow:hidden;border:1px solid #333;border-radius:16px;padding:0 14px 8px;box-shadow:0 8px 30px #0008}
      #alca{cursor:move;touch-action:none;text-align:center;color:#666;padding:4px 0;letter-spacing:3px}
      #corpo{flex:1;min-height:0;overflow:auto}
      #dica{text-align:center;color:#aaa;margin:8px 0}
      .frase{font:18px/1.6 system-ui,sans-serif;margin:0}
      #ouvido{margin:8px 0 0;padding:6px 8px;border-radius:8px;background:#252936}
      #ouvido:empty{display:none}
      .frase span{border-radius:4px;padding:0 2px}
      .frase .bom{background:#a8e6a1;color:#000}.frase .ok{background:#ffe680;color:#000}
      .frase .ruim{background:#ffb0a8;color:#000;text-decoration:underline wavy}
      small{display:block;text-align:center;color:#aaa;margin:4px 0}
      small:empty,.p:not(.tem) .frase,.p.tem #dica,#ajustes,.ajustando #leitura{display:none}
      .ajustando #ajustes{display:block}
      #barra{display:flex;justify-content:space-between;align-items:center}
      button,select{font:inherit;color:#fff;background:#252936;border:0;border-radius:8px;padding:7px 10px;cursor:pointer}
      button{transition:transform .1s,background .2s}button:active{transform:scale(.92)}
      #barra button{width:52px;height:44px;padding:0;background:none;font-size:24px}
      #barra button:hover:enabled{background:#252936}
      #barra #mplay{width:64px;font-size:30px;color:#d9f071}
      #barra button:disabled{opacity:.4;cursor:default}
      #barra #mmic.gravando{background:#d33}
      label{display:block;margin-top:10px}
      select,input[type=range]{width:100%;box-sizing:border-box}
      .modelo{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:10px}
      .movel{width:100%;height:auto;min-width:0;min-height:0;max-width:none;max-height:70vh;resize:none;border:0;
        border-radius:16px 16px 0 0;box-shadow:none;padding:10px 12px calc(8px + env(safe-area-inset-bottom))}
      .movel #alca{display:none}
      .movel #corpo{flex:0 1 auto;max-height:28vh}
      .movel.ajustando #corpo{max-height:45vh}
      .movel button,.movel select{min-height:44px}
      .movel:not(.iniciado) #mant,.movel:not(.iniciado) #mprox{display:none}
      .tocando #meng,.tocando #mmic{visibility:hidden}
    </style>
    <div class="p">
      <div id="alca" title="Arraste para mover">• • •</div>
      <div id="corpo">
        <div id="leitura">
          <p id="dica">Selecione um texto em inglês</p>
          <p class="frase" id="frase" lang="en"></p>
          <p id="ouvido" lang="en"></p>
          <small id="cont"></small>
          <small id="aviso" role="status"></small>
        </div>
        <div id="ajustes">
          <label>Voz <select id="voz"></select></label>
          <div class="modelo"><span id="st-voz">Modelo de voz (8,5 MB)</span>
            <span><button id="amostra">▶ Amostra</button> <button id="m-voz">Baixar</button></span></div>
          <label>Pronúncia <select id="pron"></select></label>
          <div class="modelo"><span id="st-pron">Modelo de pronúncia</span><button id="m-pron">Baixar</button></div>
          <small id="erro"></small>
          <label>Velocidade: <span id="vtxt">1.0</span>x
            <input id="vel" type="range" min="0.5" max="1.5" step="0.1" value="1">
          </label>
          <label><input id="passo" type="checkbox"> Parar após cada frase</label>
        </div>
      </div>
      <div id="barra">
        <button id="meng" aria-label="Ajustes" title="Ajustes">⚙︎</button>
        <button id="mant" aria-label="Frase anterior" title="Frase anterior">⏮︎</button>
        <button id="mplay" aria-label="Ouvir" title="Ouvir">▶︎</button>
        <button id="mprox" aria-label="Próxima frase" title="Próxima frase">⏭︎</button>
        <button id="mmic" aria-label="Praticar pronúncia" title="Praticar pronúncia">🎤</button>
        <button id="mx" aria-label="Fechar" title="Fechar">✕</button>
      </div>
    </div>`;
  document.documentElement.appendChild(host);
  const $ = (id) => root.getElementById(id);
  const painel = root.querySelector(".p");
  const pedir = (msg) => browser.runtime.sendMessage(msg);

  // Clicar nos botões não pode apagar nem substituir a seleção da página
  root.addEventListener("mousedown", (e) => { if (e.target.closest("button,#alca")) e.preventDefault(); });

  // Celular: barra presa embaixo, acompanhando a área visível mesmo com zoom
  function ajustar() {
    const v = window.visualViewport;
    if (!movel || !v) return;
    const fundo = document.documentElement.clientHeight - v.offsetTop - v.height;
    Object.assign(host.style, {
      left: `${v.offsetLeft}px`, bottom: `${Math.max(0, fundo)}px`,
      width: `${v.width * v.scale}px`, transform: `scale(${1 / v.scale})`, transformOrigin: "bottom left",
    });
  }
  // Computador: o painel pode ser arrastado pela alça e redimensionado pelo canto
  let pos = null;
  function colocar(x, y) {
    pos = {
      x: Math.max(0, Math.min(x, window.innerWidth - painel.offsetWidth)),
      y: Math.max(0, Math.min(y, window.innerHeight - painel.offsetHeight)),
    };
    Object.assign(host.style, { left: pos.x + "px", top: pos.y + "px" });
  }
  const guardarLugar = () => {
    if (!movel && pos) browser.storage.local.set({ lugar: { ...pos, w: painel.offsetWidth, h: painel.offsetHeight } });
  };
  const naJanela = () => { if (!movel && pos) colocar(pos.x, pos.y); };
  let arrasto = null;
  $("alca").onpointerdown = (e) => {
    arrasto = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
    $("alca").setPointerCapture(e.pointerId);
  };
  $("alca").onpointermove = (e) => { if (arrasto) colocar(e.clientX - arrasto.dx, e.clientY - arrasto.dy); };
  $("alca").onpointerup = $("alca").onpointercancel = () => { arrasto = null; guardarLugar(); };
  painel.addEventListener("mouseup", () => { naJanela(); guardarLugar(); }); // fim do redimensionamento
  window.addEventListener("resize", naJanela);
  if (movel) {
    painel.classList.add("movel");
    window.visualViewport?.addEventListener("resize", ajustar);
    window.visualViewport?.addEventListener("scroll", ajustar);
    ajustar();
  } else {
    colocar(window.innerWidth - 456, window.innerHeight - 276);
  }

  let iniciado = false, falando = false, gravacao = null, avaliando = false;
  function pintarBarra(tocando) {
    painel.classList.toggle("tem", frases.length > 0);
    painel.classList.toggle("tocando", tocando);
    painel.classList.toggle("iniciado", iniciado);
    $("mplay").textContent = tocando ? "❚❚" : "▶︎";
    $("mplay").setAttribute("aria-label", tocando ? "Pausar" : "Ouvir");
    $("mmic").textContent = gravacao ? "⏹︎" : "🎤";
    $("mmic").classList.toggle("gravando", !!gravacao);
    $("mplay").disabled = $("mant").disabled = $("mprox").disabled = !!gravacao || avaliando;
    $("mmic").disabled = avaliando;
  }
  const aviso = (t) => { $("aviso").textContent = t; };

  async function atualizarSelecao() {
    const t = await pedir({ tipo: "selecao" }).catch(() => "");
    if (!selecionado && t && t.length > 1) selecionado = t;
  }

  // Vozes e modelos
  $("voz").replaceChildren(...VOZES.map(([id, nome]) => new Option(nome, id)));
  $("pron").replaceChildren(...MODELOS_PRON.map((m) => new Option(m.nome, m.id)));
  let temVoz = false, temPron = false, consulta = null;
  async function estado() {
    const e = await pedir({ tipo: "estado" });
    temVoz = e.voz;
    const m = acharModelo($("pron").value), p = e.pronuncia[m.id];
    temPron = p.tem;
    const baixandoVoz = e.progresso !== null;
    $("st-voz").textContent = `Modelo de voz (8,5 MB)${temVoz ? " ✓" : ""}`;
    $("m-voz").textContent = baixandoVoz ? e.progresso + "%" : temVoz ? "Remover" : "Baixar";
    $("m-voz").disabled = baixandoVoz;
    $("st-pron").textContent = `Modelo de pronúncia: ${m.nome} (${m.mb} MB)${temPron ? " ✓" : ""}`;
    $("m-pron").textContent = p.baixando ? (p.pct === undefined ? "Baixando…" : p.pct + "%") : temPron ? "Remover" : "Baixar";
    $("m-pron").disabled = p.baixando;
    $("erro").textContent = e.erro;
    clearTimeout(consulta);
    if (baixandoVoz || Object.values(e.pronuncia).some((x) => x.baixando)) consulta = setTimeout(estado, 700);
  }
  $("m-voz").onclick = async () => {
    parar();
    await pedir({ tipo: temVoz ? "removerVoz" : "baixarVoz" });
    await estado();
  };
  $("m-pron").onclick = async () => {
    await pedir({ tipo: temPron ? "removerPron" : "prepararPron", modelo: $("pron").value });
    await estado();
  };
  $("amostra").onclick = () => {
    parar();
    pedir({ tipo: "amostra", voz: $("voz").value }).catch(() => { $("erro").textContent = "Não consegui tocar a amostra. Verifique a internet."; });
  };
  function abrirAjustes(motivo) {
    painel.classList.add("ajustando");
    estado().then(() => { if (motivo) $("erro").textContent = motivo; });
  }
  $("meng").onclick = () => {
    if (!painel.classList.toggle("ajustando")) return;
    estado();
  };

  function dividir(texto) {
    const seg = new Intl.Segmenter("en", { granularity: "sentence" });
    return texto.split(/\n+/)
      .flatMap((linha) => Array.from(seg.segment(linha), (s) => s.segment.trim()))
      .filter(Boolean);
  }

  const pedidoDeVoz = () => ({ voz: $("voz").value, vel: Number($("vel").value) });

  let numero = 0;
  const mostrarContagem = (gerando) => {
    $("cont").textContent = frases.length ? `Frase ${atual + 1} de ${frases.length}${gerando ? " · gerando…" : ""}` : "";
  };
  function mostrar() {
    $("frase").replaceChildren(...frases[atual].split(/\s+/).flatMap((p) =>
      [Object.assign(document.createElement("span"), { textContent: p }), " "]));
    mostrarContagem();
    aviso("");
    $("ouvido").textContent = "";
  }

  // Sem isso o Firefox pode suspender a extensão no meio de uma frase longa
  const acordado = setInterval(() => {
    if (falando || gravacao || avaliando) pedir({ tipo: "ping" });
  }, 10000);

  function parar() {
    sessao++;
    falando = false;
    mostrarContagem();
    pintarBarra(false);
    pedir({ tipo: "parar" });
  }

  async function falar(i) {
    if (!frases.length) return;
    const minha = ++sessao;
    await estado();
    if (minha !== sessao) return; // pausaram ou trocaram o texto enquanto esperava
    if (!temVoz) {
      falando = false;
      pintarBarra(false);
      return abrirAjustes("Baixe o modelo de voz para ouvir.");
    }
    atual = Math.max(0, Math.min(i, frases.length - 1));
    mostrar();
    falando = true;
    iniciado = true;
    painel.classList.remove("ajustando");
    pintarBarra(true);
    // um novo pedido de fala já interrompe o anterior
    pedir({
      tipo: "falar", n: ++numero, ...pedidoDeVoz(),
      texto: frases[atual],
      depois: frases.slice(atual + 1, atual + 2),
    })
      .then(() => {
        if (minha !== sessao) return;
        // passando para a próxima frase, a barra continua no modo "tocando" (sem piscar os botões)
        if (!$("passo").checked && atual < frases.length - 1) return falar(atual + 1);
        falando = false;
        pintarBarra(false);
      })
      .catch((e) => {
        if (minha !== sessao) return;
        falando = false;
        pintarBarra(false);
        mostrarContagem();
        aviso("Erro: " + e.message);
      });
  }

  async function temTexto() {
    if (frases.length) return true;
    await atualizarSelecao();
    if (selecionado) preparar(selecionado);
    return frases.length > 0;
  }

  // Pronúncia: o microfone é pedido aqui, na página, para o navegador mostrar o pedido de permissão
  async function gravar() {
    if (!frases.length) { if (await temTexto()) aviso("Toque no microfone para falar."); return; }
    if (!navigator.mediaDevices?.getUserMedia) return aviso("Este site não permite usar o microfone (precisa ser https).");
    parar();
    painel.classList.remove("ajustando");
    let fluxo;
    try {
      fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      return aviso(e.name === "NotAllowedError"
        ? "Microfone bloqueado, permita para esse site!"
        : "Não consegui abrir o microfone: " + e.message);
    }
    const modelo = $("pron").value;
    pedir({ tipo: "prepararPron", modelo });
    const partes = [];
    const rec = new MediaRecorder(fluxo);
    rec.ondataavailable = (e) => partes.push(e.data);
    rec.start();
    mostrar();
    aviso("Ouvindo. Leia a frase e toque em ⏹︎.");
    gravacao = { fluxo, rec, partes, modelo, limite: setTimeout(terminar, 60000) };
    pintarBarra(false);
  }

  function soltarMicrofone() {
    const g = gravacao;
    if (!g) return null;
    gravacao = null;
    clearTimeout(g.limite);
    g.fluxo.getTracks().forEach((t) => t.stop());
    return g;
  }

  async function terminar() {
    const g = gravacao;
    if (!g) return;
    const fim = new Promise((ok) => { g.rec.onstop = ok; });
    g.rec.stop();
    avaliando = true;
    soltarMicrofone();
    pintarBarra(false);
    const { pronuncia } = await pedir({ tipo: "estado" });
    const m = acharModelo(g.modelo);
    aviso(pronuncia[m.id].tem ? "Avaliando…" : `Avaliando… (na primeira vez baixa ${m.mb} MB)`);
    await fim;
    try {
      const ouvidas = await pedir({ tipo: "avaliar", modelo: g.modelo, audio: new Blob(g.partes, { type: g.rec.mimeType }) });
      pintarPalavras(ouvidas);
      // o texto exatamente como o reconhecedor entendeu o áudio
      $("ouvido").textContent = ouvidas.length ? `O modelo ouviu: “${ouvidas.join(" ")}”` : "O modelo não entendeu nenhuma fala.";
      aviso("Verde: reconhecida. Amarelo: com dúvida. Vermelho: não identificada.");
    } catch (e) {
      aviso("Não consegui avaliar: " + e.message);
    }
    avaliando = false;
    pintarBarra(false);
    estado();
  }

  const NUM = ["zero","one","two","three","four","five","six","seven","eight","nine","ten"];
  const limpar = (p) => { const t = p.toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9']/g, ""); return NUM[t] && /^\d+$/.test(t) ? NUM[t] : t; };
  function parecidas(a, b) { // distância de edição
    let l = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const n = [i];
      for (let j = 1; j <= b.length; j++)
        n[j] = Math.min(n[j - 1] + 1, l[j] + 1, l[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      l = n;
    }
    return 1 - l[b.length] / Math.max(a.length, b.length) >= 0.6;
  }

  // Alinha o texto esperado com o que foi ouvido
  function alinhar(esperado, dito) {
    const custo = (a, b) => (a === b ? 0 : parecidas(a, b) ? 0.5 : 1.2);
    const d = esperado.map(() => []);
    d.push([]);
    for (let i = 0; i <= esperado.length; i++)
      for (let j = 0; j <= dito.length; j++)
        d[i][j] = !i || !j ? i + j : Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + custo(esperado[i-1], dito[j-1]));
    const par = [];
    for (let i = esperado.length, j = dito.length; i && j; ) {
      if (d[i][j] === d[i-1][j-1] + custo(esperado[i-1], dito[j-1])) {
        if (custo(esperado[i-1], dito[j-1]) < 1) par[i-1] = dito[j-1];
        i--; j--;
      } else if (d[i][j] === d[i-1][j] + 1) i--;
      else j--;
    }
    return par;
  }

  function pintarPalavras(ouvidas) {
    const spans = [...$("frase").children];
    const esperado = spans.map((s) => limpar(s.textContent));
    const par = alinhar(esperado, ouvidas.map(limpar).filter(Boolean));
    spans.forEach((s, i) => {
      if (esperado[i]) s.className = !par[i] ? "ruim" : par[i] === esperado[i] ? "bom" : "ok";
    });
  }

  const salvar = () => browser.storage.local.set({ voz: $("voz").value, vel: $("vel").value, pron: $("pron").value });
  $("vel").oninput = () => { $("vtxt").textContent = Number($("vel").value).toFixed(1); };
  $("vel").onchange = $("voz").onchange = () => { salvar(); if (falando) falar(atual); };

  $("pron").onchange = () => { salvar(); estado(); };

  (async () => {
    const c = await browser.storage.local.get(["voz", "vel", "pron", "lugar"]);
    browser.storage.local.remove("testes"); // opções que não existem mais
    if (VOZES.some(([id]) => id === c.voz)) $("voz").value = c.voz;
    if (MODELOS_PRON.some((m) => m.id === c.pron)) $("pron").value = c.pron;
    if (c.vel) { $("vel").value = c.vel; $("vel").oninput(); }
    if (!movel && c.lugar) {
      Object.assign(painel.style, { width: c.lugar.w + "px", height: c.lugar.h + "px" });
      colocar(c.lugar.x, c.lugar.y);
    }
    await estado();
    if (!frases.length) {
      await atualizarSelecao(); // texto que já estava selecionado quando o painel abriu
      if (selecionado && !frases.length) preparar(selecionado);
    }
  })();

  function fechar() {
    parar();
    soltarMicrofone();
    clearTimeout(consulta);
    window.removeEventListener("resize", naJanela);
    window.visualViewport?.removeEventListener("resize", ajustar);
    window.visualViewport?.removeEventListener("scroll", ajustar);
    clearInterval(acordado);
    clearInterval(vigilia);
    browser.runtime.onMessage.removeListener(receber);
    host.remove();
    delete window.__leitor;
  }
  $("mx").onclick = fechar;
  $("mplay").onclick = async () => {
    if (falando) return parar();
    if (await temTexto()) falar(atual);
    else aviso("Selecione um texto em inglês primeiro.");
  };
  $("mant").onclick = () => falar(atual - 1);
  $("mprox").onclick = () => falar(atual + 1);
  $("mmic").onclick = () => (gravacao ? terminar() : gravar());
  window.addEventListener("pagehide", () => { parar(); soltarMicrofone(); });
  function preparar(texto) {
    if (gravacao || avaliando) return;
    parar();
    iniciado = false;
    selecionado = texto.trim();
    frases = dividir(selecionado);
    atual = 0;
    pintarBarra(false);
    if (!frases.length) return;
    mostrar();
  }
  // Nova seleção em qualquer quadro: atualiza o visor na hora
  function receber(msg) {
    if (msg.tipo === "nova") preparar(msg.texto);
    if (msg.tipo === "tocou" && msg.n === numero) mostrarContagem();
    if (msg.tipo === "gerando" && msg.n === numero) mostrarContagem(true);
  }
  browser.runtime.onMessage.addListener(receber);
  const vigiar = () => pedir({ tipo: "vigiar" }).catch(() => {});
  vigiar();
  const vigilia = setInterval(vigiar, 3000);
  window.__leitor = { fechar, preparar };
})();
