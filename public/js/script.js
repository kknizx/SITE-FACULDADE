/**
 * VERDE INTERIOR — script.js
 * Usado em todas as páginas da loja. Cada função confere se os elementos
 * existem antes de rodar.
 *   1. Base (dados, textos, comunicação com o servidor)
 *   2. Menu, cabeçalho e modo escuro
 *   3. Carrinho de compras
 *   4. Cartões e página inicial
 *   5. Catálogo com filtros
 *   6. Página do produto
 *   7. Formulário de contato
 */
"use strict";

/* ---------------------------- 1. BASE ---------------------------- */
const Verde = JSON.parse(document.getElementById("dados").textContent);
const $ = (s, raiz = document) => raiz.querySelector(s);
const $$ = (s, raiz = document) => [...raiz.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const reais = (n) => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const semAcento = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const LUZ = { baixa: "Pouca luz", indireta: "Luz indireta", direta: "Sol direto" };
const REGA = { semanal: "Rega semanal", quinzenal: "Rega a cada 15 dias", mensal: "Rega mensal" };
const CATEGORIA = { folhagem: "Folhagem", suculentas: "Suculentas e cactos", trepadeiras: "Trepadeiras" };

let csrf = null;
async function api(caminho, { metodo = "GET", corpo } = {}) {
  if (metodo !== "GET" && Verde.usuario && !csrf) csrf = (await (await fetch("/api/eu")).json()).csrf;
  let r;
  try {
    r = await fetch("/api" + caminho, { method: metodo, headers: { "Content-Type": "application/json", ...(csrf ? { "X-CSRF": csrf } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined });
  } catch { throw new Error("Sem conexão. Confira a internet e tente de novo."); }
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(dados.erro || "Algo deu errado. Tente de novo."), { status: r.status });
  return dados;
}
let relogioAviso;
function avisar(texto) {
  const a = $(".aviso");
  a.textContent = texto;
  a.classList.add("visivel");
  clearTimeout(relogioAviso);
  relogioAviso = setTimeout(() => a.classList.remove("visivel"), 3200);
}
/** Liga um formulário ao servidor: trava o botão, mostra o erro e devolve o botão ao normal. */
function ligarFormulario(form, enviar) {
  if (!form) return;
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const botao = $("button:not([type=button])", form), erro = $(".erro-geral", form);
    erro.textContent = "";
    botao.disabled = true;
    try { await enviar(Object.fromEntries(new FormData(form)), form); } catch (e) { erro.textContent = e.message; }
    botao.disabled = false;
  });
}

/* ------------------ 2. MENU, CABEÇALHO E MODO ESCURO ------------------ */
function iniciarCabecalho() {
  const cab = $(".cabecalho"), botao = $(".menu-hamburguer"), menu = $(".nav-links");
  const abrir = (sim) => { menu.classList.toggle("aberto", sim); botao.setAttribute("aria-expanded", sim); botao.setAttribute("aria-label", sim ? "Fechar menu" : "Abrir menu"); };
  botao.addEventListener("click", () => abrir(!menu.classList.contains("aberto")));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") abrir(false); });
  document.addEventListener("click", (e) => { if (!cab.contains(e.target)) abrir(false); });
  $$("a", menu).forEach((a) => {
    const c = a.getAttribute("href");
    if (c === location.pathname || (c === "/catalogo" && location.pathname.startsWith("/produto/"))) a.setAttribute("aria-current", "page");
  });
  const rolar = () => cab.classList.toggle("rolou", scrollY > 24);
  addEventListener("scroll", rolar, { passive: true });
  rolar();
}
function iniciarTema() {
  const raiz = document.documentElement, botao = $(".tema-botao");
  const marcar = () => botao.setAttribute("aria-pressed", raiz.dataset.tema === "escuro");
  marcar();
  botao.addEventListener("click", () => {
    const trocar = () => {
      raiz.dataset.tema = raiz.dataset.tema === "escuro" ? "claro" : "escuro";
      try { localStorage.setItem("verde:tema", raiz.dataset.tema); } catch { /* navegação privada */ }
      marcar();
    };
    if (!document.startViewTransition) return trocar();
    // a luz se espalha a partir da luminária
    const r = botao.getBoundingClientRect();
    raiz.style.setProperty("--x", r.x + r.width / 2 + "px");
    raiz.style.setProperty("--y", r.y + r.height / 2 + "px");
    raiz.classList.add("trocando-tema");
    document.startViewTransition(trocar).finished.finally(() => raiz.classList.remove("trocando-tema"));
  });
}

/* ------------------------ 3. CARRINHO ------------------------ */
const produtoPorId = new Map(Verde.produtos.map((p) => [p.id, p]));
const Carrinho = {
  itens: [],
  ler() {
    let salvo = [];
    try { salvo = JSON.parse(localStorage.getItem("verde:carrinho")) || []; } catch { /* começa vazio */ }
    // tira o que saiu do catálogo e respeita o estoque de agora
    this.itens = (Array.isArray(salvo) ? salvo : []).map((i) => ({ id: i?.id, quantidade: Math.min(Math.floor(i?.quantidade) || 0, produtoPorId.get(i?.id)?.max || 0) })).filter((i) => i.quantidade > 0);
  },
  salvar() {
    try { localStorage.setItem("verde:carrinho", JSON.stringify(this.itens)); } catch { /* vale só nesta página */ }
    this.mostrar();
  },
  mudar(id, quantidade) {
    const p = produtoPorId.get(id), i = this.itens.find((x) => x.id === id);
    const q = Math.max(0, Math.min(quantidade, p?.max || 0));
    if (!q) this.itens = this.itens.filter((x) => x.id !== id);
    else if (i) i.quantidade = q;
    else this.itens.push({ id, quantidade: q });
    this.salvar();
  },
  /** Soma ao carrinho; devolve false quando já chegou ao limite. */
  somar(id, n = 1) {
    const tem = this.itens.find((x) => x.id === id)?.quantidade || 0, max = produtoPorId.get(id)?.max || 0;
    if (tem >= max) return false;
    this.mudar(id, tem + n);
    const c = $("[data-carrinho-contador]");
    c.classList.remove("piscar"); void c.offsetWidth; c.classList.add("piscar");
    return true;
  },
  contas() {
    const subtotal = Math.round(this.itens.reduce((s, i) => s + produtoPorId.get(i.id).preco * i.quantidade, 0) * 100) / 100;
    const frete = subtotal >= Verde.loja.freteGratis ? 0 : Verde.loja.frete;
    return { subtotal, frete, total: subtotal + frete };
  },
  mostrar() {
    const n = this.itens.reduce((s, i) => s + i.quantidade, 0), c = $("[data-carrinho-contador]"), corpo = $("[data-carrinho-corpo]");
    c.textContent = n; c.hidden = !n;
    $(".carrinho-botao").setAttribute("aria-label", n ? `Abrir carrinho, ${n} ${n === 1 ? "item" : "itens"}` : "Abrir carrinho");
    document.dispatchEvent(new Event("carrinho"));
    if (!n) {
      corpo.innerHTML = `<div class="carrinho-vazio"><h3>Nada plantado ainda</h3><p>Escolha uma planta no catálogo e ela aparece aqui.</p><a href="/catalogo" class="botao botao-primario">Ver catálogo</a></div>`;
      return;
    }
    const { subtotal, frete, total } = this.contas(), falta = Verde.loja.freteGratis - subtotal;
    const rolagem = $(".itens", corpo)?.scrollTop || 0, foco = document.activeElement?.dataset?.foco;
    corpo.innerHTML = `<ul class="itens">${this.itens.map((i) => { const p = produtoPorId.get(i.id); return `<li class="item">
        <img src="${esc(p.imagens[0] || "/imagens/marca.svg")}" alt=""><a href="/produto/${esc(p.slug)}">${esc(p.nome)}</a><b>${reais(p.preco * i.quantidade)}</b>
        ${seletorQtd(i.quantidade, p.max, p.nome, p.id)}<button class="tirar" type="button" data-tirar="${p.id}" aria-label="Tirar ${esc(p.nome)} do carrinho">Tirar</button></li>`; }).join("")}</ul>
      <div class="fechamento"><p>${falta > 0 ? `Faltam ${reais(falta)} para o frete grátis.` : "O frete deste pedido é grátis."}</p>
        <div class="barra-frete"><i style="transform:scaleX(${Math.min(1, subtotal / Verde.loja.freteGratis)})"></i></div>
        <div class="linha"><span>Subtotal</span><span>${reais(subtotal)}</span></div><div class="linha"><span>Frete</span><span>${frete ? reais(frete) : "Grátis"}</span></div>
        <div class="linha total"><span>Total</span><span>${reais(total)}</span></div><a href="/finalizar" class="botao botao-primario largo">Finalizar pedido</a></div>`;
    $(".itens", corpo).scrollTop = rolagem;
    if (foco) $(`[data-foco="${foco}"]`, corpo)?.focus();
  },
};
function seletorQtd(q, max, nome, id = "") {
  return `<span class="qtd" role="group" aria-label="Quantidade de ${esc(nome)}"><button type="button" data-menos="${id}" data-foco="menos-${id}" aria-label="Diminuir" ${q <= 1 ? "disabled" : ""}>−</button><output>${q}</output><button type="button" data-mais="${id}" data-foco="mais-${id}" aria-label="Aumentar" ${q >= max ? "disabled" : ""}>+</button></span>`;
}
function iniciarCarrinho() {
  const gaveta = $("#carrinho");
  Carrinho.ler();
  Carrinho.mostrar();
  $(".carrinho-botao").addEventListener("click", () => gaveta.showModal());
  gaveta.addEventListener("click", (e) => {
    if (e.target === gaveta || e.target.closest("[data-fechar]")) return gaveta.close();
    const b = e.target.closest("button");
    if (!b) return;
    const id = Number(b.dataset.mais || b.dataset.menos || b.dataset.tirar), i = Carrinho.itens.find((x) => x.id === id);
    if (i) Carrinho.mudar(id, b.dataset.tirar ? 0 : i.quantidade + (b.dataset.mais ? 1 : -1));
  });
  // outra aba mexeu no carrinho
  addEventListener("storage", (e) => { if (e.key === "verde:carrinho") { Carrinho.ler(); Carrinho.mostrar(); } });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-adicionar]");
    if (!b) return;
    const p = produtoPorId.get(Number(b.dataset.adicionar));
    avisar(Carrinho.somar(p.id) ? `${p.nome} foi para o carrinho.` : `Você já tem o máximo de ${p.nome} no carrinho.`);
  });
}

/* ---------------- 4. CARTÕES E PÁGINA INICIAL ---------------- */
const precoHtml = (p) => `<p class="preco">${reais(p.preco)}${p.preco_antigo > p.preco ? `<s>${reais(p.preco_antigo)}</s>` : ""}</p>`;
function cartao(p) {
  const selo = !p.max ? "Esgotada" : p.preco_antigo > p.preco ? "Em oferta" : p.poucas ? "Últimas unidades" : "";
  return `<article class="cartao${p.max ? "" : " esgotada"}"><div class="cartao-foto"><img src="${esc(p.imagens[0] || "/imagens/marca.svg")}" alt="" loading="lazy" width="900" height="1125">${selo ? `<span class="selo">${selo}</span>` : ""}
    ${p.max ? `<button class="cartao-mais" type="button" data-adicionar="${p.id}" aria-label="Adicionar ${esc(p.nome)} ao carrinho"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>` : ""}</div>
    <h3><a href="/produto/${esc(p.slug)}">${esc(p.nome)}</a></h3><p>${LUZ[p.luz]}, ${REGA[p.agua].toLowerCase()}</p>${precoHtml(p)}</article>`;
}
const etiquetaHtml = (p) => `<aside class="etiqueta" aria-label="Etiqueta de cuidado"><dl>
        <div><dt>Luz</dt><dd>${{ baixa: "pouca", indireta: "indireta", direta: "sol direto" }[p.luz]}</dd></div><div><dt>Água</dt><dd>${esc(p.agua)}</dd></div>
        <div><dt>Nível</dt><dd>${esc(p.dificuldade.toLowerCase())}</dd></div>${p.altura ? `<div><dt>Altura</dt><dd>${esc(p.altura)}</dd></div>` : ""}<div><dt>Pets</dt><dd>${p.pet ? "segura" : "manter longe"}</dd></div></dl></aside>`;
function iniciarInicio() {
  const destaques = $("[data-destaques]");
  if (!destaques) return;
  destaques.innerHTML = Verde.produtos.slice(0, 4).map(cartao).join("");

  // Encontre a sua: três respostas, uma planta em destaque e até duas alternativas
  const form = $(".encontre-perguntas"), ideal = $("[data-ideal]"), opcoes = $("[data-opcoes]");
  const rega = { semanal: 1, quinzenal: 2, mensal: 3 };
  const semFoto = (p) => /\.svg$/.test(p.imagens[0] || ".svg");
  let achadas = [];
  const procurar = () => {
    const r = Object.fromEntries(new FormData(form));
    const notas = Verde.produtos.filter((p) => p.max && (r.pet === "nao" || p.pet)).map((p) => {
      const luz = p.luz === r.luz ? 0 : r.luz === "indireta" && p.luz === "baixa" ? 1 : 10;
      return { p, nota: luz + Math.max(0, rega[r.agua] - rega[p.agua]) * 10 };
    }).sort((a, b) => a.nota - b.nota || semFoto(a.p) - semFoto(b.p));
    const certas = notas.filter((x) => x.nota < 10).slice(0, 3);
    achadas = (certas.length ? certas : notas.slice(0, 1)).map((x) => x.p);
    $("[data-combinam]").textContent = !achadas.length ? "Nenhuma planta disponível agora com esse perfil." : !certas.length ? "Nenhuma combina com tudo. Esta é a que chega mais perto:" : certas.length === 1 ? "Uma planta combina com você:" : `${certas.length} plantas combinam com você:`;
    opcoes.innerHTML = achadas.map((p) => `<button type="button" data-ver="${p.id}"><img src="${esc(p.imagens[0] || "/imagens/marca.svg")}" alt=""><span>${esc(p.nome.replace(/ \(.*/, ""))}</span></button>`).join("");
    mostrar(achadas[0]);
  };
  // troca a foto grande com uma passagem suave; a anterior fica embaixo até a nova cobrir
  const mostrar = (p) => {
    $$("[data-ver]", opcoes).forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.ver) === p?.id));
    if (!p) { ideal.innerHTML = ""; return; }
    if (ideal.dataset.id === String(p.id) && ideal.children.length) return;
    ideal.dataset.id = p.id;
    const antes = $(".ideal-foto:last-of-type", ideal);
    ideal.innerHTML = `<img class="ideal-foto" src="${esc(p.imagens[0] || "/imagens/marca.svg")}" alt="${esc(p.nome)}">${etiquetaHtml(p)}
      <div class="ideal-ficha"><div><h3><a href="/produto/${esc(p.slug)}">${esc(p.nome)}</a></h3><p>${reais(p.preco)}</p></div><button class="botao botao-claro" type="button" data-adicionar="${p.id}">Adicionar ao carrinho</button></div>`;
    if (antes) { antes.alt = ""; ideal.prepend(antes); }
  };
  opcoes.addEventListener("click", (e) => { const b = e.target.closest("[data-ver]"); if (b) mostrar(achadas.find((p) => p.id === Number(b.dataset.ver))); });
  form.addEventListener("change", procurar);
  form.addEventListener("submit", (e) => e.preventDefault());
  procurar();
}

/* --------------- 5. CATÁLOGO COM FILTROS --------------- */
function iniciarCatalogo() {
  const form = $("[data-filtros]"), grade = $("[data-grade]");
  if (!form) return;
  // os filtros ficam no endereço, então dá para compartilhar ou voltar
  const url = new URLSearchParams(location.search);
  for (const nome of ["busca", "luz", "ordem", "categoria"]) if (url.has(nome)) form.elements[nome].value = url.get(nome);
  if (!form.elements.categoria.value) form.elements.categoria.value = "";
  form.elements.pet.checked = url.has("pet");
  if (form.elements.luz.selectedIndex < 0) form.elements.luz.value = "";
  if (form.elements.ordem.selectedIndex < 0) form.elements.ordem.value = "";
  const filtrar = () => {
    const f = Object.fromEntries(new FormData(form)), termo = semAcento((f.busca || "").trim());
    const lista = Verde.produtos.filter((p) => (!f.categoria || p.categoria === f.categoria) && (!f.luz || p.luz === f.luz) && (!f.pet || p.pet) && semAcento(`${p.nome} ${p.cientifico}`).includes(termo));
    const ordem = { menor: (a, b) => a.preco - b.preco, maior: (a, b) => b.preco - a.preco, nome: (a, b) => a.nome.localeCompare(b.nome, "pt-BR") }[f.ordem];
    if (ordem) lista.sort(ordem);
    $("[data-contagem]").textContent = lista.length === 1 ? "1 planta" : `${lista.length} plantas`;
    grade.innerHTML = lista.map(cartao).join("") || `<div class="vazio"><h2>Nenhuma planta com esses filtros</h2><p>Tire um filtro ou tente outra palavra.</p><button class="botao botao-secundario" type="button" data-limpar>Limpar filtros</button></div>`;
    const q = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    history.replaceState(null, "", location.pathname + (q ? "?" + q : ""));
  };
  form.addEventListener("input", filtrar);
  form.addEventListener("submit", (e) => e.preventDefault());
  grade.addEventListener("click", (e) => { if (e.target.closest("[data-limpar]")) { form.reset(); filtrar(); } });
  filtrar();
}

/* --------------- 6. PÁGINA DO PRODUTO --------------- */
function iniciarProduto() {
  const alvo = $("[data-produto]"), p = Verde.produto;
  if (!alvo || !p) return;
  let q = 1;
  const fotos = p.imagens.length ? p.imagens : ["/imagens/marca.svg"];
  alvo.innerHTML = `<div class="galeria"><img class="galeria-foto" src="${esc(fotos[0])}" alt="${esc(p.nome)}" width="900" height="1125">
      <div class="galeria-recorte">${etiquetaHtml(p)}</div>
      ${fotos.length > 1 ? `<div class="miniaturas">${fotos.map((f, i) => `<button type="button" data-foto="${esc(f)}" aria-current="${!i}" aria-label="Foto ${i + 1}"><img src="${esc(f)}" alt=""></button>`).join("")}</div>` : ""}</div>
    <div class="produto-info"><p class="trilha"><a href="/catalogo">Catálogo</a> / <a href="/catalogo?categoria=${esc(p.categoria)}">${CATEGORIA[p.categoria]}</a></p>
      <h1>${esc(p.nome)}</h1>${p.cientifico ? `<p class="cientifico">${esc(p.cientifico)}</p>` : ""}${precoHtml(p)}<p>${esc(p.descricao)}</p>
      <div class="comprar">${p.max ? `<span data-qtd>${seletorQtd(1, p.max, p.nome)}</span><button class="botao botao-primario" type="button" data-comprar>Adicionar ao carrinho</button>` : `<button class="botao" disabled>Esgotada no momento</button>`}</div>
      <p class="nota">${p.poucas ? "Últimas unidades. " : ""}Frete de ${reais(Verde.loja.frete)}, ou grátis a partir de ${reais(Verde.loja.freteGratis)}.</p>
      ${p.dicas.length ? `<div class="dicas"><h2>Dicas de cuidado</h2><ul>${p.dicas.map((d) => `<li>${esc(d)}</li>`).join("")}</ul></div>` : ""}</div>`;
  alvo.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.foto) {
      // a etiqueta sai da frente nas fotos de detalhe
      $(".galeria-foto", alvo).src = b.dataset.foto;
      $$("[data-foto]", alvo).forEach((x) => x.setAttribute("aria-current", x === b));
      $(".etiqueta", alvo).classList.toggle("fora", b.dataset.foto !== fotos[0]);
    } else if ("mais" in b.dataset || "menos" in b.dataset) {
      const foco = b.dataset.foco;
      q += "mais" in b.dataset ? 1 : -1;
      $("[data-qtd]", alvo).innerHTML = seletorQtd(q, p.max, p.nome);
      $(`[data-foco="${foco}"]`, alvo).focus();
    } else if ("comprar" in b.dataset) {
      if (Carrinho.somar(p.id, q)) $("#carrinho").showModal();
      else avisar("Você já tem o máximo desta planta no carrinho.");
    }
  });
  const pontos = (x) => (x.luz === p.luz) * 2 + (x.categoria === p.categoria) + (x.agua === p.agua);
  $("[data-parecidas]").innerHTML = Verde.produtos.filter((x) => x.id !== p.id && x.max).sort((a, b) => pontos(b) - pontos(a)).slice(0, 4).map(cartao).join("");
}

/* --------------- 7. FORMULÁRIO DE CONTATO --------------- */
function iniciarContato() {
  const form = $("#formulario-contato");
  if (!form) return;
  const regras = {
    nome: (v) => (v ? "" : "Por favor, informe seu nome."),
    email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : "Informe um e-mail válido, ex: nome@exemplo.com."),
    assunto: (v) => (v ? "" : "Selecione um assunto."),
    mensagem: (v) => (v.length >= 10 ? "" : "Sua mensagem deve ter pelo menos 10 caracteres."),
  };
  const marcar = (nome, erro) => {
    const campo = form.elements[nome];
    campo.closest(".campo").classList.toggle("invalido", !!erro);
    campo.setAttribute("aria-invalid", !!erro);
    campo.setAttribute("aria-describedby", "e-" + nome);
    $("#e-" + nome).textContent = erro;
  };
  form.addEventListener("input", (e) => { if (regras[e.target.name]) marcar(e.target.name, ""); });
  ligarFormulario(form, async (d) => {
    $(".mensagem-sucesso", form).hidden = true;
    const erros = Object.keys(regras).filter((n) => { const erro = regras[n](d[n].trim()); marcar(n, erro); return erro; });
    if (erros.length) return form.elements[erros[0]].focus();
    await api("/contato", { metodo: "POST", corpo: d });
    form.reset();
    const ok = $(".mensagem-sucesso", form);
    ok.hidden = false;
    ok.focus();
  });
}

[iniciarCabecalho, iniciarTema, iniciarCarrinho, iniciarInicio, iniciarCatalogo, iniciarProduto, iniciarContato].forEach((f) => f());
