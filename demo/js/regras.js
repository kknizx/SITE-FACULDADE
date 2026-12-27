/* As mesmas plantas iniciais e a mesma validação do servidor da loja. */
window.PLANTAS = (() => {
// Plantas que a loja recebe na primeira vez que liga. Depois disso, tudo é editado no painel.
const f = (...n) => n.map((x) => `/imagens/plantas/${x.includes('.') ? x : x + '.webp'}`);

return [
  { slug: 'monstera-deliciosa', nome: 'Monstera Deliciosa', cientifico: 'Monstera deliciosa', categoria: 'folhagem', preco: 89.9, estoque: 14, luz: 'indireta', agua: 'semanal', dificuldade: 'Fácil', altura: '~1,5 m', pet: false, destaque: true, imagens: f('monstera', 'monstera-2', 'monstera-3'),
    descricao: 'A Monstera é conhecida pelas folhas grandes e recortadas, e é uma das plantas de interior mais fáceis de manter viva. Cresce bem em ambientes com luz indireta e tolera esquecimentos ocasionais na rega.',
    dicas: ['Regue quando os primeiros 3 cm de terra estiverem secos ao toque.', 'Evite sol direto ao meio-dia, que pode queimar as folhas.', 'Limpe as folhas com um pano úmido a cada duas semanas para facilitar a fotossíntese.'] },
  { slug: 'espada-de-sao-jorge', nome: 'Espada-de-São-Jorge', cientifico: 'Dracaena trifasciata', categoria: 'folhagem', preco: 54.9, estoque: 22, luz: 'baixa', agua: 'quinzenal', dificuldade: 'Fácil', altura: '~90 cm', pet: false, destaque: true, imagens: f('espada'),
    descricao: 'Folhas firmes que crescem para cima e ocupam pouco chão. Aguenta corredor, quarto com pouca luz e semanas sem rega.',
    dicas: ['Deixe a terra secar por completo antes de regar de novo.', 'Molhe a terra, não o centro das folhas.', 'Gire o vaso uma vez por mês para crescer reta.'] },
  { slug: 'trio-de-suculentas', nome: 'Trio de Suculentas', cientifico: 'Echeveria spp.', categoria: 'suculentas', preco: 39.9, estoque: 30, luz: 'direta', agua: 'mensal', dificuldade: 'Fácil', altura: '~10 cm', pet: true, destaque: true, imagens: f('suculentas'),
    descricao: 'Três rosetas para a janela mais ensolarada da casa. Guardam água nas folhas e quase não dão trabalho.',
    dicas: ['Dê pelo menos quatro horas de sol por dia.', 'Regue só quando as folhas de baixo começarem a enrugar.', 'Use vaso com furo: água parada apodrece a raiz.'] },
  { slug: 'cacto-coroa-de-rei', nome: 'Cacto Coroa-de-Rei', cientifico: '', categoria: 'suculentas', preco: 32.9, estoque: 18, luz: 'direta', agua: 'mensal', dificuldade: 'Fácil', altura: '~15 cm', pet: false, destaque: false, imagens: f('cacto'),
    descricao: 'Pequeno, de crescimento lento e feliz no sol. Bom para mesa de trabalho perto da janela. Tem espinhos, então deixe longe de crianças e bichos.',
    dicas: ['No inverno, uma rega a cada 40 dias basta.', 'Use terra própria para cactos, bem drenada.', 'Troque de vaso com luvas grossas.'] },
  { slug: 'jiboia', nome: 'Jiboia (Epipremnum)', cientifico: 'Epipremnum aureum', categoria: 'trepadeiras', preco: 44.9, estoque: 25, luz: 'indireta', agua: 'semanal', dificuldade: 'Fácil', altura: 'ramos de ~2 m', pet: false, destaque: true, imagens: f('jiboia'),
    descricao: 'Desce da estante ou sobe pela parede, você escolhe. Quando sente sede, murcha um pouco; depois da rega, volta em poucas horas.',
    dicas: ['Pode os ramos compridos para ela encher.', 'Um galho cortado cria raiz em um copo de água.', 'Folha amarela costuma ser excesso de rega.'] },
  { slug: 'coracao-roxo', nome: 'Coração-Roxo (Tradescantia)', cientifico: 'Tradescantia pallida', categoria: 'trepadeiras', preco: 36.9, estoque: 12, luz: 'indireta', agua: 'semanal', dificuldade: 'Fácil', altura: 'ramos de ~40 cm', pet: false, destaque: false, imagens: f('coracao-roxo.svg'),
    descricao: 'Folhas roxas que ficam mais intensas quanto mais claridade recebem. Cresce rápido e cai bonita pela borda do vaso.',
    dicas: ['Mais luz, mais roxo: deixe perto da janela.', 'Belisque as pontas para ela ramificar.', 'A seiva pode irritar a pele: lave as mãos depois da poda.'] },
  { slug: 'zamioculca', nome: 'Zamioculca', cientifico: 'Zamioculcas zamiifolia', categoria: 'folhagem', preco: 79.9, estoque: 16, luz: 'baixa', agua: 'quinzenal', dificuldade: 'Fácil', altura: '~80 cm', pet: false, destaque: true, imagens: f('zamioculca'),
    descricao: 'A planta de quem viaja. Guarda água na base, brilha sem polimento e aceita o canto mais escuro da sala.',
    dicas: ['Na dúvida, não regue.', 'Tire o pó das folhas com pano úmido.', 'Cresce devagar: troque de vaso a cada dois anos.'] },
  { slug: 'calathea-cascavel', nome: 'Calathea Cascavel', cientifico: 'Goeppertia insignis', categoria: 'folhagem', preco: 74.9, estoque: 9, luz: 'indireta', agua: 'semanal', dificuldade: 'Exigente', altura: '~60 cm', pet: true, destaque: false, imagens: f('calathea'),
    descricao: 'Folhas pintadas à mão por cima e roxas por baixo, que se fecham à noite. Pede ar úmido e atenção, e não faz mal a cães e gatos.',
    dicas: ['Mantenha a terra úmida, nunca encharcada.', 'Prefira água filtrada ou descansada.', 'Pontas secas pedem mais umidade no ar.'] },
  { slug: 'haworthia-zebra', nome: 'Haworthia Zebra', cientifico: 'Haworthiopsis attenuata', categoria: 'suculentas', preco: 29.9, estoque: 28, luz: 'indireta', agua: 'mensal', dificuldade: 'Fácil', altura: '~12 cm', pet: true, destaque: false, imagens: f('haworthia'),
    descricao: 'Listras brancas em folhas firmes. É a suculenta para quem não tem sol direto, e é segura para quem tem gato.',
    dicas: ['Luz clara sem sol forte é o ideal.', 'Regue a terra, sem molhar a roseta.', 'Os brotos laterais viram novas mudas.'] },
  { slug: 'babosa-pintada', nome: 'Babosa Pintada', cientifico: 'Aloe sp.', categoria: 'suculentas', preco: 42.9, estoque: 11, luz: 'direta', agua: 'quinzenal', dificuldade: 'Fácil', altura: '~30 cm', pet: false, destaque: false, imagens: f('babosa'),
    descricao: 'Parente da babosa comum, com folhas salpicadas de branco. Gosta de sol da manhã e de ser esquecida entre as regas.',
    dicas: ['Sol da manhã é melhor que o da tarde.', 'Folha mole é sinal de água demais.', 'Vaso de barro ajuda a terra a secar.'] },
  { slug: 'ficus-ginseng', nome: 'Ficus Ginseng', cientifico: 'Ficus microcarpa', categoria: 'folhagem', preco: 119.9, estoque: 6, luz: 'indireta', agua: 'semanal', dificuldade: 'Média', altura: '~35 cm', pet: false, destaque: false, imagens: f('ficus'),
    descricao: 'Uma árvore em miniatura, com raízes grossas à mostra. Pede um lugar claro e fixo: ela não gosta de mudança.',
    dicas: ['Escolha um lugar e deixe ela lá.', 'Pode os brotos compridos para manter a copa.', 'Perder folhas na primeira semana é normal.'] },
  { slug: 'clorofito', nome: 'Clorofito', cientifico: 'Chlorophytum comosum', categoria: 'folhagem', preco: 34.9, estoque: 20, luz: 'indireta', agua: 'semanal', dificuldade: 'Fácil', altura: '~30 cm', pet: true, destaque: false, imagens: f('clorofito'),
    descricao: 'Folhas listradas que caem como fonte. Solta filhotes que você pode plantar e dar de presente. Segura para cães e gatos.',
    dicas: ['Pontas marrons: troque a água da torneira pela filtrada.', 'Plante os filhotes direto na terra.', 'Vai bem em prateleira alta ou suspensa.'] },
];

})();
window.VALIDAR = (() => {
const Buffer = { byteLength: (s) => new Blob([s]).size };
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
return { ErroValidacao, UUID, UFS, texto, email, senha, dinheiro, inteiro, opcao, telefone, endereco, slugar, produto };

})();
