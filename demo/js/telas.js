/* Telas da loja e do painel. Cada função roda quando a página dela abre. */
window.TELAS = {
  loja(location, history, confirm, ouvir, fetch) {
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
  ouvir(document, "keydown", (e) => { if (e.key === "Escape") abrir(false); });
  ouvir(document, "click", (e) => { if (!cab.contains(e.target)) abrir(false); });
  $$("a", menu).forEach((a) => {
    const c = a.getAttribute("href");
    if (c === location.pathname || (c === "/catalogo" && location.pathname.startsWith("/produto/"))) a.setAttribute("aria-current", "page");
  });
  const rolar = () => cab.classList.toggle("rolou", scrollY > 24);
  ouvir(window, "scroll", rolar, { passive: true });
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
        <img src="${esc(p.imagens[0] || "../public/imagens/marca.svg")}" alt=""><a href="/produto/${esc(p.slug)}">${esc(p.nome)}</a><b>${reais(p.preco * i.quantidade)}</b>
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
  ouvir(window, "storage", (e) => { if (e.key === "verde:carrinho") { Carrinho.ler(); Carrinho.mostrar(); } });
  ouvir(document, "click", (e) => {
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
  return `<article class="cartao${p.max ? "" : " esgotada"}"><div class="cartao-foto"><img src="${esc(p.imagens[0] || "../public/imagens/marca.svg")}" alt="" loading="lazy" width="900" height="1125">${selo ? `<span class="selo">${selo}</span>` : ""}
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
    opcoes.innerHTML = achadas.map((p) => `<button type="button" data-ver="${p.id}"><img src="${esc(p.imagens[0] || "../public/imagens/marca.svg")}" alt=""><span>${esc(p.nome.replace(/ \(.*/, ""))}</span></button>`).join("");
    mostrar(achadas[0]);
  };
  // troca a foto grande com uma passagem suave; a anterior fica embaixo até a nova cobrir
  const mostrar = (p) => {
    $$("[data-ver]", opcoes).forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.ver) === p?.id));
    if (!p) { ideal.innerHTML = ""; return; }
    if (ideal.dataset.id === String(p.id) && ideal.children.length) return;
    ideal.dataset.id = p.id;
    const antes = $(".ideal-foto:last-of-type", ideal);
    ideal.innerHTML = `<img class="ideal-foto" src="${esc(p.imagens[0] || "../public/imagens/marca.svg")}" alt="${esc(p.nome)}">${etiquetaHtml(p)}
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
  const fotos = p.imagens.length ? p.imagens : ["../public/imagens/marca.svg"];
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

/** VERDE INTERIOR — conta.js: entrar, criar conta, finalizar pedido e minha conta. */


const ETAPAS = { recebido: "Recebido", separando: "Separando", enviado: "Enviado", entregue: "Entregue" };

function iniciarEntrar() {
  const entrar = $("#form-entrar"), criar = $("#form-cadastro");
  if (!entrar) return;
  // só volta para páginas da própria loja
  const pedido = new URLSearchParams(location.search).get("voltar");
  const voltar = ["/finalizar", "/conta", "/admin"].includes(pedido) ? pedido : null;
  const seguir = ({ papel }) => location.assign(papel === "admin" && voltar !== "/finalizar" ? "/admin" : voltar && voltar !== "/admin" ? voltar : "/conta");
  $$("[data-trocar]").forEach((b) => b.addEventListener("click", () => {
    entrar.hidden = !entrar.hidden;
    criar.hidden = !criar.hidden;
    $("input", entrar.hidden ? criar : entrar).focus();
  }));
  ligarFormulario(entrar, async (d) => seguir(await api("/entrar", { metodo: "POST", corpo: d })));
  ligarFormulario(criar, async (d) => seguir(await api("/cadastro", { metodo: "POST", corpo: d })));
}

function iniciarFinalizar() {
  const form = $("#form-pedido");
  if (!form) return;
  const c = Verde.cliente, campos = form.elements;
  campos.uf.insertAdjacentHTML("beforeend", "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ").map((u) => `<option>${u}</option>`).join(""));
  campos.nome.value = c.nome;
  campos.telefone.value = c.telefone;
  for (const [k, v] of Object.entries(c.endereco || {})) if (campos[k]) campos[k].value = v;

  const resumo = () => {
    const vazio = !Carrinho.itens.length;
    form.hidden = vazio;
    if (vazio) { $("[data-resumo]").innerHTML = `<h2>Seu carrinho está vazio</h2><p>Escolha uma planta para continuar.</p><a href="/catalogo" class="botao botao-primario">Ver catálogo</a>`; return; }
    const { subtotal, frete, total } = Carrinho.contas();
    $("[data-resumo]").innerHTML = `<h2>Resumo</h2><ul>${Carrinho.itens.map((i) => { const p = produtoPorId.get(i.id); return `<li class="linha"><span>${i.quantidade} × ${esc(p.nome)}</span><span>${reais(p.preco * i.quantidade)}</span></li>`; }).join("")}</ul>
      <div class="linha"><span>Subtotal</span><span>${reais(subtotal)}</span></div><div class="linha"><span>Frete</span><span>${frete ? reais(frete) : "Grátis"}</span></div><div class="linha total"><span>Total</span><span>${reais(total)}</span></div>`;
  };
  ouvir(document, "carrinho", resumo);
  resumo();

  // O CEP preenche o endereço (ViaCEP). Se o serviço falhar, a pessoa digita.
  campos.cep.addEventListener("input", async () => {
    const cep = campos.cep.value.replace(/\D/g, "");
    if (cep.length !== 8) return;
    try {
      const d = await (await fetch(`https://viacep.com.br/ws/${cep}/json/`)).json();
      if (d.erro || campos.cep.value.replace(/\D/g, "") !== cep) return;
      campos.rua.value = d.logradouro || campos.rua.value;
      campos.bairro.value = d.bairro || campos.bairro.value;
      campos.cidade.value = d.localidade;
      campos.uf.value = d.uf;
      campos.numero.focus();
    } catch { /* segue digitando */ }
  });

  ligarFormulario(form, async (d) => {
    const { nome, telefone, pagamento, ...endereco } = d;
    const r = await api("/pedidos", { metodo: "POST", corpo: { nome, telefone, pagamento, endereco, itens: Carrinho.itens } });
    document.removeEventListener("carrinho", resumo);
    Carrinho.itens = [];
    Carrinho.salvar();
    location.assign("/conta?pedido=" + r.numero);
  });
}

function iniciarConta() {
  const lista = $("[data-pedidos]");
  if (!lista) return;
  const c = Verde.cliente, dados = $("#form-dados"), novo = new URLSearchParams(location.search).get("pedido");
  $("[data-ola]").textContent = `Olá, ${c.nome.split(" ")[0]}`;
  dados.elements.nome.value = c.nome;
  dados.elements.telefone.value = c.telefone;
  $("#d-email").value = c.email;

  const carregar = async () => {
    try {
      const pedidos = await api("/pedidos");
      lista.innerHTML = pedidos.map((p) => {
        const passo = Object.keys(ETAPAS).indexOf(p.situacao);
        return `<article class="pedido"><div class="pedido-topo"><h3>Pedido ${p.numero}</h3><span>${new Date(p.criado_em).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" })}</span></div>
          ${passo < 0 ? "<p>Cancelado</p>" : `<ol class="etapas">${Object.values(ETAPAS).map((n, i) => `<li class="${i <= passo ? "feita" : ""}" ${i === passo ? 'aria-current="step"' : ""}>${n}</li>`).join("")}</ol>`}
          <ul>${p.itens.map((i) => `<li><img src="${esc(i.imagem || "../public/imagens/marca.svg")}" alt=""><span>${i.quantidade} × ${esc(i.nome)}</span><b>${reais(i.preco * i.quantidade)}</b></li>`).join("")}</ul>
          <div class="linha"><span>${p.pagamento === "pix" ? "Pix" : "Cartão na entrega"}, frete ${p.frete ? reais(p.frete) : "grátis"}</span><b>${reais(p.total)}</b></div>
          ${p.situacao === "recebido" ? `<button class="link" type="button" data-cancelar="${p.id}">Cancelar pedido</button>` : ""}</article>`;
      }).join("") || `<p>Você ainda não fez nenhum pedido.</p><a href="/catalogo" class="botao botao-primario">Ver catálogo</a>`;
    } catch (e) { lista.innerHTML = `<p>${esc(e.message)}</p>`; }
  };
  carregar();
  if (/^\d+$/.test(novo || "")) { avisar(`Pedido ${novo} confirmado. Obrigado!`); history.replaceState(null, "", "/conta"); }
  lista.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-cancelar]");
    if (!b || !await confirm("Cancelar este pedido?")) return;
    try { await api(`/pedidos/${b.dataset.cancelar}/cancelar`, { metodo: "POST" }); avisar("Pedido cancelado."); } catch (x) { avisar(x.message); }
    carregar();
  });
  $("[data-sair]").addEventListener("click", async () => { try { await api("/sair", { metodo: "POST" }); location.assign("/"); } catch (e) { avisar(e.message); } });
  ligarFormulario(dados, async (d) => { await api("/conta", { metodo: "PUT", corpo: d }); avisar("Dados salvos."); });
  ligarFormulario($("#form-senha"), async (d, f) => { await api("/conta/senha", { metodo: "POST", corpo: d }); f.reset(); avisar("Senha trocada."); });
}

[iniciarEntrar, iniciarFinalizar, iniciarConta].forEach((f) => f());

  },
  painel(location, history, confirm, ouvir, fetch) {
/** VERDE INTERIOR — painel de administração. */
"use strict";
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const reais = (n) => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const data = (d) => new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  const foto = (f) => `<img class="mini" src="${esc(f || "../public/imagens/marca.svg")}" alt="" loading="lazy">`;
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
    if (situacao === "cancelado" && !await confirm(`Cancelar o pedido ${p.numero}? As plantas voltam para o estoque.`)) { tela.innerHTML = quadro(); return; }
    try { await api(`/admin/pedidos/${id}`, "PATCH", { situacao }); avisar(`Pedido ${p.numero}: ${ETAPAS[situacao].toLowerCase()}.`); } finally { await abrir(); }
  });

  let vez = 0;
  async function abrir() {
    const n = ++vez, nome = TELAS[location.hash.slice(1)] ? location.hash.slice(1) : "resumo";
    $$(".lateral nav a").forEach((a) => (a.getAttribute("href") === "#" + nome ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    try { const h = await TELAS[nome](); if (n === vez) tela.innerHTML = h; } catch (e) { if (n === vez) tela.innerHTML = `<h1>Não deu para abrir</h1><p>${esc(e.message)}</p>`; }
  }
  ouvir(window, "hashchange", () => { abrir().then(() => tela.focus()); scrollTo(0, 0); });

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
    else if (d.papel) { if (!await confirm(d.para === "admin" ? `${d.nome} vai poder mexer em toda a loja. Continuar?` : `Tirar o acesso de ${d.nome} ao painel?`)) return; await api("/admin/clientes/" + d.papel, "PATCH", { papel: d.para }); avisar("Acesso alterado."); abrir(); }
    else if (d.lida) { await api("/admin/mensagens/" + d.lida, "PATCH", { lida: d.valor === "true" }); abrir(); }
    else if (d.apagar) { if (!await confirm("Apagar esta mensagem?")) return; await api("/admin/mensagens/" + d.apagar, "DELETE"); abrir(); }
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
    if ("excluir" in b.dataset && await confirm(`Excluir "${editando.nome}"? Os pedidos antigos continuam guardados.`)) { await api("/admin/produtos/" + editando.id, "DELETE"); editor.close(); avisar("Planta excluída."); abrir(); }
  }));

  $(".lateral [data-tema]").addEventListener("click", () => { const r = document.documentElement; r.dataset.tema = r.dataset.tema === "escuro" ? "claro" : "escuro"; try { localStorage.setItem("verde:tema", r.dataset.tema); } catch { /* navegação privada */ } });
  $("[data-sair]").addEventListener("click", tentar(async () => { await api("/sair", "POST"); location.assign("/"); }));

  (async () => {
    try { const d = await api("/eu"); if (!d.usuario) return location.assign("/entrar?voltar=/admin"); csrf = d.csrf; eu = d.usuario; contar(await api("/admin/resumo")); await abrir(); } catch (e) { tela.innerHTML = `<h1>Não deu para abrir</h1><p>${esc(e.message)}</p>`; }
  })();
})();

  },
};
