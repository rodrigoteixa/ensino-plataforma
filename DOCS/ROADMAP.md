# ROADMAP — Plataforma de Ensino

> Plano-mestre de execução. Baseline: **desenvolvimento com Claude como par de
> codificação**. Sprints de esforço (2 semanas cada), dev solo + Claude.

---

## Premissas
- Sprint = 2 semanas · dev solo com Claude como par · stack de domínio (curva baixa).
- Números são de **esforço (sprints)**, não calendário — ritmo (full-time vs. paralelo) define datas.
- Ganho realista do Claude: **~20-30%** no total. Acelera código de padrão (CRUD, repos, use cases, testes); **não** comprime integração com gateway, infra, deploy e teste — que é onde o cronograma mora.

---

## Cenários (com Claude)

| Cenário | Esforço | Calendário full-time¹ |
|---|---|---|
| **Corte enxuto** (1ª venda: só curso, só PIX, painel mínimo, sem vitrine) | **~4-5 sprints** | ~2-2,5 meses |
| **MVP que vende** (Fase 1 completa) | **~6-8 sprints** | ~3-4 meses |
| **Build completo** (Fases 1-3, paridade Hotmart) | **~13-16 sprints** | ~7-9 meses |

¹ Em ritmo de projeto paralelo (noites/fins de semana), **dobra com folga**.

---

## Sprints — Fase 1 (MVP que vende)

| # | Sprint | Status |
|---|---|---|
| 1 | Fundação multi-tenant & Identidade | ⬜ planejada |
| 2 | Produtor & KYC (Asaas subconta + webhook) | ⬜ |
| 3 | Catálogo: Product + Curso + moderação | ⬜ |
| 4 | Quiz + Ebook + Vitrine/descoberta central | ⬜ |
| 5 | **Checkout & Pagamentos** (gateway, split) ⚠️ gargalo | ⬜ |
| 6 | **Financeiro** (razão, liberação 7d, payout, planos) ⚠️ gargalo | ⬜ |
| 7 | Área de membros & Progresso (player, drip) | ⬜ |
| 8 | Certificados + e-mail + painel produtor + super-admin + LGPD + deploy | ⬜ |

> Com Claude, parte das Sprints 3-4 e 7-8 (CRUD/repos/UI) comprime — daí o piso de ~6.

## Fase 2 — Recorrência & comunidade

| # | Sprint | Status |
|---|---|---|
| 9-12 | Assinatura + dunning · Comunidade (fórum) · Analytics avançado (funil/churn) · Promo global | ⬜ |

## Fase 3 — Ao vivo & crescimento

| # | Sprint | Status |
|---|---|---|
| 13-16 | Mentoria (agenda) · Afiliados · Domínio próprio (CNAME) · Exportações | ⬜ |

---

## Corte enxuto (caminho rápido p/ validar a tese)
Se a prioridade for **primeira venda real** antes de completude:
1. Fundação + Auth (Sprint 1)
2. Produtor mínimo + KYC (Sprint 2, sem branding avançado)
3. Só **Curso** (sem ebook/quiz/vitrine)
4. Checkout **só PIX** + matrícula
5. Área de membros mínima + deploy

→ vende em **~4-5 sprints**; reprioriza o resto com uso real.

---

## O gargalo (atenção honesta)
As **Sprints 5-6** (pagamento + financeiro) são onde a estimativa mais erra e
onde o Claude menos ajuda: o custo está em testar webhooks idempotentes com
dinheiro real, split, conciliação de razão e aprovação de conta no sandbox do
Asaas — relógio de parede, não digitação. Reserve folga aqui.

---

## Como aumentar o ganho do Claude
- `CLAUDE.md` por contexto (já é seu padrão) · templates de use case/repo ·
  geração em lote dos CRUDs dos 7 contextos · testes gerados junto do código.

---

## Próximo passo
Iniciar **Sprint 1 / Área A** (S1-01..04: bootstrap Nuxt 4 + Clean Arch +
`Result<T>` + env). Recalibrar estas faixas com a **velocidade real** após os
primeiros cards — é a previsão mais confiável.
