# Verde Interior

Loja fictícia de plantas de interior para quem está começando. Nasceu como trabalho de faculdade em HTML, CSS e JavaScript e virou uma loja completa, com contas de clientes, pedidos e painel de administração.

![Página inicial da Verde Interior](public/imagens/verde-interior.webp)

> Nenhum pagamento é cobrado e nada é entregue: o pagamento é uma simulação.

**[Abrir a demonstração](https://kknizx.github.io/SITE-FACULDADE/)**: a loja inteira no navegador, com dados de exemplo. Em **Entrar**, um clique abre como cliente ou como administrador.

## O que tem

- **Loja:** catálogo com busca, filtros por luz, categoria e pets, página de cada planta com a etiqueta de cuidado
- **Qual planta aguenta a sua casa?** Três perguntas que indicam plantas do catálogo
- **Carrinho** com quantidades, frete grátis a partir de R$ 199 e pedido com endereço preenchido pelo CEP
- **Conta:** cadastro, login, acompanhamento e cancelamento de pedidos, troca de senha
- **Painel** (`/admin`): resumo, pedidos em quadro por etapa, plantas com fotos e estoque, clientes e mensagens do contato
- **Modo escuro**, celular, teclado e menos movimento para quem prefere

![Catálogo de plantas](public/imagens/catalogo.webp)

## Rodar no computador

Precisa do Node.js 22 e de um banco PostgreSQL (o Neon tem plano grátis).

```bash
npm install
cp .env.example .env   # preencha DATABASE_URL e SETUP_TOKEN
npm start
```

Abra http://localhost:3000. As tabelas e as 12 plantas são criadas sozinhas. Em `/admin`, use o `SETUP_TOKEN` para criar o primeiro administrador.

## Publicar na Vercel

1. Importe o repositório em **Add New → Project**.
2. Em **Environment Variables**, defina `NODE_ENV=production`, `SETUP_TOKEN` e `CRON_SECRET` (códigos longos, só seus).
3. Em **Storage**, crie um banco Neon e conecte ao projeto. Faça **Redeploy**.
4. Abra `/admin` e crie o administrador.

## Estrutura

```
paginas/            HTML de cada página; base.html tem o cabeçalho e o rodapé
public/             estilos, scripts, fontes e imagens
src/app.js          rotas das páginas e segurança
src/rotas-*.js      API da loja e do painel
src/loja.js         preços, frete, estoque e pedidos
src/auth.js         senhas e sessões
src/schema.sql      tabelas do banco
demo/               demonstração sem servidor, usada no GitHub Pages
testes/             testes da loja (npm test)
```

## Segurança

Senhas só como hash bcrypt, sessão em cookie `HttpOnly`, proteção contra CSRF, bloqueio após 8 senhas erradas, preço e estoque sempre conferidos no servidor e consultas parametrizadas. Ainda não há recuperação de senha por e-mail; para o administrador, use `npm run criar-admin`.

Fotos: [Unsplash](https://unsplash.com/license).
