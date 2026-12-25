-- Архив разговоров с ИИ: только новые таблицы, существующие данные не затрагиваются.
CREATE TABLE "TalkSession" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "title" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TalkSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TalkMessage" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'text',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TalkMessage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TalkSession_deviceId_updatedAt_idx" ON "TalkSession"("deviceId", "updatedAt");
CREATE INDEX "TalkMessage_sessionId_createdAt_idx" ON "TalkMessage"("sessionId", "createdAt");

ALTER TABLE "TalkSession" ADD CONSTRAINT "TalkSession_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TalkMessage" ADD CONSTRAINT "TalkMessage_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "TalkSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
