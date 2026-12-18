1. Estratégia Local (Comece dominando 1 cidade por vez)

O segredo de marketplace local é densidade, não tentar o Brasil todo no dia 1:

Ataque inicial em 1 região (ex.: Recife / Jaboatão): feche os primeiros 10 a 20 comércios (alimentação, celulares/acessórios, moda, pets, serviços) com promoções reais para hoje (Pegar na loja ou Frete Grátis).
Transforme cada lojista em divulgador: ensine o lojista a usar o botão WhatsApp de 1 clique em Minhas Ofertas (/account). Como já criamos /oferta/[id] com preview rico (foto + preço + % OFF), quando ele posta no Status do WhatsApp ou Instagram, o link chama atenção e traz moradores da cidade direto para o FazOfertas — que também veem os cards do Mercado Livre!
Próxima melhoria de ouro (docs/vantagens.md): ativar o Mini-catálogo da Loja (link único com as ofertas daquele lojista) para ele colocar na bio do Instagram.
2. Estratégia Nacional (Tráfego orgânico + Afiliados ML)
Google Search Console no dia 1: assim que fazofertas.com estiver no ar, cadastre o domínio no Google Search Console e envie https://fazofertas.com/sitemap.xml. Suas páginas /cidade/[citySlug] (27 capitais + municípios ativos) e /oferta/[id] já estão prontas com JSON-LD para ranquear no Google.
Vitrine ML curada para o que converte: use o /admin → Vitrine ML para cadastrar de 5 a 10 achados muito fortes por semana com preço real, % OFF e Frete Grátis (que complementam a listagem automática Super FazOferta • ML).
Conteúdo curto apontando para o site: poste vídeos curtos / Status (Instagram, TikTok, WhatsApp) mostrando "3 achados de hoje" ou "o que chegou na sua cidade" mandando sempre para fazofertas.com (nunca fazendo spam em grupos sem permissão).
Retenção (docs/vantagens.md): quando puder, ative Entenda e Ganhe (+10 créditos de IA ao criar conta) e Cidade salva + Favoritos para o visitante voltar toda semana.

Ótima decisão — fazofertas.com/recife é muito mais forte para SEO, boca a boca e bio de Instagram do que /cidade/recife!

Antes de aplicar as alterações no código, confira o plano completo para eu executar assim que você confirmar:

URL curta de cidade na raiz (fazofertas.com/recife):
Criar src/app/[citySlug]/page.tsx atendendo os 5.564 municípios direto na raiz (sem conflitar com /account, /admin, /login, /como-funciona, /oferta/[id], /api, /sitemap.xml ou /robots.txt, que têm prioridade no Next.js).
Redirecionar /cidade/[citySlug] de forma permanente (308) para /[citySlug] para não perder links antigos nem duplicar no Google.
Mini-catálogo da Loja (fazofertas.com/loja/[uid]):
Nova página pública da loja com nome do anunciante, cidade/UF, todas as ofertas ativas daquela loja, botão direto do WhatsApp e botão de compartilhar o catálogo no WhatsApp, além de JSON-LD Store para SEO.
Link clicável no nome da loja dentro do OfferCard.tsx e de /oferta/[id].
Em /account, um bloco pronto com "Copiar link do meu catálogo" e "Enviar catálogo no WhatsApp" para o lojista divulgar na bio do Instagram.
Reforço de SEO:
Atualizar sitemap.ts para publicar as URLs curtas (fazofertas.com/recife etc.), as ofertas (/oferta/[id]) e as páginas de lojas ativas (/loja/[uid]).
Atualizar canonicals, robots.txt e breadcrumbs para o novo padrão curto /{citySlug}.