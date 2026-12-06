-- FOCUS 1600: образовательная платформа (English, Turkish, Chinese, Mathematics).
-- Миграция только добавляет таблицы и колонки; SATError переименовывается в ErrorJournal без потери данных.

-- AlterTable
ALTER TABLE "StudySession" ADD COLUMN     "lessonId" TEXT;

-- AlterTable
ALTER TABLE "VocabularyReview" ADD COLUMN     "mode" TEXT;

-- AlterTable
ALTER TABLE "VocabularyWord" ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'general',
ADD COLUMN     "exampleTranslation" TEXT,
ADD COLUMN     "favorite" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "language" TEXT NOT NULL DEFAULT 'en',
ADD COLUMN     "lastReviewedAt" TIMESTAMP(3),
ADD COLUMN     "lessonId" TEXT,
ADD COLUMN     "pinyin" TEXT,
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'manual',
ADD COLUMN     "translationKy" TEXT;

-- До образовательной платформы словарь содержал только слова SAT.
UPDATE "VocabularyWord" SET "category" = 'sat';

-- Единый журнал ошибок: таблица SATError ПЕРЕИМЕНОВЫВАЕТСЯ (данные сохраняются).
ALTER TABLE "SATError" RENAME TO "ErrorJournal";
ALTER TABLE "ErrorJournal" RENAME CONSTRAINT "SATError_pkey" TO "ErrorJournal_pkey";
ALTER TABLE "ErrorJournal" RENAME CONSTRAINT "SATError_deviceId_fkey" TO "ErrorJournal_deviceId_fkey";
ALTER TABLE "ErrorJournal" RENAME CONSTRAINT "SATError_topicId_fkey" TO "ErrorJournal_topicId_fkey";
ALTER INDEX "SATError_deviceId_date_idx" RENAME TO "ErrorJournal_deviceId_date_idx";
ALTER INDEX "SATError_topicId_idx" RENAME TO "ErrorJournal_topicId_idx";
ALTER INDEX "SATError_deviceId_serverUpdatedAt_idx" RENAME TO "ErrorJournal_deviceId_serverUpdatedAt_idx";
ALTER TABLE "ErrorJournal" ALTER COLUMN "section" DROP NOT NULL;
ALTER TABLE "ErrorJournal" ADD COLUMN "subject" TEXT NOT NULL DEFAULT 'math',
ADD COLUMN "topicName" TEXT,
ADD COLUMN "lessonId" TEXT,
ADD COLUMN "exerciseId" TEXT,
ADD COLUMN "difficulty" TEXT,
ADD COLUMN "status" TEXT NOT NULL DEFAULT 'open',
ADD COLUMN "stage" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "nextReviewAt" TIMESTAMP(3),
ADD COLUMN "occurrences" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "fixedAt" TIMESTAMP(3);
-- Существующие SAT-ошибки: Reading & Writing относится к направлению English, Math — к Mathematics.
UPDATE "ErrorJournal" SET "subject" = CASE WHEN "section" = 'rw' THEN 'english' ELSE 'math' END;
UPDATE "ErrorJournal" SET "status" = 'fixed', "fixedAt" = "clientUpdatedAt" WHERE "reviewed" = true;
UPDATE "ErrorJournal" SET "nextReviewAt" = "clientUpdatedAt" WHERE "reviewed" = false;
-- Ссылка на SAT-тему переименовывается только в Prisma-модели; колонка topicId остаётся.

-- CreateTable
CREATE TABLE "Subject" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "startLevel" TEXT NOT NULL,
    "targetLevel" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "contentHash" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Subject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EducationLevel" (
    "id" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "contentHash" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EducationLevel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EducationModule" (
    "id" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "levelId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "contentHash" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EducationModule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lesson" (
    "id" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "week" INTEGER,
    "sortOrder" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "tags" TEXT[],
    "content" JSONB NOT NULL,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "contentHash" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Lesson_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Exercise" (
    "id" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "skill" TEXT,
    "difficulty" TEXT,
    "data" JSONB NOT NULL,
    "contentHash" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Exercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Assessment" (
    "id" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "lessonId" TEXT,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "week" INTEGER,
    "passPct" INTEGER NOT NULL DEFAULT 80,
    "timeLimitSec" INTEGER,
    "config" JSONB NOT NULL,
    "contentHash" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Assessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MathFormula" (
    "id" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "latex" TEXT NOT NULL,
    "usage" TEXT NOT NULL,
    "sat" BOOLEAN NOT NULL DEFAULT false,
    "contentHash" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MathFormula_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MathQuestion" (
    "id" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "sat" BOOLEAN NOT NULL DEFAULT false,
    "school" BOOLEAN NOT NULL DEFAULT true,
    "data" JSONB NOT NULL,
    "contentHash" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MathQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChineseCharacter" (
    "id" TEXT NOT NULL,
    "char" TEXT NOT NULL,
    "pinyin" TEXT NOT NULL,
    "meaning" TEXT NOT NULL,
    "hsk" INTEGER,
    "lessonId" TEXT,
    "contentHash" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChineseCharacter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LessonProgress" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'not_started',
    "method" TEXT,
    "sections" JSONB NOT NULL DEFAULT '[]',
    "bestScore" INTEGER,
    "lastScore" INTEGER,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "passedAt" TIMESTAMP(3),
    "timeSpentSec" INTEGER NOT NULL DEFAULT 0,
    "lastActivityDate" TEXT,
    "homeworkDone" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "LessonProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssessmentAttempt" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "lessonId" TEXT,
    "date" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3) NOT NULL,
    "durationSec" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "correct" INTEGER NOT NULL,
    "scorePct" INTEGER NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "answers" JSONB NOT NULL DEFAULT '[]',
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "AssessmentAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExerciseAttempt" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "attemptId" TEXT,
    "exerciseId" TEXT NOT NULL,
    "lessonId" TEXT,
    "subject" TEXT NOT NULL,
    "skill" TEXT,
    "kind" TEXT NOT NULL,
    "context" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "correct" BOOLEAN NOT NULL,
    "date" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "durationSec" INTEGER,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ExerciseAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SkillProgress" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "skill" TEXT NOT NULL,
    "correct" INTEGER NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL DEFAULT 0,
    "recent" JSONB NOT NULL DEFAULT '[]',
    "lastAssessedAt" TIMESTAMP(3),
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "SkillProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeeklyReport" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "weekStart" TEXT NOT NULL,
    "weekEnd" TEXT NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL,
    "finalized" BOOLEAN NOT NULL DEFAULT false,
    "data" JSONB NOT NULL,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "WeeklyReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LearningSettings" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "explainLang" TEXT NOT NULL DEFAULT 'ru',
    "ttsRate" DOUBLE PRECISION NOT NULL DEFAULT 0.9,
    "showPinyin" BOOLEAN NOT NULL DEFAULT true,
    "dailyNewWords" INTEGER NOT NULL DEFAULT 10,
    "subjectNotify" JSONB NOT NULL DEFAULT '{}',
    "levels" JSONB NOT NULL DEFAULT '{}',
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "LearningSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
-- (уже существует после переименования)

-- CreateIndex
CREATE INDEX "ErrorJournal_deviceId_subject_status_idx" ON "ErrorJournal"("deviceId", "subject", "status");

-- CreateIndex
CREATE INDEX "ErrorJournal_deviceId_nextReviewAt_idx" ON "ErrorJournal"("deviceId", "nextReviewAt");

-- CreateIndex
-- (уже существует после переименования)

-- CreateIndex
-- (уже существует после переименования)

-- CreateIndex
CREATE UNIQUE INDEX "EducationLevel_subjectId_code_key" ON "EducationLevel"("subjectId", "code");

-- CreateIndex
CREATE INDEX "EducationModule_subjectId_sortOrder_idx" ON "EducationModule"("subjectId", "sortOrder");

-- CreateIndex
CREATE INDEX "Lesson_subjectId_sortOrder_idx" ON "Lesson"("subjectId", "sortOrder");

-- CreateIndex
CREATE INDEX "Exercise_lessonId_idx" ON "Exercise"("lessonId");

-- CreateIndex
CREATE INDEX "Assessment_subjectId_kind_idx" ON "Assessment"("subjectId", "kind");

-- CreateIndex
CREATE INDEX "MathQuestion_module_difficulty_idx" ON "MathQuestion"("module", "difficulty");

-- CreateIndex
CREATE UNIQUE INDEX "ChineseCharacter_char_key" ON "ChineseCharacter"("char");

-- CreateIndex
CREATE INDEX "LessonProgress_deviceId_subject_idx" ON "LessonProgress"("deviceId", "subject");

-- CreateIndex
CREATE INDEX "LessonProgress_deviceId_serverUpdatedAt_idx" ON "LessonProgress"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "LessonProgress_deviceId_lessonId_key" ON "LessonProgress"("deviceId", "lessonId");

-- CreateIndex
CREATE INDEX "AssessmentAttempt_deviceId_subject_date_idx" ON "AssessmentAttempt"("deviceId", "subject", "date");

-- CreateIndex
CREATE INDEX "AssessmentAttempt_deviceId_assessmentId_idx" ON "AssessmentAttempt"("deviceId", "assessmentId");

-- CreateIndex
CREATE INDEX "AssessmentAttempt_deviceId_serverUpdatedAt_idx" ON "AssessmentAttempt"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE INDEX "ExerciseAttempt_deviceId_subject_date_idx" ON "ExerciseAttempt"("deviceId", "subject", "date");

-- CreateIndex
CREATE INDEX "ExerciseAttempt_attemptId_idx" ON "ExerciseAttempt"("attemptId");

-- CreateIndex
CREATE INDEX "ExerciseAttempt_deviceId_serverUpdatedAt_idx" ON "ExerciseAttempt"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE INDEX "SkillProgress_deviceId_serverUpdatedAt_idx" ON "SkillProgress"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "SkillProgress_deviceId_subject_skill_key" ON "SkillProgress"("deviceId", "subject", "skill");

-- CreateIndex
CREATE INDEX "WeeklyReport_deviceId_serverUpdatedAt_idx" ON "WeeklyReport"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyReport_deviceId_weekStart_key" ON "WeeklyReport"("deviceId", "weekStart");

-- CreateIndex
CREATE UNIQUE INDEX "LearningSettings_deviceId_key" ON "LearningSettings"("deviceId");

-- CreateIndex
CREATE INDEX "LearningSettings_serverUpdatedAt_idx" ON "LearningSettings"("serverUpdatedAt");

-- CreateIndex
CREATE INDEX "VocabularyWord_deviceId_language_idx" ON "VocabularyWord"("deviceId", "language");

-- AddForeignKey
-- (уже существует после переименования)

-- AddForeignKey
-- (уже существует после переименования)

-- AddForeignKey
ALTER TABLE "EducationLevel" ADD CONSTRAINT "EducationLevel_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationModule" ADD CONSTRAINT "EducationModule_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EducationModule" ADD CONSTRAINT "EducationModule_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "EducationLevel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lesson" ADD CONSTRAINT "Lesson_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lesson" ADD CONSTRAINT "Lesson_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "EducationModule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Exercise" ADD CONSTRAINT "Exercise_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonProgress" ADD CONSTRAINT "LessonProgress_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonProgress" ADD CONSTRAINT "LessonProgress_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentAttempt" ADD CONSTRAINT "AssessmentAttempt_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentAttempt" ADD CONSTRAINT "AssessmentAttempt_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseAttempt" ADD CONSTRAINT "ExerciseAttempt_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseAttempt" ADD CONSTRAINT "ExerciseAttempt_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "AssessmentAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillProgress" ADD CONSTRAINT "SkillProgress_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyReport" ADD CONSTRAINT "WeeklyReport_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningSettings" ADD CONSTRAINT "LearningSettings_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

