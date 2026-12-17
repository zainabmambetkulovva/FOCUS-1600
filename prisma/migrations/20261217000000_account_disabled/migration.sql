-- Блокировка аккаунта администратором. Только добавление столбца, существующие записи не меняются.
ALTER TABLE "Account" ADD COLUMN IF NOT EXISTS "disabledAt" TIMESTAMP(3);
