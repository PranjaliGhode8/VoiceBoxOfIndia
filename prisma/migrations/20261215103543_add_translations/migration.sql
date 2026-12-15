-- CreateTable
CREATE TABLE "Translation" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "targetLanguage" VARCHAR(20) NOT NULL,
    "detectedSource" VARCHAR(40) NOT NULL,
    "translatedTitle" VARCHAR(200) NOT NULL,
    "translatedBody" TEXT NOT NULL,
    "model" VARCHAR(100) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Translation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Translation_postId_idx" ON "Translation"("postId");

-- CreateIndex
CREATE UNIQUE INDEX "Translation_postId_targetLanguage_key" ON "Translation"("postId", "targetLanguage");

-- AddForeignKey
ALTER TABLE "Translation" ADD CONSTRAINT "Translation_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;
