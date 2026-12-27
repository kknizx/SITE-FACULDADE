/** VERDE INTERIOR — painel de administração. */
"use strict";
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const reais = (n) => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const data = (d) => new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  const foto = (f) => `<img class="mini" src="${esc(f || "/imagens/marca.svg")}" alt="" loading="lazy">`;
  const ETAPAS = { recebido: "Recebido", separando: "Separando", enviado: "Enviado", entregue: "Entregue", cancelado: "Cancelado" };
  const ASSUNTO = { duvida: "Dúvida sobre cuidados", troca: "Troca ou devolução", entrega: "Entrega e prazos", parceria: "Parceria" };
  const tela = $("#tela"), editor = $("#editor");
  let csrf = "", eu = null, plantas = [], pedidos = [], editando = null, fotos = [];

  async function api(caminho, metodo = "GET", corpo) {
    const arquivo = corpo instanceof FormData;
    const r = await fetch("/api" + caminho, { method: metodo, headers: { "X-CSRF": csrf, ...(corpo && !arquivo ? { "Content-Type": "application/json" } : {}) }, body: arquivo ? corpo : corpo && JSON.stringify(corpo) });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401) { location.assign("/entrar?voltar=/admin"); }
    if (!r.ok) throw new Error(d.erro || "Algo deu errado. Tente de novo.");
    return d;
  }
  let relogio;
  const avisar = (t) => { const a = $(".aviso"); a.textContent = t; a.classList.add("visivel"); clearTimeout(relogio); relogio = setTimeout(() => a.classList.remove("visivel"), 3200); };
  const tentar = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { avisar(e.message); } };
  const contar = (r) => ["preparar", "mensagens"].forEach((k) => { const b = $(`[data-n=${k}]`); b.textContent = r[k]; b.hidden = !r[k]; });

  /* ---------- telas ---------- */
  const TELAS = {
    async resumo() {
      const r = await api("/admin/resumo");
      contar(r);
      return `<div class="topo"><h1>Olá, ${esc(eu.nome.split(" ")[0])}</h1></div>
        <div class="numeros"><div><b>${reais(r.vendas)}</b>em vendas nos últimos 30 dias</div><div><b>${r.pedidos}</b>pedidos nos últimos 30 dias</div><div><b>${r.preparar}</b>pedidos para preparar</div><div><b>${r.clientes}</b>clientes cadastrados</div></div>
        <div class="lado-a-lado"><section><h2>Estoque acabando</h2><ul class="lista">${r.baixo.map((p) => `<li>${foto(p.imagens[0])}<span>${esc(p.nome)}</span><span class="${p.estoque ? "" : "zero"}">${p.estoque ? p.estoque + " un." : "Esgotada"}</span></li>`).join("") || "<li>Tudo com estoque folgado.</li>"}</ul></section>
        <section><h2>Mais vendidas</h2><ul class="lista">${r.vendidos.map((p) => `<li>${foto(p.imagem)}<span>${esc(p.nome)}</span><span>${p.qtd} un.</span></li>`).join("") || "<li>As vendas aparecem aqui depois do primeiro pedido.</li>"}</ul></section></div>`;
    },
    async pedidos() { pedidos = await api("/admin/pedidos"); return quadro(); },
    async plantas() { plantas = await api("/admin/produtos"); return `<div class="topo"><h1>Plantas</h1><input class="busca" type="search" placeholder="Buscar planta" aria-label="Buscar planta" data-buscar><button class="botao botao-primario" type="button" data-nova>Nova planta</button></div>
        <table class="tabela"><thead><tr><th>Planta</th><th>Preço</th><th>Estoque</th><th>Na loja</th><th></th></tr></thead><tbody>${linhas("")}</tbody></table>`; },
    async clientes() {
      const l = await api("/admin/clientes");
      return `<div class="topo"><h1>Clientes</h1></div><table class="tabela"><thead><tr><th>Conta</th><th>Desde</th><th>Pedidos</th><th>Total</th><th></th></tr></thead><tbody>${l.map((c) => `<tr><td><b>${esc(c.nome)}</b>${c.papel === "admin" ? " (administrador)" : ""}<small>${esc(c.email)}${c.telefone ? ", " + esc(c.telefone) : ""}</small></td><td data-r="Desde">${new Date(c.criado_em).toLocaleDateString("pt-BR")}</td><td data-r="Pedidos">${c.pedidos}</td><td data-r="Total">${reais(c.gasto)}</td>
        <td>${c.id === eu.id ? "Você" : `<button class="link neutro" type="button" data-papel="${c.id}" data-para="${c.papel === "admin" ? "cliente" : "admin"}" data-nome="${esc(c.nome)}">${c.papel === "admin" ? "Tirar do painel" : "Tornar administrador"}</button>`}</td></tr>`).join("")}</tbody></table>`;
    },
    async mensagens() {
      const l = await api("/admin/mensagens");
      contar({ mensagens: l.filter((m) => !m.lida).length, preparar: Number($("[data-n=preparar]").textContent) || 0 });
      return `<div class="topo"><h1>Mensagens</h1></div>${l.map((m) => `<article class="mensagem ${m.lida ? "" : "nova"}"><h2>${ASSUNTO[m.assunto]}</h2><small>${esc(m.nome)}, ${esc(m.email)}, ${data(m.criado_em)}</small><p>${esc(m.texto)}</p>
        <div class="linha-botoes"><a class="link neutro" href="mailto:${encodeURIComponent(m.email)}">Responder por e-mail</a><button class="link neutro" type="button" data-lida="${m.id}" data-valor="${!m.lida}">${m.lida ? "Marcar como nova" : "Marcar como lida"}</button><button class="link" type="button" data-apagar="${m.id}">Apagar</button></div></article>`).join("") || "<p>Nenhuma mensagem ainda. O que chegar pelo formulário de contato aparece aqui.</p>"}`;
    },
  };
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const linhas = (q) => plantas.filter((p) => norm(p.nome).includes(norm(q))).map((p) => `<tr class="${p.ativo ? "" : "oculta"}"><td><div class="nome">${foto(p.imagens[0])}<span>${esc(p.nome)}<small>${p.destaque ? "Destaque" : esc(p.cientifico)}</small></span></div></td><td data-r="Preço">${reais(p.preco)}</td><td data-r="Estoque" class="${p.estoque ? "" : "zero"}">${p.estoque}</td><td data-r="Na loja">${p.ativo ? "Visível" : "Oculta"}</td><td><button class="botao botao-secundario" type="button" data-editar="${p.id}" aria-label="Editar ${esc(p.nome)}">Editar</button></td></tr>`).join("") || `<tr><td colspan="5">Nenhuma planta encontrada.</td></tr>`;

  function ficha(p) {
    const e = p.endereco;
    return `<article class="ficha" draggable="${p.situacao !== "cancelado"}" data-pedido="${p.id}"><header><span>${p.numero}</span><span>${reais(p.total)}</span></header><p>${esc(p.contato.nome)}<br><small>${data(p.criado_em)}</small></p>
      <details><summary>${p.itens.reduce((s, i) => s + i.quantidade, 0)} un., ver detalhes</summary><p>${p.itens.map((i) => `${i.quantidade} × ${esc(i.nome)}`).join("<br>")}</p><p>${esc(e.rua)}, ${esc(e.numero)}${e.complemento ? ", " + esc(e.complemento) : ""}<br>${esc(e.bairro)}, ${esc(e.cidade)}/${esc(e.uf)}<br>CEP ${esc(e.cep)}</p><p>${esc(p.contato.telefone)}<br>${esc(p.contato.email)}<br>${p.pagamento === "pix" ? "Pix" : "Cartão na entrega"}</p></details>
      ${p.situacao === "cancelado" ? "" : `<select aria-label="Etapa do pedido ${p.numero}" data-etapa="${p.id}">${Object.entries(ETAPAS).filter(([k]) => k !== "cancelado" || p.situacao !== "entregue").map(([k, n]) => `<option value="${k}" ${k === p.situacao ? "selected" : ""}>${n}</option>`).join("")}</select>`}</article>`;
  }
  function quadro() {
    contar({ preparar: pedidos.filter((p) => ["recebido", "separando"].includes(p.situacao)).length, mensagens: Number($("[data-n=mensagens]").textContent) || 0 });
    const cancelados = pedidos.filter((p) => p.situacao === "cancelado");
    return `<div class="topo"><h1>Pedidos</h1></div><div class="quadro">${["recebido", "separando", "enviado", "entregue"].map((k) => { const l = pedidos.filter((p) => p.situacao === k); return `<section class="coluna" data-coluna="${k}"><h2><span>${ETAPAS[k]}</span><span>${l.length}</span></h2>${l.map(ficha).join("")}</section>`; }).join("")}</div>
      ${cancelados.length ? `<details class="cancelados"><summary>Cancelados (${cancelados.length})</summary><div class="quadro">${cancelados.map(ficha).join("")}</div></details>` : ""}`;
  }
  const mover = tentar(async (id, situacao) => {
    const p = pedidos.find((x) => x.id === id);
    if (!p || p.situacao === situacao) return;
    if (situacao === "cancelado" && !confirm(`Cancelar o pedido ${p.numero}? As plantas voltam para o estoque.`)) { tela.innerHTML = quadro(); return; }
    try { await api(`/admin/pedidos/${id}`, "PATCH", { situacao }); avisar(`Pedido ${p.numero}: ${ETAPAS[situacao].toLowerCase()}.`); } finally { await abrir(); }
  });

  let vez = 0;
  async function abrir() {
    const n = ++vez, nome = TELAS[location.hash.slice(1)] ? location.hash.slice(1) : "resumo";
    $$(".lateral nav a").forEach((a) => (a.getAttribute("href") === "#" + nome ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    try { const h = await TELAS[nome](); if (n === vez) tela.innerHTML = h; } catch (e) { if (n === vez) tela.innerHTML = `<h1>Não deu para abrir</h1><p>${esc(e.message)}</p>`; }
  }
  addEventListener("hashchange", () => { abrir().then(() => tela.focus()); scrollTo(0, 0); });

  /* ---------- arrastar pedidos ---------- */
  let arrastado = null;
  tela.addEventListener("dragstart", (e) => { const f = e.target.closest?.("[data-pedido]"); if (f) { arrastado = Number(f.dataset.pedido); f.classList.add("indo"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", f.dataset.pedido); } });
  tela.addEventListener("dragover", (e) => { const c = e.target.closest("[data-coluna]"); $$(".alvo").forEach((x) => x !== c && x.classList.remove("alvo")); if (c && arrastado) { e.preventDefault(); c.classList.add("alvo"); } });
  tela.addEventListener("dragend", () => { arrastado = null; $$(".indo, .alvo").forEach((x) => x.classList.remove("indo", "alvo")); });
  tela.addEventListener("drop", (e) => { const c = e.target.closest("[data-coluna]"); if (c && arrastado) { e.preventDefault(); mover(arrastado, c.dataset.coluna); } });

  tela.addEventListener("change", (e) => { if (e.target.dataset.etapa) mover(Number(e.target.dataset.etapa), e.target.value); });
  tela.addEventListener("input", (e) => { if ("buscar" in e.target.dataset) $("tbody", tela).innerHTML = linhas(e.target.value); });
  tela.addEventListener("click", tentar(async (e) => {
    const d = e.target.closest("button")?.dataset;
    if (!d) return;
    if ("nova" in d) editar(null);
    else if (d.editar) editar(plantas.find((p) => p.id === Number(d.editar)));
    else if (d.papel) { if (!confirm(d.para === "admin" ? `${d.nome} vai poder mexer em toda a loja. Continuar?` : `Tirar o acesso de ${d.nome} ao painel?`)) return; await api("/admin/clientes/" + d.papel, "PATCH", { papel: d.para }); avisar("Acesso alterado."); abrir(); }
    else if (d.lida) { await api("/admin/mensagens/" + d.lida, "PATCH", { lida: d.valor === "true" }); abrir(); }
    else if (d.apagar) { if (!confirm("Apagar esta mensagem?")) return; await api("/admin/mensagens/" + d.apagar, "DELETE"); abrir(); }
  }));

  /* ---------- editor de plantas ---------- */
  const form = $("form", editor), c = form.elements;
  const TEXTOS = ["nome", "cientifico", "categoria", "luz", "agua", "dificuldade", "altura", "descricao", "estoque"];
  function editar(p) {
    editando = p;
    form.reset();
    $(".erro-geral", form).textContent = "";
    $("#editor-titulo").textContent = p ? "Editar planta" : "Nova planta";
    $("[data-excluir]", form).hidden = !p;
    const v = p || { luz: "indireta", agua: "semanal", dificuldade: "Fácil", categoria: "folhagem", estoque: 1, ativo: true, dicas: [], imagens: [] };
    TEXTOS.forEach((k) => { c[k].value = v[k] ?? ""; });
    c.preco.value = v.preco === undefined ? "" : String(v.preco.toFixed(2)).replace(".", ",");
    c.preco_antigo.value = v.preco_antigo ? v.preco_antigo.toFixed(2).replace(".", ",") : "";
    c.dicas.value = v.dicas.join("\n");
    ["pet", "destaque", "ativo"].forEach((k) => { c[k].checked = !!v[k]; });
    fotos = [...v.imagens];
    mostrarFotos();
    editor.showModal();
    $(".editor-corpo").scrollTop = 0;
  }
  function mostrarFotos() {
    $("[data-fotos]").innerHTML = fotos.map((f, i) => `<div class="foto"><img src="${esc(f)}" alt="Foto ${i + 1}">${i ? `<button type="button" data-capa="${i}">Capa</button>` : ""}<button type="button" data-tirar="${i}">Tirar</button></div>`).join("") + (fotos.length < 6 ? `<label class="enviar-foto"><span>Enviar foto</span><input type="file" accept="image/jpeg,image/png,image/webp" data-enviar></label>` : "");
  }
  /** Reduz a foto no navegador: envia rápido e tira dados como a localização. */
  async function reduzir(arquivo) {
    const img = await createImageBitmap(arquivo).catch(() => { throw new Error("Não foi possível ler esta foto. Use JPG, PNG ou WEBP."); });
    const e = Math.min(1, 1400 / Math.max(img.width, img.height)), tela2 = document.createElement("canvas");
    tela2.width = Math.round(img.width * e); tela2.height = Math.round(img.height * e);
    const x = tela2.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, tela2.width, tela2.height); x.drawImage(img, 0, 0, tela2.width, tela2.height);
    return new Promise((ok) => tela2.toBlob(ok, "image/jpeg", 0.85));
  }
  form.addEventListener("change", tentar(async (e) => {
    if (!("enviar" in e.target.dataset) || !e.target.files[0]) return;
    const corpo = new FormData(), de = editando;
    $(".enviar-foto span").textContent = "Enviando…";
    try { corpo.append("foto", await reduzir(e.target.files[0]), "foto.jpg"); const { url } = await api("/admin/fotos", "POST", corpo); if (editando === de && editor.open) fotos.push(url); } finally { mostrarFotos(); }
  }));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const botao = $(".botao-primario", form), erro = $(".erro-geral", form), corpo = { imagens: fotos, preco: c.preco.value, preco_antigo: c.preco_antigo.value, dicas: c.dicas.value.split("\n") };
    TEXTOS.forEach((k) => { corpo[k] = c[k].value; });
    ["pet", "destaque", "ativo"].forEach((k) => { corpo[k] = c[k].checked; });
    erro.textContent = ""; botao.disabled = true;
    try { await api("/admin/produtos" + (editando ? "/" + editando.id : ""), editando ? "PUT" : "POST", corpo); editor.close(); avisar("Planta salva."); abrir(); } catch (x) { erro.textContent = x.message; }
    botao.disabled = false;
  });
  editor.addEventListener("click", tentar(async (e) => {
    const b = e.target.closest("button");
    if (e.target === editor || (b && "fechar" in b.dataset)) return editor.close();
    if (!b) return;
    if (b.dataset.tirar) { fotos.splice(Number(b.dataset.tirar), 1); mostrarFotos(); }
    if (b.dataset.capa) { fotos.unshift(...fotos.splice(Number(b.dataset.capa), 1)); mostrarFotos(); }
    if ("excluir" in b.dataset && confirm(`Excluir "${editando.nome}"? Os pedidos antigos continuam guardados.`)) { await api("/admin/produtos/" + editando.id, "DELETE"); editor.close(); avisar("Planta excluída."); abrir(); }
  }));

  $(".lateral [data-tema]").addEventListener("click", () => { const r = document.documentElement; r.dataset.tema = r.dataset.tema === "escuro" ? "claro" : "escuro"; try { localStorage.setItem("verde:tema", r.dataset.tema); } catch { /* navegação privada */ } });
  $("[data-sair]").addEventListener("click", tentar(async () => { await api("/sair", "POST"); location.assign("/"); }));

  (async () => {
    try { const d = await api("/eu"); if (!d.usuario) return location.assign("/entrar?voltar=/admin"); csrf = d.csrf; eu = d.usuario; contar(await api("/admin/resumo")); await abrir(); } catch (e) { tela.innerHTML = `<h1>Não deu para abrir</h1><p>${esc(e.message)}</p>`; }
  })();
})();
