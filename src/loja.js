// Regras da loja: produtos, frete e pedidos.
const db = require('./db');
const v = require('./validar');

const LOJA = { frete: 19.9, freteGratis: 199, maxPorItem: 10 };
const c2 = (n) => Math.round(n * 100) / 100;
const calcularFrete = (subtotal) => (subtotal >= LOJA.freteGratis ? 0 : LOJA.frete);

// O que o painel vê (completo) e o que o site vê (sem o número exato do estoque).
const completo = (p) => ({ ...p, preco: Number(p.preco), preco_antigo: p.preco_antigo === null ? null : Number(p.preco_antigo) });
function publico(p) {
  const { estoque, ativo, criado_em, ...resto } = completo(p);
  return { ...resto, max: Math.min(estoque, LOJA.maxPorItem), poucas: estoque > 0 && estoque <= 5 };
}
async function produtosPublicos() {
  const { rows } = await db.query('SELECT * FROM produtos WHERE ativo ORDER BY destaque DESC, id');
  return rows.map(publico);
}

const PEDIDO_SQL = `SELECT p.*, (SELECT json_agg(json_build_object('produto_id', i.produto_id, 'nome', i.nome, 'preco', i.preco,
    'quantidade', i.quantidade, 'imagem', i.imagem) ORDER BY i.posicao) FROM pedido_itens i WHERE i.pedido_id = p.id) AS itens FROM pedidos p`;
const formatarPedido = (p) => ({ ...p, numero: 1000 + p.id, subtotal: Number(p.subtotal), frete: Number(p.frete), total: Number(p.total) });

async function criarPedido(usuario, b) {
  const contato = { nome: v.texto(b.nome, 80, 'Nome', { obrigatorio: true }), email: usuario.email, telefone: v.telefone(b.telefone, true) };
  const endereco = v.endereco(b.endereco);
  const pagamento = v.opcao(b.pagamento, ['pix', 'cartao'], 'Pagamento');
  if (!Array.isArray(b.itens) || !b.itens.length) throw new v.ErroValidacao('Seu carrinho está vazio.');
  if (b.itens.length > 50) throw new v.ErroValidacao('Carrinho grande demais.');
  const pedidos = new Map();
  for (const i of b.itens) {
    const id = v.inteiro(i?.id, 'Planta', 1, 2147483647);
    pedidos.set(id, (pedidos.get(id) || 0) + v.inteiro(i?.quantidade, 'Quantidade', 1, LOJA.maxPorItem));
  }
  return db.tx(async (c) => {
    // sempre na mesma ordem, para duas compras simultâneas não travarem uma à outra
    const { rows } = await c.query('SELECT * FROM produtos WHERE id = ANY($1::int[]) AND ativo ORDER BY id FOR UPDATE', [[...pedidos.keys()]]);
    if (rows.length !== pedidos.size) throw new v.ErroValidacao('Uma das plantas saiu do catálogo. Confira o carrinho.');
    let subtotal = 0;
    for (const p of rows) {
      const q = pedidos.get(p.id);
      if (q > LOJA.maxPorItem) throw new v.ErroValidacao(`Leve até ${LOJA.maxPorItem} unidades de cada planta.`);
      if (p.estoque < q) throw new v.ErroValidacao(p.estoque ? `Só temos ${p.estoque} de "${p.nome}". Ajuste a quantidade.` : `"${p.nome}" esgotou. Tire do carrinho para continuar.`);
      subtotal += Number(p.preco) * q; // o preço vem sempre do banco, nunca do navegador
      await c.query('UPDATE produtos SET estoque = estoque - $2 WHERE id = $1', [p.id, q]);
    }
    subtotal = c2(subtotal);
    const frete = calcularFrete(subtotal);
    const { rows: [novo] } = await c.query(`INSERT INTO pedidos (usuario_id, subtotal, frete, total, pagamento, contato, endereco)
      VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`, [usuario.id, subtotal, frete, c2(subtotal + frete), pagamento, contato, endereco]);
    for (const [n, p] of rows.entries()) {
      await c.query('INSERT INTO pedido_itens (pedido_id, posicao, produto_id, nome, preco, quantidade, imagem) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [novo.id, n, p.id, p.nome, p.preco, pedidos.get(p.id), p.imagens[0] || '']);
    }
    await c.query('UPDATE usuarios SET endereco = $2, telefone = $3 WHERE id = $1', [usuario.id, endereco, contato.telefone]);
    return { numero: 1000 + novo.id };
  });
}

// Muda a etapa do pedido. Cancelar devolve as plantas ao estoque uma única vez.
async function mudarSituacao(id, nova, { usuarioId } = {}) {
  return db.tx(async (c) => {
    const { rows: [p] } = await c.query('SELECT * FROM pedidos WHERE id = $1 FOR UPDATE', [id]);
    if (!p || (usuarioId && p.usuario_id !== usuarioId)) return null;
    if (p.situacao === nova) return p;
    if (p.situacao === 'cancelado') throw new v.ErroValidacao('Este pedido já foi cancelado.');
    if (usuarioId && p.situacao !== 'recebido') throw new v.ErroValidacao('O pedido já está sendo preparado. Fale com a gente pelo contato.');
    if (nova === 'cancelado') {
      if (p.situacao === 'entregue') throw new v.ErroValidacao('Um pedido entregue não pode ser cancelado.');
      await c.query(`UPDATE produtos pr SET estoque = estoque + i.quantidade FROM pedido_itens i WHERE i.pedido_id = $1 AND i.produto_id = pr.id`, [id]);
    }
    await c.query('UPDATE pedidos SET situacao = $2 WHERE id = $1', [id, nova]);
    return { ...p, situacao: nova };
  });
}
module.exports = { LOJA, completo, publico, produtosPublicos, PEDIDO_SQL, formatarPedido, criarPedido, mudarSituacao, calcularFrete };
