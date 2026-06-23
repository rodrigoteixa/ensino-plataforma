---
phase: 1
slug: foundation
status: draft
shadcn_initialized: false
preset: none
created: 2026-06-23
---

# Phase 1 — UI Design Contract

> Visual and interaction contract para a fase Foundation (AUTH-01..05, INFRA-01).
> Gerado por gsd-ui-researcher. A verificar por gsd-ui-checker.

---

## Escopo de UI desta fase

Esta fase é quase inteiramente backend (Clean Architecture bootstrap, middleware, Prisma, hashing).
A superfície de UI é deliberadamente mínima:

| Tela / Componente | Requirement | Notas |
|-------------------|-------------|-------|
| Página de Cadastro (`/auth/signup`) | AUTH-01 | Formulário: nome, e-mail, senha |
| Página de Login (`/auth/login`) | AUTH-02 | Formulário: e-mail, senha, "lembrar de mim" |
| Página Solicitar Redefinição (`/auth/reset`) | AUTH-03 | Formulário: e-mail |
| Página Confirmar Redefinição (`/auth/reset/confirm`) | AUTH-03 | Formulário: nova senha |
| Página 404 de Loja Não Encontrada | INFRA-01 | Slug desconhecido → erro claro |
| Página 403 Acesso Negado (admin) | AUTH-05 | Usuário sem `isPlatformAdmin` tenta rota `/admin` |
| Layout de auth (wrapper centrado) | Todas | Container compartilhado entre as 4 telas de auth |

**Fora de escopo nesta fase:** Dashboard do produtor, área de membros, qualquer UI de curso/pagamento.

---

## Design System

| Property | Value | Fonte |
|----------|-------|-------|
| Tool | shadcn-vue (a inicializar no bootstrap do Nuxt) | default — stack é Vue/Nuxt 4 |
| Preset | a definir ao rodar `npx shadcn-vue@latest init` | inicializar no Plan 01-01 Task 1 |
| Component library | Radix Vue (via shadcn-vue) | default |
| Styling | Tailwind CSS v4 (integrado ao Nuxt 4 via `@nuxtjs/tailwindcss`) | default |
| Icon library | `lucide-vue-next` | padrão shadcn-vue; ícones necessários nesta fase: Eye, EyeOff, Mail, Lock, AlertCircle |
| Font | Inter (Google Fonts via Nuxt `@nuxt/fonts`) | default — legível, neutro, padrão SaaS |

**Nota de inicialização:** Como não existe `components.json` no repositório, o executor deve rodar
`npx shadcn-vue@latest init` na Wave 0 do Plan 01-01, selecionar tema "Default", Tailwind CSS,
TypeScript e `app/` como `components` path. Confirmar que `components.json` foi gerado antes de
prosseguir com as demais tasks.

**Componentes shadcn-vue necessários nesta fase:**

```bash
npx shadcn-vue@latest add button
npx shadcn-vue@latest add input
npx shadcn-vue@latest add label
npx shadcn-vue@latest add form        # usa vee-validate por baixo
npx shadcn-vue@latest add card
npx shadcn-vue@latest add checkbox    # "lembrar de mim"
npx shadcn-vue@latest add alert       # mensagens de erro inline
npx shadcn-vue@latest add separator
```

Registry: apenas shadcn-vue oficial. Nenhum bloco de terceiros declarado nesta fase.

---

## Spacing Scale

Escala 8-point padrão. Multiples de 4 apenas.

| Token | Value | Usage nesta fase |
|-------|-------|------------------|
| xs | 4px | Gap entre ícone e label, espaço inline em badges |
| sm | 8px | Gap entre campos do formulário (label → input), padding horizontal de botões small |
| md | 16px | Padding interno dos campos de input, gap entre campos do form, padding do Card |
| lg | 24px | Padding vertical do Card.Content, espaço entre título e formulário |
| xl | 32px | Padding do layout de auth (vertical) |
| 2xl | 48px | Altura mínima do container de auth em telas grandes |
| 3xl | 64px | Margem do logo/marca acima do Card de auth |

Exceções: touch targets mínimos de 44px de altura para todos os botões primários
(sobrescreve a altura padrão shadcn de 40px via `h-11` no botão primário).

---

## Typography

Inter via `@nuxt/fonts`. Apenas 4 tamanhos, 2 pesos.

| Role | Size | Weight | Line Height | Uso nesta fase |
|------|------|--------|-------------|----------------|
| Body | 16px (1rem) | 400 (Regular) | 1.5 | Texto de campos, labels, mensagens de erro, parágrafos de apoio |
| Label | 14px (0.875rem) | 600 (Semibold) | 1.4 | Labels de formulário, texto de checkbox, links secundários |
| Heading | 24px (1.5rem) | 600 (Semibold) | 1.2 | Título do Card ("Criar conta", "Entrar", "Redefinir senha") |
| Display | 14px (0.875rem) | 400 (Regular) | 1.5 | Texto de apoio sob o heading ("Já tem conta? Faça login"), timestamps de erro |

**Regra de peso:** Apenas Regular (400) e Semibold (600) em uso. Nenhum terceiro peso permitido.
Labels de formulário usam Semibold (600) para distinguir-se do texto de apoio (Display, 400)
sem adicionar um peso intermediário — hierarquia clara com dois pesos.

**Foco visual primário:** Heading do Card (24px Semibold) — primeiro elemento a chamar o olhar
por contraste de tamanho e peso em relação ao restante do formulário.

---

## Color

Paleta mínima para fase de auth. Baseada no tema "Default" do shadcn-vue (zinc/slate).
Executor deve confirmar hex após `npx shadcn-vue@latest init` — os valores abaixo são
os tokens semânticos do tema Default convertidos para referência.

| Role | Token CSS / Hex referência | Usage |
|------|---------------------------|-------|
| Dominant (60%) | `hsl(0 0% 100%)` — branco (#FFFFFF) light / `hsl(240 10% 3.9%)` dark | Background da página, superfícies neutras |
| Secondary (30%) | `hsl(240 4.8% 95.9%)` — zinc-100 (#F4F4F5) light | Card de auth, input background, separadores |
| Accent (10%) | `hsl(240 5.9% 10%)` — zinc-900 (#18181B) light | Elementos listados abaixo |
| Destructive | `hsl(0 84.2% 60.2%)` — vermelho (#EF4444) | Apenas ações destrutivas e erros de validação |

**Accent reservado exclusivamente para:**
1. Botão primário (CTA — "Criar conta", "Entrar", "Enviar link", "Redefinir senha")
2. Links de navegação com foco/hover ativo
3. Checkbox marcado ("lembrar de mim")

O accent NÃO deve ser usado em: ícones decorativos, bordas de campos normais,
texto de placeholder, labels padrão.

**Modo escuro:** shadcn-vue Default inclui tokens dark mode. Esta fase não precisa
implementar o toggle de modo — usar light mode como padrão. O dark mode pode ser
adicionado em fase posterior sem breaking changes porque os tokens semânticos já estão no CSS.

---

## Copywriting Contract

Idioma: Português do Brasil (pt-BR). Tom: direto, sem jargão técnico.

| Element | Copy | Notas |
|---------|------|-------|
| Primary CTA — Signup | "Criar conta" | Botão primário na tela de cadastro |
| Primary CTA — Login | "Entrar" | Botão primário na tela de login |
| Primary CTA — Reset Request | "Enviar link de redefinição" | Botão na tela de solicitar reset |
| Primary CTA — Reset Confirm | "Redefinir senha" | Botão na tela de confirmar nova senha |
| Heading — Signup | "Criar sua conta" | H1 no Card de cadastro |
| Heading — Login | "Bem-vindo de volta" | H1 no Card de login |
| Heading — Reset Request | "Redefinir sua senha" | H1 no Card de solicitação |
| Heading — Reset Confirm | "Criar nova senha" | H1 no Card de confirmação |
| Subheading — Reset Request | "Informe seu e-mail e enviaremos um link para criar uma nova senha." | Parágrafo de apoio — tom neutro, não revela se e-mail existe |
| Link — Login para Signup | "Não tem conta? Criar agora" | Abaixo do formulário de login |
| Link — Signup para Login | "Já tem conta? Entrar" | Abaixo do formulário de cadastro |
| Link — Login para Reset | "Esqueceu sua senha?" | Link discreto abaixo do campo de senha |
| Empty state — nenhum (fase de auth não tem empty states) | N/A | — |
| Error — e-mail já cadastrado | "Este e-mail já está em uso. Tente fazer login." | Erro inline sob o campo de e-mail |
| Error — senha muito curta | "A senha precisa ter pelo menos 8 caracteres." | Erro inline sob o campo de senha |
| Error — credenciais inválidas | "E-mail ou senha incorretos. Verifique e tente novamente." | Erro no topo do formulário (não revelar qual campo está errado) |
| Error — rate limit atingido | "Muitas tentativas. Tente novamente em 15 minutos." | Erro no topo do formulário |
| Error — token de reset expirado | "Este link expirou. Solicite um novo link de redefinição." | Mensagem na tela de confirmação, com link para `/auth/reset` |
| Error — slug desconhecido (404) | "Esta loja não existe." + "Verifique o endereço ou acesse a página inicial." | Página de erro de subdomínio |
| Error — acesso negado admin (403) | "Acesso restrito." + "Você não tem permissão para acessar esta área." | Página de erro de admin |
| Confirmação de sucesso — reset enviado | "Se esse e-mail estiver cadastrado, você receberá um link em breve." | Mensagem após envio — não confirma existência do e-mail (anti-enumeração) |

**Ações destrutivas nesta fase:** nenhuma (logout não é destrutivo — não requer confirmação).

---

## Interações e Estados

### Formulários de Auth

| Estado | Comportamento |
|--------|---------------|
| Default | Campos vazios, botão primário habilitado |
| Loading | Botão desabilitado + spinner inline dentro do botão durante o submit |
| Erro de campo | Borda vermelha no input + mensagem de erro abaixo do campo (12px, cor destructive) |
| Erro global | Alert vermelho no topo do Card, acima dos campos |
| Sucesso | Redirecionar ou mostrar mensagem de confirmação conforme o fluxo |

### Campo de Senha

- Botão de toggle (ícone Eye / EyeOff via lucide-vue-next) no lado direito do input
- Toggle alterna o `type` do input entre `password` e `text`
- Aria-label: "Mostrar senha" / "Ocultar senha"

### Botão Primário (estados)

| Estado | Visual |
|--------|--------|
| Default | Background accent (zinc-900), texto branco, h-11 (44px) |
| Hover | Leve opacidade (90%) — via Tailwind `hover:opacity-90` |
| Focus | Ring de foco visível (2px offset, cor accent) — acessibilidade |
| Disabled | Opacity-50, cursor-not-allowed |
| Loading | Opacity-75 + spinner SVG animado 16px à esquerda do label |

### Checkbox "Lembrar de mim"

- Label: "Lembrar de mim por 30 dias"
- Default: desmarcado
- Quando marcado: `maxAge` da sessão passa de 7d para 30d (tratado no servidor)

---

## Layout de Auth

```
┌─────────────────────────────────────┐
│           [logo / marca]            │  ← 64px margem superior
│                                     │
│  ┌─────────────────────────────┐    │
│  │  Card (max-w-sm, shadow-md) │    │
│  │  ─────────────────────────  │    │
│  │  Heading (24px semibold)    │    │  ← âncora visual primária
│  │  Subheading (14px regular)  │    │
│  │                             │    │
│  │  [campos do formulário]     │    │
│  │                             │    │
│  │  [botão primário — 100%]    │    │  ← h-11 (44px)
│  │                             │    │
│  │  [link de navegação]        │    │
│  └─────────────────────────────┘    │
│                                     │
└─────────────────────────────────────┘
```

- Página: `min-h-screen` + `flex items-center justify-center` + background dominant
- Card: `max-w-sm w-full mx-auto` + padding `lg` (24px) + `rounded-lg shadow-md`
- Logo: placeholder de texto "Plataforma" (imagem real adicionada em fase posterior)

---

## Acessibilidade

| Requisito | Implementação |
|-----------|---------------|
| Focus ring visível | Ring 2px offset em todos os inputs e botões (padrão shadcn-vue) |
| Labels associados | `<label for>` ou `<FormLabel>` do shadcn-vue associado via `id` |
| Aria-live para erros | Wrapper de erro com `role="alert"` para leitores de tela |
| Contraste de cor | zinc-900 sobre branco = 17.9:1 (passa WCAG AA e AAA) |
| Touch target | Altura mínima 44px em todos os botões (h-11 Tailwind) |
| Autocomplete | `autocomplete="email"`, `autocomplete="current-password"`, `autocomplete="new-password"` nos campos corretos |

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn-vue oficial | button, input, label, form, card, checkbox, alert, separator | not required |

Nenhum registro de terceiros declarado nesta fase. Gate de segurança: não aplicável.

---

## Checker Sign-Off

- [ ] Dimension 1 Copywriting: PASS
- [ ] Dimension 2 Visuals: PASS
- [ ] Dimension 3 Color: PASS
- [ ] Dimension 4 Typography: PASS
- [ ] Dimension 5 Spacing: PASS
- [ ] Dimension 6 Registry Safety: PASS

**Approval:** pending

---

## Notas para o Executor

1. **Inicializar shadcn-vue** como primeira task da Wave 0 no Plan 01-01 — antes de criar qualquer componente Vue.
2. **Inter via `@nuxt/fonts`**: adicionar `{ families: [{ name: 'Inter', provider: 'google' }] }` no `nuxt.config.ts`. Não baixar manualmente.
3. **Lucide**: instalar `lucide-vue-next` junto com as demais dependências. Usar `<Eye>` e `<EyeOff>` do pacote diretamente — não criar ícones SVG inline.
4. **Formulários**: usar `vee-validate` + `zod` para validação do lado cliente (shadcn-vue Form component já é integrado com vee-validate). O zod já está listado como dependência no RESEARCH.md — reutilizar o mesmo schema de validação de e-mail/senha no cliente e no servidor.
5. **Anti-enumeração**: a mensagem de sucesso do reset de senha ("Se esse e-mail estiver cadastrado...") deve ser exibida independente de o e-mail existir ou não — nunca mostrar "e-mail não encontrado".
6. **Sem dark mode toggle nesta fase**: usar apenas light mode. Não implementar o switch de tema.
7. **Placeholder de marca**: usar texto "Plataforma" como logo na fase 1. A marca real (Português de Elite) entra na Fase 2.

---

*Phase: 1 — Foundation*
*UI-SPEC criado: 2026-06-23*
*UI-SPEC revisado: 2026-06-23 — corrigido peso tipográfico (Label 500→600, sistema 2 pesos: 400/600)*
*Pesquisador: gsd-ui-researcher*
