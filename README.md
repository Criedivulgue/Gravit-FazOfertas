# FazOfertas — Guia Técnico e Onboarding de Desenvolvedores

Feed de ofertas locais estilo Instagram, mobile-first, com páginas dedicadas para todos os municípios do Brasil (`/cidade/[citySlug]`), página individual de oferta com preview rico no WhatsApp (`/oferta/[id]`), PWA instalável, Busca Hiper Inteligente com Gemini, assinatura mensal de **R$ 30,00** via MercadoPago, painel de Super Administrador e integração oficial com a API do Mercado Livre Brasil.

---

## 1. Stack Tecnológica

- **Framework:** Next.js 15 (`App Router`), React 18, TypeScript 5 (`strict: true`)
- **Estilização & Ícones:** Tailwind CSS 3, Lucide React (`Plus Jakarta Sans` + `Inter`)
- **Backend & Infra:** Firebase Authentication (Google + E-mail/Senha), Cloud Firestore (`southamerica-east1`), Firebase Storage (`fazofertas.firebasestorage.app`), Firebase App Hosting (`apphosting.yaml`)
- **Pagamentos:** MercadoPago SDK Node v2 (`mercadopago`) + Payment Brick (`@mercadopago/sdk-react`) + `undici` (`ProxyAgent`)
- **Integrações:** API Oficial do Mercado Livre (`FazOfertasMD` — OAuth 2.0 + Destaques/Catálogo MLB + Afiliados)
- **IA (Busca Semântica):** Genkit (`genkit`, `@genkit-ai/google-genai`) com `gemini-3.8-flash` (configurável via `GEMINI_MODEL`)
- **Validação:** `zod`, `react-hook-form`, `@hookform/resolvers`

---

## 2. Infraestrutura Provisionada (`fazofertas`)

- **Projeto Firebase:** `fazofertas` (nº `58182738952`)
- **Web App:** `FazOfertas Web` (`1:58182738952:web:9459b8ce784c003e7a5dbd`)
- **Cloud Firestore:** banco `(default)` em `southamerica-east1` com [`firestore.rules`](firestore.rules) e [`firestore.indexes.json`](firestore.indexes.json) publicados
- **Firebase Storage:** bucket `fazofertas.firebasestorage.app` com [`storage.rules`](storage.rules) publicadas
- **Firebase App Hosting:** backend `fazofertas` em `us-east4` conectado a `Criedivulgue/Gravit-FazOfertas` (`main`), URI atual `https://fazofertas--fazofertas.us-east4.hosted.app` *(migração planejada para domínio personalizado `fazofertas.com`)*

---

## 3. Mapa de Arquivos e Responsabilidades

### Configuração Raiz
- [`next.config.mjs`](next.config.mjs): headers COOP (`same-origin-allow-popups`), headers do `/sw.js`, `htmlLimitedBots` (WhatsApp/Facebook/Telegram/Google) e `images.remotePatterns` (`mlstatic.com`, Firebase Storage, Google).
- [`apphosting.yaml`](apphosting.yaml): `runConfig` e bindings de variáveis/segredos (`NEXT_PUBLIC_FIREBASE_*`, `MERCADOPAGO_*`, `MERCADOLIVRE_*`, `GEMINI_API_KEY`, `CRON_SECRET`, `SUPER_ADMIN_EMAILS`).
- [`firebase.json`](firebase.json): aponta `firestore.rules`, `firestore.indexes.json` e `storage.rules`.
- [`.env.local.example`](.env.local.example): modelo de variáveis locais.

### Motor Territorial & SEO (Domínio Único)
- [`src/lib/locations.json`](src/lib/locations.json): base IBGE com 27 estados/DF e 5.564 municípios.
- [`src/lib/city-resolution.ts`](src/lib/city-resolution.ts): `normalizeToSlug`, `resolveGeographicCity` (prioridade absoluta às 27 capitais + desambiguação por UF + flag `shouldRedirect` para canônicos como `belem-pa` → `belem`), `searchCities`, `getFeaturedCapitals`.
- [`src/app/oferta/[id]/page.tsx`](src/app/oferta/%5Bid%5D/page.tsx): página individual da oferta (ISR `revalidate = 120`) com `generateMetadata` dinâmico (`openGraph.images` + `twitter: summary_large_image`) para preview rico no WhatsApp e JSON-LD `Schema.org/Product`.
- [`src/app/sitemap.ts`](src/app/sitemap.ts) e [`src/app/robots.ts`](src/app/robots.ts): geração automática de `/sitemap.xml` (Home, `/como-funciona`, 27 capitais, cidades ativas e `/oferta/[id]`) e `/robots.txt`; layouts de [`/account`](src/app/account/layout.tsx), [`/admin`](src/app/admin/layout.tsx) e [`/login`](src/app/login/layout.tsx) com `robots: { index: false, follow: false }`.

### Identidade Visual, Layout & PWA
- [`src/app/globals.css`](src/app/globals.css) e [`src/app/layout.tsx`](src/app/layout.tsx): tema padrão **Verde Lousa** estilo WhatsApp Dark (`#0F241C` fundo/barras, `#142F25` cards, `#1B3D30` inputs/chips, `#264D3E` bordas) com opção Claro Suave (`#F0F1F4`) e metadata global (`metadataBase`, OpenGraph, Twitter).
- [`src/components/AppShell.tsx`](src/components/AppShell.tsx): barra superior estilo Instagram com botão de alternância ☀️/🌙 (`fazofertas-theme` no `localStorage`) e barra inferior fixa.
- [`src/components/BrandLogo.tsx`](src/components/BrandLogo.tsx), [`public/manifest.webmanifest`](public/manifest.webmanifest) e `public/icons/` (`logo.svg`, `apple-touch-icon.png` 180×180, PNGs `192`, `256`, `384`, `512` em paleta estilo Mercado Livre).
- [`public/sw.js`](public/sw.js): estratégia Network-First com fallback offline, ignorando `/api/` e hosts Firebase/MercadoPago.
- [`src/hooks/usePWAInstall.ts`](src/hooks/usePWAInstall.ts) e [`src/components/PWAInstallBanner.tsx`](src/components/PWAInstallBanner.tsx): captura `beforeinstallprompt`, registra `sw.js` e exibe banner no máximo 1x a cada 24h (`localStorage`).

### Feed Híbrido, Categorias Unificadas & Busca IA
- [`src/lib/offers/categories.ts`](src/lib/offers/categories.ts) e [`src/lib/offers/constants.ts`](src/lib/offers/constants.ts): catálogo único com **14 categorias** unificadas (Lojistas, chips da busca, Vitrine ML e IDs oficiais MLB do Mercado Livre) + seletores padronizados de **Entrega** (`Frete Grátis`, `Pegar na loja`, `A Combinar`) e **Troca / Devolução** (`Troca em até 7 dias`, `Troca na loja`, `Troca a combinar`, `Não se aplica (Serviço)`).
- [`src/app/page.tsx`](src/app/page.tsx) e [`src/app/cidade/[citySlug]/page.tsx`](src/app/cidade/%5BcitySlug%5D/page.tsx): Home Nacional (`revalidate = 60`) e páginas municipais (`revalidate = 300`) com Bloco 1 (Ofertas Locais do Firestore no topo) + Bloco 2 (Vitrine Mercado Livre logo abaixo).
- [`src/app/como-funciona/page.tsx`](src/app/como-funciona/page.tsx): explicação em 4 passos para lojistas.
- [`src/components/feed/OfferCard.tsx`](src/components/feed/OfferCard.tsx): selo `% OFF` calculado (`De R$ / Por R$`), selos padronizados de entrega/troca (incluindo `Frete Grátis`), botão direto para WhatsApp do lojista e compartilhamento em 1 clique apontando para `/oferta/[id]`.
- [`src/components/feed/SmartSearchBar.tsx`](src/components/feed/SmartSearchBar.tsx), [`MercadoLivreSection.tsx`](src/components/feed/MercadoLivreSection.tsx) e [`OfferFeedClient.tsx`](src/components/feed/OfferFeedClient.tsx): chips com rolagem horizontal filtrando por categoria real, checkbox `[ ] IA`, bandeira `MercadoLivre + Ofertas Locais`, selo **`Super FazOferta • ML`** + botão amarelo **`Ver`** nos cards automáticos sem preço e botão **"Ver mais ofertas do Mercado Livre"** com paginação (`offset`).
- [`src/lib/offers/queries.ts`](src/lib/offers/queries.ts): `getActiveFeedOffers` e `getActiveOfferById` com trava tripla (`status == 'active'`, `isOwnerBlocked == false`, `expiresAt > now`).
- [`src/lib/mercadolivre-api.ts`](src/lib/mercadolivre-api.ts), [`src/app/api/ml-offers/route.ts`](src/app/api/ml-offers/route.ts), [`src/app/api/mercadolivre/callback/route.ts`](src/app/api/mercadolivre/callback/route.ts) e [`src/app/api/webhook/mercadolivre/route.ts`](src/app/api/webhook/mercadolivre/route.ts): autenticação OAuth com persistência/rotação de `refresh_token` em `integrations/mercadolivre`, destaques (`/highlights/MLB/category/...`), catálogo (`/products/search` e `/products/{id}`), cache de 20 min (`next: { revalidate: 1200 }`), upgrade de foto `-I.` → `-O.`, rastreio de afiliados (`matt_word` + `matt_tool` e suporte a `meli.la` / `/social/`), e prioridade para ofertas curadas em `curated_ml_offers`.
- [`src/lib/ai/genkit.ts`](src/lib/ai/genkit.ts), [`src/lib/billing/ai-credits.ts`](src/lib/billing/ai-credits.ts), [`src/app/actions/hybrid-search.ts`](src/app/actions/hybrid-search.ts) e [`src/app/api/search/route.ts`](src/app/api/search/route.ts): busca simples livre para todos; busca com IA (`[x] IA`) restrita a usuários logados (**3/dia grátis** + pacote **+100 por R$ 30,00**), com `gemini-3.8-flash` + cache em memória (15 min) e Firestore `searchCache` (24h).

### Auth, Conta, Ofertas & Pagamentos
- [`src/context/AuthContext.tsx`](src/context/AuthContext.tsx) e [`src/app/login/page.tsx`](src/app/login/page.tsx): Google Sign-In (`signInWithPopup` com fallback `signInWithRedirect`) + E-mail/Senha + aviso para WebViews (WhatsApp/Instagram) com cópia rápida de link.
- [`src/app/account/page.tsx`](src/app/account/page.tsx), [`StoreProfileCard.tsx`](src/components/account/StoreProfileCard.tsx), [`MercadoPagoCheckoutBox.tsx`](src/components/account/MercadoPagoCheckoutBox.tsx), [`SubscriptionCard.tsx`](src/components/account/SubscriptionCard.tsx), [`AiCreditsCard.tsx`](src/components/account/AiCreditsCard.tsx), [`OfferFormModal.tsx`](src/components/account/OfferFormModal.tsx): perfil padrão da loja (cidade, WhatsApp, entrega e troca padrão pré-preenchidos na oferta), prévia de `% OFF` para 2 preços e atalhos **WhatsApp** / **Link** em **Minhas Ofertas**.
- [`src/lib/image-optimize.ts`](src/lib/image-optimize.ts): compressão Canvas no cliente até `1080px` (`image/webp` / `image/jpeg`).
- [`src/app/actions/offers.ts`](src/app/actions/offers.ts): `createOffer`, `updateOffer`, `renewOffer`, `deleteOffer` (validados no servidor via `adminAuth.verifyIdToken`, limite de **10 ofertas ativas**, TTL exato de **40 dias** e revalidação de `/`, `/cidade/[citySlug]`, `/oferta/[id]` e `/sitemap.xml`).
- [`src/app/actions/account.ts`](src/app/actions/account.ts): `syncAccountState`, `updateUserProfile`, `markAdminMessageAsRead`.
- [`src/lib/billing/subscription.ts`](src/lib/billing/subscription.ts) e [`src/lib/billing/ai-credits.ts`](src/lib/billing/ai-credits.ts): regra de **30 dias** de assinatura + **10 dias** de carência (`grace_period`) → `blocked` com pausa em batch (`paused_by_billing`, `isOwnerBlocked: true`), além de cota diária de IA (`3/dia` em Brasília) e saldo de créditos extras protegidos em [`firestore.rules`](firestore.rules).
- [`src/lib/mercadopago/client.ts`](src/lib/mercadopago/client.ts), [`src/app/api/mercadopago/create-payment/route.ts`](src/app/api/mercadopago/create-payment/route.ts), [`src/app/api/webhook/mercadopago/route.ts`](src/app/api/webhook/mercadopago/route.ts): Checkout Pro + Payment Brick (PIX/Cartão) suportando assinatura (R$ 30/mês) e pacote IA (+100 buscas por R$ 30), `undici` `ProxyAgent`, validação HMAC-SHA256 e idempotência em `payments/{paymentId}`.
- [`src/app/api/cron/enforce-rules/route.ts`](src/app/api/cron/enforce-rules/route.ts): endpoint protegido por `CRON_SECRET` para expiração diária e bloqueio por atraso.

### Super Administrador
- [`src/lib/auth/super-admin.ts`](src/lib/auth/super-admin.ts): valida `SUPER_ADMIN_EMAILS` (`fazofertas@gmail.com`) exigindo e-mail verificado/Google (ou claim `superadmin: true`).
- [`src/app/actions/admin.ts`](src/app/actions/admin.ts) e [`src/app/admin/page.tsx`](src/app/admin/page.tsx): 3 abas — **Financeiro** (KPIs + assinantes com `IA hoje` e `Créditos IA` + `payments` diferenciando `Assinatura 30d` e `Pacote +100 IA`), **Mensagens** (`adminMessages` individuais/globais exibidas em `/account`) e **Vitrine ML** (CRUD de ofertas curadas `curated_ml_offers` com categoria e link de afiliado).

---

## 4. Estado Atual das Contas, Pagamentos, IA e Afiliações (Handoff)

> **Nota de segurança:** segredos reais (tokens, `MERCADOLIVRE_CLIENT_SECRET`, `MERCADOLIVRE_REFRESH_TOKEN`, `GEMINI_API_KEY`, `MERCADOPAGO_WEBHOOK_SECRET`, `CRON_SECRET`) ficam **apenas** no `.env.local` local e no **Google Cloud Secret Manager** — nunca neste repositório. Documentos estratégicos/fiscais locais ficam em `docs/` (`docs/afiliado-pj-mercadolivre.md` está no `.gitignore`, e `docs/vantagens.md` reúne o roadmap pós-API).

### Firebase & Google Cloud (`fazofertas`)
- **Conta administradora CLI/Cloud:** `fenecultura@gmail.com` • Projeto `fazofertas` (`58182738952`), plano Blaze ativo.
- **URL ativa em produção (domínio temporário do App Hosting):** `https://fazofertas--fazofertas.us-east4.hosted.app` (domínio já autorizado no Firebase Auth em `05/12/2026`; migração futura planejada para `fazofertas.com`).
- **Secret Manager:** todos os segredos declarados em [`apphosting.yaml`](apphosting.yaml) (Firebase Web, MercadoPago, Mercado Livre `Client ID` / `Secret` / `Refresh Token`, Gemini e `CRON_SECRET`) já estão criados e com acesso concedido (`grantaccess`) ao backend `fazofertas` (`us-east4`).

### MercadoPago (Assinatura Mensal & Créditos IA — R$ 30,00)
- **Aplicação MercadoPago Developers:** `FazOfertas` (`ID: 2870693002986267`, *User ID: 2619110397*, integração **Checkout Transparente** com **API de Payments**).
- **Credenciais de Produção:** `NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY`, `MERCADOPAGO_ACCESS_TOKEN` e `MERCADOPAGO_WEBHOOK_SECRET` gravados no `.env.local` e no Secret Manager.
- **Webhook configurado em Produção:** `https://fazofertas--fazofertas.us-east4.hosted.app/api/webhook/mercadopago` escutando o evento **`Pagamentos (legacy)`** para assinatura mensal (`30 dias`) e pacotes de busca IA (`+100 créditos`).

### Inteligência Artificial (Gemini 3)
- **Modelo em uso:** `gemini-3.8-flash` (configurável via `GEMINI_MODEL`). *Observação importante: `gemini-2.5-flash` retornou 404 para este projeto na API do Google; `gemini-3.8-flash` foi validado via Genkit.*
- **Chave & Faturamento:** `GEMINI_API_KEY` (vinculada ao projeto `58182738952`) gravada no `.env.local` e no Secret Manager. Em teste ao vivo em `05/12/2026`, retornou `402 RESOURCE_EXHAUSTED` (*"Your prepayment credits are depleted"*) — aguardando recarga de créditos pré-pagos em `https://ai.studio/projects`.

### Mercado Livre & Programa de Afiliados (`FazOfertasMD`)
- **Perfil de Afiliado PJ ativo:** conta `CE20250812051312` (`Criedivulgue`), etiqueta **`ce20250812051312`**, ferramenta **`matt_tool=31143273`**.
- **Configuração aplicada:** `NEXT_PUBLIC_ML_AFFILIATE_TAG="matt_word=ce20250812051312&matt_tool=31143273"` no `.env.local` e em [`apphosting.yaml`](apphosting.yaml). Suporta links encurtados `meli.la`, `/sec/` e `/social/` sem sobrescrever o tracking.
- **Aplicação DevCenter homologada (17/12/2026):** `FazOfertasMD` (`Client ID: 7255205483732378`), autorizada via `Authorization Code` para a conta `2619110397` (`CE20250812051312`) com `MERCADOLIVRE_CLIENT_ID`, `MERCADOLIVRE_CLIENT_SECRET` e `MERCADOLIVRE_REFRESH_TOKEN` no `.env.local` e no Secret Manager, callback em `/api/mercadolivre/callback` e webhook em `/api/webhook/mercadolivre`.
- **Comportamento real validado na API oficial ML:**
  - Endpoints liberados (`200 OK`): `/sites/MLB/categories`, `/trends/MLB`, `/highlights/MLB/category/{id}`, `/products/search` e `/products/{id}` (retornando título, ficha técnica e fotos HD, porém com `buy_box_winner: null` e `permalink: ""`).
  - Endpoints bloqueados pelo ML para apps padrão (`403`): `/sites/MLB/search`, `/items/{id}`, `/items?ids=...` e `/products/{id}/items`.
  - **Solução adotada (100% Mercado Livre oficial, sem Google Shopping):** prioriza `curated_ml_offers` (`/admin`) com preço e `% OFF` no topo e lista automaticamente produtos reais via `/highlights/MLB/category/...` + `/products/search` com selo **`Super FazOferta • ML`** (+ **`Mais Vendido`**), botão amarelo **`Ver`** (`/p/{id}` + tag de afiliado) e paginação **"Ver mais ofertas do Mercado Livre"**.

---

## 5. Como Rodar Localmente

1. Copie `.env.local.example` para `.env.local` (no ambiente atual já está preenchido; para Admin SDK local sem ADC, preencha `FIREBASE_SERVICE_ACCOUNT_KEY`).
2. Instale dependências e inicie o servidor:
   ```powershell
   npm install
   npm run dev
   ```
3. URLs locais:
   - Home Nacional: `http://localhost:3000`
   - Página de cidade (teste local): `http://localhost:3000/cidade/recife`
   - Página individual de oferta: `http://localhost:3000/oferta/[id]`
   - Super Admin: `http://localhost:3000/admin` (entrando com `fazofertas@gmail.com`)
4. Validação obrigatória antes de commits:
   ```powershell
   npx tsc --noEmit
   npm run build
   ```

---

## 6. Próximos Passos Pendentes (Checklist de Produção)

1. **Publicar e validar o novo build em produção:** realizar commit/push para o Firebase App Hosting subir as novas rotas (`/oferta/[id]`, `/sitemap.xml`, `/api/mercadolivre/callback`, `/api/webhook/mercadolivre`), os seletores padronizados de entrega/troca e a vitrine automática oficial do Mercado Livre (`Super FazOferta • ML` + botão `Ver` + paginação).
2. **Recarregar créditos pré-pagos do Gemini:** acessar `https://ai.studio/projects` no projeto `58182738952` para reativar o modo `[x] IA` da busca.
3. **Evoluções planejadas no roteiro ([`docs/vantagens.md`](docs/vantagens.md)):**
   - Renomear botão **"Como funciona"** para **"Entenda e Ganhe"** destacando benefícios locais/ML + bônus de **+10 créditos de IA ao criar conta** (100% dentro das regras do Programa de Afiliados);
   - Cidade padrão salva, filtro rápido *"Na mão hoje"*, Favoritos, Mini-catálogo da loja e eventual comissão apenas sobre assinaturas locais;
   - Substituir ícones provisórios de `public/icons/` quando a logomarca definitiva for criada.
4. **Cloud Scheduler:** agendar chamada diária (GET/POST) para `https://fazofertas--fazofertas.us-east4.hosted.app/api/cron/enforce-rules` com header `Authorization: Bearer <CRON_SECRET>`.
5. **Quando registrar `fazofertas.com`:**
   - Atualizar `NEXT_PUBLIC_APP_URL` em [`apphosting.yaml`](apphosting.yaml) para `https://fazofertas.com`;
   - Configurar `fazofertas.com` (e `www.fazofertas.com`) no App Hosting e nos Domínios Autorizados do Firebase Authentication (sem precisar de wildcard DNS `*.fazofertas.com`);
   - Atualizar no **DevCenter do Mercado Livre (`FazOfertasMD`)** a URI de redirect (`https://fazofertas.com/api/mercadolivre/callback`) e a URL de notificações (`https://fazofertas.com/api/webhook/mercadolivre`);
   - Atualizar a URL do Webhook no MercadoPago para `https://fazofertas.com/api/webhook/mercadopago`.
