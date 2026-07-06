/**
 * VERDE INTERIOR — script.js
 * Script único, compartilhado por todas as páginas do site.
 * Cada função verifica se os elementos necessários existem na página
 * atual antes de rodar, então o mesmo arquivo pode ser incluído em
 * todas as páginas sem gerar erros no console.
 * -----------------------------------------------------------------
 * Índice:
 *   1. Menu mobile (hambúrguer)
 *   2. Carrinho de compras (contador + efeito visual)
 *   3. Filtro de categorias no catálogo
 *   4. Validação do formulário de contato
 *   5. Animação de entrada ao rolar a página (scroll reveal)
 * -----------------------------------------------------------------
 */

document.addEventListener("DOMContentLoaded", function () {
  inicializarMenuMobile();
  inicializarCarrinho();
  inicializarFiltroCategoria();
  inicializarFormularioContato();
  inicializarScrollReveal();
});

/* ------------------------------------------------------------------
   1. MENU MOBILE
   Alterna a visibilidade do menu de navegação em telas pequenas e
   anima o ícone de hambúrguer para um "X".
------------------------------------------------------------------ */
function inicializarMenuMobile() {
  const botao = document.querySelector(".menu-hamburguer");
  const links = document.querySelector(".nav-links");
  if (!botao || !links) return;

  botao.addEventListener("click", function () {
    const aberto = links.classList.toggle("aberto");
    botao.classList.toggle("aberto", aberto);
    botao.setAttribute("aria-expanded", aberto ? "true" : "false");
  });

  // Fecha o menu automaticamente ao clicar em um link (melhora a UX mobile)
  links.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", function () {
      links.classList.remove("aberto");
      botao.classList.remove("aberto");
    });
  });
}

/* ------------------------------------------------------------------
   2. CARRINHO DE COMPRAS (EFEITO INTERATIVO #1)
   Mantém uma contagem simples de itens em memória e atualiza o
   ícone do carrinho no cabeçalho com uma pequena animação sempre
   que um produto é adicionado.
------------------------------------------------------------------ */
let totalCarrinho = 0;

function inicializarCarrinho() {
  const contador = document.querySelector("[data-carrinho-contador]");
  const botaoCarrinho = document.querySelector(".carrinho-botao");
  const botoesAdicionar = document.querySelectorAll(".botao-adicionar");

  if (contador) contador.textContent = totalCarrinho;

  botoesAdicionar.forEach(function (botao) {
    botao.addEventListener("click", function () {
      totalCarrinho += 1;
      if (contador) contador.textContent = totalCarrinho;

      // Efeito visual no ícone do carrinho
      if (botaoCarrinho) {
        botaoCarrinho.classList.remove("piscar");
        // força reflow para permitir repetir a animação
        void botaoCarrinho.offsetWidth;
        botaoCarrinho.classList.add("piscar");
      }

      // Feedback no próprio botão do produto
      const rotulo = botao.textContent;
      botao.textContent = "Adicionado ✓";
      botao.classList.add("adicionado");
      botao.disabled = true;
      setTimeout(function () {
        botao.textContent = rotulo;
        botao.classList.remove("adicionado");
        botao.disabled = false;
      }, 1400);
    });
  });
}

/* ------------------------------------------------------------------
   3. FILTRO DE CATEGORIAS (EFEITO INTERATIVO #2)
   Na página de catálogo, os botões de filtro mostram apenas os
   cartões de produto cuja categoria (atributo data-categoria)
   corresponde ao filtro selecionado.
------------------------------------------------------------------ */
function inicializarFiltroCategoria() {
  const botoesFiltro = document.querySelectorAll(".filtro-botao");
  const produtos = document.querySelectorAll("[data-categoria]");
  if (!botoesFiltro.length || !produtos.length) return;

  botoesFiltro.forEach(function (botao) {
    botao.addEventListener("click", function () {
      const categoria = botao.getAttribute("data-filtro");

      botoesFiltro.forEach(function (b) { b.classList.remove("ativo"); });
      botao.classList.add("ativo");

      produtos.forEach(function (produto) {
        const corresponde = categoria === "todos" || produto.getAttribute("data-categoria") === categoria;
        produto.style.display = corresponde ? "" : "none";
      });
    });
  });
}

/* ------------------------------------------------------------------
   4. VALIDAÇÃO DO FORMULÁRIO DE CONTATO
   Validação client-side simples: campos obrigatórios, formato de
   e-mail e tamanho mínimo da mensagem. Nenhum dado é enviado a um
   servidor real — este é um formulário de demonstração acadêmica.
------------------------------------------------------------------ */
function inicializarFormularioContato() {
  const formulario = document.querySelector("#formulario-contato");
  if (!formulario) return;

  const mensagemSucesso = document.querySelector(".mensagem-sucesso");

  formulario.addEventListener("submit", function (evento) {
    evento.preventDefault();
    let formularioValido = true;

    const nome = formulario.querySelector("#nome");
    const email = formulario.querySelector("#email");
    const assunto = formulario.querySelector("#assunto");
    const mensagem = formulario.querySelector("#mensagem");

    formularioValido = validarObrigatorio(nome, "Por favor, informe seu nome.") && formularioValido;
    formularioValido = validarEmail(email) && formularioValido;
    formularioValido = validarObrigatorio(assunto, "Selecione um assunto.") && formularioValido;
    formularioValido = validarMensagem(mensagem) && formularioValido;

    if (formularioValido) {
      formulario.reset();
      if (mensagemSucesso) {
        mensagemSucesso.classList.add("visivel");
        mensagemSucesso.setAttribute("tabindex", "-1");
        mensagemSucesso.focus();
      }
    } else if (mensagemSucesso) {
      mensagemSucesso.classList.remove("visivel");
    }
  });

  // Remove o estado de erro assim que o usuário começa a corrigir o campo
  formulario.querySelectorAll("input, textarea, select").forEach(function (campo) {
    campo.addEventListener("input", function () {
      campo.closest(".campo").classList.remove("invalido");
    });
  });
}

function validarObrigatorio(campo, textoErro) {
  const wrapper = campo.closest(".campo");
  const valor = campo.value.trim();
  if (valor === "") {
    marcarInvalido(wrapper, textoErro);
    return false;
  }
  wrapper.classList.remove("invalido");
  return true;
}

function validarEmail(campo) {
  const wrapper = campo.closest(".campo");
  const valor = campo.value.trim();
  const padraoEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (valor === "" || !padraoEmail.test(valor)) {
    marcarInvalido(wrapper, "Informe um e-mail válido, ex: nome@exemplo.com.");
    return false;
  }
  wrapper.classList.remove("invalido");
  return true;
}

function validarMensagem(campo) {
  const wrapper = campo.closest(".campo");
  const valor = campo.value.trim();
  if (valor.length < 10) {
    marcarInvalido(wrapper, "Sua mensagem deve ter pelo menos 10 caracteres.");
    return false;
  }
  wrapper.classList.remove("invalido");
  return true;
}

function marcarInvalido(wrapper, texto) {
  wrapper.classList.add("invalido");
  const spanErro = wrapper.querySelector(".erro-mensagem");
  if (spanErro) spanErro.textContent = texto;
}

/* ------------------------------------------------------------------
   5. SCROLL REVEAL
   Pequena animação de entrada para seções e cartões conforme entram
   na área visível da tela, usando IntersectionObserver (mais
   performático do que ouvir o evento "scroll" diretamente).
------------------------------------------------------------------ */
function inicializarScrollReveal() {
  const alvos = document.querySelectorAll(".revelar-ao-rolar");
  if (!alvos.length) return;

  if (!("IntersectionObserver" in window)) {
    alvos.forEach(function (el) { el.classList.add("visivel-rolar"); });
    return;
  }

  const observador = new IntersectionObserver(function (entradas, obs) {
    entradas.forEach(function (entrada) {
      if (entrada.isIntersecting) {
        entrada.target.classList.add("visivel-rolar");
        obs.unobserve(entrada.target);
      }
    });
  }, { threshold: 0.15 });

  alvos.forEach(function (el) { observador.observe(el); });
}
