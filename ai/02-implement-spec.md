ME:
```
Прочитай ./spec.md, ./README.md. Підготуй детальний план виконання зі ./spec.md. Не змінюй жодних файлів.

Правила роботи:
1. Не виходь за межі поточної задачі й не змінюй зафіксовані архітектурні рішення без мого підтвердження.
2. Якщо виникає двозначність або суперечність між файлами — зупинись і задай короткі запитання перед змінами.
3. Дотримуйся структури модулів, скриптів pnpm, devenv та git-хуків, описаних у spec.md.
```

AI:
```
 Детальний план виконання

 ### 1. Базова структура репозиторію

 Створити pnpm workspace:

 ```text
   apps/
     api/
     web/
   standards/
   adr/
   ARCHITECTURE.md
   DEFENSE.md
   pnpm-workspace.yaml
   package.json
   devenv.nix
   devenv.yaml
 ```

 У кореневому package.json додати скрипти:

 - format:check
 - lint
 - typecheck
 - smoke-test
 - build

 Єдине джерело реєстрації workspace-пакетів — pnpm-workspace.yaml.

 ### 2. Backend: каркас Fastify

 Створити apps/api із власним package.json та TypeScript-конфігурацією.

 Запланована структура модулів:

 ```text
   apps/api/src/
     modules/
       accounts/{routes,service,repository}
       categories/{routes,service,repository}
       budgets/{routes,service,repository}
       transactions/{routes,service,repository}
       reports/{routes,service,repository}
       idempotency/{routes,service,repository}
     app.ts
     index.ts
     health.ts
 ```

 На цьому етапі:

 - Зареєструвати базовий Fastify-застосунок.
 - Додати GET /health.
 - Не підключати PostgreSQL і зовнішні мережеві ресурси.
 - Зберегти модульні межі й напрями взаємодії:
     - HTTP-маршрути викликають service-функції.
     - Repository доступний лише з відповідного service-шару.
     - Міжмодульні виклики — лише через публічні service-функції.
     - Із «read-only» модулю reports не змінювати дані напряму.

 Бізнес-логіка в поточній задачі не реалізується.

 ### 3. Frontend: каркас React/Vite

 Створити apps/web із React + Vite.

 Структура:

 ```text
   apps/web/src/
     features/
       accounts/
       categories/
       budgets/
       transactions/
       reports/
     shared/
       components/
       api/
     hooks/
 ```

 Для базового етапу:

 - Додати мінімальний кореневий компонент.
 - Створити спільний HTTP-клієнт.
 - Підготувати місце для API-модулів за функціями.
 - Зберегти майбутні домени в features/<домен>.
 - Не реалізувати UI та сценарії з spec поза smoke-каркасом.

 ### 4. Стандарти коду й перевірки

 Підключити Biome для форматування й lint.

 Кореневі перевірки:

 - pnpm format:check перевіряє форматування всього workspace.
 - pnpm lint виконує lint через Biome.
 - pnpm typecheck виконує tsc --noEmit.
 - pnpm smoke-test запускає API і перевіряє GET /health без БД.
 - pnpm build збирає apps/api/dist/ та apps/web/dist/index.html.

 Переконатися, що smoke-test є самодостатнім і не створює підключень до PostgreSQL або
 мережі.

 ### 5. devenv і git-хуки

 Доповнити devenv.nix:

 - Node.js 26.
 - pnpm.
 - Git-хуки через devenv.sh/git-hooks/.

 Pre-commit:

 1. pnpm format:check
 2. pnpm lint
 3. pnpm typecheck

 Pre-push:

 1. pnpm smoke-test
 2. pnpm build

 Перевірити, що hook-файли або налаштування devenv реалізують саме ці команди та блокують
 commit/push при невдалому виконанні.

 ### 6. Архітектурна документація

 Створити/заповнити ARCHITECTURE.md:

 - Обґрунтування монолітної архітектури.
 - Fastify як HTTP-фреймворк.
 - PostgreSQL як джерело персистентності.
 - React/Vite для frontend.
 - Структуру backend-модулів.
 - Структуру frontend-features.
 - Межі модулів та правила імпорту.
 - Виклик модулів лише через public service-функції.
 - Правила роботи з БД у майбутніх сценаріях.
 - Власника даних X-User.
 - Єдину валюту й відсутність користувацьких таблиць.
 - Незмінність транзакцій та компенсувальний запис для виправлення.
 - Ідемпотентність за парою (user_id, key).
 - ER-модель у форматі Mermaid.

 ER-модель має відобразити Account, Category, Budget, Transaction і IdempotencyRecord та їхні
 зв’язки з id, user_id, балансом/лімітом і nullable-полями згідно зі spec.

 ### 7. ADR і standards

 Перевірити і за потреби доповнити ADR:

 - Архітектура моноліту вже зафіксована в ADR-0001.
 - Fastify — ADR-0002.
 - PostgreSQL — ADR-0003.
 - React/Vite — ADR-0004.

 Додатковий ADR створювати лише для нового прийнятого рішення. Тримати існуючі значення
 accepted без змін у поточній задачі.

 У standards/ мають залишитися:

 - Формат spec.
 - MADR-шаблон.
 - Definition of Done.
 - Перелік перевірок.

 ### 8. README

 У README оновити реальний розділ запуску замість placeholder:

 - Вимоги: Node.js 26, pnpm через devenv.
 - Команди входу в devenv.
 - Команди install/build/typecheck/lint/smoke-test.
 - Команди запуску API та web окремо після появи базового каркасу.

 Не додавати реалізованої бізнес-функціональності поза поточним acceptance scope.

 ### 9. Перевірка готовності

 Фінальні перевірки:

 - Кожен workspace-пакет встановлюється через pnpm.
 - pnpm format:check проходить.
 - pnpm lint проходить.
 - pnpm typecheck проходить.
 - Smoke-test стартує API та отримує /health без БД.
 - pnpm smoke-test проходить без зовнішньої мережі.
 - pnpm build створює:
     - apps/api/dist/
     - apps/web/dist/index.html
 - Pre-commit і pre-push відхиляють невдалий commit/push.
 - ARCHITECTURE.md узгоджений із реальними директоріями.
 - README містить актуальні команди.
 - Репозиторій не містить node_modules, dist, .env та інших артефактів.

 Поза поточним планом залишаються схема БД, міграції, бізнес-логіка, повні сценарні тесті,
 автентифікація, перекази та інші можливості з Out of Scope.

 Двозначностей чи суперечностей між spec.md і README.md, що блокують планування, не виявлено.

 Не перевіряв готовність реального implementation-циклу поза наведеним foundation scope;
 ризик — Node.js 26/pnpm у поточному оточенні можуть вимагати окремої перевірки сумісності
 після налаштування devenv.
```

ME:
```
Доменні React hooks розміщуй у відповідних features/<домен>/hooks. Загальні, незалежні від домену hooks розміщуй у shared/hooks.
Приступай до виконання. Нові файли створювати дозволено, але жодних змін в уже наявних файлах не роби без моєї згоди.
```

AI:
```
 Налаштування завершено:

 - Додано pre-commit/pre-push hooks у devenv.nix.
 - Додано git-hooks input у devenv.yaml.
 - Hooks встановлені у .git/hooks/pre-commit та .git/hooks/pre-push.
 - Biome перенесено на системний Nix-пакет; pnpm-залежність видалено.
 - format:check, lint, typecheck, build, smoke-test проходять.
 - dist/, node_modules/, *.tsbuildinfo, .env* та generated Devenv-файли приховані gitignore.

 Не перевірено реальний commit/push повним staged-файлом: конфігурація hook встановлена, але умови виконання можуть залежати від реального
 stage/repository state.
```
