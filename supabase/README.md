# Налаштування входу та бази

Робиться один раз. Назви кнопок у панелях Supabase і Google з часом можуть трохи змінюватися.

> **Секретні ключі** (`sb_secret_…`, `service_role`, Client Secret, пароль бази) не додавайте в репозиторій і нікому не надсилайте. Client Secret вставляється лише в панель Supabase.

## 0. Адреса сайту
Краще підключити власний домен **до** запуску: прогрес тренажерів у браузерах учнів прив'язаний до адреси.
1. У реєстратора домену додайте DNS-записи з [інструкції GitHub](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site).
2. У репозиторії: Settings → Pages → Custom domain. Коли GitHub перевірить домен, увімкніть Enforce HTTPS.

Далі `АДРЕСА` означає повну адресу сайту з `/` у кінці, наприклад `https://matematyka.example/` або `https://baidaruslan-star.github.io/matem_tren/`.

## 1. База
1. На [supabase.com](https://supabase.com) створіть проєкт у регіоні ЄС. Пароль бази збережіть у себе.
2. SQL Editor → вставте весь файл [`migrations/0001_auth.sql`](migrations/0001_auth.sql) → Run. Має бути `Success`. Запускати лише один раз.

## 2. Google
У [Google Cloud Console](https://console.cloud.google.com):
1. Створіть проєкт.
2. Google Auth Platform (OAuth consent screen): тип **External**, назва сайту, ваша пошта, посилання на політику приватності `АДРЕСА#/privacy`. Дозволи лише `openid`, `email`, `profile`.
3. Clients → Create client → **Web application**:
   - Authorized JavaScript origins: домен сайту без шляху, наприклад `https://matematyka.example`;
   - Authorized redirect URIs: `https://<ваш-проєкт>.supabase.co/auth/v1/callback`.
4. Audience → **Publish app**. У режимі Testing увійти зможуть лише додані вручну користувачі.

## 3. Вхід у Supabase
1. Authentication → Sign In / Providers → **Google**: увімкніть і вставте Client ID та Client Secret.
2. Там само **вимкніть Email**: сайт користується лише Google.
3. Authentication → URL Configuration:
   - Site URL: `АДРЕСА`;
   - Redirect URLs: `АДРЕСА` і `http://localhost:5173/`.

## 4. Підключення сайту
У панелі Supabase візьміть Project URL і **publishable** key (`sb_publishable_…`) та впишіть у `app/.env`. Обидва значення публічні, їх можна зберігати в репозиторії.

## 5. Власник
Увійдіть на сайт, оберіть «Я вчитель», а потім у SQL Editor виконайте зі своєю поштою:
```sql
update public.profiles set is_owner = true where email = 'ваша-пошта@gmail.com' and role = 'teacher';
```
Оновіть сторінку: у шапці з'явиться «Адмін».

## 6. Старі таблиці
Коли переконаєтеся, що результати приходять у кабінет, в Apps Script кожної старої таблиці: Deploy → Manage deployments → Archive. Самі таблиці лишаться архівом.

## Обслуговування
- **Проєкт заснув.** На безкоштовному тарифі це стається приблизно після тижня без активності. Відкрийте його в панелі Supabase і натисніть Restore/Resume. Дані зберігаються, відновити можна протягом року.
- **Копія даних.** Адмін → «Завантажити всі дані», бажано перед канікулами.
- **Зміни в базі.** Не редагуйте вже виконану міграцію: додайте файл `0002_….sql`, перевірте `npm test` і виконайте його в SQL Editor.
