-- Estrutura do banco (PostgreSQL 13+). Roda sozinha ao iniciar, sem apagar dados.

CREATE TABLE IF NOT EXISTS usuarios (
  id              SERIAL PRIMARY KEY,
  nome            TEXT NOT NULL,
  email           TEXT NOT NULL UNIQUE,
  senha_hash      TEXT NOT NULL,
  papel           TEXT NOT NULL DEFAULT 'cliente' CHECK (papel IN ('cliente','admin')),
  telefone        TEXT NOT NULL DEFAULT '',
  endereco        JSONB,
  tentativas      INT  NOT NULL DEFAULT 0,
  bloqueado_ate   TIMESTAMPTZ,
  criado_em       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessoes (
  token_hash  TEXT PRIMARY KEY,
  usuario_id  INT  NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  csrf        TEXT NOT NULL,
  expira_em   TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sessoes_usuario_idx ON sessoes(usuario_id);

CREATE TABLE IF NOT EXISTS fotos (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mime       TEXT  NOT NULL CHECK (mime IN ('image/jpeg','image/png','image/webp')),
  dados      BYTEA NOT NULL,
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS produtos (
  id            SERIAL PRIMARY KEY,
  slug          TEXT NOT NULL UNIQUE,
  nome          TEXT NOT NULL,
  cientifico    TEXT NOT NULL DEFAULT '',
  categoria     TEXT NOT NULL CHECK (categoria IN ('folhagem','suculentas','trepadeiras')),
  preco         NUMERIC(10,2) NOT NULL CHECK (preco >= 0),
  preco_antigo  NUMERIC(10,2) CHECK (preco_antigo IS NULL OR preco_antigo >= 0),
  estoque       INT  NOT NULL DEFAULT 0 CHECK (estoque >= 0),
  luz           TEXT NOT NULL CHECK (luz IN ('baixa','indireta','direta')),
  agua          TEXT NOT NULL CHECK (agua IN ('semanal','quinzenal','mensal')),
  dificuldade   TEXT NOT NULL CHECK (dificuldade IN ('Fácil','Média','Exigente')),
  altura        TEXT NOT NULL DEFAULT '',
  pet           BOOLEAN NOT NULL DEFAULT false,
  descricao     TEXT NOT NULL DEFAULT '',
  dicas         TEXT[] NOT NULL DEFAULT '{}',
  imagens       TEXT[] NOT NULL DEFAULT '{}',
  destaque      BOOLEAN NOT NULL DEFAULT false,
  ativo         BOOLEAN NOT NULL DEFAULT true,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pedidos (
  id          SERIAL PRIMARY KEY,
  usuario_id  INT REFERENCES usuarios(id) ON DELETE SET NULL,
  situacao    TEXT NOT NULL DEFAULT 'recebido'
              CHECK (situacao IN ('recebido','separando','enviado','entregue','cancelado')),
  subtotal    NUMERIC(10,2) NOT NULL,
  frete       NUMERIC(10,2) NOT NULL,
  total       NUMERIC(10,2) NOT NULL,
  pagamento   TEXT NOT NULL CHECK (pagamento IN ('pix','cartao')),
  contato     JSONB NOT NULL,
  endereco    JSONB NOT NULL,
  criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pedidos_usuario_idx ON pedidos(usuario_id, criado_em DESC);

CREATE TABLE IF NOT EXISTS pedido_itens (
  pedido_id   INT NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  posicao     INT NOT NULL,
  produto_id  INT REFERENCES produtos(id) ON DELETE SET NULL,
  nome        TEXT NOT NULL,
  preco       NUMERIC(10,2) NOT NULL,
  quantidade  INT NOT NULL CHECK (quantidade > 0),
  imagem      TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (pedido_id, posicao)
);

CREATE TABLE IF NOT EXISTS mensagens (
  id         SERIAL PRIMARY KEY,
  nome       TEXT NOT NULL,
  email      TEXT NOT NULL,
  assunto    TEXT NOT NULL,
  texto      TEXT NOT NULL,
  lida       BOOLEAN NOT NULL DEFAULT false,
  criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ajustes (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
