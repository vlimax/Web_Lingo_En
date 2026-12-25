// Roda em cada quadro da página e avisa quando você seleciona um texto novo
(() => {
  if (window.__vigia) return;
  window.__vigia = true;
function lerSelecao() {
  const s = window.getSelection();
  let t = String(s).trim();
  if (!t && s.getComposedRanges) {
    try {
      const raizes = [];
      (function procurar(no) {
        for (const el of no.querySelectorAll("*")) {
          const r = el.openOrClosedShadowRoot || el.shadowRoot;
          if (r) { raizes.push(r); procurar(r); }
        }
      })(document);
      const [f] = s.getComposedRanges({ shadowRoots: raizes });
      const r = document.createRange();
      r.setStart(f.startContainer, f.startOffset);
      r.setEnd(f.endContainer, f.endOffset);
      t = r.toString().trim();
    } catch (e) {}
  }
  return t;
}

  let espera, ultimo = "";
  document.addEventListener("selectionchange", () => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      const texto = lerSelecao();
      if (texto.length > 1 && texto !== ultimo) browser.runtime.sendMessage({ tipo: "nova", texto });
      ultimo = texto;
    }, 400);
  });
  window.__lerSelecao = lerSelecao;
})();
