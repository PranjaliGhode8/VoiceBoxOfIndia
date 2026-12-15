-- CreateEnum
CREATE TYPE "LocationSource" AS ENUM ('GPS', 'SEARCH', 'MANUAL_PIN', 'MANUAL_TEXT');

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "areaCode" VARCHAR(50),
ADD COLUMN     "areaName" VARCHAR(150),
ADD COLUMN     "detectedAddress" VARCHAR(400),
ADD COLUMN     "landmark" VARCHAR(200),
ADD COLUMN     "locationAccuracy" DOUBLE PRECISION,
ADD COLUMN     "locationSource" "LocationSource",
ADD COLUMN     "postOfficeName" VARCHAR(150);
