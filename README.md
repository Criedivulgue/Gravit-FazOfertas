# FazOfertas — Guia Técnico e Onboarding de Desenvolvedores

Feed de ofertas locais estilo Instagram, mobile-first, com subdomínios para todos os municípios do Brasil, PWA instalável, Busca Hiper Inteligente com Gemini, assinatura mensal de **R$ 30,00** via MercadoPago e painel de Super Administrador.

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

### Motor Territorial & Subdomínios
- [`src/lib/locations.json`](src/lib/locations.json): base IBGE com 27 estados/DF e 5.564 municípios.
- [`src/lib/city-resolution.ts`](src/lib/city-resolution.ts): `normalizeToSlug`, `resolveGeographicCity` (prioridade absoluta às 27 capitais + desambiguação por UF + flag `shouldRedirect` para canônicos como `belem-pa` → `belem`), `searchCities`.
- [`src/middleware.ts`](src/middleware.ts): extrai subdomínio de `x-forwarded-host`/`host` (`*.fazofertas.com` e `*.localhost`), ignora domínios base e plataformas (`*.hosted.app`, `*.web.app`, `*.firebaseapp.com`, `*.run.app`), redireciona canônicos (308) e reescreve `/` silenciosamente para `/cidade/[citySlug]`.
- [`src/app/robots.ts`](src/app/robots.ts): bloqueia `/cidade/`, `/account` e `/api/`.

### PWA
- [`public/manifest.webmanifest`](public/manifest.webmanifest) e ícones PNG em `public/icons/` (`192`, `256`, `384`, `512`).
- [`public/sw.js`](public/sw.js): estratégia Network-First com fallback offline, ignorando `/api/` e hosts Firebase/MercadoPago.
- [`src/hooks/usePWAInstall.ts`](src/hooks/usePWAInstall.ts) e [`src/components/PWAInstallBanner.tsx`](src/components/PWAInstallBanner.tsx): captura `beforeinstallprompt`, registra `sw.js` e exibe banner no máximo 1x a cada 24h (`localStorage`).

### Feed Híbrido, Busca IA & Páginas Públicas
- [`src/app/page.tsx`](src/app/page.tsx): Home Nacional (ISR `revalidate = 60`) com `<OfferFeedClient />` — Bloco 1 (Ofertas Locais do Firestore no topo) + Bloco 2 (Achados no Mercado Livre logo abaixo).
- [`src/app/cidade/[citySlug]/page.tsx`](src/app/cidade/%5BcitySlug%5D/page.tsx): página municipal com ISR (`revalidate = 300`), `generateMetadata` dinâmico (`buildCityCanonicalUrl` apontando para `.hosted.app/cidade/[citySlug]` enquanto `fazofertas.com` não estiver registrado) e JSON-LD.
- [`src/app/como-funciona/page.tsx`](src/app/como-funciona/page.tsx): explicação em 4 passos.
- [`src/components/feed/OfferCard.tsx`](src/components/feed/OfferCard.tsx), [`SmartSearchBar.tsx`](src/components/feed/SmartSearchBar.tsx) (`SmartOfferSearchBar` com campo de cidade colapsável no mobile e chips rápidos), [`MercadoLivreSection.tsx`](src/components/feed/MercadoLivreSection.tsx), [`OfferFeedClient.tsx`](src/components/feed/OfferFeedClient.tsx).
- [`src/lib/offers/queries.ts`](src/lib/offers/queries.ts): query pública com trava tripla (`status == 'active'`, `isOwnerBlocked == false`, `expiresAt > now`).
- [`src/lib/mercadolivre-api.ts`](src/lib/mercadolivre-api.ts) e [`src/app/api/ml-offers/route.ts`](src/app/api/ml-offers/route.ts): integração Mercado Livre com `ProxyAgent` (`src/lib/network/proxy.ts`), cache de 20 min (`next: { revalidate: 1200 }` para preservar ISR), mutex sequencial, upgrade de foto `-I.` → `-O.`, rastreio de afiliados (`matt_word` + `matt_tool` e suporte a `meli.la` / `/social/`), e fallback via Firestore `curated_ml_offers`.
- [`src/lib/ai/genkit.ts`](src/lib/ai/genkit.ts), [`src/app/actions/hybrid-search.ts`](src/app/actions/hybrid-search.ts) e [`src/app/api/search/route.ts`](src/app/api/search/route.ts): busca híbrida em 3 estágios (Estágio 1 local no Firestore → Estágio 2 expansão semântica condicional com `gemini-3.8-flash` + cache TTL 15 min → Estágio 3 busca no Mercado Livre).

### Auth, Conta, Ofertas & Pagamentos
- [`src/context/AuthContext.tsx`](src/context/AuthContext.tsx) e [`src/app/login/page.tsx`](src/app/login/page.tsx): Google Sign-In (`signInWithPopup` com fallback `signInWithRedirect`) + E-mail/Senha.
- [`src/app/account/page.tsx`](src/app/account/page.tsx), [`SubscriptionCard.tsx`](src/components/account/SubscriptionCard.tsx), [`OfferFormModal.tsx`](src/components/account/OfferFormModal.tsx).
- [`src/lib/image-optimize.ts`](src/lib/image-optimize.ts): compressão Canvas no cliente até `1080px` (`image/webp` / `image/jpeg`).
- [`src/app/actions/offers.ts`](src/app/actions/offers.ts): `createOffer`, `updateOffer`, `renewOffer`, `deleteOffer` (validados no servidor via `adminAuth.verifyIdToken`, limite de **10 ofertas ativas**, TTL exato de **40 dias**).
- [`src/app/actions/account.ts`](src/app/actions/account.ts): `syncAccountState`, `updateUserProfile`, `markAdminMessageAsRead`.
- [`src/lib/billing/subscription.ts`](src/lib/billing/subscription.ts): regra de **30 dias** de assinatura + **10 dias** de carência (`grace_period`) → `blocked` com pausa em batch (`paused_by_billing`, `isOwnerBlocked: true`) e reativação automática no pagamento.
- [`src/lib/mercadopago/client.ts`](src/lib/mercadopago/client.ts), [`src/app/api/mercadopago/create-payment/route.ts`](src/app/api/mercadopago/create-payment/route.ts), [`src/app/api/webhook/mercadopago/route.ts`](src/app/api/webhook/mercadopago/route.ts): Checkout Pro + Payment Brick (PIX/Cartão), `undici` `ProxyAgent`, validação HMAC-SHA256 e idempotência em `payments/{paymentId}`.
- [`src/app/api/cron/enforce-rules/route.ts`](src/app/api/cron/enforce-rules/route.ts): endpoint protegido por `CRON_SECRET` para expiração diária e bloqueio por atraso.

### Super Administrador
- [`src/lib/auth/super-admin.ts`](src/lib/auth/super-admin.ts): valida `SUPER_ADMIN_EMAILS` (`fazofertas@gmail.com`) exigindo e-mail verificado/Google (ou claim `superadmin: true`).
- [`src/app/actions/admin.ts`](src/app/actions/admin.ts) e [`src/app/admin/page.tsx`](src/app/admin/page.tsx): 3 abas — **Financeiro** (KPIs + assinantes + `payments`), **Mensagens** (`adminMessages` individuais/globais exibidas em `/account`) e **Vitrine ML** (CRUD de ofertas curadas `curated_ml_offers` com link de afiliado).

---

## 4. Estado Atual das Contas, Pagamentos, IA e Afiliações (Handoff)

> **Nota de segurança:** segredos reais (tokens, `GEMINI_API_KEY`, `MERCADOPAGO_WEBHOOK_SECRET`, `CRON_SECRET`) ficam **apenas** no `.env.local` local e no **Google Cloud Secret Manager** — nunca neste repositório.

### Firebase & Google Cloud (`fazofertas`)
- **Conta administradora CLI/Cloud:** `fenecultura@gmail.com` • Projeto `fazofertas` (`58182738952`), plano Blaze ativo.
- **URL ativa em produção (domínio temporário do App Hosting):** `https://fazofertas--fazofertas.us-east4.hosted.app` (o domínio `fazofertas.com` ainda não foi registrado; [`apphosting.yaml`](apphosting.yaml) está apontado para `.hosted.app`).
- **Secret Manager:** todos os 11 segredos declarados em [`apphosting.yaml`](apphosting.yaml) já estão criados e com acesso concedido (`grantaccess`) ao backend `fazofertas` (`us-east4`).

### MercadoPago (Assinatura Mensal R$ 30,00)
- **Aplicação MercadoPago Developers:** `FazOfertas` (`ID: 2870693002986267`, *User ID: 2619110397*, integração **Checkout Transparente** com **API de Payments**).
- **Credenciais de Produção:** `NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY`, `MERCADOPAGO_ACCESS_TOKEN` e `MERCADOPAGO_WEBHOOK_SECRET` já gravados no `.env.local` e no Secret Manager.
- **Webhook configurado em Produção:** `https://fazofertas--fazofertas.us-east4.hosted.app/api/webhook/mercadopago` escutando o evento **`Pagamentos (legacy)`**.

### Inteligência Artificial (Gemini 3)
- **Modelo em uso:** `gemini-3.8-flash` (configurável via `GEMINI_MODEL`). *Observação importante: `gemini-2.5-flash` retornou 404 para este projeto na API do Google; `gemini-3.8-flash` foi validado ao vivo com 200 OK via Genkit.*
- **Chave & Faturamento:** `GEMINI_API_KEY` (vinculada ao projeto `58182738952`) gravada no `.env.local` e no Secret Manager; saldo pós-pago pendente no Google Cloud foi quitado em `01/12/2026`.

### Mercado Livre & Programa de Afiliados
- **Perfil de Afiliado ativo:** etiqueta **`ce20250812051312`**, ferramenta **`matt_tool=31143273`**.
- **Configuração aplicada:** `NEXT_PUBLIC_ML_AFFILIATE_TAG="matt_word=ce20250812051312&matt_tool=31143273"` no `.env.local` e em [`apphosting.yaml`](apphosting.yaml). Suporta links encurtados `meli.la`, `/sec/` e `/social/` sem sobrescrever o tracking.
- **Diagnóstico ao vivo (01/12/2026) — Causa de a busca externa retornar vazio:**
  - `api.mercadolibre.com/sites/MLB/search`, `/products/search` e `/trends/MLB` retornam **`403 PA_UNAUTHORIZED_RESULT_FROM_POLICIES` (`PolicyAgent`)** sem token OAuth do DevCenter (inclusive quando testado com o token do app MercadoPago `2870693002986267`).
  - Páginas HTML do Mercado Livre (`lista.mercadolivre.com.br` e páginas `/p/MLB...`) retornam desafio anti-robô (`hasChallenge: true`, sem `og:image`), não sendo possível ler metadados HTML diretamente como no FazFeira/Instagram.
  - A coleção `curated_ml_offers` e `offers` no Firestore ainda estão com **0 documentos** cadastrados.
- **Chamado aberto no Suporte MercadoPago / OpenPlatform (01/12/2026):**
  - **Título:** *"Bloqueio para criar aplicação no DevCenter com mensagem de falta de permissão"* (Produto: Geral, User ID `2619110397`, conta verificada sem restrição ativa).
  - **Objetivo:** liberar o botão `+ Criar nova aplicação` em `developers.mercadolivre.com.br/devcenter` para obter `MERCADOLIVRE_CLIENT_ID` e `MERCADOLIVRE_CLIENT_SECRET`.
- **Alternativa mapeada (se o DevCenter demorar ou exigir parceiro/CNPJ):** integrar busca de Google Shopping Brasil via API externa (ex.: `serper.dev` com `SERPER_API_KEY` + cache 30 min) para obter foto HD, preço real e link do Mercado Livre sem depender do DevCenter, mantendo `curated_ml_offers` (aba **Vitrine ML** no `/admin`) como vitrine curada.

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
   - Subdomínio de cidade (teste local): `http://recife.localhost:3000`
   - Super Admin: `http://localhost:3000/admin` (entrando com `fazofertas@gmail.com`)
4. Validação obrigatória antes de commits:
   ```powershell
   npx tsc --noEmit
   npm run build
   ```

---

## 6. Próximos Passos Pendentes (Checklist de Produção)

1. **Aguardar retorno do chamado OpenPlatform / DevCenter:** caso aprovado, gerar `MERCADOLIVRE_CLIENT_ID` + `MERCADOLIVRE_CLIENT_SECRET`, gravar no `.env.local` e no Secret Manager e adicioná-los ao [`apphosting.yaml`](apphosting.yaml). *(Se negado/demorado, implementar integração Google Shopping / `SERPER_API_KEY` em `src/lib/mercadolivre-api.ts`.)*
2. **Authentication → Domínios autorizados:** confirmar `fazofertas--fazofertas.us-east4.hosted.app` (e futuramente `fazofertas.com`) no Console do Firebase.
3. **Popular ofertas iniciais / Vitrine ML:** publicar ofertas locais em `/account` e/ou cadastrar destaques em `/admin` → aba **Vitrine ML** (`curated_ml_offers`).
4. **Cloud Scheduler:** agendar chamada diária (GET/POST) para `https://fazofertas--fazofertas.us-east4.hosted.app/api/cron/enforce-rules` com header `Authorization: Bearer <CRON_SECRET>`.
5. **Quando registrar `fazofertas.com`:**
   - Atualizar `NEXT_PUBLIC_APP_URL` em [`apphosting.yaml`](apphosting.yaml) para `https://fazofertas.com`.
   - Configurar domínio personalizado + registro DNS curinga `*.fazofertas.com` no App Hosting.
   - Atualizar a URL do Webhook no MercadoPago para `https://fazofertas.com/api/webhook/mercadopago`.
