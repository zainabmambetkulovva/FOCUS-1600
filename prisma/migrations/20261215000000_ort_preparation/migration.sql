-- CreateTable
CREATE TABLE "OrtSubject" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "titleRu" TEXT NOT NULL,
    "titleKy" TEXT NOT NULL,
    "descriptionRu" TEXT NOT NULL DEFAULT '',
    "descriptionKy" TEXT NOT NULL DEFAULT '',
    "icon" TEXT NOT NULL DEFAULT '',
    "color" TEXT NOT NULL DEFAULT '#8B5CF6',
    "langs" TEXT[],
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "origin" TEXT NOT NULL DEFAULT 'seed',
    "editedAt" TIMESTAMP(3),
    "contentHash" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrtSubject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrtSection" (
    "id" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "titleRu" TEXT NOT NULL,
    "titleKy" TEXT NOT NULL,
    "descriptionRu" TEXT NOT NULL DEFAULT '',
    "descriptionKy" TEXT NOT NULL DEFAULT '',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "origin" TEXT NOT NULL DEFAULT 'seed',
    "editedAt" TIMESTAMP(3),
    "contentHash" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrtSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrtTopic" (
    "id" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "titleRu" TEXT NOT NULL,
    "titleKy" TEXT NOT NULL,
    "descriptionRu" TEXT NOT NULL DEFAULT '',
    "descriptionKy" TEXT NOT NULL DEFAULT '',
    "prerequisites" TEXT[],
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "origin" TEXT NOT NULL DEFAULT 'seed',
    "editedAt" TIMESTAMP(3),
    "contentHash" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrtTopic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrtLesson" (
    "id" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "titleRu" TEXT NOT NULL,
    "titleKy" TEXT NOT NULL,
    "body" JSONB NOT NULL,
    "starter" BOOLEAN NOT NULL DEFAULT false,
    "minutes" INTEGER NOT NULL DEFAULT 30,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "origin" TEXT NOT NULL DEFAULT 'seed',
    "editedAt" TIMESTAMP(3),
    "contentHash" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrtLesson_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrtPassage" (
    "id" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "lang" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT '',
    "text" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'focus',
    "sourceNote" TEXT NOT NULL DEFAULT '',
    "published" BOOLEAN NOT NULL DEFAULT true,
    "origin" TEXT NOT NULL DEFAULT 'seed',
    "editedAt" TIMESTAMP(3),
    "contentHash" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrtPassage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrtQuestion" (
    "id" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "sectionId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "passageId" TEXT,
    "langs" TEXT[],
    "text" JSONB NOT NULL,
    "correct" INTEGER NOT NULL,
    "difficulty" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "sourceNote" TEXT NOT NULL DEFAULT '',
    "published" BOOLEAN NOT NULL DEFAULT true,
    "origin" TEXT NOT NULL DEFAULT 'seed',
    "editedAt" TIMESTAMP(3),
    "contentHash" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrtQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrtTest" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "subjectId" TEXT,
    "titleRu" TEXT NOT NULL,
    "titleKy" TEXT NOT NULL,
    "config" JSONB NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "year" INTEGER,
    "sourceNote" TEXT NOT NULL DEFAULT '',
    "published" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "origin" TEXT NOT NULL DEFAULT 'seed',
    "editedAt" TIMESTAMP(3),
    "contentHash" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrtTest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrtAsset" (
    "id" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "size" INTEGER NOT NULL,
    "caption" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrtAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentProfile" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL DEFAULT '',
    "lastName" TEXT NOT NULL DEFAULT '',
    "birthDate" TEXT,
    "school" TEXT NOT NULL DEFAULT '',
    "grade" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "directions" JSONB NOT NULL DEFAULT '[]',
    "uiLang" TEXT NOT NULL DEFAULT 'ru',
    "explainLang" TEXT NOT NULL DEFAULT 'ru',
    "taskLang" TEXT NOT NULL DEFAULT 'ru',
    "ortSubjects" JSONB NOT NULL DEFAULT '[]',
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "StudentProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrtAttempt" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "testId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "subjectId" TEXT,
    "lang" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "questionIds" JSONB NOT NULL,
    "answers" JSONB NOT NULL DEFAULT '[]',
    "startedAt" TIMESTAMP(3) NOT NULL,
    "deadlineAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "durationSec" INTEGER,
    "total" INTEGER NOT NULL DEFAULT 0,
    "correct" INTEGER NOT NULL DEFAULT 0,
    "scorePct" INTEGER,
    "report" JSONB,
    "review" JSONB,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "OrtAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrtPractice" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "lessonId" TEXT,
    "itemId" TEXT NOT NULL,
    "correct" BOOLEAN NOT NULL,
    "difficulty" INTEGER NOT NULL,
    "hintUsed" BOOLEAN NOT NULL DEFAULT false,
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "at" TIMESTAMP(3) NOT NULL,
    "date" TEXT NOT NULL,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "OrtPractice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TopicMastery" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "mastery" INTEGER NOT NULL,
    "evidence" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "lastSuccessAt" TIMESTAMP(3),
    "lastActivityAt" TIMESTAMP(3),
    "reviewStage" INTEGER NOT NULL DEFAULT 0,
    "nextReviewAt" TIMESTAMP(3),
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "TopicMastery_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrtSection_subjectId_sortOrder_idx" ON "OrtSection"("subjectId", "sortOrder");

-- CreateIndex
CREATE INDEX "OrtTopic_sectionId_sortOrder_idx" ON "OrtTopic"("sectionId", "sortOrder");

-- CreateIndex
CREATE INDEX "OrtLesson_topicId_sortOrder_idx" ON "OrtLesson"("topicId", "sortOrder");

-- CreateIndex
CREATE INDEX "OrtQuestion_topicId_idx" ON "OrtQuestion"("topicId");

-- CreateIndex
CREATE INDEX "OrtQuestion_sectionId_idx" ON "OrtQuestion"("sectionId");

-- CreateIndex
CREATE INDEX "OrtQuestion_subjectId_idx" ON "OrtQuestion"("subjectId");

-- CreateIndex
CREATE UNIQUE INDEX "StudentProfile_deviceId_key" ON "StudentProfile"("deviceId");

-- CreateIndex
CREATE INDEX "StudentProfile_deviceId_serverUpdatedAt_idx" ON "StudentProfile"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE INDEX "OrtAttempt_deviceId_serverUpdatedAt_idx" ON "OrtAttempt"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE INDEX "OrtAttempt_deviceId_testId_idx" ON "OrtAttempt"("deviceId", "testId");

-- CreateIndex
CREATE INDEX "OrtPractice_deviceId_serverUpdatedAt_idx" ON "OrtPractice"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE INDEX "OrtPractice_deviceId_topicId_idx" ON "OrtPractice"("deviceId", "topicId");

-- CreateIndex
CREATE INDEX "TopicMastery_deviceId_serverUpdatedAt_idx" ON "TopicMastery"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "TopicMastery_deviceId_topicId_key" ON "TopicMastery"("deviceId", "topicId");

-- AddForeignKey
ALTER TABLE "OrtSection" ADD CONSTRAINT "OrtSection_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "OrtSubject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrtTopic" ADD CONSTRAINT "OrtTopic_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "OrtSubject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrtTopic" ADD CONSTRAINT "OrtTopic_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "OrtSection"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrtLesson" ADD CONSTRAINT "OrtLesson_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "OrtTopic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrtQuestion" ADD CONSTRAINT "OrtQuestion_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "OrtTopic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentProfile" ADD CONSTRAINT "StudentProfile_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrtAttempt" ADD CONSTRAINT "OrtAttempt_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrtPractice" ADD CONSTRAINT "OrtPractice_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TopicMastery" ADD CONSTRAINT "TopicMastery_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

