// Roda antes da página aparecer, para não piscar claro quando o modo escuro está ligado.
(function () {
  var salvo = null;
  try { salvo = localStorage.getItem("verde:tema"); } catch (e) { /* navegação privada */ }
  var escuro = salvo ? salvo === "escuro" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.tema = escuro ? "escuro" : "claro";
})();
