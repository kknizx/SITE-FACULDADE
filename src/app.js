// Aplicação Express: usada no seu computador (server.js) e na Vercel (api/index.js).
const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const db = require('./db');
const auth = require('./auth');
const loja = require('./loja');
const { ErroValidacao, UUID } = require('./validar');
const iniciar = require('./iniciar');
const publicas = require('./rotas-publicas');
const admin = require('./rotas-admin');

const PROD = process.env.NODE_ENV === 'production';
const RAIZ = path.join(__dirname, '..');
const { h } = publicas;
const app = express();
app.set('trust proxy', PROD ? 1 : 0);
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: { useDefaults: false, directives: {
    'default-src': ["'self'"], 'script-src': ["'self'"], 'style-src': ["'self'"], 'style-src-attr': ["'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:'], 'connect-src': ["'self'", 'https://viacep.com.br'], 'object-src': ["'none'"],
    'base-uri': ["'self'"], 'form-action': ["'self'"], 'frame-ancestors': ["'none'"], ...(PROD ? { 'upgrade-insecure-requests': [] } : {}),
  } },
  strictTransportSecurity: PROD ? { maxAge: 15552000 } : false,
}));

app.use(express.static(path.join(RAIZ, 'public'), { index: false, maxAge: PROD ? '1h' : 0 }));

// Alterações só valem se vierem do próprio site.
app.use('/api', (req, res, next) => {
  const origem = req.get('origin');
  if (['GET', 'HEAD'].includes(req.method) || !origin(origem, req)) return next();
  res.status(403).json({ erro: 'Origem não permitida.' });
});
function origin(o, req) { return !!o && o !== `${req.protocol}://${req.get('host')}`; }

// Na Vercel não há "início do servidor": as tabelas são conferidas na primeira visita de cada instância.
let pronto = null;
app.use((_q, _s, next) => {
  pronto ||= iniciar().catch((e) => { pronto = null; throw e; });
  pronto.then(() => next(), next);
});
app.use(express.json({ limit: '100kb' }), cookieParser(), auth.carregarSessao);

app.get('/api/limpeza', h(async (req, res) => {
  const s = process.env.CRON_SECRET || '';
  if (!s || !auth.iguais(req.get('authorization') || '', `Bearer ${s}`)) return res.status(404).json({ erro: 'Rota não encontrada.' });
  await db.query('DELETE FROM sessoes WHERE expira_em < now()');
  const r = await db.query(`DELETE FROM fotos f WHERE criado_em < now() - interval '1 day'
    AND NOT EXISTS (SELECT 1 FROM produtos p WHERE '/foto/' || f.id = ANY(p.imagens)) AND NOT EXISTS (SELECT 1 FROM pedido_itens i WHERE i.imagem = '/foto/' || f.id)`);
  res.json({ fotos_removidas: r.rowCount });
}));
app.use('/api/admin', admin.rotas);
app.use('/api', publicas.rotas, (_q, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

app.get('/foto/:id', h(async (req, res) => {
  const { rows: [f] } = UUID.test(req.params.id) ? await db.query('SELECT mime, dados FROM fotos WHERE id = $1', [req.params.id]) : { rows: [] };
  if (!f) return res.status(404).end();
  res.set({ 'Content-Type': f.mime, 'Cache-Control': 'public, max-age=31536000, immutable' }).send(f.dados);
}));

/* Páginas: o cabeçalho e o rodapé ficam em paginas/base.html, uma vez só. */
const cache = {};
const ler = (n) => (PROD && cache[n]) || (cache[n] = fs.readFileSync(path.join(RAIZ, 'paginas', n + '.html'), 'utf8'));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const base = (req) => (process.env.ENDERECO_SITE || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');

async function pagina(req, res, nome, { titulo, descricao = '', dados = {}, status = 200, indexar = true, foto = '/imagens/sala-m.webp', extra = '' }) {
  const u = req.usuario;
  const d = { loja: loja.LOJA, produtos: await loja.produtosPublicos(), usuario: u ? { nome: u.nome, papel: u.papel } : null, ...dados };
  const troca = {
    TITULO: esc(titulo), DESCRICAO: esc(descricao), PAGINA: nome, URL: esc(base(req) + req.path), FOTO: esc(base(req) + foto),
    ROBOS: indexar ? 'index, follow' : 'noindex', DADOS: json(d), EXTRA: extra, CONTEUDO: ler(nome),
    CONTA: u ? esc(u.nome.split(' ')[0]) : 'Entrar', CONTA_LINK: u ? (u.papel === 'admin' ? '/admin' : '/conta') : '/entrar', ANO: new Date().getFullYear(),
    FRETE_GRATIS: `R$ ${loja.LOJA.freteGratis}`,
  };
  res.status(status).set('Cache-Control', 'no-store').type('html').send(ler('base').replace(/\{\{(\w+)\}\}/g, (_m, k) => troca[k] ?? ''));
}
const PAGINAS = {
  '/': ['inicio', 'Verde Interior: plantas de interior fáceis de cuidar', 'Plantas de interior escolhidas para quem está começando, com etiquetas de cuidado que explicam luz, água e dificuldade.'],
  '/catalogo': ['catalogo', 'Catálogo de plantas | Verde Interior', 'Folhagens, suculentas e trepadeiras. Filtre por luz, categoria e plantas seguras para cães e gatos.'],
  '/sobre': ['sobre', 'Sobre nós | Verde Interior', 'Uma loja pensada para quem mata cactos. Conheça a Verde Interior.'],
  '/contato': ['contato', 'Contato | Verde Interior', 'Dúvidas sobre cuidados, trocas, entregas e parcerias. Resposta em até 2 dias úteis.'],
};
for (const [rota, [nome, titulo, descricao]] of Object.entries(PAGINAS)) app.get(rota, h((req, res) => pagina(req, res, nome, { titulo, descricao })));

app.get('/produto/:slug', h(async (req, res, next) => {
  const { rows: [linha] } = await db.query('SELECT * FROM produtos WHERE slug = $1 AND ativo', [req.params.slug]);
  if (!linha) return next();
  const p = loja.publico(linha);
  const ficha = { '@context': 'https://schema.org', '@type': 'Product', name: p.nome, description: p.descricao, image: p.imagens.map((i) => base(req) + i),
    offers: { '@type': 'Offer', price: p.preco, priceCurrency: 'BRL', availability: `https://schema.org/${p.max ? 'InStock' : 'OutOfStock'}` } };
  return pagina(req, res, 'produto', { titulo: `${p.nome} | Verde Interior`, descricao: p.descricao.slice(0, 160), dados: { produto: p }, foto: p.imagens[0], extra: `<script type="application/ld+json">${json(ficha)}</script>` });
}));

const paraEntrar = (req) => `/entrar?voltar=${encodeURIComponent(req.path)}`;
app.get('/entrar', h(async (req, res) => (req.usuario ? res.redirect(req.usuario.papel === 'admin' ? '/admin' : '/conta') : pagina(req, res, 'entrar', { titulo: 'Entrar ou criar conta | Verde Interior', indexar: false }))));
app.get('/finalizar', h(async (req, res) => {
  if (!req.usuario) return res.redirect(paraEntrar(req));
  const { nome, email, telefone, endereco } = req.usuario;
  return pagina(req, res, 'finalizar', { titulo: 'Finalizar pedido | Verde Interior', indexar: false, dados: { cliente: { nome, email, telefone, endereco } } });
}));
app.get('/conta', h(async (req, res) => {
  if (!req.usuario) return res.redirect(paraEntrar(req));
  const { nome, email, telefone } = req.usuario;
  return pagina(req, res, 'conta', { titulo: 'Minha conta | Verde Interior', indexar: false, dados: { cliente: { nome, email, telefone } } });
}));
app.get('/admin', h(async (req, res) => {
  const primeiro = !(await admin.temAdmin());
  if (!primeiro && !req.usuario) return res.redirect(paraEntrar(req));
  if (!primeiro && req.usuario.papel !== 'admin') return res.redirect('/conta');
  res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }).type('html').send(ler(primeiro ? 'primeiro-acesso' : 'admin'));
}));

// Endereços antigos da primeira versão continuam funcionando.
for (const [de, para] of Object.entries({ index: '/', catalogo: '/catalogo', sobre: '/sobre', contato: '/contato', produto: '/produto/monstera-deliciosa' })) app.get(`/${de}.html`, (_q, res) => res.redirect(301, para));

app.get('/robots.txt', (req, res) => res.type('text').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /conta\nDisallow: /finalizar\nSitemap: ${base(req)}/sitemap.xml\n`));
app.get('/sitemap.xml', h(async (req, res) => {
  const urls = [...Object.keys(PAGINAS), ...(await loja.produtosPublicos()).map((p) => `/produto/${p.slug}`)];
  res.type('xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(base(req) + u)}</loc></url>`).join('\n')}\n</urlset>\n`);
}));
app.use(h((req, res) => pagina(req, res, 'nao-achei', { titulo: 'Página não encontrada | Verde Interior', status: 404, indexar: false })));

// Erros: detalhes ficam no servidor, nunca no navegador.
app.use((err, req, res, _next) => {
  const api = req.path.startsWith('/api');
  if (err instanceof ErroValidacao) return res.status(400).json({ erro: err.message });
  if (api && err.status >= 400 && err.status < 500) return res.status(err.status).json({ erro: 'Dados inválidos.' });
  console.error(err);
  if (api) return res.status(500).json({ erro: 'Algo falhou do nosso lado. Tente de novo.' });
  res.status(500).type('text').send('A loja não conseguiu abrir agora. Tente de novo em instantes.');
});
module.exports = app;
