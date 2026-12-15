# Spec: Робочий застосунок

## 1. Намір

Реалізувати робочий застосунок у 2 етапи:
1. Прототип на статичних даних і фронтенд із заглушками.
2. Інтеграція з базою даних і підключення фронтенду до бекенду.

**Очікуваний результат:** дозаповнений `ARCHITECTURE.md`, працездатний застосунок, логер із `businessProcessId`, один обробник помилок.

---

## 2. Рішення та правила

### Етапи й шари
* **Заміна реалізації:** Етап 2 замінює in-memory репозиторії PostgreSQL-репозиторіями за тими самими інтерфейсами (одна реалізація одночасно; HTTP-контракти не змінюються).
* **Межі відповідальності:** routes знають HTTP, services — бізнес-операції, repositories — SQL. `BEGIN/COMMIT` і SQL — лише в `shared/db` та repositories; сервіс задає межу викликом `withTransaction(fn)` (in-memory: послідовне виконання).
* **Контекст і помилки:** `{userId, businessProcessId = request.id}` передається через `AsyncLocalStorage`; `getContext()` поза запитом кидає помилку, репозиторії беруть з'єднання лише з контексту. Усі помилки обробляє один глобальний Fastify handler у форматі `{code, message, details}`.

### API
* **Загальні правила:** усі маршрути вимагають заголовок `X-User` (1–64 символи, `[A-Za-z0-9_-]`; інакше `400`; чужий або неіснуючий ресурс — `404`). ID — UUID, суми — minor units (`BIGINT`), назви після `trim` — 1–100 символів, зайві поля — `400`, успішні `GET` повертають чистий масив `200`. У UI фільтрів історії транзакцій режими `month` і діапазон `from`/`to` взаємовиключні й не надсилаються одночасно.

| Маршрут | Вхід і правила | Відповідь |
|---|---|---|
| `POST /accounts`, `GET /accounts` | `{name}`; початковий баланс — `0` | `201 {id, name, balanceMinor, createdAt}` / `200 [...]` |
| `POST /categories`, `GET /categories` | `{name}` | `201 {id, name, createdAt}` / `200 [...]` |
| `PUT /categories/:id/budget` | `{limitMinor}` (`0–1e11`), лише **поточний місяць UTC**, upsert | `200 {id, categoryId, month, limitMinor, createdAt}` |
| `POST /transactions` | Заголовок `Idempotency-Key` (UUID); `{accountId, type, amountMinor (1–1e11), categoryId?, occurredAt?}`; `income` без `categoryId`, `expense` з ним (інакше `400`); майбутній `occurredAt` → `422` | `201 {id, accountId, categoryId, type, amountMinor, occurredAt, createdAt}` |
| `GET /transactions` | `?accountId&categoryId&from&to` **або** `?month=YYYY-MM` (разом — `400`); `from` включно, `to` виключно; сортування `occurredAt DESC, createdAt DESC`; без пагінації | `200 [...]` |
| `GET /reports/budgets` | `?month=YYYY-MM` | `200 [{categoryId, categoryName, limitMinor, spentMinor, remainingMinor}]` |

* **Коди помилок:** `VALIDATION_ERROR` (`400`), `NOT_FOUND` (`404`), `IDEMPOTENCY_KEY_REUSED` / `IDEMPOTENCY_IN_PROGRESS` (`409`), `INSUFFICIENT_FUNDS` / `BUDGET_LIMIT_EXCEEDED` / `FUTURE_OCCURRED_AT` (`422`), `SERVICE_UNAVAILABLE` (`503`).

### Бюджети
* **Ефективний ліміт:** `limit_minor NOT NULL CHECK >= 0`; «немає ліміту» = немає рядка ні за місяць, ні раніше. Ефективний ліміт місяця `M` = рядок `M`, інакше найпізніший раніший, інакше немає.
* **Перевірка витрати:** перевіряється за місяцем `occurredAt` (UTC): `spent(M) + amount <= limit`; відсутній рядок `M` створюється ліниво з ефективного ліміту; якщо ліміту немає — витрата дозволена.
* **Зміна та звіт:** `PUT` може знизити ліміт нижче витраченого (`remaining` стає від'ємним). Звіт повертає всі категорії (`LEFT JOIN`); `spentMinor = 0` за відсутності витрат (`COALESCE(SUM, 0)`); `limitMinor`/`remainingMinor` = `null` без ліміту; рядки в `GET` не створюються.

### Ідемпотентність
* **Атомарність:** запис `(user_id, key)` (SHA-256 канонічного тіла, `status_code`, `response_body`) пишеться в тій самій БД-транзакції, що й витрата/баланс. Зберігаються лише `201`; помилки відкочуються разом із ключем, тому повтор виконується заново.
* **Конкуренція ключів:** однаковий hash → replay; інший → `409`. Паралельний повтор чекає `COMMIT`/`ROLLBACK` (`UNIQUE`) до 5 с, далі повертає `409 IDEMPOTENCY_IN_PROGRESS`.

### Дані й конкурентність
* **Схема та обмеження:** `UNIQUE(user_id, name)` для `accounts`/`categories`, `UNIQUE(user_id, category_id, month)` для `budgets`; `month VARCHAR(7)` із `CHECK` формату; `CHECK balance >= 0`, `amount > 0`, `income => category NULL`, `expense => NOT NULL`.
* **Порядок блокувань:** `account → category → budget` в одній транзакції (`READ COMMITTED`, `spent` рахується після блокувань).
  * *Витрата:* `account FOR UPDATE` → `category FOR UPDATE` → якщо є ефективний ліміт, а рядка місяця немає: `INSERT … ON CONFLICT DO NOTHING` → `budget FOR UPDATE` → перевірка (без ліміту рядок не створюється).
  * *`PUT` бюджету:* `category FOR UPDATE` → upsert.
  * *Дохід:* лише `account`.
* **Запити, старт і ретраї:** історія — один `JOIN`, звіт — один `LEFT JOIN + GROUP BY` (без N+1). Міграції — нумеровані SQL у `schema_migrations` при старті. Пул перевіряється `SELECT now()` на старті (без БД процес падає). Retry лише на `40P01`, `40001`, connection/pool: 3 спроби (`100/200 мс`), запис — з початку транзакції; вичерпання → `503`.

### Логи та UI
* **Логи:** JSON (`timestamp, level, businessProcessId, layer, message` + `method/path/user/status/duration`, `operation`, `rowCount`, `errorCode`). Без SQL, параметрів і фінансових значень. Startup-логи — `system`.
* **UI (`apps/web`, `features/<домен>`):** рахунки, категорії з лімітом, форма транзакції, історія з фільтрами, звіт за місяць. Форма генерує новий `Idempotency-Key` на кожну спробу відправки; помилки API показуються користувачу.

---

## 3. Критерії прийняття

### Етап 1
- Усі маршрути працюють без БД; seed відновлюється після рестарту.
- Через UI: створити рахунок і категорію, встановити ліміт, записати дохід/витрату, переглянути історію й залишки.
- Відмови мають формат `{code, message, details}`, не змінюють дані й показані в UI.
- Повтор із тим самим ключем не створює транзакцію; інше тіло — `409`.
- Різні `X-User` бачать лише свої дані.

### Етап 2
- `docker compose up` піднімає БД, API, frontend поза портами `5432–5434`; без БД процес завершується після невдалого `SELECT now()`.
- Дані зберігаються після перезапуску; контракти не змінені.
- Паралельні витрати не перевищують баланс чи ліміт; паралельні повтори з одним ключем дають одну транзакцію.
- Збій посеред запису відкочує баланс, транзакцію й ключ разом.
- Історія й звіт — по одному SQL-запиту незалежно від кількості записів.
- Кожен рядок логу (`route`/`service`/`repository`/`error handler`) має той самий непорожній `businessProcessId` в межах запиту.
- SQL лише в repositories; routes без SQL; один глобальний error handler.
- HTTP smoke і PostgreSQL integration-тести покривають rollback, конкуренцію, ідемпотентність, N+1.
- `pnpm check` і git-хуки проходять; `ARCHITECTURE.md` і `README.md` відповідають коду.

---

## 4. Out of Scope

- Для Етапу 1: unit-тести та асинхронний in-memory lock із 5-секундним очікуванням паралельних ідемпотентних запитів не реалізуються.
- Автентифікація, кілька валют, перекази, інтеграції з банківськими API, прогнози та сповіщення.
