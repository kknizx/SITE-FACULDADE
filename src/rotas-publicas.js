// API do site: contas, pedidos do cliente e contato.
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const db = require('./db');
const auth = require('./auth');
const v = require('./validar');
const loja = require('./loja');

const r = express.Router();
const h = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const limite = (min, n, erro) => rateLimit({ windowMs: min * 60e3, limit: n, standardHeaders: 'draft-7', legacyHeaders: false, message: { erro } });

r.use((_q, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

r.get('/produtos', h(async (_q, res) => res.json(await loja.produtosPublicos())));
r.get('/eu', (req, res) => res.json({ usuario: req.usuario || null, csrf: req.csrf || null }));

r.post('/cadastro', limite(60, 10, 'Muitos cadastros deste endereço. Tente mais tarde.'), h(async (req, res) => {
  const b = req.body || {};
  const nome = v.texto(b.nome, 80, 'Nome', { obrigatorio: true, min: 2 });
  const email = v.email(b.email);
  const hash = await auth.hashSenha(v.senha(b.senha));
  const { rows: [u] } = await db.query(`INSERT INTO usuarios (nome, email, senha_hash) VALUES ($1,$2,$3)
    ON CONFLICT (email) DO NOTHING RETURNING *`, [nome, email, hash]);
  if (!u) return res.status(409).json({ erro: 'Já existe uma conta com este e-mail. Tente entrar.' });
  await auth.abrirSessao(res, u);
  res.status(201).json({ papel: u.papel });
}));

r.post('/entrar', limite(15, 15, 'Muitas tentativas. Aguarde 15 minutos.'), h(async (req, res) => {
  const { email, senha } = req.body || {};
  if (typeof email !== 'string' || typeof senha !== 'string' || email.length > 120 || senha.length > 200) return res.status(400).json({ erro: 'Informe e-mail e senha.' });
  const out = await auth.conferirLogin(email.trim().toLowerCase(), senha);
  if (out.erro) return res.status(401).json({ erro: out.erro });
  await auth.abrirSessao(res, out.usuario);
  res.json({ papel: out.usuario.papel });
}));

r.post('/contato', limite(15, 5, 'Você já enviou várias mensagens. Aguarde alguns minutos.'), h(async (req, res) => {
  const b = req.body || {};
  await db.query('INSERT INTO mensagens (nome, email, assunto, texto) VALUES ($1,$2,$3,$4)', [
    v.texto(b.nome, 80, 'Nome', { obrigatorio: true }), v.email(b.email),
    v.opcao(b.assunto, ['duvida', 'troca', 'entrega', 'parceria'], 'Assunto'), v.texto(b.mensagem, 2000, 'Mensagem', { min: 10 })]);
  res.status(201).json({ ok: true });
}));

r.post('/sair', h(async (req, res) => { await auth.sair(req, res); res.json({ ok: true }); }));

/* Daqui para baixo, só com login */
r.use(['/pedidos', '/conta'], auth.exigirLogin);

r.get('/pedidos', h(async (req, res) => {
  const { rows } = await db.query(`${loja.PEDIDO_SQL} WHERE p.usuario_id = $1 ORDER BY p.criado_em DESC LIMIT 100`, [req.usuario.id]);
  res.json(rows.map(loja.formatarPedido));
}));
r.post('/pedidos', limite(60, 20, 'Muitos pedidos em pouco tempo. Tente mais tarde.'), h(async (req, res) => res.status(201).json(await loja.criarPedido(req.usuario, req.body || {}))));
r.post('/pedidos/:id/cancelar', h(async (req, res) => {
  const p = await loja.mudarSituacao(v.inteiro(req.params.id, 'Pedido', 1, 2147483647), 'cancelado', { usuarioId: req.usuario.id });
  if (!p) return res.status(404).json({ erro: 'Pedido não encontrado.' });
  res.json({ ok: true });
}));

r.put('/conta', h(async (req, res) => {
  const b = req.body || {};
  await db.query('UPDATE usuarios SET nome = $2, telefone = $3 WHERE id = $1', [req.usuario.id, v.texto(b.nome, 80, 'Nome', { obrigatorio: true, min: 2 }), v.telefone(b.telefone)]);
  res.json({ ok: true });
}));
r.post('/conta/senha', limite(15, 10, 'Muitas tentativas. Aguarde 15 minutos.'), h(async (req, res) => {
  const { atual, nova } = req.body || {};
  const { rows: [u] } = await db.query('SELECT senha_hash FROM usuarios WHERE id = $1', [req.usuario.id]);
  if (typeof atual !== 'string' || !(await auth.bcrypt.compare(atual, u.senha_hash))) return res.status(400).json({ erro: 'A senha atual está incorreta.' });
  await db.query('UPDATE usuarios SET senha_hash = $2 WHERE id = $1', [req.usuario.id, await auth.hashSenha(v.senha(nova))]);
  await db.query('DELETE FROM sessoes WHERE usuario_id = $1 AND token_hash <> $2', [req.usuario.id, req.tokenHash]);
  res.json({ ok: true });
}));
module.exports = { rotas: r, h, limite };
