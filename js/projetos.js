/* Carrega o conteúdo editorial de projetos.json.

   V1.4: a ordem do feed (home e galeria de diretor, ambos em
   js/feed.js) é sempre pela data de postagem, mais recente primeiro —
   não mais a ordem em que os objetos aparecem no arquivo. Todo projeto
   tem um campo `data` (`"AAAA-MM-DD"`); comparar como string funciona
   porque o formato ISO já ordena igual à ordem cronológica. Um projeto
   novo sem `data` preenchida cai por último no sort (`undefined` fica
   "menor" que qualquer string de data) — o oposto do que a regra pede
   ("sempre o primeiro, a não ser que se especifique uma data"), então
   na prática todo projeto novo precisa vir com `data` já preenchida
   (a de hoje, se não houver outra) pra entrar como o mais recente. */
(function () {
  var H = window.VulpesHelpers;

  /* V1.23: em /en/, cada projeto troca `titulo` por `titulo_en` (se
     existir — sem ele, fica o título em português) e os `alt` viram
     "<título>, photo N" / "<título>, looping video", derivados do
     título em inglês em vez de traduzidos um a um. Caminhos de mídia
     ganham o prefixo `raiz` (ver js/helpers.js). Feito aqui, uma vez,
     pra feed.js, projeto.js e photo-modal.js não precisarem saber de
     idioma nenhum pra montar mídia. */
  function localizar(p) {
    function caminho(c) { return c && !/^(https?:)?\/\//.test(c) ? H.raiz + c : c; }
    if (H.EN && p.titulo_en) p.titulo = p.titulo_en;
    var nome = p.titulo.replace(/\n/g, ' ');
    (p.midia || []).forEach(function (m) {
      m.loop = caminho(m.loop);
      m.poster = caminho(m.poster);
      if (H.EN) m.alt = nome + ', looping video';
    });
    (p.galeria || []).forEach(function (foto, i) {
      foto.src = caminho(foto.src);
      if (H.EN) foto.alt = nome + ', photo ' + (i + 1);
    });
    if (p.video) p.video = caminho(p.video);
  }

  fetch(H.raiz + 'projetos.json')
    .then(function (resposta) {
      if (!resposta.ok) throw new Error('Não foi possível carregar projetos.json');
      return resposta.json();
    })
    .then(function (projetos) {
      projetos.sort(function (a, b) { return (b.data || '').localeCompare(a.data || ''); });
      projetos.forEach(localizar);
      window.PROJETOS = projetos;
      /* V1.21: só avisa depois que todos os <script> da página rodaram.
         O fetch começa aqui, antes de feed.js/projeto.js (que ouvem
         `projetos:pronto`) e de media.js/carousel-infinite.js
         (que ouvem o `feed:pronto` disparado em
         seguida). Com rede lenta, ou um desses arquivos demorando a
         baixar, o JSON chegava primeiro, o aviso saía sem ninguém
         ouvindo e a página ficava vazia (galeria de diretor, página de
         projeto) até recarregar. DOMContentLoaded só dispara depois do
         último <script> síncrono do body, então todo mundo já está
         ouvindo. */
      function avisar() { document.dispatchEvent(new CustomEvent('projetos:pronto')); }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avisar);
      else avisar();
    })
    .catch(function (erro) {
      console.error(erro);
      var feed = document.getElementById('conteudo');
      if (feed) feed.innerHTML = '<p class="feed__erro">' + H.t('Não foi possível carregar os projetos.', 'Projects could not be loaded.') + '</p>';
    });
})();
