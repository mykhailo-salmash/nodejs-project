# Архітектура Budget Tracker

## Високорівневий огляд

Застосунок побудовано як моноліт із pnpm workspace: Fastify API та React/Vite веб-клієнт розгортаються окремо, але бекенд-код розмежований доменними модулями. PostgreSQL є джерелом персистентності даних.

## Workspace

- `apps/api` — Fastify API.
- `apps/web` — React/Vite frontend.
- `docs/standards/` — шаблони процесів і перевірок.
- `docs/adr/` — прийняті архітектурні рішення.

## Backend-межі

При реалізації API-плагіни мають розміщуватися в `apps/api/src/modules/<домен>` для:

- `accounts`
- `categories`
- `budgets`
- `transactions`
- `reports`
- `idempotency`

Домени мають вертикальні слайси `routes`, `service` та `repository`, де це необхідно для HTTP-взаємодії. `idempotency` є внутрішнім модулем і має лише `service` та `repository`, без `routes`. Route-шар приймає HTTP-запити; service-шар містить публічні доменні операції; repository містить доступ до даних.

Міжмодульні виклики дозволені лише через публічні service-функції іншого модуля. Прямі імпорти repository або route-шарів іншого модуля заборонені.

- `accounts` мутабельно змінює баланс єдиною public service-функцією, яку викликає `transactions`.
- `categories` є довідником і може існувати без бюджету; його операції не залежать від ліміту.
- `budgets` керує місячними лімітами та переносом у наступні місяці.
- `transactions` створює незмінні записи доходів і витрат; виправлення виконуються новим компенсувальним записом.
- `reports` є окремим read-only модулем без інваріантів запису.
- `idempotency` відокремлює стан і перевірку ключів повторів від логіки транзакцій.

Напрямок залежностей:

- `transactions` → `idempotency`, `accounts`, `budgets`
- `budgets` → `categories`
- `reports` — лише читає дані й нічого не змінює
- `accounts`, `categories`, `idempotency` не залежать від інших доменних модулів

Виняток для `reports`: щоб уникнути множини викликів і складати агрегації з фільтрами одним запитом, `reports` має власний read-only `repository` із `SELECT`-запитами до спільних таблиць. Записувати в ці таблиці він не може. Це свідомий компроміс: `reports` залежить від схеми даних, але не від логіки інших модулів.

## Frontend-межі

При реалізації фіч фронтенд розділяється на `apps/web/src/features/<домен>`. Доменні React hooks розміщуються у відповідному `features/<домен>/hooks`. Загальні hooks, що не залежать від домену, розміщуються у `apps/web/src/shared/hooks`. Спільний HTTP-клієнт реалізується в `apps/web/src/shared/api`.

## Дані та правила розширення

- `X-User` ідентифікує власника даних; окремої таблиці користувачів немає.
- Баланс рахунку зберігається та змінюється атомарно разом із транзакцією.
- Транзакції вважаються незмінними; виправлення виконуються компенсувальним записом.
- Бюджетний ліміт єдине значення на `(user_id, category_id, month UTC)` і переноситься в наступний місяць.
- Ключ ідемпотентності унікальний для користувача й безстроково прив'язаний до результату запиту.

## ER-модель

```mermaid
erDiagram
  ACCOUNT ||--o{ TRANSACTION : has
  CATEGORY o|--o{ TRANSACTION : classifies
  CATEGORY ||--o{ BUDGET : limits
  TRANSACTION o|..o| IDEMPOTENCY_RECORD : tracks

  ACCOUNT {
    id id PK
    user_id string
    balance decimal
  }
  CATEGORY {
    id id PK
    user_id string
    name string
  }
  BUDGET {
    id id PK
    user_id string
    category_id id FK
    month date
    monthly_limit decimal
  }
  TRANSACTION {
    id id PK
    user_id string
    account_id id FK
    category_id id FK "nullable for income"
    type string
    amount decimal
    occurred_at timestamp
  }
  IDEMPOTENCY_RECORD {
    id id PK
    user_id string
    key string
    request_hash string
    status string
    transaction_id id FK "nullable while in progress"
  }
```
