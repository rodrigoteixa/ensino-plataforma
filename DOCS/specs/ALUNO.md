# Lado do Aluno — Matrícula, Área de Membros & Certificados

> Consumo do conteúdo: acesso, progresso, conclusão e certificado. Contexto:
> `learning`. Área de membros **por produtor** (escopada por subdomínio).

---

## 1. Decisões consolidadas

| Tema | Decisão |
|---|---|
| Área de membros | **Por produtor** — escopada ao subdomínio |
| Progresso da aula | **Manual + automático** (assistir vídeo) |
| Certificado | **Produtor decide o critério por curso** |

**Herdado** (já definido): matrícula automática na compra (`commerce`); acesso =
matrícula ativa + drip; tentativas de quiz e progresso vivem aqui; certificado
tem código de verificação público.

**Recomendação de identidade:** conta **global única** (mesmo e-mail vale em
qualquer produtor), mas **sessão e visão escopadas por subdomínio**. O aluno
não re-cadastra a cada produtor; a primeira compra num produtor novo cria a
matrícula sob a identidade existente. Evita fricção e mantém as áreas isoladas.

> Esta escolha "por produtor" reforça o modelo de **lojas isoladas** (vs.
> marketplace unificado). A descoberta/homepage da plataforma segue em aberto.

---

## 2. Modelo de dados

### 2.1 Config de conclusão (no curso — `catalog.CourseDetail`)
O produtor define a regra; o `learning` apenas avalia.

```prisma
enum CompletionRule { ALL_LESSONS MIN_PROGRESS PASS_ASSESSMENT @@schema("catalog") }

// adicionar a CourseDetail:
//   completionRule       CompletionRule @default(ALL_LESSONS)
//   minProgressPercent   Int?           // p/ MIN_PROGRESS
//   finalQuizLessonId    String?        // p/ PASS_ASSESSMENT (aula-quiz da avaliação)
//   videoCompletePercent Int @default(90) // % do vídeo p/ marcar auto
//   certificateEnabled   Boolean @default(false)  // (já existe)
```

### 2.2 Runtime do aluno (`learning`)

```prisma
// datasource.schemas += ["learning"]

enum EnrollmentStatus { ACTIVE EXPIRED REVOKED                  @@schema("learning") }
enum EnrollmentSource { PURCHASE MANUAL GIFT SUBSCRIPTION       @@schema("learning") }
enum CompletionSource { MANUAL AUTO                             @@schema("learning") }

model Enrollment {
  id              String           @id @default(cuid())
  userId          String           // identidade global → auth.User
  productId       String           // catalog.Product (curso)
  producerId      String           // escopo da área de membros
  status          EnrollmentStatus @default(ACTIVE)
  source          EnrollmentSource @default(PURCHASE)
  orderId         String?          // origem (commerce.Order)
  progressPercent Int              @default(0) // cache p/ listagem
  expiresAt       DateTime?        // null = vitalício
  startedAt       DateTime?
  completedAt     DateTime?
  createdAt       DateTime         @default(now())

  lessonProgress LessonProgress[]
  quizAttempts   QuizAttempt[]

  @@unique([userId, productId])
  @@index([producerId])
  @@index([userId, status])
  @@schema("learning")
}

model LessonProgress {
  id           String            @id @default(cuid())
  enrollmentId String
  enrollment   Enrollment        @relation(fields: [enrollmentId], references: [id], onDelete: Cascade)
  userId       String
  lessonId     String            // catalog.Lesson
  completed    Boolean           @default(false)
  source       CompletionSource? // como foi marcada
  watchedSecs  Int               @default(0)
  completedAt  DateTime?
  updatedAt    DateTime          @updatedAt

  @@unique([enrollmentId, lessonId])
  @@index([userId])
  @@schema("learning")
}

model QuizAttempt {
  id           String     @id @default(cuid())
  enrollmentId String
  enrollment   Enrollment @relation(fields: [enrollmentId], references: [id], onDelete: Cascade)
  userId       String
  quizId       String     // catalog.Quiz
  score        Int        // % de acerto
  passed       Boolean
  answers      Json       // respostas marcadas (auditoria)
  createdAt    DateTime   @default(now())

  @@index([enrollmentId])
  @@index([quizId])
  @@schema("learning")
}

model Certificate {
  id         String   @id @default(cuid())
  userId     String
  productId  String
  producerId String
  code       String   @unique // verificação pública: /certificado/:code
  issuedAt   DateTime @default(now())
  pdfUrl     String?

  @@unique([userId, productId])
  @@index([code])
  @@schema("learning")
}
```

---

## 3. Acesso à área de membros (escopo por subdomínio)

```mermaid
flowchart TB
  A["aluno acessa produtor.plataforma.com.br/membros"] --> B["middleware resolve subdomínio → Producer"]
  B --> C{sessão válida<br/>nesse subdomínio?}
  C -- não --> D["login / cadastro<br/>(identidade global)"]
  D --> E
  C -- sim --> E["lista cursos:<br/>Enrollment de userId + producerId"]
  E --> F["abre o player de uma aula"]

  classDef ok fill:#E8F0FA,stroke:#2D5FA4,color:#1E2A3A;
  class E,F ok
```

A listagem nunca cruza produtores: filtra sempre por `userId` **e** o
`producerId` resolvido do subdomínio.

---

## 4. Gate de liberação da aula

```mermaid
flowchart TB
  L["aluno tenta abrir aula"] --> P{aula é free preview?}
  P -- sim --> OK["libera"]
  P -- não --> M{matrícula ACTIVE<br/>e não expirada?}
  M -- não --> BLOCK["bloqueia / oferta de compra"]
  M -- sim --> DR{drip: módulo já liberado?<br/>releaseAfterDays ≤ dias desde matrícula}
  DR -- não --> SOON["bloqueia: 'disponível em N dias'"]
  DR -- sim --> OK

  classDef ok fill:#E8F0FA,stroke:#2D5FA4,color:#1E2A3A;
  classDef warn fill:#FCEFE0,stroke:#E8812A,color:#7A4A12;
  class OK ok
  class BLOCK,SOON warn
```

---

## 5. Progresso → conclusão → certificado

**Marcação do progresso (os dois):**
- **Automático:** ao assistir o vídeo até `videoCompletePercent` (padrão 90%) →
  `completed = true`, `source = AUTO`. `watchedSecs` guarda o ponto p/ "continuar".
- **Manual:** aluno marca/desmarca a aula → `source = MANUAL`.
- Aulas TEXT/PDF: marca manual. Aula QUIZ: conclui ao registrar uma tentativa
  (ou ao passar, se houver `passingScore`).

**Avaliação da conclusão (regra do produtor):**

| `completionRule` | Concluído quando… |
|---|---|
| `ALL_LESSONS` | todas as aulas com `completed = true` |
| `MIN_PROGRESS` | `progressPercent ≥ minProgressPercent` |
| `PASS_ASSESSMENT` | melhor tentativa do quiz final ≥ `passingScore` |

Ao atender a regra: `Enrollment.completedAt = now()` e, se `certificateEnabled`,
emite `Certificate` (gera `code`, renderiza PDF). Página pública
`/certificado/:code` mostra nome, curso, produtor, carga horária e data.

```mermaid
flowchart LR
  A["marca aula (auto/manual)<br/>ou registra quiz"] --> B["recalcula progressPercent"]
  B --> C{regra de conclusão<br/>atendida?}
  C -- não --> Z["fim"]
  C -- sim --> D["completedAt = now()"]
  D --> E{certificateEnabled?}
  E -- sim --> F["emite Certificate + PDF"]
  E -- não --> Z

  classDef ok fill:#E8F0FA,stroke:#2D5FA4,color:#1E2A3A;
  class F ok
```

---

## 6. Regras & invariantes

- Área de membros nunca cruza produtores: filtra por `userId` + `producerId` do subdomínio.
- Identidade global; sessão escopada ao subdomínio.
- Aula liberada = `free preview` **ou** (matrícula `ACTIVE` + não expirada + drip atendido).
- `completed` automático ao atingir `videoCompletePercent`; manual também permitido; `source` registrada.
- Conclusão segue a regra do produtor; certificado só com `certificateEnabled`.
- `code` do certificado é único e verificável publicamente.
- Reembolso/expiração → `Enrollment` `REVOKED`/`EXPIRED` → acesso cortado na hora.
- `PASS_ASSESSMENT` usa a **melhor** tentativa (default).

---

## 7. Decisões em aberto

| # | Decisão | Default sugerido |
|---|---|---|
| A1 | Sessão: SSO entre subdomínios vs login por subdomínio | Login por subdomínio, identidade compartilhada |
| A2 | Comentários / dúvidas nas aulas | Fora do v1 |
| A3 | Avaliações (reviews) do curso pelo aluno | Fora do v1 (liga ao marketplace) |
| A4 | Template do certificado | Padrão da plataforma; personalização depois |
| A5 | Recálculo de progresso | Síncrono ao marcar (job só p/ reconciliação) |

---

## 8. Pendência de revisão

Quinto spec do modelo multi-produtor. `schema.prisma`, `ARCHITECTURE.md` e
`CLAUDE.md` seguem defasados — o passe de consolidação está cada vez mais devido.
