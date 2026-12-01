# FazOfertas — Guia Técnico e Onboarding de Desenvolvedores

Feed de ofertas locais estilo Instagram, mobile-first, com subdomínios para todos os municípios do Brasil, PWA instalável, Busca Hiper Inteligente com Gemini, assinatura mensal de **R$ 30,00** via MercadoPago e painel de Super Administrador.

---

## 1. Stack Tecnológica

- **Framework:** Next.js 15 (`App Router`), React 18, TypeScript 5 (`strict: true`)
- **Estilização & Ícones:** Tailwind CSS 3, Lucide React (`Plus Jakarta Sans` + `Inter`)
- **Backend & Infra:** Firebase Authentication (Google + E-mail/Senha), Cloud Firestore (`southamerica-east1`), Firebase Storage (`fazofertas.firebasestorage.app`), Firebase App Hosting (`apphosting.yaml`)
- **Pagamentos:** MercadoPago SDK Node v2 (`mercadopago`) + Payment Brick (`@mercadopago/sdk-react`) + `undici` (`ProxyAgent`)
- **IA (Busca Semântica):** Genkit (`genkit`, `@genkit-ai/google-genai`) com `gemini-2.5-flash`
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

### Feed, Busca IA & Páginas Públicas
- [`src/app/page.tsx`](src/app/page.tsx): Home Nacional (`revalidate = 60`) com `<OfferFeedClient />`.
- [`src/app/cidade/[citySlug]/page.tsx`](src/app/cidade/%5BcitySlug%5D/page.tsx): página municipal com ISR (`revalidate = 300`), `generateMetadata` canônico (`https://${citySlug}.fazofertas.com`) e JSON-LD.
- [`src/app/como-funciona/page.tsx`](src/app/como-funciona/page.tsx): explicação em 4 passos.
- [`src/components/feed/OfferCard.tsx`](src/components/feed/OfferCard.tsx), [`SmartSearchBar.tsx`](src/components/feed/SmartSearchBar.tsx), [`OfferFeedClient.tsx`](src/components/feed/OfferFeedClient.tsx).
- [`src/lib/offers/queries.ts`](src/lib/offers/queries.ts): query pública com trava tripla (`status == 'active'`, `isOwnerBlocked == false`, `expiresAt > now`).
- [`src/lib/ai/genkit.ts`](src/lib/ai/genkit.ts) e [`src/app/api/search/route.ts`](src/app/api/search/route.ts): busca híbrida em 2 estágios (Estágio 1 local custo zero → Estágio 2 expansão semântica `gemini-2.5-flash` com cache TTL 15 min e rate-limit por IP).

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
- [`src/app/actions/admin.ts`](src/app/actions/admin.ts) e [`src/app/admin/page.tsx`](src/app/admin/page.tsx): KPIs financeiros (Receita do Mês, Total, MRR estimado), lista filtrável de assinantes, extrato `payments` e envio de mensagens (`adminMessages`) individuais ou globais exibidas em `/account`.

---

## 4. Como Rodar Localmente

1. Copie `.env.local.example` para `.env.local` e preencha as chaves pendentes (Firebase Web já vem preenchido no projeto atual; para testar Admin SDK localmente sem ADC, preencha `FIREBASE_SERVICE_ACCOUNT_KEY`).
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

## 5. Checklist de Pendências para Produção Completa

1. **Segredos externos no Secret Manager** (atualmente criados como `PENDENTE` para destravar o 1º build):
   - `NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY`
   - `MERCADOPAGO_ACCESS_TOKEN`
   - `MERCADOPAGO_WEBHOOK_SECRET`
   - `GEMINI_API_KEY`
   Atualize via `firebase apphosting:secrets:set <NOME> --project fazofertas` (e no `.env.local`).
2. **Authentication → Domínios autorizados:** adicionar `fazofertas--fazofertas.us-east4.hosted.app` e `fazofertas.com`.
3. **Domínio personalizado & DNS:** vincular `fazofertas.com` no App Hosting e cadastrar registro curinga `*.fazofertas.com` no DNS.
4. **Cloud Scheduler:** agendar chamada diária (GET/POST) para `/api/cron/enforce-rules` enviando `Authorization: Bearer <CRON_SECRET>`.
5. **Webhook MercadoPago:** apontar para `https://fazofertas.com/api/webhook/mercadopago` (eventos de `payment`) com o mesmo `MERCADOPAGO_WEBHOOK_SECRET`.
