# Referência Técnica FazOfertas (Leitura Obrigatória Antes de Alterar Código)

Este documento resume as decisões arquiteturais e travas de segurança do **FazOfertas** que **não podem ser quebradas** em evoluções futuras.

---

## 1. Travas Críticas de Segurança e Billing

1. **Escrita no Firestore pelo Client é proibida para dados críticos ([`firestore.rules`](../../firestore.rules)):**
   - `offers/*`: `allow write: if false;` — toda criação, edição, renovação e exclusão deve passar por Server Actions (`src/app/actions/offers.ts`) com `adminAuth.verifyIdToken` + `adminDb`.
   - `users/{uid}.subscription`, `aiCredits` e `aiDailyUsage`: bloqueados para criação/alteração pelo cliente — apenas [`src/lib/billing/subscription.ts`](../../src/lib/billing/subscription.ts), [`src/lib/billing/ai-credits.ts`](../../src/lib/billing/ai-credits.ts) e [`src/app/api/cron/enforce-rules/route.ts`](../../src/app/api/cron/enforce-rules/route.ts) alteram assinatura ou créditos.
   - `adminMessages/*`, `payments/*`, `searchCache/*` e `curated_ml_offers/*`: escrita exclusivamente via Admin SDK (a aba **Vitrine ML** em `/admin` gerencia `curated_ml_offers`).
2. **Regras de Negócio Inegociáveis ([`src/lib/offers/constants.ts`](../../src/lib/offers/constants.ts)):**
   - Máximo de **10 ofertas ativas simultâneas** por assinante (`MAX_ACTIVE_OFFERS = 10`).
   - Expiração fixa de **40 dias** a partir da publicação/renovação (`OFFER_TTL_DAYS = 40`).
   - Assinatura fixa de **R$ 30,00/mês** (`SUBSCRIPTION_PRICE_BRL = 30`) calculada sempre no servidor (nunca confiar em valor vindo do client).
   - Carência de **10 dias** após `currentPeriodEnd` (`grace_period`); após 10 dias → `blocked` e pausa em batch (`status: 'paused_by_billing'`, `isOwnerBlocked: true`).
   - **Cota e Créditos de Busca com IA:** **3 buscas com IA grátis por dia** por usuário logado (`AI_DAILY_FREE_LIMIT = 3`, reset à meia-noite no fuso `America/Sao_Paulo`) e pacote avulso de **100 buscas extras por R$ 30,00** (`AI_CREDITS_PACK_AMOUNT = 100`, `AI_CREDITS_PACK_PRICE_BRL = 30`) com créditos que não expiram.
3. **Query Pública de Feed ([`src/lib/offers/queries.ts`](../../src/lib/offers/queries.ts)):**
   - Toda listagem pública deve filtrar: `status == 'active'`, `isOwnerBlocked == false` e `expiresAt > Timestamp.now()`.
4. **Super Administrador ([`src/lib/auth/super-admin.ts`](../../src/lib/auth/super-admin.ts)):**
   - Lista controlada por `SUPER_ADMIN_EMAILS` (`fazofertas@gmail.com`) com exigência de `email_verified === true` / provedor Google ou claim `superadmin: true`. Toda ação em [`src/app/actions/admin.ts`](../../src/app/actions/admin.ts) valida `verifySuperAdminToken(idToken)`. O painel `/admin` exibe assinatura, `aiDailyUsed/3`, `aiCredits` e diferencia `Assinatura 30d` vs `Pacote +100 IA`.

---

## 2. Travas de Infraestrutura & SEO (Domínio Único)

1. **Proibido `force-dynamic` e `cache: 'no-store'` que quebrem ISR ([`src/app/cidade/[citySlug]/page.tsx`](../../src/app/cidade/%5BcitySlug%5D/page.tsx) e [`src/lib/mercadolivre-api.ts`](../../src/lib/mercadolivre-api.ts)):**
   - Manter `export const revalidate = 300;` em `/cidade/[citySlug]` e `next: { revalidate: 1200 }` no `fetch` do Mercado Livre para evitar explosão de leituras no Firestore.
   - Enquanto `fazofertas.com` não estiver registrado, `NEXT_PUBLIC_APP_URL` em [`apphosting.yaml`](../../apphosting.yaml) aponta para `https://fazofertas--fazofertas.us-east4.hosted.app`, e `buildCityCanonicalUrl` / `OfferCard.handleShare` geram URLs `/cidade/[citySlug]` no domínio principal automaticamente.
2. **Rotas Municipais e Capitais ([`src/lib/city-resolution.ts`](../../src/lib/city-resolution.ts) e [`src/app/robots.ts`](../../src/app/robots.ts)):**
   - O FazOfertas opera em **domínio único** com rotas `/cidade/[citySlug]` (sem wildcard `*.fazofertas.com`).
   - As 27 capitais têm prioridade absoluta sem sufixo de UF (`belem`, `palmas`, `sao-paulo`). Acessos com UF (`/cidade/belem-pa`) redirecionam para o canônico (`/cidade/belem`).
   - `robots.ts` permite indexação de `/cidade/` e bloqueia `/account`, `/admin` e `/api/`.
3. **Headers Obrigatórios ([`next.config.mjs`](../../next.config.mjs)):**
   - `Cross-Origin-Opener-Policy: same-origin-allow-popups` em `/(.*)` (necessário para `signInWithPopup` do Google).
   - `Cache-Control: no-cache, no-store, must-revalidate` e `Service-Worker-Allowed: /` em `/sw.js`.
   - `apphosting.yaml` aceita apenas `runConfig` e `env` (não adicionar `headers` dentro de `apphosting.yaml`).
4. **MercadoPago, Mercado Livre Afiliados & Gemini no App Hosting:**
   - Manter [`ensureProxyDispatcher()`](../../src/lib/network/proxy.ts) (`undici` `ProxyAgent`) no MercadoPago ([`src/lib/mercadopago/client.ts`](../../src/lib/mercadopago/client.ts)) e no Mercado Livre ([`src/lib/mercadolivre-api.ts`](../../src/lib/mercadolivre-api.ts)) quando `https_proxy` / `HTTPS_PROXY` estiver definido.
   - Checkout [`/api/mercadopago/create-payment`](../../src/app/api/mercadopago/create-payment/route.ts) e Webhook [`/api/webhook/mercadopago`](../../src/app/api/webhook/mercadopago/route.ts) suportam `purchaseType: 'subscription' | 'ai_credits'` (`external_reference` `uid` vs `ai_credits:<uid>`), validando `x-signature` (HMAC-SHA256) e gravando de forma idempotente em `payments/{paymentId}`.
   - Afiliado Mercado Livre usa `NEXT_PUBLIC_ML_AFFILIATE_TAG="matt_word=ce20250812051312&matt_tool=31143273"` e aceita links encurtados `meli.la` / `/sec/` / `/social/` sem sobrescrever parâmetros de rastreio.
   - **Não tentar raspar HTML ou `og:image` do `mercadolivre.com.br` nem usar token do MercadoPago em `api.mercadolibre.com`:** HTML do ML retorna desafio anti-robô e endpoints públicos (`/sites/MLB/search`, `/products/search`, `/trends/MLB`) retornam `403 PA_UNAUTHORIZED_RESULT_FROM_POLICIES` sem app aprovado no DevCenter (solicitação oficial enviada em `05/12/2026` para o username `CE20250812051312`, aguardando até 10 dias).
   - **Busca Simples vs. Busca com IA ([`SmartSearchBar.tsx`](../../src/components/feed/SmartSearchBar.tsx) e [`hybrid-search.ts`](../../src/app/actions/hybrid-search.ts)):**
     - Busca simples e os 5 botões de categoria funcionam sempre sem login (`0` chamadas ao Gemini).
     - Apenas o checkbox **`[ ] IA`** aciona o Gemini (`useAi: true`), exigindo usuário logado com `idToken` válido e cota/créditos disponíveis (`consumeAiSearchQuota`). Visitantes deslogados recebem aviso amigável convidando a entrar ou continuar na busca simples.
   - IA em [`src/lib/ai/genkit.ts`](../../src/lib/ai/genkit.ts) usa **`gemini-3.8-flash`** (configurável via `GEMINI_MODEL`) com cache em memória (15 min) + Firestore `searchCache` (24h) — **não** reverter para `gemini-2.5-flash` (retorna 404 neste projeto).
5. **Identidade Visual, UX & Login Mobile:**
   - Tema padrão **Verde Lousa** estilo WhatsApp Dark (`#0F241C` fundo/barras, `#142F25` cards, `#1B3D30` inputs/chips, `#264D3E` bordas) em [`globals.css`](../../src/app/globals.css) e [`layout.tsx`](../../src/app/layout.tsx), com alternância para Claro Suave (`#F0F1F4`) no [`AppShell.tsx`](../../src/components/AppShell.tsx).
   - Marca oficial em [`BrandLogo.tsx`](../../src/components/BrandLogo.tsx) e `public/icons/*` (paleta amarela/azul estilo Mercado Livre com etiqueta, raio e estrela da IA).
   - Card com **`Publicar Oferta Agora`** e **`Como funciona`** permanece sempre visível no topo de [`OfferFeedClient.tsx`](../../src/components/feed/OfferFeedClient.tsx); bandeira amarela **`Integrado ao MercadoLivre`** exibida na barra de busca.
   - [`login/page.tsx`](../../src/app/login/page.tsx) detecta navegadores internos (WhatsApp/Instagram) e orienta abrir no Chrome/Safari (com botão de copiar link) ou usar E-mail e Senha.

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
