# Registro de Decisões — Plataforma de Ensino

> Fonte única da verdade. Consolida todas as decisões tomadas nas rodadas de
> definição. Status: **Resolvida** · **Default ratificado** (vetável) ·
> **Requisito** · **Aberta/adiada**.

---

## 1. Modelo & produto (Resolvidas)

| Tema | Decisão |
|---|---|
| Modelo | Marketplace curado, **auto-cadastro público** de produtores |
| Marca-âncora | Português de Elite |
| Descoberta | **Vitrine central + lojas por subdomínio** (híbrido) |
| Afiliados | **Fase 3** (após o core) |

## 2. Produtor (Resolvidas)

| Tema | Decisão |
|---|---|
| Natureza fiscal | PF **e** PJ (`personType`) |
| Verificação | **KYC com estados**, espelhado do gateway |
| Identidade | Própria, **com subdomínio** por produtor |

## 3. Produto / curso (Resolvidas)

| Tema | Decisão |
|---|---|
| Tipos de produto | Curso · Ebook · Mentoria · Comunidade (faseado) |
| Tipos de aula | Vídeo · Texto · PDF · Quiz |
| Modelos de preço | Único · Assinatura · Gratuito |
| Liberação | Configurável por curso (imediata / drip) |
| Publicação | **Revisão da plataforma antes** (moderação) |
| Página de venda | Estruturada (aprendizado · instrutor · FAQ) |

## 4. Receita & financeiro (Resolvidas)

| Tema | Decisão |
|---|---|
| Estrutura de planos | **Marketplace-first**: Free com % alto é o motor; mensalidade **reduz a %** *e* **libera recursos** |
| Split | **Automático no gateway** (não-custódia), retenção pela garantia |
| Garantia | **7 dias** (CDC) = janela de liberação do saldo |

**Tabela de planos (marketplace-first — números a calibrar):**

| Plano | Mensalidade | Comissão | Recursos |
|---|---|---|---|
| **Free** | R$0 | ~9% + R$1/venda | básico · vitrine central · 1 usuário |
| **Pro** | ~R$97 | ~5% | + domínio próprio · analytics avançado · +equipe |
| **Scale** | ~R$297 | ~2% | + destaque na vitrine · tudo liberado |

> `PlatformPlan` carrega `takeRatePercent` + `perSaleFeeCents` + flags de recurso
> (`customDomainEnabled`, `teamSeats`, `advancedAnalytics`, `marketplaceFeatured`).
> A comissão total da venda (`Order.platformFeeCents`) = `takeRate% × gross + perSaleFee`, congelada no pedido.

## 5. Aluno (Resolvidas)

| Tema | Decisão |
|---|---|
| Área de membros | **Por produtor** (subdomínio), identidade global única |
| Progresso | Manual **+** automático (vídeo) |
| Certificado | Critério **definido pelo produtor** por curso |

## 6. Painéis (Resolvidas)

| Tema | Decisão |
|---|---|
| Métricas do produtor | **Avançado** (conversão · funil · churn) — faseável |
| Notificações | **Só transacionais** |
| Cupons | Produtor **+** promo global (`ownerType` / `fundedBy`) |

---

## 7. Defaults ratificados (vete o que quiser)

| # | Decisão | Default |
|---|---|---|
| M1 | Taxa do gateway | Produtor absorve (desconta do líquido) |
| M2 | Juros do parcelamento | Repassado ao aluno (produtor recebe à vista) |
| M4 | Dunning de assinatura | Retry + grace period antes de cancelar |
| M5 | Chargeback | Débito imediato do saldo + status `CHARGEBACK` |
| A1 | Sessão | Login por subdomínio, identidade compartilhada |
| A4 | Template do certificado | Padrão da plataforma; personalização depois |
| A5 | Recálculo de progresso | Síncrono ao marcar |
| D1 | Promo global: quem absorve | Plataforma (abre mão de parte da comissão) |
| D2 | Analytics avançado | Faseado (básico no v1) |
| D3 | Exportação CSV | Pós-v1 |
| D4 | Retenção de `FunnelEvent` | Anonimizar/expurgar após N meses |
| C1 | Quiz bloqueia avanço? | Não — `passingScore` é informativo |
| C2 | Múltiplos instrutores | Modelado; UI começa com 1 |
| C4 | Revisor da moderação | Super-admin (você); SLA a definir |
| P3 | Nota Fiscal | Dados guardados; emissão fora do v1 |
| P5 | Convite de equipe | Modelado; UI pós-v1 |

---

## 8. Requisito não-negociável

- **LGPD**: consentimento no cadastro, política de privacidade, termos de uso,
  base legal de tratamento e direito de exclusão. Obrigatório para o lançamento
  público — não é opcional.

---

## 9. Abertas / adiadas

| # | Pendência | Quando |
|---|---|---|
| — | **Âncora PdE**: plano interno (sem comissão) vs plano comum | Tratar depois |
| — | **Planos SaaS**: números finais (estrutura marketplace-first já definida) | Calibrar antes do go-live |
| P4 | Domínio próprio (CNAME) | Fase 3 |
| C3 | Profundidade de Mentoria/Comunidade | Fases 2/3 |
| M6 | Order bump / upsell | Fora do v1 |
| M7 | Antecipação de recebíveis | Fora do v1 |

---

## 10. Deltas de schema aplicados nesta rodada

- `catalog.Product.listedInMarketplace` (boolean) + índice de descoberta.
- `catalog.Category` + `catalog.ProductCategory` (vitrine central).
- `billing.PlatformPlan`: `perSaleFeeCents` + flags de recurso por plano.
