// Senhas, sessões e proteção das contas (mesma base da ROUTH, com clientes e administradores).
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('./db');

const PROD = process.env.NODE_ENV === 'production';
const COOKIE = PROD ? '__Host-verde' : 'verde';
const HORAS = { cliente: 24 * 30, admin: 12 }; // o painel pede login de novo todo dia
const MAX_ERROS = 8;
const BLOQUEIO_MIN = 15;

const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const aleatorio = () => crypto.randomBytes(32).toString('base64url');
const iguais = (a, b) => crypto.timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));
const hashSenha = (s) => bcrypt.hash(s, 12);
// Comparado quando o e-mail não existe, para o tempo de resposta não entregar quem tem conta.
const HASH_FALSO = bcrypt.hashSync(aleatorio(), 12);

const opcoesCookie = (horas) => ({ httpOnly: true, secure: PROD, sameSite: 'lax', path: '/', ...(horas ? { maxAge: horas * 3600e3 } : {}) });

async function abrirSessao(res, usuario) {
  const token = aleatorio();
  const horas = HORAS[usuario.papel];
  await db.query('DELETE FROM sessoes WHERE expira_em < now()');
  await db.query('INSERT INTO sessoes (token_hash, usuario_id, csrf, expira_em) VALUES ($1,$2,$3, now() + make_interval(hours => $4))',
    [sha256(token), usuario.id, aleatorio(), horas]);
  res.cookie(COOKIE, token, opcoesCookie(horas));
}

async function conferirLogin(email, senha) {
  const { rows: [u] } = await db.query('SELECT * FROM usuarios WHERE email = $1', [email]);
  if (!u) { await bcrypt.compare(senha, HASH_FALSO); return { erro: 'E-mail ou senha incorretos.' }; }
  if (u.bloqueado_ate && new Date(u.bloqueado_ate) > new Date()) return { erro: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.' };
  if (!(await bcrypt.compare(senha, u.senha_hash))) {
    // a soma é feita no banco, para tentativas simultâneas não escaparem da contagem
    await db.query(`UPDATE usuarios SET
        bloqueado_ate = CASE WHEN tentativas + 1 >= $2 THEN now() + make_interval(mins => $3) END,
        tentativas = CASE WHEN tentativas + 1 >= $2 THEN 0 ELSE tentativas + 1 END WHERE id = $1`, [u.id, MAX_ERROS, BLOQUEIO_MIN]);
    return { erro: 'E-mail ou senha incorretos.' };
  }
  await db.query('UPDATE usuarios SET tentativas = 0, bloqueado_ate = NULL WHERE id = $1', [u.id]);
  return { usuario: u };
}

async function sair(req, res) {
  const token = req.cookies?.[COOKIE];
  if (token) await db.query('DELETE FROM sessoes WHERE token_hash = $1', [sha256(token)]);
  res.clearCookie(COOKIE, opcoesCookie());
}

async function carregarSessao(req, _res, next) {
  try {
    const token = req.cookies?.[COOKIE];
    if (typeof token === 'string' && token.length < 100) {
      const { rows: [u] } = await db.query(`SELECT u.id, u.nome, u.email, u.papel, u.telefone, u.endereco, s.csrf
        FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id WHERE s.token_hash = $1 AND s.expira_em > now()`, [sha256(token)]);
      if (u) { const { csrf, ...resto } = u; req.usuario = resto; req.csrf = csrf; req.tokenHash = sha256(token); }
    }
    next();
  } catch (e) { next(e); }
}

function exigirLogin(req, res, next) {
  if (!req.usuario) return res.status(401).json({ erro: 'Entre na sua conta para continuar.' });
  if (!['GET', 'HEAD'].includes(req.method) && !iguais(req.get('x-csrf') || '', req.csrf)) {
    return res.status(403).json({ erro: 'Sua sessão mudou. Recarregue a página.' });
  }
  next();
}
function exigirAdmin(req, res, next) {
  if (req.usuario?.papel !== 'admin') return res.status(403).json({ erro: 'Só administradores podem fazer isso.' });
  next();
}
module.exports = { COOKIE, sha256, iguais, hashSenha, bcrypt, abrirSessao, conferirLogin, sair, carregarSessao, exigirLogin, exigirAdmin };
