-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "Device" (
    "id" TEXT NOT NULL,
    "secretHash" TEXT NOT NULL,
    "label" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Device_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScheduleTemplate" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "color" TEXT NOT NULL DEFAULT '#8B5CF6',
    "hasSchool" BOOLEAN NOT NULL DEFAULT false,
    "hasWork" BOOLEAN NOT NULL DEFAULT false,
    "isWeekend" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isPreset" BOOLEAN NOT NULL DEFAULT false,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ScheduleTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScheduleItem" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT,
    "templateId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startMin" INTEGER NOT NULL,
    "endMin" INTEGER NOT NULL,
    "category" TEXT NOT NULL,
    "notify" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "ScheduleItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyPlan" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "templateId" TEXT,
    "templateName" TEXT NOT NULL DEFAULT '',
    "templateCode" TEXT NOT NULL DEFAULT '',
    "dayType" TEXT NOT NULL DEFAULT 'normal',
    "materialized" BOOLEAN NOT NULL DEFAULT false,
    "wakeTime" TEXT,
    "bedTime" TEXT,
    "socialMinutes" INTEGER,
    "note" TEXT,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "DailyPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyTask" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startMin" INTEGER NOT NULL,
    "endMin" INTEGER NOT NULL,
    "category" TEXT NOT NULL,
    "notify" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "source" TEXT NOT NULL DEFAULT 'template',
    "scheduleItemId" TEXT,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "DailyTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskCompletion" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "actualMinutes" INTEGER,
    "postponedTo" TEXT,
    "note" TEXT,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "TaskCompletion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudySession" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'focus',
    "taskId" TEXT,
    "topicId" TEXT,
    "status" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "lastResumedAt" TIMESTAMP(3),
    "accumulatedMs" INTEGER NOT NULL DEFAULT 0,
    "plannedMinutes" INTEGER,
    "date" TEXT NOT NULL,
    "questionsAttempted" INTEGER,
    "questionsCorrect" INTEGER,
    "notes" TEXT,
    "notifiedEnd" BOOLEAN NOT NULL DEFAULT false,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "StudySession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SATResult" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "math" INTEGER NOT NULL,
    "rw" INTEGER NOT NULL,
    "total" INTEGER NOT NULL,
    "source" TEXT,
    "notes" TEXT,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "SATResult_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SATTopic" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'not_started',
    "mastery" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "SATTopic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SATError" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "topicId" TEXT,
    "question" TEXT NOT NULL,
    "myAnswer" TEXT,
    "correctAnswer" TEXT,
    "reason" TEXT NOT NULL,
    "explanation" TEXT,
    "reviewed" BOOLEAN NOT NULL DEFAULT false,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "SATError_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VocabularyWord" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "word" TEXT NOT NULL,
    "definition" TEXT NOT NULL,
    "translation" TEXT,
    "example" TEXT,
    "ease" DOUBLE PRECISION NOT NULL DEFAULT 2.5,
    "intervalDays" INTEGER NOT NULL DEFAULT 0,
    "reps" INTEGER NOT NULL DEFAULT 0,
    "lapses" INTEGER NOT NULL DEFAULT 0,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "learnedAt" TIMESTAMP(3),
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "VocabularyWord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VocabularyReview" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "wordId" TEXT NOT NULL,
    "grade" INTEGER NOT NULL,
    "reviewedAt" TIMESTAMP(3) NOT NULL,
    "date" TEXT NOT NULL,
    "intervalAfter" INTEGER NOT NULL,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "VocabularyReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CppTopic" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "CppTopic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CppProgress" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'not_started',
    "theoryDone" BOOLEAN NOT NULL DEFAULT false,
    "notebookDone" BOOLEAN NOT NULL DEFAULT false,
    "practiceDone" JSONB NOT NULL DEFAULT '[]',
    "testScore" INTEGER,
    "testAttempts" INTEGER NOT NULL DEFAULT 0,
    "passedAt" TIMESTAMP(3),
    "verification" TEXT,
    "notes" TEXT,
    "source" TEXT NOT NULL DEFAULT 'app',
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "CppProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Habit" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "appliesTo" TEXT NOT NULL DEFAULT 'all',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Habit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HabitLog" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "habitId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "HabitLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PushSubscription" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSuccessAt" TIMESTAMP(3),
    "failCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationLog" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "scheduledFor" TIMESTAMP(3) NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL,
    "delivered" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "NotificationLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Settings" (
    "id" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "wakeTime" TEXT NOT NULL DEFAULT '06:40',
    "bedTime" TEXT NOT NULL DEFAULT '22:00',
    "theme" TEXT NOT NULL DEFAULT 'dark',
    "notificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "notifyLeadMinutes" INTEGER NOT NULL DEFAULT 5,
    "notifyAtStart" BOOLEAN NOT NULL DEFAULT true,
    "soundEnabled" BOOLEAN NOT NULL DEFAULT true,
    "satExamDate" TEXT,
    "satTargetScore" INTEGER NOT NULL DEFAULT 1600,
    "cppGoal" TEXT NOT NULL DEFAULT 'Senior C++ Developer',
    "dailyStudyGoalMinutes" INTEGER NOT NULL DEFAULT 90,
    "weekdayModes" JSONB NOT NULL DEFAULT '{}',
    "clientUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "serverUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SchedulerHeartbeat" (
    "id" TEXT NOT NULL,
    "lastRunAt" TIMESTAMP(3) NOT NULL,
    "lastSent" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,

    CONSTRAINT "SchedulerHeartbeat_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ScheduleTemplate_deviceId_serverUpdatedAt_idx" ON "ScheduleTemplate"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE INDEX "ScheduleTemplate_isPreset_idx" ON "ScheduleTemplate"("isPreset");

-- CreateIndex
CREATE INDEX "ScheduleItem_templateId_idx" ON "ScheduleItem"("templateId");

-- CreateIndex
CREATE INDEX "ScheduleItem_deviceId_serverUpdatedAt_idx" ON "ScheduleItem"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE INDEX "DailyPlan_deviceId_serverUpdatedAt_idx" ON "DailyPlan"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "DailyPlan_deviceId_date_key" ON "DailyPlan"("deviceId", "date");

-- CreateIndex
CREATE INDEX "DailyTask_deviceId_date_idx" ON "DailyTask"("deviceId", "date");

-- CreateIndex
CREATE INDEX "DailyTask_planId_idx" ON "DailyTask"("planId");

-- CreateIndex
CREATE INDEX "DailyTask_deviceId_serverUpdatedAt_idx" ON "DailyTask"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "TaskCompletion_taskId_key" ON "TaskCompletion"("taskId");

-- CreateIndex
CREATE INDEX "TaskCompletion_deviceId_date_idx" ON "TaskCompletion"("deviceId", "date");

-- CreateIndex
CREATE INDEX "TaskCompletion_deviceId_serverUpdatedAt_idx" ON "TaskCompletion"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE INDEX "StudySession_deviceId_date_idx" ON "StudySession"("deviceId", "date");

-- CreateIndex
CREATE INDEX "StudySession_deviceId_status_idx" ON "StudySession"("deviceId", "status");

-- CreateIndex
CREATE INDEX "StudySession_deviceId_serverUpdatedAt_idx" ON "StudySession"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE INDEX "SATResult_deviceId_date_idx" ON "SATResult"("deviceId", "date");

-- CreateIndex
CREATE INDEX "SATResult_deviceId_serverUpdatedAt_idx" ON "SATResult"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE INDEX "SATTopic_deviceId_section_idx" ON "SATTopic"("deviceId", "section");

-- CreateIndex
CREATE INDEX "SATTopic_deviceId_serverUpdatedAt_idx" ON "SATTopic"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE INDEX "SATError_deviceId_date_idx" ON "SATError"("deviceId", "date");

-- CreateIndex
CREATE INDEX "SATError_topicId_idx" ON "SATError"("topicId");

-- CreateIndex
CREATE INDEX "SATError_deviceId_serverUpdatedAt_idx" ON "SATError"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE INDEX "VocabularyWord_deviceId_dueAt_idx" ON "VocabularyWord"("deviceId", "dueAt");

-- CreateIndex
CREATE INDEX "VocabularyWord_deviceId_word_idx" ON "VocabularyWord"("deviceId", "word");

-- CreateIndex
CREATE INDEX "VocabularyWord_deviceId_serverUpdatedAt_idx" ON "VocabularyWord"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE INDEX "VocabularyReview_deviceId_date_idx" ON "VocabularyReview"("deviceId", "date");

-- CreateIndex
CREATE INDEX "VocabularyReview_wordId_idx" ON "VocabularyReview"("wordId");

-- CreateIndex
CREATE INDEX "VocabularyReview_deviceId_serverUpdatedAt_idx" ON "VocabularyReview"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE INDEX "CppTopic_deviceId_slug_idx" ON "CppTopic"("deviceId", "slug");

-- CreateIndex
CREATE INDEX "CppTopic_deviceId_serverUpdatedAt_idx" ON "CppTopic"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "CppProgress_topicId_key" ON "CppProgress"("topicId");

-- CreateIndex
CREATE INDEX "CppProgress_deviceId_serverUpdatedAt_idx" ON "CppProgress"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE INDEX "Habit_deviceId_serverUpdatedAt_idx" ON "Habit"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE INDEX "HabitLog_deviceId_date_idx" ON "HabitLog"("deviceId", "date");

-- CreateIndex
CREATE INDEX "HabitLog_deviceId_serverUpdatedAt_idx" ON "HabitLog"("deviceId", "serverUpdatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "HabitLog_habitId_date_key" ON "HabitLog"("habitId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");

-- CreateIndex
CREATE INDEX "PushSubscription_deviceId_idx" ON "PushSubscription"("deviceId");

-- CreateIndex
CREATE INDEX "NotificationLog_deviceId_sentAt_idx" ON "NotificationLog"("deviceId", "sentAt");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationLog_deviceId_key_key" ON "NotificationLog"("deviceId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "Settings_deviceId_key" ON "Settings"("deviceId");

-- CreateIndex
CREATE INDEX "Settings_serverUpdatedAt_idx" ON "Settings"("serverUpdatedAt");

-- AddForeignKey
ALTER TABLE "ScheduleTemplate" ADD CONSTRAINT "ScheduleTemplate_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScheduleItem" ADD CONSTRAINT "ScheduleItem_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScheduleItem" ADD CONSTRAINT "ScheduleItem_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "ScheduleTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyPlan" ADD CONSTRAINT "DailyPlan_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyPlan" ADD CONSTRAINT "DailyPlan_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "ScheduleTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyTask" ADD CONSTRAINT "DailyTask_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyTask" ADD CONSTRAINT "DailyTask_planId_fkey" FOREIGN KEY ("planId") REFERENCES "DailyPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskCompletion" ADD CONSTRAINT "TaskCompletion_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskCompletion" ADD CONSTRAINT "TaskCompletion_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "DailyTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudySession" ADD CONSTRAINT "StudySession_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SATResult" ADD CONSTRAINT "SATResult_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SATTopic" ADD CONSTRAINT "SATTopic_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SATError" ADD CONSTRAINT "SATError_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SATError" ADD CONSTRAINT "SATError_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "SATTopic"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VocabularyWord" ADD CONSTRAINT "VocabularyWord_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VocabularyReview" ADD CONSTRAINT "VocabularyReview_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VocabularyReview" ADD CONSTRAINT "VocabularyReview_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "VocabularyWord"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CppTopic" ADD CONSTRAINT "CppTopic_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CppProgress" ADD CONSTRAINT "CppProgress_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CppProgress" ADD CONSTRAINT "CppProgress_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "CppTopic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Habit" ADD CONSTRAINT "Habit_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HabitLog" ADD CONSTRAINT "HabitLog_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HabitLog" ADD CONSTRAINT "HabitLog_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "Habit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PushSubscription" ADD CONSTRAINT "PushSubscription_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationLog" ADD CONSTRAINT "NotificationLog_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Settings" ADD CONSTRAINT "Settings_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;

