/* Tema claro/escuro (V1.25). Carregado no <head>, antes do CSS pintar
   qualquer coisa: lê a escolha guardada e põe `data-theme="dark"` no
   <html> já no primeiro quadro — sem isso a página nascia clara e
   piscava pro escuro. Sem escolha guardada, fica no claro (a identidade
   do site); o sistema do visitante não decide sozinho, mesmo princípio
   do idioma (V1.23): quem escolhe é o visitante, pelo menu.

   Botões: `[data-tema="claro"|"escuro"]` no menu. Delegação no
   `document` porque este arquivo roda antes do <body> existir.
   `localStorage` pode não existir ou lançar (aba anônima, bloqueio de
   site) — aí o tema vale só pra página aberta. */
(function () {
  var CHAVE = 'vulpes:tema';
  var raiz = document.documentElement;

  function aplicar(tema) {
    if (tema === 'escuro') raiz.setAttribute('data-theme', 'dark');
    else raiz.removeAttribute('data-theme');
    var botoes = document.querySelectorAll('[data-tema]');
    for (var i = 0; i < botoes.length; i++) {
      botoes[i].setAttribute('aria-pressed', botoes[i].getAttribute('data-tema') === tema ? 'true' : 'false');
    }
  }

  var guardado = null;
  try { guardado = localStorage.getItem(CHAVE); } catch (e) {}
  var atual = guardado === 'escuro' ? 'escuro' : 'claro';
  aplicar(atual);

  document.addEventListener('DOMContentLoaded', function () { aplicar(atual); });

  document.addEventListener('click', function (e) {
    var botao = e.target.closest && e.target.closest('[data-tema]');
    if (!botao) return;
    atual = botao.getAttribute('data-tema');
    aplicar(atual);
    try { localStorage.setItem(CHAVE, atual); } catch (erro) {}
  });
})();
