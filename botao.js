// Só no Android: botão flutuante que abre o painel, sem depender do menu do Firefox
browser.runtime.sendMessage({ tipo: "ehAndroid" }).then((sim) => {
  if (!sim) return;
  const b = document.createElement("button");
  b.textContent = "Praticar";
  b.style.cssText = "all:initial;position:fixed;left:12px;bottom:80px;z-index:2147483646;" +
    "padding:12px 16px;border-radius:24px;background:#17233b;color:#fff;" +
    "font:600 15px system-ui,sans-serif;box-shadow:0 2px 8px #0006;user-select:none";
  b.addEventListener("pointerdown", (e) => e.preventDefault()); // não perde a seleção
  b.addEventListener("click", () => {
    b.style.background = "#f59e0b";
    setTimeout(() => (b.style.background = "#17233b"), 250);
    browser.runtime.sendMessage({ tipo: "abrir" });
  });
  document.documentElement.appendChild(b);
});
