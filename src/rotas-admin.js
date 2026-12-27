// API do painel. Tudo aqui exige login de administrador, menos o primeiro acesso.
const express = require('express');
const multer = require('multer');
const db = require('./db');
const auth = require('./auth');
const v = require('./validar');
const loja = require('./loja');
const { h, limite } = require('./rotas-publicas');

const r = express.Router();
r.use((_q, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
const temAdmin = async (q = db) => (await q.query(`SELECT EXISTS (SELECT 1 FROM usuarios WHERE papel = 'admin') AS tem`)).rows[0].tem;
const id = (req) => v.inteiro(req.params.id, 'Código', 1, 2147483647);

// Primeiro acesso: só existe enquanto não há administrador, e exige o código SETUP_TOKEN da hospedagem.
r.post('/primeiro-acesso', limite(15, 10, 'Muitas tentativas. Aguarde 15 minutos.'), h(async (req, res) => {
  const codigo = process.env.SETUP_TOKEN || '';
  const b = req.body || {};
  if (codigo.length < 12) return res.status(403).json({ erro: 'Defina SETUP_TOKEN (mínimo de 12 caracteres) nas variáveis da hospedagem.' });
  if (typeof b.codigo !== 'string' || !auth.iguais(b.codigo, codigo)) return res.status(403).json({ erro: 'Código de configuração incorreto.' });
  const nome = v.texto(b.nome, 80, 'Nome', { obrigatorio: true });
  const email = v.email(b.email);
  const hash = await auth.hashSenha(v.senha(b.senha));
  const u = await db.tx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(727002)');
    if (await temAdmin(c)) return null;
    return (await c.query(`INSERT INTO usuarios (nome, email, senha_hash, papel) VALUES ($1,$2,$3,'admin') ON CONFLICT (email) DO NOTHING RETURNING *`, [nome, email, hash])).rows[0] || 'email';
  });
  if (!u) return res.status(409).json({ erro: 'O primeiro acesso já foi feito. Entre com seu e-mail e senha.' });
  if (u === 'email') return res.status(409).json({ erro: 'Este e-mail já tem conta de cliente. Use outro.' });
  await auth.abrirSessao(res, u);
  res.status(201).json({ ok: true });
}));

r.use(auth.exigirLogin, auth.exigirAdmin);

r.get('/resumo', h(async (_q, res) => {
  const { rows: [n] } = await db.query(`SELECT
    (SELECT COALESCE(sum(total),0)::float FROM pedidos WHERE situacao <> 'cancelado' AND criado_em > now() - interval '30 days') AS vendas,
    (SELECT count(*)::int FROM pedidos WHERE situacao <> 'cancelado' AND criado_em > now() - interval '30 days') AS pedidos,
    (SELECT count(*)::int FROM pedidos WHERE situacao IN ('recebido','separando')) AS preparar,
    (SELECT count(*)::int FROM usuarios WHERE papel = 'cliente') AS clientes,
    (SELECT count(*)::int FROM mensagens WHERE NOT lida) AS mensagens`);
  const { rows: baixo } = await db.query('SELECT id, nome, estoque, imagens FROM produtos WHERE ativo AND estoque <= 6 ORDER BY estoque, nome LIMIT 8');
  const { rows: vendidos } = await db.query(`SELECT i.nome, sum(i.quantidade)::int AS qtd, max(i.imagem) AS imagem FROM pedido_itens i JOIN pedidos p ON p.id = i.pedido_id
    WHERE p.situacao <> 'cancelado' GROUP BY i.nome ORDER BY qtd DESC, i.nome LIMIT 5`);
  res.json({ ...n, baixo, vendidos });
}));

/* Plantas */
r.get('/produtos', h(async (_q, res) => res.json((await db.query('SELECT * FROM produtos ORDER BY id DESC')).rows.map(loja.completo))));

const CAMPOS = ['nome', 'cientifico', 'categoria', 'preco', 'preco_antigo', 'estoque', 'luz', 'agua', 'dificuldade', 'altura', 'pet', 'descricao', 'dicas', 'imagens', 'destaque', 'ativo'];
r.post('/produtos', h(async (req, res) => {
  const p = v.produto(req.body || {});
  const base = v.slugar(p.nome);
  for (let n = 1; ; n++) { // nomes repetidos ganham -2, -3...
    const { rows: [novo] } = await db.query(`INSERT INTO produtos (slug, ${CAMPOS.join(',')}) VALUES ($1,${CAMPOS.map((_c, i) => '$' + (i + 2)).join(',')})
      ON CONFLICT (slug) DO NOTHING RETURNING *`, [n > 1 ? `${base}-${n}` : base, ...CAMPOS.map((c) => p[c])]);
    if (novo) return res.status(201).json(loja.completo(novo));
  }
}));
r.put('/produtos/:id', h(async (req, res) => {
  const p = v.produto(req.body || {});
  const { rows: [x] } = await db.query(`UPDATE produtos SET ${CAMPOS.map((c, i) => `${c}=$${i + 2}`).join(',')} WHERE id=$1 RETURNING *`, [id(req), ...CAMPOS.map((c) => p[c])]);
  if (!x) return res.status(404).json({ erro: 'Planta não encontrada.' });
  res.json(loja.completo(x));
}));
r.delete('/produtos/:id', h(async (req, res) => {
  const x = await db.query('DELETE FROM produtos WHERE id = $1', [id(req)]);
  if (!x.rowCount) return res.status(404).json({ erro: 'Planta não encontrada.' });
  res.json({ ok: true });
}));

/* Fotos: o tipo é conferido pelos primeiros bytes, não pela extensão. Limite da Vercel: 4,5 MB. */
const envio = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4 * 1024 * 1024, files: 1 } }).single('foto');
function tipo(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 0x1a, 10]))) return 'image/png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}
r.post('/fotos', (req, res, next) => envio(req, res, (err) => {
  if (err) return res.status(400).json({ erro: err.code === 'LIMIT_FILE_SIZE' ? 'A foto pode ter no máximo 4 MB.' : 'Não foi possível ler a foto.' });
  const mime = req.file && tipo(req.file.buffer);
  if (!mime) return res.status(400).json({ erro: 'Envie uma foto JPG, PNG ou WEBP.' });
  db.query('INSERT INTO fotos (mime, dados) VALUES ($1,$2) RETURNING id', [mime, req.file.buffer]).then(({ rows }) => res.status(201).json({ url: `/foto/${rows[0].id}` }), next);
}));

/* Pedidos */
r.get('/pedidos', h(async (_q, res) => res.json((await db.query(`${loja.PEDIDO_SQL} ORDER BY p.criado_em DESC LIMIT 300`)).rows.map(loja.formatarPedido))));
r.patch('/pedidos/:id', h(async (req, res) => {
  const nova = v.opcao(req.body?.situacao, ['recebido', 'separando', 'enviado', 'entregue', 'cancelado'], 'Situação');
  if (!(await loja.mudarSituacao(id(req), nova))) return res.status(404).json({ erro: 'Pedido não encontrado.' });
  res.json({ ok: true });
}));

/* Clientes */
r.get('/clientes', h(async (_q, res) => res.json((await db.query(`SELECT u.id, u.nome, u.email, u.telefone, u.papel, u.criado_em,
    count(p.id)::int AS pedidos, COALESCE(sum(p.total),0)::float AS gasto
    FROM usuarios u LEFT JOIN pedidos p ON p.usuario_id = u.id AND p.situacao <> 'cancelado' GROUP BY u.id ORDER BY u.criado_em DESC LIMIT 500`)).rows)));
r.patch('/clientes/:id', h(async (req, res) => {
  const alvo = id(req);
  const papel = v.opcao(req.body?.papel, ['cliente', 'admin'], 'Papel');
  if (alvo === req.usuario.id) throw new v.ErroValidacao('Você não pode mudar o seu próprio acesso.');
  const x = await db.query('UPDATE usuarios SET papel = $2 WHERE id = $1', [alvo, papel]);
  if (!x.rowCount) return res.status(404).json({ erro: 'Conta não encontrada.' });
  await db.query('DELETE FROM sessoes WHERE usuario_id = $1', [alvo]); // entra de novo já com o novo acesso
  res.json({ ok: true });
}));

/* Mensagens do contato */
r.get('/mensagens', h(async (_q, res) => res.json((await db.query('SELECT * FROM mensagens ORDER BY criado_em DESC LIMIT 300')).rows)));
r.patch('/mensagens/:id', h(async (req, res) => { await db.query('UPDATE mensagens SET lida = $2 WHERE id = $1', [id(req), req.body?.lida === true]); res.json({ ok: true }); }));
r.delete('/mensagens/:id', h(async (req, res) => { await db.query('DELETE FROM mensagens WHERE id = $1', [id(req)]); res.json({ ok: true }); }));

module.exports = { rotas: r, temAdmin };
