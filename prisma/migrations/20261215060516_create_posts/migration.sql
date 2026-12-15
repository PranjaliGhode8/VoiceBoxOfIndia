-- CreateEnum
CREATE TYPE "PostType" AS ENUM ('COMPLAINT', 'SUGGESTION', 'APPRECIATION', 'PUBLIC_CONCERN');

-- CreateEnum
CREATE TYPE "ModerationStatus" AS ENUM ('PENDING_REVIEW', 'PUBLISHED', 'REJECTED', 'HIDDEN');

-- CreateEnum
CREATE TYPE "ResolutionStatus" AS ENUM ('NOT_ASSESSED', 'OPEN', 'IN_PROGRESS', 'REFERRED', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "SettlementType" AS ENUM ('URBAN', 'RURAL');

-- CreateTable
CREATE TABLE "Post" (
    "id" TEXT NOT NULL,
    "type" "PostType" NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" TEXT NOT NULL,
    "category" VARCHAR(100) NOT NULL,
    "stateCode" TEXT NOT NULL,
    "stateName" TEXT NOT NULL,
    "districtCode" TEXT NOT NULL,
    "districtName" TEXT NOT NULL,
    "settlementType" "SettlementType",
    "subdistrictCode" TEXT,
    "subdistrictName" TEXT,
    "localBodyCode" TEXT,
    "localBodyName" TEXT,
    "villageCode" TEXT,
    "moderationStatus" "ModerationStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "resolutionStatus" "ResolutionStatus" NOT NULL DEFAULT 'NOT_ASSESSED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "publishedAt" TIMESTAMP(3),

    CONSTRAINT "Post_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Post_stateCode_districtCode_idx" ON "Post"("stateCode", "districtCode");

-- CreateIndex
CREATE INDEX "Post_category_idx" ON "Post"("category");

-- CreateIndex
CREATE INDEX "Post_type_idx" ON "Post"("type");

-- CreateIndex
CREATE INDEX "Post_moderationStatus_idx" ON "Post"("moderationStatus");

-- CreateIndex
CREATE INDEX "Post_createdAt_idx" ON "Post"("createdAt");
