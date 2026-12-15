-- CreateEnum
CREATE TYPE "UrgencyLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "RecommendedModerationAction" AS ENUM ('APPROVE', 'REVIEW', 'REJECT', 'HIDE');

-- CreateTable
CREATE TABLE "AIAnalysis" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "model" VARCHAR(100) NOT NULL,
    "suggestedType" "PostType" NOT NULL,
    "suggestedCategory" VARCHAR(100) NOT NULL,
    "keywords" TEXT[],
    "geographicMentions" TEXT[],
    "urgency" "UrgencyLevel" NOT NULL,
    "riskFlags" TEXT[],
    "recommendedAction" "RecommendedModerationAction" NOT NULL,
    "rationale" TEXT NOT NULL,
    "latencyMs" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AIAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AIAnalysis_postId_key" ON "AIAnalysis"("postId");

-- CreateIndex
CREATE INDEX "AIAnalysis_recommendedAction_idx" ON "AIAnalysis"("recommendedAction");

-- CreateIndex
CREATE INDEX "AIAnalysis_urgency_idx" ON "AIAnalysis"("urgency");

-- AddForeignKey
ALTER TABLE "AIAnalysis" ADD CONSTRAINT "AIAnalysis_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;
