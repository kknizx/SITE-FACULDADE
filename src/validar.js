// Validação e limpeza de tudo que chega do navegador.
class ErroValidacao extends Error {}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FOTO = /^\/(imagens\/plantas\/[a-z0-9-]+\.(webp|svg)|foto\/[0-9a-f-]{36})$/i;
const EMAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/;

function texto(v, max, campo, { obrigatorio = false, min = 0 } = {}) {
  const s = (typeof v === 'string' || typeof v === 'number' ? String(v) : '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
  if (obrigatorio && !s) throw new ErroValidacao(`Preencha o campo "${campo}".`);
  if (s.length < min) throw new ErroValidacao(`O campo "${campo}" precisa de pelo menos ${min} caracteres.`);
  if (s.length > max) throw new ErroValidacao(`O campo "${campo}" pode ter no máximo ${max} caracteres.`);
  return s;
}
function email(v) {
  const s = texto(v, 120, 'E-mail', { obrigatorio: true }).toLowerCase();
  if (!EMAIL.test(s)) throw new ErroValidacao('Informe um e-mail válido, ex: nome@exemplo.com.');
  return s;
}
function senha(v) {
  if (typeof v !== 'string' || v.length < 8) throw new ErroValidacao('A senha precisa ter pelo menos 8 caracteres.');
  if (Buffer.byteLength(v) > 72) throw new ErroValidacao('A senha é longa demais.');
  if (!/[A-Za-zÀ-ÿ]/.test(v) || !/\d/.test(v)) throw new ErroValidacao('A senha precisa ter letras e números.');
  return v;
}
function dinheiro(v, campo, opcional) {
  if (opcional && (v === '' || v === null || v === undefined)) return null;
  const n = Number(String(v ?? '').trim().replace(',', '.') || NaN);
  if (!Number.isFinite(n) || n < 0 || n > 99999) throw new ErroValidacao(`Valor inválido em "${campo}".`);
  return Math.round(n * 100) / 100;
}
function inteiro(v, campo, min, max) {
  const n = typeof v === 'string' && !v.trim() ? NaN : Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new ErroValidacao(`Número inválido em "${campo}".`);
  return n;
}
function opcao(v, lista, campo) {
  if (!lista.includes(v)) throw new ErroValidacao(`Escolha uma opção em "${campo}".`);
  return v;
}
function telefone(v, obrigatorio) {
  const s = texto(v, 25, 'Telefone', { obrigatorio }).replace(/\D/g, '');
  if (s && (s.length < 10 || s.length > 13)) throw new ErroValidacao('Informe o telefone com DDD.');
  return s;
}
const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
function endereco(b) {
  b = b && typeof b === 'object' ? b : {};
  const cep = texto(b.cep, 12, 'CEP', { obrigatorio: true }).replace(/\D/g, '');
  if (cep.length !== 8) throw new ErroValidacao('O CEP precisa ter 8 números.');
  return {
    cep,
    rua: texto(b.rua, 120, 'Rua', { obrigatorio: true }),
    numero: texto(b.numero, 12, 'Número', { obrigatorio: true }),
    complemento: texto(b.complemento, 60, 'Complemento'),
    bairro: texto(b.bairro, 80, 'Bairro', { obrigatorio: true }),
    cidade: texto(b.cidade, 80, 'Cidade', { obrigatorio: true }),
    uf: opcao(texto(b.uf, 2, 'Estado').toUpperCase(), UFS, 'Estado'),
  };
}
const slugar = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'planta';

function produto(b) {
  const imagens = [...new Set((Array.isArray(b.imagens) ? b.imagens : []).map(String))];
  if (imagens.length > 6) throw new ErroValidacao('Use no máximo 6 fotos por planta.');
  if (imagens.some((i) => !FOTO.test(i))) throw new ErroValidacao('Uma das fotos é inválida.');
  const dicas = (Array.isArray(b.dicas) ? b.dicas : []).map((d) => texto(d, 200, 'Dica')).filter(Boolean).slice(0, 6);
  return {
    nome: texto(b.nome, 80, 'Nome', { obrigatorio: true }),
    cientifico: texto(b.cientifico, 80, 'Nome científico'),
    categoria: opcao(b.categoria, ['folhagem', 'suculentas', 'trepadeiras'], 'Categoria'),
    preco: dinheiro(b.preco, 'Preço'),
    preco_antigo: dinheiro(b.preco_antigo, 'Preço anterior', true),
    estoque: inteiro(b.estoque, 'Estoque', 0, 100000),
    luz: opcao(b.luz, ['baixa', 'indireta', 'direta'], 'Luz'),
    agua: opcao(b.agua, ['semanal', 'quinzenal', 'mensal'], 'Rega'),
    dificuldade: opcao(b.dificuldade, ['Fácil', 'Média', 'Exigente'], 'Dificuldade'),
    altura: texto(b.altura, 40, 'Altura'),
    pet: b.pet === true,
    descricao: texto(b.descricao, 1500, 'Descrição'),
    dicas, imagens,
    destaque: b.destaque === true,
    ativo: b.ativo !== false,
  };
}
module.exports = { ErroValidacao, UUID, UFS, texto, email, senha, dinheiro, inteiro, opcao, telefone, endereco, slugar, produto };
