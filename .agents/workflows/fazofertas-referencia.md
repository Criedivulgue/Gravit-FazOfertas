# Referência Técnica FazOfertas (Leitura Obrigatória Antes de Alterar Código)

Este documento resume as decisões arquiteturais e travas de segurança do **FazOfertas** que **não podem ser quebradas** em evoluções futuras.

---

## 1. Travas Críticas de Segurança e Billing

1. **Escrita no Firestore pelo Client é proibida para dados críticos ([`firestore.rules`](../../firestore.rules)):**
   - `offers/*`: `allow write: if false;` — toda criação, edição, renovação e exclusão deve passar por Server Actions (`src/app/actions/offers.ts`) com `adminAuth.verifyIdToken` + `adminDb`.
   - `users/{uid}.subscription`: bloqueado para escrita pelo cliente — apenas [`src/lib/billing/subscription.ts`](../../src/lib/billing/subscription.ts) e [`src/app/api/cron/enforce-rules/route.ts`](../../src/app/api/cron/enforce-rules/route.ts) alteram assinatura.
   - `adminMessages/*` e `payments/*`: escrita exclusivamente via Admin SDK.
2. **Regras de Negócio Inegociáveis ([`src/lib/offers/constants.ts`](../../src/lib/offers/constants.ts)):**
   - Máximo de **10 ofertas ativas simultâneas** por assinante (`MAX_ACTIVE_OFFERS = 10`).
   - Expiração fixa de **40 dias** a partir da publicação/renovação (`OFFER_TTL_DAYS = 40`).
   - Assinatura fixa de **R$ 30,00/mês** (`SUBSCRIPTION_PRICE_BRL = 30`) calculada sempre no servidor (nunca confiar em valor vindo do client).
   - Carência de **10 dias** após `currentPeriodEnd` (`grace_period`); após 10 dias → `blocked` e pausa em batch (`status: 'paused_by_billing'`, `isOwnerBlocked: true`).
3. **Query Pública de Feed ([`src/lib/offers/queries.ts`](../../src/lib/offers/queries.ts)):**
   - Toda listagem pública deve filtrar: `status == 'active'`, `isOwnerBlocked == false` e `expiresAt > Timestamp.now()`.
4. **Super Administrador ([`src/lib/auth/super-admin.ts`](../../src/lib/auth/super-admin.ts)):**
   - Lista controlada por `SUPER_ADMIN_EMAILS` (`fazofertas@gmail.com`) com exigência de `email_verified === true` / provedor Google ou claim `superadmin: true`. Toda ação em [`src/app/actions/admin.ts`](../../src/app/actions/admin.ts) valida `verifySuperAdminToken(idToken)`.

---

## 2. Travas de Infraestrutura, SEO & Subdomínios

1. **Proibido `force-dynamic` em [`src/app/cidade/[citySlug]/page.tsx`](../../src/app/cidade/%5BcitySlug%5D/page.tsx):**
   - Manter `export const revalidate = 300;` para evitar explosão de leituras no Firestore.
2. **Subdomínios e Capitais ([`src/lib/city-resolution.ts`](../../src/lib/city-resolution.ts) e [`src/middleware.ts`](../../src/middleware.ts)):**
   - As 27 capitais têm prioridade absoluta sem sufixo de UF (`belem`, `palmas`, `sao-paulo`). Acessos com UF (`belem-pa`) redirecionam 308 para o canônico (`belem`).
   - O middleware ignora `*.hosted.app`, `*.web.app`, `*.firebaseapp.com`, `*.run.app`, `www`, `localhost` e rotas globais (`/account`, `/login`, `/como-funciona`, `/admin`, `/api`, `/_next`).
   - Observação: `/admin` também deve permanecer acessível diretamente sem rewrite municipal se acessado no domínio raiz. (Se precisar acessar `/admin` a partir de um subdomínio, adicione `'/admin'` em `PASSTHROUGH_PATHS` em `src/middleware.ts`).
3. **Headers Obrigatórios ([`next.config.mjs`](../../next.config.mjs)):**
   - `Cross-Origin-Opener-Policy: same-origin-allow-popups` em `/(.*)` (necessário para `signInWithPopup` do Google).
   - `Cache-Control: no-cache, no-store, must-revalidate` e `Service-Worker-Allowed: /` em `/sw.js`.
   - `apphosting.yaml` aceita apenas `runConfig` e `env` (não adicionar `headers` dentro de `apphosting.yaml`).
4. **MercadoPago no App Hosting ([`src/lib/mercadopago/client.ts`](../../src/lib/mercadopago/client.ts)):**
   - Manter `setGlobalDispatcher(new ProxyAgent(...))` via `undici` quando `https_proxy` / `HTTPS_PROXY` estiver definido.
   - Webhook [`/api/webhook/mercadopago`](../../src/app/api/webhook/mercadopago/route.ts) deve sempre validar `x-signature` (HMAC-SHA256) e usar transação idempotente em `payments/{paymentId}`.

---

## 3. Fluxo Obrigatório de Validação

Após qualquer alteração:
```powershell
npx tsc --noEmit
npm run build
```
Se alterar `firestore.rules` ou `firestore.indexes.json`:
```powershell
firebase deploy --only firestore --project fazofertas
```
Se alterar `storage.rules`:
```powershell
firebase deploy --only storage --project fazofertas
```
