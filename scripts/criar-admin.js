// Cria um administrador, ou redefine a senha de um que já existe:
//   ADMIN_EMAIL=voce@exemplo.com ADMIN_SENHA='SenhaForte123' npm run criar-admin
require('dotenv').config({ quiet: true });
const db = require('../src/db');
const { hashSenha } = require('../src/auth');
const v = require('../src/validar');
(async () => {
  await require('../src/iniciar')();
  const email = v.email(process.env.ADMIN_EMAIL);
  const hash = await hashSenha(v.senha(process.env.ADMIN_SENHA));
  const { rows: [u] } = await db.query(`INSERT INTO usuarios (nome, email, senha_hash, papel) VALUES ($1,$2,$3,'admin')
    ON CONFLICT (email) DO UPDATE SET senha_hash = EXCLUDED.senha_hash, papel = 'admin', tentativas = 0, bloqueado_ate = NULL RETURNING id`, [process.env.ADMIN_NOME || 'Administrador', email, hash]);
  await db.query('DELETE FROM sessoes WHERE usuario_id = $1', [u.id]);
  console.log(`Pronto: ${email} é administrador.`);
})().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => db.pool.end());
