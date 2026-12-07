/* Cloudflare Pages Function — roda na borda, antes de servir os
   arquivos estáticos do site (Deploy: Cloudflare Pages, sem build,
   ver PROJETO.md seção 12, "0.17" / changelog do primeiro deploy).

   Pedido: "quando eu compartilho um PROJETO... o card de preview que
   aparece é o previewVulpes.jpg. É possível utilizar o poster de cada
   PROJETO?" `projeto.html` é um template único — as tags `og:image`/
   `og:title`/`og:description`/`og:url` são ESTÁTICAS no HTML, e quem
   troca `document.title`/monta a página pelo `slug` é `js/projeto.js`,
   que crawlers de link preview (WhatsApp, Twitter/X, Facebook, Slack)
   não executam — eles só leem o HTML como veio do servidor (limite já
   catalogado no PROJETO.md, seção 10, "Limite conhecido", antes desta
   versão). Esta function reescreve essas tags na borda, com dados
   REAIS de `projetos.json`, pra QUALQUER visita a `/projeto` — não só
   pra crawlers, não dá pra distinguir um do outro sem sniff de
   User-Agent, e servir a tag certa pra um visitante de verdade também
   não tem contra-indicação nenhuma. Só `/projeto`, sem o `.html`: o
   próprio Cloudflare Pages redireciona `/projeto.html?slug=X` pra
   `/projeto?slug=X` (308, "clean URLs") ANTES desta function rodar —
   confirmado via `wrangler pages dev` local, a forma com `.html`
   nunca chega até aqui.

   Passa direto (`next()`, sem reescrever nada) pra qualquer outra
   rota do site — home, páginas de diretor, `time.html`, mídia, CSS/JS
   — o middleware roda em TODA requisição por padrão, então a guarda
   de pathname no topo é o que mantém o resto do site intocado. */

export async function onRequest(context) {
  const { request, next, env } = context;
  const url = new URL(request.url);

  /* V1.23: `/en/projeto` é a mesma página em inglês — mesmo JSON,
     `titulo_en` no lugar de `titulo` (cai pro português se não houver)
     e descrição padrão traduzida. */
  const en = url.pathname === '/en/projeto';
  if (url.pathname !== '/projeto' && !en) {
    return next();
  }

  const slug = url.searchParams.get('slug');
  const response = await next();
  if (!slug) return response;

  let projeto;
  try {
    const dadosRes = await env.ASSETS.fetch(new URL('/projetos.json', url));
    if (!dadosRes.ok) return response;
    const projetos = await dadosRes.json();
    projeto = projetos.find(function (p) { return p.slug === slug; });
  } catch (erro) {
    return response;
  }
  if (!projeto) return response;

  var nome = ((en && projeto.titulo_en) || projeto.titulo).replace(/\n/g, ' ');
  /* `tituloCompleto` (com "— vulpesfilmes") só pro <title> da aba —
     lá faz sentido, não tem mais nada na tela dizendo de qual site é.
     `og:title`/`twitter:title` usam só `nome` (V1.18.11): o card já
     mostra o domínio (`vulpesfilmes.com`) numa linha própria, embaixo
     — repetir a marca no título virava redundância visível no card
     (pedido depois de ver um card de verdade: "por que sobra aquele
     'vulpesfilmes' no final do título?"). */
  var tituloCompleto = nome + ' — vulpesfilmes';
  /* V1.18.9: descrição padrão pra TODOS os projetos, não mais
     `midia[0].alt` — pedido explícito depois de ver um card de
     verdade no WhatsApp ("precisamos de algo padrão... para todos os
     cards"). O `alt` de cada projeto é escrito pra acessibilidade
     (frase descritiva da cena), não pro tom de marca que um card de
     compartilhamento pede — inconsistente de projeto pra projeto.
     Texto trocado na V1.18.10 (era "Vulpes - estratégia, direção e
     pós-produção."). */
  var descricao = en ? 'Vulpes — from thought to image.' : 'Vulpes — do pensamento à imagem.';

  /* Poster por projeto (V1.14+, ver Pendências no PROJETO.md): alguns
     projetos ainda não têm arquivo de poster, só o campo vazio no
     JSON, ou o campo aponta pra um arquivo que ainda não existe no
     repo — confere de verdade com um fetch antes de trocar a tag,
     senão o card de preview quebraria pra esses projetos em vez de
     continuar mostrando o genérico (pior do que o problema original).
     `.ok` sozinho não basta: o Cloudflare Pages (confirmado via
     `wrangler pages dev`) responde um arquivo QUE NÃO EXISTE com
     `200` + o fallback de SPA (`index.html`), não um `404` de
     verdade — só o `Content-Type` denuncia (`text/html` em vez de
     `image/*`) que aquilo não é a imagem pedida.

     V1.18.9: quando o poster falha, tenta a PRIMEIRA foto da galeria
     antes de desistir pro `previewVulpes.jpg` — pedido explícito
     depois do card de "Gree Smartwind Brasil" (sem poster) sair com o
     preview genérico: "quando não tiver um poster definido, usemos a
     primeira foto da galeria." Mesma verificação de Content-Type nos
     dois, função só extraída pra não repetir a lógica duas vezes. */
  async function imagemDeVerdade(caminho) {
    if (!caminho) return null;
    try {
      var res = await env.ASSETS.fetch(new URL('/' + caminho, url));
      var tipo = res.headers.get('content-type') || '';
      if (res.ok && tipo.indexOf('image/') === 0) {
        return new URL('/' + caminho, url).toString();
      }
    } catch (erro) {
      /* segue pro próximo fallback */
    }
    return null;
  }

  var posterCaminho = projeto.midia && projeto.midia[0] && projeto.midia[0].poster;
  var galeriaCaminho = projeto.galeria && projeto.galeria[0] && projeto.galeria[0].src;
  /* Nome genérico (não `posterUrl`) de propósito — pode vir do poster
     OU da primeira foto da galeria, o card não distingue os dois. */
  var imagemUrl = (await imagemDeVerdade(posterCaminho)) || (await imagemDeVerdade(galeriaCaminho));

  class ReescreverMeta {
    element(el) {
      var chave = el.getAttribute('property') || el.getAttribute('name');
      if (chave === 'og:title' || chave === 'twitter:title') {
        el.setAttribute('content', nome);
      } else if (chave === 'description' || chave === 'og:description' || chave === 'twitter:description') {
        el.setAttribute('content', descricao);
      } else if (chave === 'og:url') {
        el.setAttribute('content', url.toString());
      } else if (chave === 'og:image' || chave === 'twitter:image') {
        if (imagemUrl) el.setAttribute('content', imagemUrl);
      } else if (imagemUrl && (chave === 'og:image:width' || chave === 'og:image:height')) {
        /* Dimensão do preview genérico (1200×630) não vale pro poster
           nem pra foto de galeria — cada imagem tem sua própria
           proporção. Remove em vez de mentir um valor errado; crawler
           mede a imagem sozinho. */
        el.remove();
      }
    }
  }

  class ReescreverTitle {
    element(el) {
      el.setInnerContent(tituloCompleto);
    }
  }

  return new HTMLRewriter()
    .on('meta', new ReescreverMeta())
    .on('title', new ReescreverTitle())
    .transform(response);
}
