# Архітектура Budget Tracker

## Високорівневий огляд

Застосунок — моноліт у pnpm workspace: Fastify API та React/Vite веб-клієнт розгортаються окремо. Backend поділений на доменні модулі з чіткими межами; PostgreSQL є джерелом персистентності. HTTP-контракти не залежать від внутрішньої реалізації сховища.

## Workspace

- `apps/api` — Fastify API та доменні модулі.
- `apps/web` — React/Vite frontend.
- `standards/` — шаблони процесів і перевірок.
- `adr/` — прийняті архітектурні рішення.

## Backend-межі

Доменні плагіни розміщуються в `apps/api/src/modules/<домен>`: `accounts`, `categories`, `budgets`, `transactions`, `reports`, `idempotency`.

Модулі використовують вертикальні шари `routes`, `service` та `repository`, де вони потрібні. `idempotency` — внутрішній модуль без routes, із service та repository. Routes відповідають за HTTP і валідацію; services — за публічні бізнес-операції та межі транзакцій; repositories — за SQL і доступ до даних.

Міжмодульні виклики проходять через публічні service-функції. Прямі імпорти repository або route-шарів іншого доменного модуля заборонені.

- `accounts` надає операцію атомарної зміни балансу, яку викликає `transactions`.
- `categories` керує довідником категорій незалежно від бюджетів.
- `budgets` керує місячними лімітами категорій та їх ефективним значенням у наступних місяцях.
- `transactions` створює незмінні доходи й витрати; виправлення робляться компенсувальним записом.
- `reports` надає read-only агреговані дані.
- `idempotency` зберігає та перевіряє ключі повторних запитів.

Напрямок залежностей:

- `transactions` → `idempotency`, `accounts`, `categories`, `budgets`.
- `budgets` → `categories`.
- `reports` читає спільні таблиці через власний read-only repository.
- `accounts`, `categories` та `idempotency` не залежать від інших доменних модулів.

`reports` виконує агрегати одним SQL-запитом до спільних таблиць, щоб уникнути N+1. Він не записує дані й не залежить від бізнес-логіки інших модулів.

## Frontend-межі

Фічі розміщуються у `apps/web/src/features/<домен>`. Доменні React hooks знаходяться у відповідному `features/<домен>/hooks`, загальні — у `apps/web/src/shared/hooks`. Спільний HTTP-клієнт — у `apps/web/src/shared/api`. UI містить рахунки, категорії з лімітами, форму транзакції, історію з фільтрами та місячний звіт; помилки API показуються користувачу.

## HTTP-контракти й помилки

Усі маршрути вимагають заголовок `X-User`: значення довжиною 1–64 символи, лише `[A-Za-z0-9_-]`. Некоректний заголовок, UUID, тіло, query-параметри або зайві поля дають `400 VALIDATION_ERROR`. Ресурс іншого користувача або відсутній ресурс повертає `404 NOT_FOUND`, не розкриваючи його наявність.

Суми передаються як цілі числа в minor units. Назви після `trim` мають довжину 1–100. ID ресурсів — UUID.

| Метод і шлях | Запит | Успішна відповідь |
|---|---|---|
| `POST /accounts` | `{name}` | `201 {id,name,balanceMinor,createdAt}`; початковий баланс — 0 |
| `GET /accounts` | — | `200` із масивом рахунків |
| `POST /categories` | `{name}` | `201 {id,name,createdAt}` |
| `GET /categories` | — | `200` із масивом категорій |
| `PUT /categories/:id/budget` | `{limitMinor}`; від 0 до `1e11`; лише поточний місяць UTC | `200 {id,categoryId,month,limitMinor,createdAt}` |
| `POST /transactions` | `Idempotency-Key` — UUID; `{accountId,type,amountMinor,categoryId?,occurredAt?}` | `201 {id,accountId,categoryId,type,amountMinor,occurredAt,createdAt}` |
| `GET /transactions` | `accountId`, `categoryId`, `from` і `to`, або `month=YYYY-MM` | `200` із масивом транзакцій |
| `GET /reports/budgets?month=YYYY-MM` | місяць звіту | `200` із масивом `{categoryId,categoryName,limitMinor,spentMinor,remainingMinor}` |

Для транзакції `amountMinor` має бути від 1 до `1e11`. `income` вимагає відсутнього `categoryId`; `expense` вимагає `categoryId`. Майбутній `occurredAt` повертає `422 FUTURE_OCCURRED_AT`. Одночасне передавання `month` та `from`/`to` — `400`. Діапазон `from` включний, `to` виключний; сортування — `occurredAt DESC, createdAt DESC`. Пагінації немає.

Успішні `GET` повертають чистий JSON-масив. Помилки мають єдиний формат `{code,message,details}` та обробляються одним глобальним Fastify error handler:

| HTTP | Коди |
|---|---|
| `400` | `VALIDATION_ERROR` |
| `404` | `NOT_FOUND` |
| `409` | `IDEMPOTENCY_KEY_REUSED`, `IDEMPOTENCY_IN_PROGRESS` |
| `422` | `INSUFFICIENT_FUNDS`, `BUDGET_LIMIT_EXCEEDED`, `FUTURE_OCCURRED_AT` |
| `503` | `SERVICE_UNAVAILABLE` |

## Модель даних

`X-User` є ідентифікатором власника даних; окремої таблиці користувачів немає. Унікальність рахунків і категорій задається парою `(user_id, name)`. Баланси й суми зберігаються як цілі `BIGINT` у minor units, без дробових значень. Рахунок оновлюється атомарно разом із записом транзакції. Транзакції незмінні.

`month` зберігається як `VARCHAR(7)` у форматі `YYYY-MM` з перевіркою формату. Для бюджетів діє `UNIQUE(user_id, category_id, month)`. `limit_minor` не може бути від'ємним.

У транзакції `category_id` nullable лише для доходу; витрата обов'язково має категорію. `amount_minor > 0`. Баланс рахунку не може бути від'ємним. Зовнішні ключі та запити обмежують дані поточним `user_id`.

## ER-модель

```mermaid
erDiagram
  ACCOUNT ||--o{ TRANSACTION : has
  CATEGORY o|--o{ TRANSACTION : classifies
  CATEGORY ||--o{ BUDGET : limits
  TRANSACTION o|..o| IDEMPOTENCY_KEYS : records_result

  ACCOUNT {
    UUID id PK
    string user_id
    BIGINT balance_minor
    string name
    timestamp created_at
  }
  CATEGORY {
    UUID id PK
    string user_id
    string name
    timestamp created_at
  }
  BUDGET {
    UUID id PK
    string user_id
    UUID category_id FK
    VARCHAR_7 month
    BIGINT limit_minor
    timestamp created_at
    UNIQUE user_id_category_id_month
  }
  TRANSACTION {
    UUID id PK
    string user_id
    UUID account_id FK
    UUID category_id FK "nullable for income"
    string type
    BIGINT amount_minor
    timestamp occurred_at
    timestamp created_at
  }
  IDEMPOTENCY_KEYS {
    string user_id PK
    UUID idempotency_key PK
    string request_hash
    int status_code
    json response_body
    UUID transaction_id FK
    timestamp created_at
  }
```

## Бюджети та ефективний ліміт

Ліміт місяця `M` — це рядок бюджету за `M`; якщо його немає, використовується найпізніший раніший рядок. Якщо раніших рядків немає, ліміт не заданий. Відсутність ліміту дозволяє витрати без перевірки обмеження.

Витрата перевіряється за UTC-місяцем `occurredAt`: `spent(M) + amountMinor ≤ limitMinor`. Якщо ефективний ліміт є, а рядка за місяць витрати немає, він створюється ліниво зі значенням ефективного ліміту перед перевіркою. За відсутності будь-якого ефективного ліміту бюджетний рядок не створюється.

`PUT` встановлює ліміт на поточний місяць UTC через upsert і може знизити його нижче вже витраченої суми. Звіт повертає всі категорії через `LEFT JOIN`; `spentMinor` дорівнює нулю за відсутності витрат, а `limitMinor` і `remainingMinor` — `null`, якщо ліміту немає. Читання звіту не створює бюджетних рядків.

## Ідемпотентність

Ключ зберігається в `IDEMPOTENCY_KEYS` з унікальною парою `(user_id, idempotency_key)`. `request_hash` — SHA-256 канонічного тіла запиту. Успішний статус `201`, тіло відповіді та посилання на транзакцію записуються в тій самій БД-транзакції, що й транзакція та зміна балансу. Помилки відкочуються разом із ключем, тому повтор після помилки виконується заново.

Для наявного ключа з таким самим hash повертається збережена відповідь (replay); з іншим hash — `409 IDEMPOTENCY_KEY_REUSED`. Паралельний запит із тим самим ключем очікує завершення конкурентної транзакції через унікальне обмеження; очікування обмежене 5 секундами, після чого повертається `409 IDEMPOTENCY_IN_PROGRESS`. Зберігаються лише успішні `201`-результати.

## Контекст, логування та помилки

`apps/api/src/shared/context` надає контекст запиту через `AsyncLocalStorage`: `{userId, businessProcessId}`, де `businessProcessId` дорівнює `request.id`. `getContext()` поза запитом кидає помилку. Репозиторії отримують з'єднання лише з контексту, щоб користувач і транзакційний контекст були узгоджені в усіх шарах.

`apps/api/src/shared/logger` надає структуроване JSON-логування. Записи route, service, repository та error handler у межах запиту мають той самий непорожній `businessProcessId`. Поля: `timestamp`, `level`, `businessProcessId`, `layer`, `message`; за потреби додаються `method`, `path`, `user`, `status`, `duration`, `operation`, `rowCount`, `errorCode`. Startup-події мають `layer: system`. SQL, параметри запитів і фінансові значення не логуються.

`apps/api/src/shared/errors` містить типізовані помилки та спільне формування `{code,message,details}`. Один глобальний Fastify handler перетворює помилки на HTTP-відповіді; routes і модулі не створюють окремих обробників.

## Конкурентність і retry

`apps/api/src/shared/db` надає `withTransaction(fn)` для межі транзакції; `BEGIN`/`COMMIT` і SQL знаходяться лише у `shared/db` та repositories. PostgreSQL працює з рівнем ізоляції `READ COMMITTED`. Пул перевіряється `SELECT now()` під час запуску; якщо БД недоступна, процес завершується.

Єдиний порядок блокувань — account → category → budget. Для витрати в одній транзакції: заблокувати рахунок `FOR UPDATE`, категорію `FOR UPDATE`, за наявності ефективного ліміту створити відсутній бюджетний рядок через `INSERT … ON CONFLICT DO NOTHING`, заблокувати бюджет `FOR UPDATE`, після чого перевірити витрачену суму. `spent` обчислюється після блокувань. Для доходу блокується лише рахунок. `PUT` бюджету блокує категорію `FOR UPDATE` перед upsert. Цей порядок забезпечує атомарність балансу, транзакції та бюджетної перевірки й уникає циклічного очікування блокувань.

Історія транзакцій виконується одним JOIN-запитом, звіт — одним `LEFT JOIN + GROUP BY`, незалежно від кількості рядків. Міграції — нумеровані SQL-файли, що застосовуються при старті та відстежуються в `schema_migrations`.

Retry виконується лише для SQLSTATE `40P01`, `40001` і помилок з'єднання/пулу: максимум 3 спроби з паузами 100/200 мс. Запис повторюється від початку транзакції. Після вичерпання спроб клієнт отримує `503 SERVICE_UNAVAILABLE`.

## Структура спільної інфраструктури

```text
apps/api/src/shared/
  context/   # AsyncLocalStorage та getContext()
  db/        # пул, withTransaction(fn), підключення та міграції
  logger/    # структурований logger з businessProcessId
  errors/    # типи доменних помилок і формат відповіді
```
