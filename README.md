# FazOfertas — Guia Técnico e Onboarding de Desenvolvedores

Feed de ofertas locais estilo Instagram, mobile-first, com páginas dedicadas para todos os municípios do Brasil (`/cidade/[citySlug]`), PWA instalável, Busca Hiper Inteligente com Gemini, assinatura mensal de **R$ 30,00** via MercadoPago e painel de Super Administrador.

---

## 1. Stack Tecnológica

- **Framework:** Next.js 15 (`App Router`), React 18, TypeScript 5 (`strict: true`)
- **Estilização & Ícones:** Tailwind CSS 3, Lucide React (`Plus Jakarta Sans` + `Inter`)
- **Backend & Infra:** Firebase Authentication (Google + E-mail/Senha), Cloud Firestore (`southamerica-east1`), Firebase Storage (`fazofertas.firebasestorage.app`), Firebase App Hosting (`apphosting.yaml`)
- **Pagamentos:** MercadoPago SDK Node v2 (`mercadopago`) + Payment Brick (`@mercadopago/sdk-react`) + `undici` (`ProxyAgent`)
- **IA (Busca Semântica):** Genkit (`genkit`, `@genkit-ai/google-genai`) com `gemini-3.8-flash` (configurável via `GEMINI_MODEL`)
- **Validação:** `zod`, `react-hook-form`, `@hookform/resolvers`

---

## 2. Infraestrutura Provisionada (`fazofertas`)

- **Projeto Firebase:** `fazofertas` (nº `58182738952`)
- **Web App:** `FazOfertas Web` (`1:58182738952:web:9459b8ce784c003e7a5dbd`)
- **Cloud Firestore:** banco `(default)` em `southamerica-east1` com [`firestore.rules`](firestore.rules) e [`firestore.indexes.json`](firestore.indexes.json) publicados
- **Firebase Storage:** bucket `fazofertas.firebasestorage.app` com [`storage.rules`](storage.rules) publicadas
- **Firebase App Hosting:** backend `fazofertas` em `us-east4` conectado a `Criedivulgue/Gravit-FazOfertas` (`main`), URI `https://fazofertas--fazofertas.us-east4.hosted.app`

---

## 3. Mapa de Arquivos e Responsabilidades

### Configuração Raiz
- [`next.config.mjs`](next.config.mjs): headers COOP (`same-origin-allow-popups`), headers do `/sw.js`, `htmlLimitedBots` (WhatsApp/Facebook/Telegram/Google) e `images.remotePatterns`.
- [`apphosting.yaml`](apphosting.yaml): `runConfig` e bindings de variáveis/segredos (`NEXT_PUBLIC_FIREBASE_*`, `MERCADOPAGO_*`, `GEMINI_API_KEY`, `CRON_SECRET`, `SUPER_ADMIN_EMAILS`).
- [`firebase.json`](firebase.json): aponta `firestore.rules`, `firestore.indexes.json` e `storage.rules`.
- [`.env.local.example`](.env.local.example): modelo de variáveis locais.

### Motor Territorial (Domínio Único `/cidade/[citySlug]`)
- [`src/lib/locations.json`](src/lib/locations.json): base IBGE com 27 estados/DF e 5.564 municípios.
- [`src/lib/city-resolution.ts`](src/lib/city-resolution.ts): `normalizeToSlug`, `resolveGeographicCity` (prioridade absoluta às 27 capitais + desambiguação por UF + flag `shouldRedirect` para canônicos como `belem-pa` → `belem`), `searchCities`.
- [`src/app/robots.ts`](src/app/robots.ts): libera `/cidade/` para SEO e bloqueia `/account`, `/admin` e `/api/`.

### Identidade Visual, Layout & PWA
- [`src/app/globals.css`](src/app/globals.css) e [`src/app/layout.tsx`](src/app/layout.tsx): tema padrão **Verde Lousa** estilo WhatsApp Dark (`#0F241C` fundo/barras, `#142F25` cards, `#1B3D30` inputs/chips, `#264D3E` bordas) com opção Claro Suave (`#F0F1F4`).
- [`src/components/AppShell.tsx`](src/components/AppShell.tsx): barra superior estilo Instagram com botão de alternância ☀️/🌙 (`fazofertas-theme` no `localStorage`) e barra inferior fixa.
- [`src/components/BrandLogo.tsx`](src/components/BrandLogo.tsx), [`public/manifest.webmanifest`](public/manifest.webmanifest) e `public/icons/` (`logo.svg`, `apple-touch-icon.png` 180×180, PNGs `192`, `256`, `384`, `512` em paleta estilo Mercado Livre).
- [`public/sw.js`](public/sw.js): estratégia Network-First com fallback offline, ignorando `/api/` e hosts Firebase/MercadoPago.
- [`src/hooks/usePWAInstall.ts`](src/hooks/usePWAInstall.ts) e [`src/components/PWAInstallBanner.tsx`](src/components/PWAInstallBanner.tsx): captura `beforeinstallprompt`, registra `sw.js` e exibe banner no máximo 1x a cada 24h (`localStorage`).

### Feed Híbrido, Busca IA & Páginas Públicas
- [`src/app/page.tsx`](src/app/page.tsx): Home Nacional (ISR `revalidate = 60`) com `<OfferFeedClient />` — Bloco 1 (Ofertas Locais do Firestore no topo) + Bloco 2 (Achados no Mercado Livre logo abaixo).
- [`src/app/cidade/[citySlug]/page.tsx`](src/app/cidade/%5BcitySlug%5D/page.tsx): página municipal com ISR (`revalidate = 300`), `generateMetadata` dinâmico (`buildCityCanonicalUrl` apontando para `/cidade/[citySlug]` no domínio principal) e JSON-LD.
- [`src/app/como-funciona/page.tsx`](src/app/como-funciona/page.tsx): explicação em 4 passos.
- [`src/components/feed/OfferCard.tsx`](src/components/feed/OfferCard.tsx), [`SmartSearchBar.tsx`](src/components/feed/SmartSearchBar.tsx) (`SmartOfferSearchBar` com checkbox `[ ] IA`, bandeira `Integrado ao MercadoLivre`, contador diário de IA, campo de cidade e 5 chips rápidos), [`MercadoLivreSection.tsx`](src/components/feed/MercadoLivreSection.tsx), [`OfferFeedClient.tsx`](src/components/feed/OfferFeedClient.tsx) (mantém botões `Publicar Oferta Agora` e `Como funciona` sempre visíveis no topo + Ofertas Locais + Vitrine ML).
- [`src/lib/offers/queries.ts`](src/lib/offers/queries.ts): query pública com trava tripla (`status == 'active'`, `isOwnerBlocked == false`, `expiresAt > now`).
- [`src/lib/mercadolivre-api.ts`](src/lib/mercadolivre-api.ts) e [`src/app/api/ml-offers/route.ts`](src/app/api/ml-offers/route.ts): integração Mercado Livre com `ProxyAgent` (`src/lib/network/proxy.ts`), cache de 20 min (`next: { revalidate: 1200 }` para preservar ISR), mutex sequencial, upgrade de foto `-I.` → `-O.`, rastreio de afiliados (`matt_word` + `matt_tool` e suporte a `meli.la` / `/social/`), e fallback via Firestore `curated_ml_offers`.
- [`src/lib/ai/genkit.ts`](src/lib/ai/genkit.ts), [`src/lib/billing/ai-credits.ts`](src/lib/billing/ai-credits.ts), [`src/app/actions/hybrid-search.ts`](src/app/actions/hybrid-search.ts) e [`src/app/api/search/route.ts`](src/app/api/search/route.ts): busca simples livre para todos; busca com IA (`[x] IA`) restrita a usuários logados (**3/dia grátis** + pacote **+100 por R$ 30,00**), com `gemini-3.8-flash` + cache em memória (15 min) e Firestore `searchCache` (24h).

### Auth, Conta, Ofertas & Pagamentos
- [`src/context/AuthContext.tsx`](src/context/AuthContext.tsx) e [`src/app/login/page.tsx`](src/app/login/page.tsx): Google Sign-In (`signInWithPopup` com fallback `signInWithRedirect`) + E-mail/Senha + aviso para WebViews (WhatsApp/Instagram) com cópia rápida de link.
- [`src/app/account/page.tsx`](src/app/account/page.tsx), [`MercadoPagoCheckoutBox.tsx`](src/components/account/MercadoPagoCheckoutBox.tsx), [`SubscriptionCard.tsx`](src/components/account/SubscriptionCard.tsx), [`AiCreditsCard.tsx`](src/components/account/AiCreditsCard.tsx), [`OfferFormModal.tsx`](src/components/account/OfferFormModal.tsx).
- [`src/lib/image-optimize.ts`](src/lib/image-optimize.ts): compressão Canvas no cliente até `1080px` (`image/webp` / `image/jpeg`).
- [`src/app/actions/offers.ts`](src/app/actions/offers.ts): `createOffer`, `updateOffer`, `renewOffer`, `deleteOffer` (validados no servidor via `adminAuth.verifyIdToken`, limite de **10 ofertas ativas**, TTL exato de **40 dias**).
- [`src/app/actions/account.ts`](src/app/actions/account.ts): `syncAccountState`, `updateUserProfile`, `markAdminMessageAsRead`.
- [`src/lib/billing/subscription.ts`](src/lib/billing/subscription.ts) e [`src/lib/billing/ai-credits.ts`](src/lib/billing/ai-credits.ts): regra de **30 dias** de assinatura + **10 dias** de carência (`grace_period`) → `blocked` com pausa em batch (`paused_by_billing`, `isOwnerBlocked: true`), além de cota diária de IA (`3/dia` em Brasília) e saldo de créditos extras protegidos em [`firestore.rules`](firestore.rules).
- [`src/lib/mercadopago/client.ts`](src/lib/mercadopago/client.ts), [`src/app/api/mercadopago/create-payment/route.ts`](src/app/api/mercadopago/create-payment/route.ts), [`src/app/api/webhook/mercadopago/route.ts`](src/app/api/webhook/mercadopago/route.ts): Checkout Pro + Payment Brick (PIX/Cartão) suportando assinatura (R$ 30/mês) e pacote IA (+100 buscas por R$ 30), `undici` `ProxyAgent`, validação HMAC-SHA256 e idempotência em `payments/{paymentId}`.
- [`src/app/api/cron/enforce-rules/route.ts`](src/app/api/cron/enforce-rules/route.ts): endpoint protegido por `CRON_SECRET` para expiração diária e bloqueio por atraso.

### Super Administrador
- [`src/lib/auth/super-admin.ts`](src/lib/auth/super-admin.ts): valida `SUPER_ADMIN_EMAILS` (`fazofertas@gmail.com`) exigindo e-mail verificado/Google (ou claim `superadmin: true`).
- [`src/app/actions/admin.ts`](src/app/actions/admin.ts) e [`src/app/admin/page.tsx`](src/app/admin/page.tsx): 3 abas — **Financeiro** (KPIs + assinantes com `IA hoje` e `Créditos IA` + `payments` diferenciando `Assinatura 30d` e `Pacote +100 IA`), **Mensagens** (`adminMessages` individuais/globais exibidas em `/account`) e **Vitrine ML** (CRUD de ofertas curadas `curated_ml_offers` com link de afiliado).

---

## 4. Estado Atual das Contas, Pagamentos, IA e Afiliações (Handoff)

> **Nota de segurança:** segredos reais (tokens, `GEMINI_API_KEY`, `MERCADOPAGO_WEBHOOK_SECRET`, `CRON_SECRET`) ficam **apenas** no `.env.local` local e no **Google Cloud Secret Manager** — nunca neste repositório.

### Firebase & Google Cloud (`fazofertas`)
- **Conta administradora CLI/Cloud:** `fenecultura@gmail.com` • Projeto `fazofertas` (`58182738952`), plano Blaze ativo.
- **URL ativa em produção (domínio temporário do App Hosting):** `https://fazofertas--fazofertas.us-east4.hosted.app` (domínio já autorizado no Firebase Auth em `05/12/2026`; `fazofertas.com` ainda não foi registrado).
- **Secret Manager:** todos os 11 segredos declarados em [`apphosting.yaml`](apphosting.yaml) já estão criados e com acesso concedido (`grantaccess`) ao backend `fazofertas` (`us-east4`).

### MercadoPago (Assinatura Mensal & Créditos IA — R$ 30,00)
- **Aplicação MercadoPago Developers:** `FazOfertas` (`ID: 2870693002986267`, *User ID: 2619110397*, integração **Checkout Transparente** com **API de Payments**).
- **Credenciais de Produção:** `NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY`, `MERCADOPAGO_ACCESS_TOKEN` e `MERCADOPAGO_WEBHOOK_SECRET` já gravados no `.env.local` e no Secret Manager.
- **Webhook configurado em Produção:** `https://fazofertas--fazofertas.us-east4.hosted.app/api/webhook/mercadopago` escutando o evento **`Pagamentos (legacy)`** para assinatura mensal (`30 dias`) e pacotes de busca IA (`+100 créditos`).

### Inteligência Artificial (Gemini 3)
- **Modelo em uso:** `gemini-3.8-flash` (configurável via `GEMINI_MODEL`). *Observação importante: `gemini-2.5-flash` retornou 404 para este projeto na API do Google; `gemini-3.8-flash` foi validado via Genkit.*
- **Chave & Faturamento:** `GEMINI_API_KEY` (vinculada ao projeto `58182738952`) gravada no `.env.local` e no Secret Manager. Em teste ao vivo em `05/12/2026`, retornou `402 RESOURCE_EXHAUSTED` (*"Your prepayment credits are depleted"*) — aguardando recarga de créditos pré-pagos em `https://ai.studio/projects`.

### Mercado Livre & Programa de Afiliados
- **Perfil de Afiliado ativo:** etiqueta **`ce20250812051312`**, ferramenta **`matt_tool=31143273`**.
- **Configuração aplicada:** `NEXT_PUBLIC_ML_AFFILIATE_TAG="matt_word=ce20250812051312&matt_tool=31143273"` no `.env.local` e em [`apphosting.yaml`](apphosting.yaml). Suporta links encurtados `meli.la`, `/sec/` e `/social/` sem sobrescrever o tracking.
- **Vitrine ML manual em operação:** o administrador pode cadastrar ofertas com link de afiliado em `/admin` → **Vitrine ML** (`curated_ml_offers`), exibidas na Home e filtradas por título enquanto a API oficial não libera.
- **Solicitação oficial do DevCenter (05/12/2026):**
  - Conta/Username: **`CE20250812051312`** (`cd.empreendimentos.sociais@gmail.com`).
  - Formulário oficial (`https://forms.gle/2Q39SStHLJNQLjuK9`) enviado em `05/12/2026` (prazo de análise de até 10 dias) para liberar a criação de aplicações em `developers.mercadolivre.com.br/devcenter/` (Redirect URI informada: `https://fazofertas--fazofertas.us-east4.hosted.app/api/mercadolivre/callback`).
  - Até a aprovação e inclusão de `MERCADOLIVRE_CLIENT_ID` + `MERCADOLIVRE_CLIENT_SECRET`, endpoints públicos da API (`/sites/MLB/search`, `/products/search`, `/trends/MLB`) retornam `403 PA_UNAUTHORIZED_RESULT_FROM_POLICIES`, e páginas HTML retornam desafio anti-robô (`hasChallenge: true`).
- **Alternativa mapeada (se o DevCenter demorar ou negar):** integrar busca de Google Shopping Brasil via API externa (ex.: `serper.dev` com `SERPER_API_KEY` + cache 30 min) para obter foto HD, preço real e link do Mercado Livre sem depender do DevCenter, mantendo `curated_ml_offers` como vitrine curada.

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
   - Super Admin: `http://localhost:3000/admin` (entrando com `fazofertas@gmail.com`)
4. Validação obrigatória antes de commits:
   ```powershell
   npx tsc --noEmit
   npm run build
   ```

---

## 6. Próximos Passos Pendentes (Checklist de Produção)

1. **Aguardar retorno do DevCenter do Mercado Livre (`CE20250812051312`, até 10 dias):** caso aprovado, criar a aplicação em `developers.mercadolivre.com.br/devcenter/`, gerar `MERCADOLIVRE_CLIENT_ID` + `MERCADOLIVRE_CLIENT_SECRET`, gravar no `.env.local` e Secret Manager, adicionar ao [`apphosting.yaml`](apphosting.yaml) e criar `/api/mercadolivre/callback` se necessário. *(Se negado/demorado, implementar `SERPER_API_KEY` em `src/lib/mercadolivre-api.ts`.)*
2. **Recarregar créditos pré-pagos do Gemini:** acessar `https://ai.studio/projects` no projeto `58182738952` para reativar o modo `[x] IA` da busca.
3. **Evoluções planejadas pós-aprovação da API ML:**
   - Paginação na vitrine/busca exibindo **24 produtos iniciais + botão `"Ver mais 24"`** (sem custo extra de IA ao paginar);
   - Chips dinâmicos exibindo as categorias mais buscadas pelos usuários;
   - Substituir ícones provisórios de `public/icons/` quando a logomarca definitiva for criada.
4. **Cloud Scheduler:** agendar chamada diária (GET/POST) para `https://fazofertas--fazofertas.us-east4.hosted.app/api/cron/enforce-rules` com header `Authorization: Bearer <CRON_SECRET>`.
5. **Quando registrar `fazofertas.com`:**
   - Atualizar `NEXT_PUBLIC_APP_URL` em [`apphosting.yaml`](apphosting.yaml) para `https://fazofertas.com`.
   - Configurar o domínio principal `fazofertas.com` (e `www.fazofertas.com`) no App Hosting e nos Domínios Autorizados do Firebase Authentication (sem precisar de wildcard DNS `*.fazofertas.com`).
   - Atualizar a URL do Webhook no MercadoPago para `https://fazofertas.com/api/webhook/mercadopago`.
