// Testes da loja. Precisa de um banco vazio só para isso:
//   TESTE_DATABASE_URL=postgresql://localhost/verde_teste npm test
process.env.DATABASE_URL = process.env.TESTE_DATABASE_URL || (() => { throw new Error('Defina TESTE_DATABASE_URL'); })();
process.env.DATABASE_SSL = 'false';
process.env.NODE_ENV = 'development';
process.env.SETUP_TOKEN = 'codigo-de-teste-123';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const db = require('../src/db');
const app = require('../src/app');

let servidor, url;
before(async () => {
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await new Promise((ok) => { servidor = app.listen(0, ok); });
  url = `http://127.0.0.1:${servidor.address().port}`;
});
after(async () => { servidor.close(); servidor.closeAllConnections(); await db.pool.end(); });

function pessoa() {
  let cookie = '', csrf = '';
  const ir = async (caminho, metodo = 'GET', corpo, extra = {}) => {
    const r = await fetch(url + caminho, { method: metodo, redirect: 'manual', headers: { cookie, 'x-csrf': csrf, ...(corpo ? { 'content-type': 'application/json' } : {}), ...extra }, body: corpo && JSON.stringify(corpo) });
    const c = r.headers.get('set-cookie');
    if (c) cookie = c.split(';')[0];
    const t = await r.text();
    let d; try { d = JSON.parse(t); } catch { d = t; }
    return { s: r.status, d, r };
  };
  ir.sessao = async () => { csrf = (await ir('/api/eu')).d.csrf; };
  return ir;
}
const endereco = { cep: '80000-000', rua: 'Rua A', numero: '10', bairro: 'Centro', cidade: 'Curitiba', uf: 'PR' };
const pedido = (itens) => ({ nome: 'Ana Teste', telefone: '(41) 99999-0000', pagamento: 'pix', endereco, itens });
const ana = pessoa(), dono = pessoa(), bia = pessoa(), visita = pessoa();

test('páginas abrem e os endereços antigos continuam valendo', async () => {
  for (const p of ['/', '/catalogo', '/sobre', '/contato', '/entrar', '/produto/monstera-deliciosa', '/robots.txt', '/sitemap.xml']) assert.equal((await visita(p)).s, 200, p);
  assert.equal((await visita('/nada')).s, 404);
  assert.equal((await visita('/catalogo.html')).r.headers.get('location'), '/catalogo');
  assert.equal((await visita('/finalizar')).s, 302);
  const l = (await visita('/api/produtos')).d;
  assert.equal(l.length, 12);
  assert.ok(!('estoque' in l[0]));
});
test('primeiro acesso exige o código e só vale uma vez', async () => {
  const b = { nome: 'Dono', email: 'dono@teste.com', senha: 'senhaforte1' };
  assert.equal((await dono('/api/admin/primeiro-acesso', 'POST', { ...b, codigo: 'errado' })).s, 403);
  assert.equal((await dono('/api/admin/primeiro-acesso', 'POST', { ...b, codigo: 'codigo-de-teste-123' })).s, 201);
  await dono.sessao();
  assert.equal((await visita('/api/admin/primeiro-acesso', 'POST', { ...b, email: 'x@x.com', codigo: 'codigo-de-teste-123' })).s, 409);
});
test('cadastro não aceita papel de admin, senha fraca nem e-mail repetido', async () => {
  assert.equal((await ana('/api/cadastro', 'POST', { nome: 'Ana', email: 'ana@teste.com', senha: 'curta1' })).s, 400);
  assert.equal((await ana('/api/cadastro', 'POST', { nome: 'Ana', email: 'Ana@teste.com', senha: 'senhaforte1', papel: 'admin' })).d.papel, 'cliente');
  await ana.sessao();
  assert.equal((await bia('/api/cadastro', 'POST', { nome: 'Bia', email: 'ana@teste.com', senha: 'senhaforte1' })).s, 409);
  assert.equal((await bia('/api/cadastro', 'POST', { nome: 'Bia', email: 'bia@teste.com', senha: 'senhaforte1' })).s, 201);
  await bia.sessao();
});
test('cliente e visitante não entram no painel', async () => {
  for (const c of ['resumo', 'produtos', 'pedidos', 'clientes', 'mensagens']) {
    assert.equal((await visita('/api/admin/' + c)).s, 401);
    assert.equal((await ana('/api/admin/' + c)).s, 403);
  }
  assert.equal((await ana('/admin')).r.headers.get('location'), '/conta');
});
test('pedido usa o preço do banco, baixa o estoque e respeita o limite', async () => {
  const [m] = (await db.query(`SELECT id, estoque FROM produtos WHERE slug='monstera-deliciosa'`)).rows;
  assert.equal((await visita('/api/pedidos', 'POST', pedido([{ id: m.id, quantidade: 1 }]))).s, 401);
  assert.equal((await ana('/api/pedidos', 'POST', pedido([{ id: m.id, quantidade: 1 }]), { 'x-csrf': 'falso' })).s, 403);
  assert.equal((await ana('/api/pedidos', 'POST', pedido([{ id: m.id, quantidade: 1 }]), { origin: 'https://outro.site' })).s, 403);
  for (const q of [-1, 0, 1.5, 11, '']) assert.equal((await ana('/api/pedidos', 'POST', pedido([{ id: m.id, quantidade: q }]))).s, 400, String(q));
  assert.equal((await ana('/api/pedidos', 'POST', pedido([]))).s, 400);
  assert.equal((await ana('/api/pedidos', 'POST', pedido([{ id: m.id, quantidade: 2, preco: 0.01 }]))).s, 201);
  const [p] = (await ana('/api/pedidos')).d;
  assert.deepEqual([p.subtotal, p.frete, p.total], [179.8, 19.9, 199.7]);
  assert.equal((await db.query('SELECT estoque FROM produtos WHERE id=$1', [m.id])).rows[0].estoque, m.estoque - 2);
  // outra cliente não vê nem cancela; a dona cancela e o estoque volta uma vez só
  assert.equal((await bia('/api/pedidos')).d.length, 0);
  assert.equal((await bia(`/api/pedidos/${p.id}/cancelar`, 'POST')).s, 404);
  await Promise.all([1, 2, 3].map(() => ana(`/api/pedidos/${p.id}/cancelar`, 'POST')));
  assert.equal((await db.query('SELECT estoque FROM produtos WHERE id=$1', [m.id])).rows[0].estoque, m.estoque);
  assert.equal((await dono('/api/admin/pedidos/' + p.id, 'PATCH', { situacao: 'enviado' })).s, 400);
});
test('duas compras simultâneas da última planta: só uma passa', async () => {
  const [f] = (await db.query(`UPDATE produtos SET estoque=1 WHERE slug='ficus-ginseng' RETURNING id`)).rows;
  const r = await Promise.all([ana, bia].map((q) => q('/api/pedidos', 'POST', pedido([{ id: f.id, quantidade: 1 }]))));
  assert.deepEqual(r.map((x) => x.s).sort(), [201, 400]);
});
test('painel cria, edita, oculta e exclui plantas', async () => {
  const b = { nome: 'Lírio da Paz', categoria: 'folhagem', preco: '59,90', preco_antigo: '', estoque: '4', luz: 'baixa', agua: 'semanal', dificuldade: 'Fácil', dicas: ['Uma', ''], imagens: [] };
  const n = await dono('/api/admin/produtos', 'POST', b);
  assert.deepEqual([n.s, n.d.slug, n.d.preco, n.d.dicas.length], [201, 'lirio-da-paz', 59.9, 1]);
  assert.equal((await dono('/api/admin/produtos', 'POST', b)).d.slug, 'lirio-da-paz-2');
  assert.equal((await dono('/api/admin/produtos', 'POST', { ...b, preco: '' })).s, 400);
  assert.equal((await dono('/api/admin/produtos', 'POST', { ...b, imagens: ['javascript:alert(1)'] })).s, 400);
  assert.equal((await dono('/api/admin/produtos/' + n.d.id, 'PUT', { ...b, ativo: false })).s, 200);
  assert.equal((await visita('/produto/lirio-da-paz')).s, 404);
  assert.equal((await dono('/api/admin/produtos/' + n.d.id, 'DELETE')).s, 200);
});
test('texto perigoso não vira código na página', async () => {
  const x = '</script><script>alert(1)</script>';
  await dono('/api/admin/produtos', 'POST', { nome: x, descricao: x, categoria: 'folhagem', preco: 1, estoque: 1, luz: 'baixa', agua: 'semanal', dificuldade: 'Fácil' });
  const slug = (await visita('/api/produtos')).d.find((p) => p.nome === x).slug;
  assert.ok(!(await visita('/produto/' + slug)).d.includes('<script>alert'));
});
test('contato chega ao painel e troca de senha encerra as outras sessões', async () => {
  assert.equal((await visita('/api/contato', 'POST', { nome: 'Z', email: 'z@z.com', assunto: 'duvida', mensagem: 'Folha amarela, e agora?' })).s, 201);
  assert.equal((await dono('/api/admin/mensagens')).d.length, 1);
  const outra = pessoa();
  assert.equal((await outra('/api/entrar', 'POST', { email: 'ana@teste.com', senha: 'senhaforte1' })).s, 200);
  assert.equal((await ana('/api/conta/senha', 'POST', { atual: 'senhaforte1', nova: 'novasenha2' })).s, 200);
  assert.equal((await outra('/api/pedidos')).s, 401);
  assert.equal((await ana('/api/pedidos')).s, 200);
});
test('conta bloqueia depois de 8 senhas erradas', async () => {
  for (let i = 0; i < 8; i++) assert.equal((await visita('/api/entrar', 'POST', { email: 'bia@teste.com', senha: 'errada' })).s, 401);
  assert.match((await visita('/api/entrar', 'POST', { email: 'bia@teste.com', senha: 'senhaforte1' })).d.erro, /Muitas tentativas/);
});
