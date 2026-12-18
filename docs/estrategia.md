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

Sim, é totalmente possível — e encaixa perfeitamente na arquitetura que já temos hoje, sem colocar sua conta PJ em risco!

Como funcionaria na prática (Multi-Afiliados):
Cada afiliado usa a própria conta do Mercado Livre:
Na área /account do FazOfertas, o afiliado informa o matt_word e o matt_tool dele (gerados na conta de Afiliados dele).
Ele ganha um link exclusivo da vitrine dele, por exemplo: fazofertas.com/a/nome-dele (ou ?ref=nome-dele).
Troca automática da etiqueta na hora do clique:
Quando um cliente entra pelo link desse afiliado, todos os botões Ver da vitrine do Mercado Livre passam a injetar matt_word e matt_tool daquele afiliado (e a comissão vai direto para o Mercado Pago dele).
Quando alguém entra direto em fazofertas.com (sem link de afiliado), continua valendo a sua etiqueta (ce20250812051312).
Como você ganha dinheiro com isso:
Em vez de depender só de lojistas locais, você pode vender o Plano Afiliado (ex.: R$ 30,00/mês no mesmo checkout do MercadoPago que já está pronto) para centenas de divulgadores terem uma vitrine pronta com IA, busca e categorias sem precisar programar nada.
Por que isso é 100% seguro para a sua conta PJ:
Você não compartilha sua conta CE20250812051312 nem usa Colaboradores para terceiros.
Cada afiliado responde pelas próprias vendas, recebe direto no próprio Mercado Pago e cuida da própria NFS-e.

Acho uma simplificação brilhante — reduz complexidade no código e aumenta muito o valor do plano para quem assina!

Por que essa unificação funciona tão bem:
Uma única vitrine completa para o assinante (fazofertas.com/a/nome-dele):
No topo: aparecem as ofertas locais que ele mesmo publicou (com contato direto no WhatsApp dele).
Logo abaixo: aparece a Vitrine Mercado Livre usando automaticamente o matt_word e matt_tool dele (se ele tiver conta de afiliado preenchida no perfil).
Argumento de venda fortíssimo para você:
O lojista paga R$ 30,00/mês para anunciar os próprios produtos e ainda pode ganhar comissões no Mercado Livre divulgando o mesmo link da vitrine dele no WhatsApp e Instagram!
E quem não tem loja física também pode usar só a parte de afiliado.
A Home principal (fazofertas.com) continua sendo sua:
Quem acessa direto fazofertas.com vê todas as ofertas locais + a vitrine do Mercado Livre com a sua etiqueta (ce20250812051312).