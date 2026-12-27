"use strict";
document.getElementById("form-primeiro").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const form = ev.target, erro = form.querySelector(".erro-geral"), botao = form.querySelector("button");
  erro.textContent = "";
  botao.disabled = true;
  try {
    const r = await fetch("/api/admin/primeiro-acesso", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    if (r.ok) return location.assign("/admin");
    erro.textContent = (await r.json()).erro;
  } catch { erro.textContent = "Sem conexão. Tente de novo."; }
  botao.disabled = false;
});
