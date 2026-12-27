/** VERDE INTERIOR — conta.js: entrar, criar conta, finalizar pedido e minha conta. */
"use strict";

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
  document.addEventListener("carrinho", resumo);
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
          <ul>${p.itens.map((i) => `<li><img src="${esc(i.imagem || "/imagens/marca.svg")}" alt=""><span>${i.quantidade} × ${esc(i.nome)}</span><b>${reais(i.preco * i.quantidade)}</b></li>`).join("")}</ul>
          <div class="linha"><span>${p.pagamento === "pix" ? "Pix" : "Cartão na entrega"}, frete ${p.frete ? reais(p.frete) : "grátis"}</span><b>${reais(p.total)}</b></div>
          ${p.situacao === "recebido" ? `<button class="link" type="button" data-cancelar="${p.id}">Cancelar pedido</button>` : ""}</article>`;
      }).join("") || `<p>Você ainda não fez nenhum pedido.</p><a href="/catalogo" class="botao botao-primario">Ver catálogo</a>`;
    } catch (e) { lista.innerHTML = `<p>${esc(e.message)}</p>`; }
  };
  carregar();
  if (/^\d+$/.test(novo || "")) { avisar(`Pedido ${novo} confirmado. Obrigado!`); history.replaceState(null, "", "/conta"); }
  lista.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-cancelar]");
    if (!b || !confirm("Cancelar este pedido?")) return;
    try { await api(`/pedidos/${b.dataset.cancelar}/cancelar`, { metodo: "POST" }); avisar("Pedido cancelado."); } catch (x) { avisar(x.message); }
    carregar();
  });
  $("[data-sair]").addEventListener("click", async () => { try { await api("/sair", { metodo: "POST" }); location.assign("/"); } catch (e) { avisar(e.message); } });
  ligarFormulario(dados, async (d) => { await api("/conta", { metodo: "PUT", corpo: d }); avisar("Dados salvos."); });
  ligarFormulario($("#form-senha"), async (d, f) => { await api("/conta/senha", { metodo: "POST", corpo: d }); f.reset(); avisar("Senha trocada."); });
}

[iniciarEntrar, iniciarFinalizar, iniciarConta].forEach((f) => f());
