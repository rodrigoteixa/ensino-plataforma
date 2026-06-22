# Cadastro de Produto / Curso — Dados & Fluxos

> Multi-produtor estilo Hotmart. "Curso" deixa de ser a entidade central: vira um
> **`Product`** com `type` e extensões por tipo. Contexto: `catalog` (evoluído).

---

## 1. Decisões consolidadas

| Tema | Decisão |
|---|---|
| Tipos de produto | **COURSE · EBOOK · MENTORSHIP · COMMUNITY** (todos) |
| Tipos de aula | **VÍDEO · TEXTO · PDF · QUIZ** (todos) |
| Modelos de preço | **Único · Assinatura · Gratuito** (todos) |
| Liberação de conteúdo | **Configurável por curso** — imediata ou drip |
| Publicação | **Revisão da plataforma antes** (moderação) |
| Página de venda | **Estruturada** — aprendizado · instrutor · FAQ |

**Reframe central:** quatro tipos de produto muito diferentes → um `Product`
genérico + extensão específica (`CourseDetail`, `EbookDetail`, e — em fases
futuras — `MentorshipDetail`, `CommunityDetail`).

**Construção por fases** (modelar tudo agora, construir aos poucos):
- **Fase 1** — COURSE completo + EBOOK (core do Português de Elite)
- **Fase 2** — assinatura + COMMUNITY (fórum)
- **Fase 3** — MENTORSHIP (subsistema de agenda)

---

## 2. Modelo de dados

### 2.1 Núcleo — `Product`
Identidade, preço, ciclo de vida e página de venda comuns a todos os tipos.

### 2.2 Página de venda (estruturada)
`ProductSalesPage` (headline, resumo, vídeo, público-alvo, requisitos) +
`LearningOutcome[]` ("o que vai aprender") + `ProductFaq[]` + `Instructor`
(reutilizável, vinculado por `ProductInstructor`).

### 2.3 Extensões por tipo
- `CourseDetail` → modo de liberação, certificado, carga horária, módulos/aulas.
- `EbookDetail` → arquivo, páginas, formato.
- `MentorshipDetail` / `CommunityDetail` → fases 2/3 (campos-chave esboçados).

### 2.4 Estrutura do curso (aula polimórfica + quiz)
`Module` (com drip) → `Lesson` (tipo VÍDEO/TEXTO/PDF/QUIZ) → `Quiz` →
`QuizQuestion` → `QuizOption`. `Material` = anexos de apoio em qualquer aula.

```prisma
// ===== CATALOG (evoluído p/ Product) =====

enum ProductType      { COURSE EBOOK MENTORSHIP COMMUNITY  @@schema("catalog") }
enum PricingModel     { ONE_TIME SUBSCRIPTION FREE         @@schema("catalog") }
enum SubscriptionCycle{ MONTHLY YEARLY                     @@schema("catalog") }
enum AccessType       { LIFETIME EXPIRING                  @@schema("catalog") }
enum ReleaseMode      { IMMEDIATE DRIP                     @@schema("catalog") }
enum LessonType       { VIDEO TEXT PDF QUIZ                @@schema("catalog") }
enum QuestionType     { SINGLE MULTIPLE TRUE_FALSE         @@schema("catalog") }
enum VideoProvider    { NONE PANDA VIMEO YOUTUBE BUNNY SELF @@schema("catalog") }

enum ProductStatus {
  DRAFT             // produtor editando
  IN_REVIEW         // enviado, aguardando revisão da plataforma
  CHANGES_REQUESTED // revisão pediu ajustes (volta ao produtor)
  PUBLISHED         // aprovado e no ar
  ARCHIVED          // despublicado

  @@schema("catalog")
}

model Product {
  id                String        @id @default(cuid())
  producerId        String        // → producer.Producer
  type              ProductType
  title             String
  slug              String
  subtitle          String?
  coverUrl          String?
  status            ProductStatus @default(DRAFT)
  reviewNote        String?       // feedback da plataforma
  // precificação
  pricingModel      PricingModel  @default(ONE_TIME)
  priceCents        Int           @default(0)
  compareAtCents    Int?
  subscriptionCents Int?
  subscriptionCycle SubscriptionCycle?
  accessType        AccessType    @default(LIFETIME)
  accessDays        Int?
  publishedAt       DateTime?
  createdAt         DateTime      @default(now())
  updatedAt         DateTime      @updatedAt

  salesPage    ProductSalesPage?
  outcomes     LearningOutcome[]
  faqs         ProductFaq[]
  instructors  ProductInstructor[]
  courseDetail CourseDetail?
  ebookDetail  EbookDetail?

  @@unique([producerId, slug])
  @@index([type, status])
  @@schema("catalog")
}

model ProductSalesPage {
  productId      String   @id
  product        Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  headline       String?
  summaryHtml    String?  @db.Text
  promoVideoUrl  String?
  targetAudience String?  @db.Text
  requirements   String?  @db.Text
  updatedAt      DateTime @updatedAt

  @@schema("catalog")
}

model LearningOutcome {
  id        String  @id @default(cuid())
  productId String
  product   Product @relation(fields: [productId], references: [id], onDelete: Cascade)
  text      String
  position  Int

  @@index([productId])
  @@schema("catalog")
}

model ProductFaq {
  id        String  @id @default(cuid())
  productId String
  product   Product @relation(fields: [productId], references: [id], onDelete: Cascade)
  question  String
  answer    String  @db.Text
  position  Int

  @@index([productId])
  @@schema("catalog")
}

model Instructor {
  id         String              @id @default(cuid())
  producerId String
  name       String
  headline   String?
  bioHtml    String?             @db.Text
  photoUrl   String?
  products   ProductInstructor[]

  @@index([producerId])
  @@schema("catalog")
}

model ProductInstructor {
  productId    String
  instructorId String
  product      Product    @relation(fields: [productId], references: [id], onDelete: Cascade)
  instructor   Instructor @relation(fields: [instructorId], references: [id], onDelete: Cascade)

  @@id([productId, instructorId])
  @@schema("catalog")
}

model CourseDetail {
  productId          String      @id
  product            Product     @relation(fields: [productId], references: [id], onDelete: Cascade)
  releaseMode        ReleaseMode @default(IMMEDIATE)
  certificateEnabled Boolean     @default(false)
  workloadHours      Int?
  modules            Module[]

  @@schema("catalog")
}

model EbookDetail {
  productId String  @id
  product   Product @relation(fields: [productId], references: [id], onDelete: Cascade)
  fileUrl   String?
  pages     Int?
  format    String? // pdf | epub

  @@schema("catalog")
}

model Module {
  id               String       @id @default(cuid())
  courseId         String       // → CourseDetail.productId
  course           CourseDetail @relation(fields: [courseId], references: [productId], onDelete: Cascade)
  title            String
  position         Int
  releaseAfterDays Int?         // drip: libera N dias após matrícula (null = imediato)
  lessons          Lesson[]

  @@unique([courseId, position])
  @@index([courseId])
  @@schema("catalog")
}

model Lesson {
  id            String        @id @default(cuid())
  moduleId      String
  module        Module        @relation(fields: [moduleId], references: [id], onDelete: Cascade)
  type          LessonType    @default(VIDEO)
  title         String
  slug          String
  position      Int
  isFreePreview Boolean       @default(false)
  // VIDEO
  videoProvider VideoProvider @default(NONE)
  videoId       String?
  videoDuration Int?
  // TEXT / PDF
  contentHtml   String?       @db.Text
  pdfUrl        String?
  // QUIZ
  quiz          Quiz?
  materials     Material[]

  @@unique([moduleId, position])
  @@index([moduleId])
  @@schema("catalog")
}

model Material {
  id       String  @id @default(cuid())
  lessonId String
  lesson   Lesson  @relation(fields: [lessonId], references: [id], onDelete: Cascade)
  title    String
  fileUrl  String
  mimeType String?
  fileSize Int?

  @@index([lessonId])
  @@schema("catalog")
}

model Quiz {
  id              String         @id @default(cuid())
  lessonId        String         @unique
  lesson          Lesson         @relation(fields: [lessonId], references: [id], onDelete: Cascade)
  passingScore    Int?           // % p/ aprovar (null = autoavaliação)
  attemptsAllowed Int?           // null = ilimitado
  questions       QuizQuestion[]

  @@schema("catalog")
}

model QuizQuestion {
  id        String       @id @default(cuid())
  quizId    String
  quiz      Quiz         @relation(fields: [quizId], references: [id], onDelete: Cascade)
  statement String       @db.Text
  type      QuestionType @default(SINGLE)
  position  Int
  options   QuizOption[]

  @@index([quizId])
  @@schema("catalog")
}

model QuizOption {
  id         String       @id @default(cuid())
  questionId String
  question   QuizQuestion @relation(fields: [questionId], references: [id], onDelete: Cascade)
  text       String
  isCorrect  Boolean      @default(false)
  position   Int

  @@index([questionId])
  @@schema("catalog")
}
```

> Tentativas de quiz (`QuizAttempt`: aluno, nota, aprovado) vão no contexto
> `learning` junto com o progresso, não aqui na definição.

---

## 3. Liberação de conteúdo (drip)

- `CourseDetail.releaseMode`: `IMMEDIATE` libera tudo na matrícula; `DRIP` usa
  as regras dos módulos.
- `Module.releaseAfterDays`: no modo drip, o módulo abre N dias após a matrícula
  do aluno (ex.: 0, 7, 14…). `null` = imediato.
- O gate de acesso à aula combina **matrícula ativa** + **regra de liberação**.

---

## 4. Máquina de estados — publicação (com revisão)

```mermaid
stateDiagram-v2
  [*] --> DRAFT: produtor cria produto
  DRAFT --> IN_REVIEW: envia p/ revisão
  IN_REVIEW --> PUBLISHED: plataforma aprova
  IN_REVIEW --> CHANGES_REQUESTED: plataforma pede ajustes
  CHANGES_REQUESTED --> IN_REVIEW: corrige e reenvia
  PUBLISHED --> ARCHIVED: despublica
  ARCHIVED --> DRAFT: reabre p/ edição
```

---

## 5. Fluxo de cadastro de curso

```mermaid
flowchart TB
  A["Produtor APROVADO no painel"] --> B["Cria Product (type = COURSE)"]
  B --> C["Define preço<br/>único · assinatura · gratuito"]
  C --> D["Monta estrutura<br/>módulos + aulas (vídeo/texto/pdf/quiz)"]
  D --> E["Configura liberação<br/>imediata ou drip por módulo"]
  E --> F["Preenche página de venda<br/>aprendizado · instrutor · FAQ"]
  F --> G["Envia p/ revisão"]
  G --> H{Plataforma revisa}
  H -- aprova --> I["PUBLISHED · no ar no subdomínio do produtor"]
  H -- pede ajustes --> J["CHANGES_REQUESTED"]
  J --> D

  classDef ok fill:#E8F0FA,stroke:#2D5FA4,color:#1E2A3A;
  classDef warn fill:#FCEFE0,stroke:#E8812A,color:#7A4A12;
  class I ok
  class G,H,J warn
```

---

## 6. Regras & invariantes

- Só produtor com `status = APPROVED` cria e publica produto.
- Produto fica público **apenas** em `PUBLISHED` (após revisão da plataforma).
- `slug` único **por produtor** (`@@unique([producerId, slug])`).
- Preço coerente com o modelo: `FREE` → `priceCents = 0`; `SUBSCRIPTION` exige
  `subscriptionCents` + `subscriptionCycle`; `ONE_TIME` exige `priceCents > 0`.
- Drip: módulo abre `releaseAfterDays` após a matrícula; `IMMEDIATE` ignora.
- Aula `QUIZ` exige `Quiz` com ≥ 1 questão p/ poder publicar.
- `isFreePreview` libera a aula sem compra (isca de conversão).
- Vídeo de curso pago deve usar provider protegido (Panda/Bunny), não YouTube.

---

## 7. Decisões em aberto

| # | Decisão | Default sugerido |
|---|---|---|
| C1 | Quiz bloqueia avanço (precisa passar)? | Não no v1 — `passingScore` é informativo |
| C2 | Múltiplos instrutores por produto | Modelado (join); UI pode começar com 1 |
| C3 | Profundidade de Mentoria/Comunidade | Definir nas fases 2/3 |
| C4 | Quem revisa e SLA da moderação | Super-admin (você); processo a definir |
| **P1** | **Comissão da plataforma por venda** | **Ainda aberta** — afeta `commerce`, não o cadastro |

---

## 8. Pendência de revisão

Esta evolução para `Product` **substitui** o `catalog.Course` original (feito no
pressuposto single-producer). `ARCHITECTURE.md`, `schema.prisma` e `CLAUDE.md`
precisam de um passe de revisão para refletir multi-produtor + Product.
