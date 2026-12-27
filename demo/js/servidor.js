/* Demonstração da loja: faz no navegador o que o servidor e o banco fazem na versão publicada.
   Os dados ficam só neste navegador. */
"use strict";
{
  const V = window.VALIDAR, P = window.PAGINAS, raiz = document.documentElement, folha = document.getElementById("folha");
  const LOJA = { frete: 19.9, freteGratis: 199, maxPorItem: 10 }, CHAVE = "verde:previa";
  const c2 = (n) => Math.round(n * 100) / 100;

  /* ---------- banco de mentira ---------- */
  let B = null;
  try { B = JSON.parse(localStorage.getItem(CHAVE)); } catch { /* sem armazenamento */ }
  if (!B?.produtos) B = inicial();
  function guardar() { try { localStorage.setItem(CHAVE, JSON.stringify(B)); } catch { /* vale até fechar a página */ } }
  function inicial() {
    const b = { n: 100, eu: null, fotos: {}, mensagens: [], pedidos: [], usuarios: [],
      produtos: window.PLANTAS.map((p, i) => ({ preco_antigo: null, ativo: true, ...p, id: i + 1 })) };
    const antes = (h) => new Date(Date.now() - h * 36e5).toISOString();
    const gente = [["Administrador", "admin@exemplo.com", "admin"], ["Cliente de exemplo", "cliente@exemplo.com", "cliente"], ["Marina Lopes", "marina@exemplo.com", "cliente"], ["Caio Duarte", "caio@exemplo.com", "cliente"]];
    b.usuarios = gente.map(([nome, email, papel], i) => ({ id: i + 1, nome, email, papel, senha: null, telefone: papel === "admin" ? "" : "4100000000" + i, endereco: null, criado_em: antes(900 - i * 200) }));
    const end = { cep: "80000000", rua: "Rua de Exemplo", numero: "120", complemento: "", bairro: "Centro", cidade: "Curitiba", uf: "PR" };
    const pedir = (id, u, situacao, horas, itens) => {
      const dono = b.usuarios[u - 1], lista = itens.map(([slug, quantidade]) => { const p = b.produtos.find((x) => x.slug === slug); return { produto_id: p.id, nome: p.nome, preco: p.preco, quantidade, imagem: p.imagens[0] }; });
      const subtotal = c2(lista.reduce((s, i) => s + i.preco * i.quantidade, 0)), frete = subtotal >= LOJA.freteGratis ? 0 : LOJA.frete;
      b.pedidos.push({ id, numero: 1000 + id, usuario_id: u, situacao, subtotal, frete, total: c2(subtotal + frete), pagamento: id % 2 ? "pix" : "cartao", contato: { nome: dono.nome, email: dono.email, telefone: dono.telefone }, endereco: end, criado_em: antes(horas), itens: lista });
    };
    pedir(5, 3, "recebido", 2, [["monstera-deliciosa", 1], ["jiboia", 2]]);
    pedir(4, 4, "recebido", 7, [["haworthia-zebra", 3]]);
    pedir(3, 2, "separando", 28, [["zamioculca", 1], ["calathea-cascavel", 1], ["ficus-ginseng", 1]]);
    pedir(2, 3, "enviado", 74, [["espada-de-sao-jorge", 2]]);
    pedir(1, 4, "entregue", 210, [["trio-de-suculentas", 2], ["cacto-coroa-de-rei", 1]]);
    b.mensagens.push({ id: 1, nome: "Marina Lopes", email: "marina@exemplo.com", assunto: "duvida", texto: "A jiboia chegou com uma folha amarela. Preciso tirar?", lida: false, criado_em: antes(5) });
    return b;
  }
  const eu = () => B.usuarios.find((u) => u.id === B.eu) || null;
  const novoId = () => ++B.n;
  // as fotos viram endereços que esta página consegue abrir, e voltam ao original ao salvar
  const abrirFoto = (f) => (f.startsWith("/foto/") ? B.fotos[f] || "../public/imagens/marca.svg" : f.replace(/^\/imagens/, "../public/imagens"));
  const fecharFoto = (f) => (f.startsWith("data:") ? Object.keys(B.fotos).find((k) => B.fotos[k] === f) || "" : f.replace("../public/imagens", "/imagens"));
  const planta = (p) => ({ ...p, imagens: p.imagens.map(abrirFoto) });
  const pedido = (p) => ({ ...p, itens: p.itens.map((i) => ({ ...i, imagem: abrirFoto(i.imagem) })) });
  function publica(p) { const { estoque, ativo, ...r } = planta(p); return { ...r, max: Math.min(estoque, LOJA.maxPorItem), poucas: estoque > 0 && estoque <= 5 }; }
  const vitrine = () => B.produtos.filter((p) => p.ativo).sort((a, b) => b.destaque - a.destaque || a.id - b.id).map(publica);
  const misturar = async (email, senha) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email + "|" + senha)))].map((x) => x.toString(16).padStart(2, "0")).join("");

  class Falha extends Error { constructor(status, m) { super(m); this.status = status; } }
  const achar = (lista, id, m) => lista.find((x) => x.id === Number(id)) || (() => { throw new Falha(404, m); })();
  const recentes = (l) => [...l].sort((a, b) => b.criado_em.localeCompare(a.criado_em));

  function mudar(p, nova, cliente) {
    if (p.situacao === nova) return;
    if (p.situacao === "cancelado") throw new Falha(400, "Este pedido já foi cancelado.");
    if (cliente && p.situacao !== "recebido") throw new Falha(400, "O pedido já está sendo preparado. Fale com a gente pelo contato.");
    if (nova === "cancelado") {
      if (p.situacao === "entregue") throw new Falha(400, "Um pedido entregue não pode ser cancelado.");
      p.itens.forEach((i) => { const x = B.produtos.find((q) => q.id === i.produto_id); if (x) x.estoque += i.quantidade; });
    }
    p.situacao = nova;
  }

  /* ---------- as mesmas rotas da API ---------- */
  async function api(metodo, caminho, b) {
    const u = eu(), [, r1, r2, r3] = caminho.split("/"), rota = `${metodo} /${r1}`;
    if (rota === "GET /eu") return { usuario: u, csrf: "previa" };
    if (rota === "GET /produtos") return vitrine();
    if (rota === "POST /sair") { B.eu = null; return {}; }
    if (rota === "POST /cadastro") {
      const nome = V.texto(b.nome, 80, "Nome", { obrigatorio: true, min: 2 }), email = V.email(b.email), senha = await misturar(email, V.senha(b.senha));
      if (B.usuarios.some((x) => x.email === email)) throw new Falha(409, "Já existe uma conta com este e-mail. Tente entrar.");
      const n = { id: novoId(), nome, email, senha, papel: "cliente", telefone: "", endereco: null, criado_em: new Date().toISOString() };
      B.usuarios.push(n); B.eu = n.id;
      return { papel: n.papel };
    }
    if (rota === "POST /entrar") {
      const email = String(b.email).trim().toLowerCase(), x = B.usuarios.find((q) => q.email === email);
      if (!x?.senha || x.senha !== (await misturar(email, b.senha))) throw new Falha(401, "E-mail ou senha incorretos.");
      B.eu = x.id;
      return { papel: x.papel };
    }
    if (rota === "POST /contato") {
      B.mensagens.push({ id: novoId(), nome: V.texto(b.nome, 80, "Nome", { obrigatorio: true }), email: V.email(b.email), assunto: V.opcao(b.assunto, ["duvida", "troca", "entrega", "parceria"], "Assunto"), texto: V.texto(b.mensagem, 2000, "Mensagem", { min: 10 }), lida: false, criado_em: new Date().toISOString() });
      return {};
    }
    if (!u) throw new Falha(401, "Entre na sua conta para continuar.");
    if (rota === "GET /pedidos") return recentes(B.pedidos.filter((p) => p.usuario_id === u.id)).map(pedido);
    if (rota === "POST /pedidos" && r3 === "cancelar") { const p = achar(B.pedidos, r2, "Pedido não encontrado."); if (p.usuario_id !== u.id) throw new Falha(404, "Pedido não encontrado."); mudar(p, "cancelado", true); return {}; }
    if (rota === "POST /pedidos") return comprar(u, b);
    if (rota === "PUT /conta") { u.nome = V.texto(b.nome, 80, "Nome", { obrigatorio: true, min: 2 }); u.telefone = V.telefone(b.telefone); return {}; }
    if (rota === "POST /conta") {
      if (!u.senha) throw new Falha(400, "As contas de exemplo não têm senha. Crie uma conta para testar esta parte.");
      if (u.senha !== (await misturar(u.email, b.atual))) throw new Falha(400, "A senha atual está incorreta.");
      u.senha = await misturar(u.email, V.senha(b.nova));
      return {};
    }
    if (r1 !== "admin") throw new Falha(404, "Rota não encontrada.");
    if (u.papel !== "admin") throw new Falha(403, "Só administradores podem fazer isso.");
    return painel(metodo, r2, r3, b, u);
  }
  function comprar(u, b) {
    const contato = { nome: V.texto(b.nome, 80, "Nome", { obrigatorio: true }), email: u.email, telefone: V.telefone(b.telefone, true) }, endereco = V.endereco(b.endereco);
    const pagamento = V.opcao(b.pagamento, ["pix", "cartao"], "Pagamento");
    if (!b.itens?.length) throw new Falha(400, "Seu carrinho está vazio.");
    const linhas = b.itens.map((i) => {
      const p = B.produtos.find((x) => x.id === i.id && x.ativo), q = V.inteiro(i.quantidade, "Quantidade", 1, LOJA.maxPorItem);
      if (!p) throw new Falha(400, "Uma das plantas saiu do catálogo. Confira o carrinho.");
      if (p.estoque < q) throw new Falha(400, p.estoque ? `Só temos ${p.estoque} de "${p.nome}". Ajuste a quantidade.` : `"${p.nome}" esgotou. Tire do carrinho para continuar.`);
      return [p, q];
    });
    linhas.forEach(([p, q]) => { p.estoque -= q; });
    const subtotal = c2(linhas.reduce((s, [p, q]) => s + p.preco * q, 0)), frete = subtotal >= LOJA.freteGratis ? 0 : LOJA.frete, id = Math.max(0, ...B.pedidos.map((p) => p.id)) + 1;
    B.pedidos.push({ id, numero: 1000 + id, usuario_id: u.id, situacao: "recebido", subtotal, frete, total: c2(subtotal + frete), pagamento, contato, endereco, criado_em: new Date().toISOString(), itens: linhas.map(([p, q]) => ({ produto_id: p.id, nome: p.nome, preco: p.preco, quantidade: q, imagem: p.imagens[0] || "" })) });
    Object.assign(u, { endereco, telefone: contato.telefone });
    return { numero: 1000 + id };
  }
  async function painel(metodo, parte, id, b, u) {
    const rota = `${metodo} ${parte}`, validos = B.pedidos.filter((p) => p.situacao !== "cancelado");
    if (rota === "GET resumo") {
      const mes = validos.filter((p) => Date.now() - new Date(p.criado_em) < 30 * 864e5), soma = {};
      validos.forEach((p) => p.itens.forEach((i) => { soma[i.nome] ||= { nome: i.nome, qtd: 0, imagem: abrirFoto(i.imagem) }; soma[i.nome].qtd += i.quantidade; }));
      return { vendas: mes.reduce((s, p) => s + p.total, 0), pedidos: mes.length, preparar: B.pedidos.filter((p) => ["recebido", "separando"].includes(p.situacao)).length, clientes: B.usuarios.filter((x) => x.papel === "cliente").length, mensagens: B.mensagens.filter((m) => !m.lida).length,
        baixo: B.produtos.filter((p) => p.ativo && p.estoque <= 6).sort((x, y) => x.estoque - y.estoque).slice(0, 8).map(planta), vendidos: Object.values(soma).sort((x, y) => y.qtd - x.qtd).slice(0, 5) };
    }
    if (rota === "GET produtos") return [...B.produtos].sort((x, y) => y.id - x.id).map(planta);
    if (rota === "POST produtos" || rota === "PUT produtos") {
      const p = V.produto({ ...b, imagens: b.imagens.map(fecharFoto) });
      if (id) return planta(Object.assign(achar(B.produtos, id, "Planta não encontrada."), p));
      const base = V.slugar(p.nome);
      let slug = base;
      for (let n = 2; B.produtos.some((x) => x.slug === slug); n++) slug = `${base}-${n}`;
      B.produtos.push({ ...p, slug, id: novoId() });
      return {};
    }
    if (rota === "DELETE produtos") { achar(B.produtos, id, "Planta não encontrada."); B.produtos = B.produtos.filter((p) => p.id !== Number(id)); return {}; }
    if (rota === "POST fotos") {
      const img = await createImageBitmap(b.get("foto")), e = Math.min(1, 800 / Math.max(img.width, img.height)), t = document.createElement("canvas");
      t.width = img.width * e; t.height = img.height * e;
      t.getContext("2d").drawImage(img, 0, 0, t.width, t.height);
      const chave = "/foto/" + crypto.randomUUID();
      B.fotos[chave] = t.toDataURL("image/jpeg", 0.8);
      return { url: B.fotos[chave] };
    }
    if (rota === "GET pedidos") return recentes(B.pedidos).map(pedido);
    if (rota === "PATCH pedidos") { mudar(achar(B.pedidos, id, "Pedido não encontrado."), b.situacao); return {}; }
    if (rota === "GET clientes") return recentes(B.usuarios).map(({ senha, ...x }) => { const l = validos.filter((p) => p.usuario_id === x.id); return { ...x, pedidos: l.length, gasto: l.reduce((s, p) => s + p.total, 0) }; });
    if (rota === "PATCH clientes") { if (Number(id) === u.id) throw new Falha(400, "Você não pode mudar o seu próprio acesso."); achar(B.usuarios, id, "Conta não encontrada.").papel = b.papel; return {}; }
    if (rota === "GET mensagens") return recentes(B.mensagens);
    if (rota === "PATCH mensagens") { achar(B.mensagens, id, "Mensagem não encontrada.").lida = b.lida; return {}; }
    if (rota === "DELETE mensagens") { B.mensagens = B.mensagens.filter((m) => m.id !== Number(id)); return {}; }
    throw new Falha(404, "Rota não encontrada.");
  }
  async function buscar(url, o = {}) {
    if (!url.startsWith("/api/")) throw new Error("Sem acesso a outros sites nesta prévia.");
    let status = 200, dados;
    try { dados = await api(o.method || "GET", url.slice(4), typeof o.body === "string" ? JSON.parse(o.body) : o.body || {}); guardar(); } catch (e) {
      if (!(e instanceof Falha || e instanceof V.ErroValidacao)) console.error(e);
      status = e.status || (e instanceof V.ErroValidacao ? 400 : 500);
      dados = { erro: status === 500 ? "Algo deu errado. Tente de novo." : e.message };
    }
    const copia = structuredClone(dados);
    return { ok: status < 400, status, json: async () => copia };
  }

  /* ---------- páginas ---------- */
  const TITULOS = { inicio: "Verde Interior: loja de plantas", catalogo: "Catálogo de plantas", sobre: "Sobre nós", contato: "Contato", entrar: "Entrar ou criar conta", conta: "Minha conta", finalizar: "Finalizar pedido", "nao-achei": "Página não encontrada" };
  let onde = new URL("https://loja/"), pagina = null, aoMudarHash = null;
  const paraHash = (u) => (u.pathname === "/" ? "" : u.pathname === "/admin" ? "painel" + (u.hash ? "-" + u.hash.slice(1) : "") : u.pathname.slice(1).replace("/", "-"));
  const deHash = (h) => { h = h.replace(/^#/, ""); return !h || h === "inicio" ? "/" : h.startsWith("painel") ? "/admin" + (h[6] ? "#" + h.slice(7) : "") : h.startsWith("produto-") ? "/produto/" + h.slice(8) : "/" + h; };

  function ir(url, { trocar = false } = {}) {
    const novo = new URL(url, onde), u = eu(), so = ["/conta", "/finalizar", "/admin"];
    if (!u && so.includes(novo.pathname)) return ir("/entrar?voltar=" + novo.pathname, { trocar });
    if (u && novo.pathname === "/entrar") return ir(u.papel === "admin" ? "/admin" : "/conta", { trocar });
    if (u && u.papel !== "admin" && novo.pathname === "/admin") return ir("/conta", { trocar });
    const soHash = pagina && aoMudarHash && novo.pathname === "/admin" && onde.pathname === "/admin" && novo.hash;
    onde = novo;
    const h = "#" + (paraHash(novo) || "inicio");
    if (location.hash !== h && !(h === "#inicio" && !location.hash)) { try { history[trocar ? "replaceState" : "pushState"](null, "", h); } catch { location.hash = h; } }
    if (soHash) return aoMudarHash();
    desenhar();
  }
  function perguntar(texto) {
    const d = document.getElementById("pergunta");
    d.querySelector("p").textContent = texto;
    d.returnValue = "nao";
    d.onclick = (e) => { if (e.target.value) d.close(e.target.value); };
    d.showModal();
    return new Promise((ok) => { d.onclose = () => ok(d.returnValue === "sim"); });
  }
  function desenhar() {
    pagina?.abort();
    pagina = new AbortController();
    aoMudarHash = null;
    const { signal } = pagina, u = eu(), admin = onde.pathname === "/admin", [, a, slug] = onde.pathname.split("/");
    const item = a === "produto" && B.produtos.find((p) => p.slug === slug && p.ativo);
    const nome = admin ? "admin" : item ? "produto" : !a ? "inicio" : a !== "produto" && TITULOS[a] ? a : "nao-achei";
    document.getElementById("css-painel").media = admin ? "all" : "not all";
    folha.className = admin ? "painel" : "pagina-" + nome;
    document.title = admin ? "Painel | Verde Interior" : item ? `${item.nome} | Verde Interior` : TITULOS[nome] + (a ? " | Verde Interior" : "");
    if (admin) folha.innerHTML = P.admin;
    else {
      const dados = { loja: LOJA, produtos: vitrine(), usuario: u && { nome: u.nome, papel: u.papel }, ...(item ? { produto: publica(item) } : {}), ...(u ? { cliente: { nome: u.nome, email: u.email, telefone: u.telefone, endereco: u.endereco } } : {}) };
      const t = { PAGINA: nome, CONTEUDO: P[nome], CONTA: u ? V.texto(u.nome, 80, "").split(" ")[0].replace(/[&<>"]/g, "") : "Entrar", CONTA_LINK: u ? (u.papel === "admin" ? "/admin" : "/conta") : "/entrar", ANO: new Date().getFullYear(), FRETE_GRATIS: `R$ ${LOJA.freteGratis}`, DADOS: JSON.stringify(dados).replace(/</g, "\\u003c") };
      folha.innerHTML = P.base.replace(/\{\{(\w+)\}\}/g, (_m, k) => t[k] ?? "");
    }
    scrollTo({ top: 0, behavior: "instant" });
    const lugar = { get pathname() { return onde.pathname; }, get search() { return onde.search; }, get hash() { return onde.hash; }, assign: (x) => ir(x) };
    const historico = { replaceState: (_a, _b, x) => { onde = new URL(x, onde); } };
    const ouvir = (alvo, tipo, fn, o) => { if (tipo === "hashchange") aoMudarHash = fn; else alvo.addEventListener(tipo, fn, { ...o, signal }); };
    window.TELAS[admin ? "painel" : "loja"](lugar, historico, perguntar, ouvir, buscar);
    if (!admin && onde.hash) document.getElementById(onde.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  }

  document.addEventListener("click", (e) => {
    const teste = e.target.closest("[data-experimentar]");
    if (teste) {
      B.eu = teste.dataset.experimentar === "admin" ? 1 : 2;
      guardar();
      const volta = onde.searchParams.get("voltar");
      return ir(B.eu === 1 ? "/admin" : volta === "/finalizar" ? volta : "/conta");
    }
    const a = e.target.closest("a[href]");
    if (!a) return;
    const x = a.getAttribute("href");
    if (x.startsWith("/")) { e.preventDefault(); ir(x); }
    else if (x.startsWith("#")) {
      e.preventDefault();
      if (onde.pathname === "/admin") ir("/admin" + x);
      else document.querySelector(x)?.scrollIntoView();
    }
  });
  const voltarOuAvancar = () => { const x = deHash(location.hash), n = new URL(x, onde); if (n.pathname + n.hash !== onde.pathname + onde.hash) ir(x, { trocar: true }); };
  addEventListener("popstate", voltarOuAvancar);
  addEventListener("hashchange", voltarOuAvancar);

  /* ---------- tema: a escolha da pessoa vale mais; sem ela, segue o aparelho ---------- */
  const tema = () => {
    let salvo = null;
    try { salvo = localStorage.getItem("verde:tema"); } catch { /* sem armazenamento */ }
    if (salvo || !raiz.dataset.tema) raiz.dataset.tema = salvo || (((matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark" ? "escuro" : "claro");
  };
  tema();

  ir(deHash(location.hash), { trocar: true });
}
