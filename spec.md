# Spec: фундамент застосунку

## 1. Намір

Спроєктувати структуру застосунку для особистого обліку доходів і витрат з урахуванням рахунків і місячних лімітів за категоріями, а також підготувати базове середовище й стандарти розробки. Очікуваний результат - заповнений ARCHITECTURE.md, автоматизовані перевірки перед комітом, ER-діаграма, робочий smoke-test.

## 2. Сутності, кроки та взаємодія

- **Компоненти / дані:** Fastify, React/Vite, PostgreSQL; pnpm workspace `apps/api`, `apps/web`. API-плагіни `apps/api/src/modules/<домен>/{routes,service,repository}`: `accounts`, `categories`, `budgets`, `transactions`, read-only `reports`, `idempotency` (внутрішній, без `routes`); міжмодульні виклики — лише через публічні service-функції.
  - **Межі модулів:** вертикальні слайси за життєвим циклом даних. 
    - `accounts` — мутабельний баланс і єдина точка його зміни (через публічну service-функцію, яку викликає `transactions`); 
    - `categories` — довідник, що існує без ліміту й використовується транзакціями незалежно від бюджетів; 
    - `budgets` — місячні ліміти з перенесенням;
    - `transactions` — записи про доходи й витрати, які не редагуються й не видаляються; помилки виправляються новим коригувальним записом.
    - `reports` — окремий read-only модуль без інваріантів запису; 
    - `idempotency` — стан і перевірка ключів повторів, відокремлені від логіки транзакцій.
  - Фронтенд: `apps/web/src/features/<домен>`, спільні компоненти окремо; спільний HTTP-клієнт, API-модулі за функціями, локальне завантаження даних через React hooks.
  - devenv задає Node.js 26 і pnpm; Git-хуки через devenv: pre-commit — `pnpm format:check` і `pnpm lint` (Biome), `pnpm typecheck` (`tsc --noEmit`); pre-push — `pnpm smoke-test`, `pnpm build`.
  - `X-User` — власник даних без таблиці користувачів; баланс зберігається.
  - Один лімітний запис на категорію/місяць UTC переноситься в новий місяць; зміни стосуються лише поточного. Транзакції незмінні, виправлення — компенсувальним записом. Ключ ідемпотентності унікальний для користувача й безстроковий.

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

- **Ключові сценарії / кроки:**
  1. Дохід атомарно блокує рахунок, створює транзакцію й збільшує баланс. Витрата блокує рахунок, потім ліміт, перевіряє залишки, записує транзакцію й зменшує баланс в одній транзакції БД.
  2. Недостатній баланс/ліміт відхиляє витрату; знижений нижче витраченого ліміт дозволений і показує від’ємний залишок, нові витрати відхиляються. Одночасний повтор ключа отримує конфлікт; пізніший ідентичний повтор повертає результат, інший вміст відхиляється. Звіти показують ліміти й історію з фільтрами за рахунком, категорією та періодом.

## 3. Критерії прийняття

- `ARCHITECTURE.md` описує й обґрунтовує модулі та їхні межі, взаємодію й правила розширення; директорії та ER узгоджені з ним.
- Є базовий каркас і мінімальний smoke-test. `pnpm smoke-test` перевіряє запуск API та `GET /health` без залежності від БД і зовнішньої мережі; `pnpm build` створює `apps/api/dist/` і `apps/web/dist/index.html`.
- Git-хуки запускають визначені pnpm-скрипти й блокують commit/push при помилці
- Рішення зафіксовані в docs/adr/.
- `docs/standards/` містить формат spec, шаблон MADR, Definition of Done і перелік перевірок.
- Репозиторій чистий і `.gitignore` налаштований: згенеровані файли (`dist/`, `node_modules/` і тд.) не потрапляють під версіонування після `pnpm build` та тестів.

## 4. Out of Scope

- Реалізація бізнес-логіки, схеми/міграцій БД і повних сценарних тестів; автентифікація, кілька валют, перекази, інтеграції, прогнози та сповіщення.
- Створення порожніх папок і файлів-заглушок у `apps/*`, які не реалізуються на цьому етапі (цільова структура модулів фіксується лише в `ARCHITECTURE.md`).
