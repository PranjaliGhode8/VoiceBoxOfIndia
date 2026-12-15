-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "isManualLocality" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "localityName" VARCHAR(150),
ADD COLUMN     "pinCode" VARCHAR(6),
ADD COLUMN     "streetAddress" VARCHAR(200);

-- CreateTable
CREATE TABLE "PincodeLocality" (
    "id" TEXT NOT NULL,
    "pincode" VARCHAR(6) NOT NULL,
    "officeName" VARCHAR(150) NOT NULL,
    "officeType" VARCHAR(20),
    "deliveryStatus" VARCHAR(30),
    "divisionName" VARCHAR(100),
    "regionName" VARCHAR(100),
    "circleName" VARCHAR(100),
    "taluka" VARCHAR(100),
    "districtName" VARCHAR(100) NOT NULL,
    "stateName" VARCHAR(100) NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "source" VARCHAR(80) NOT NULL DEFAULT 'India Post OGD',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PincodeLocality_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PincodeLocality_pincode_idx" ON "PincodeLocality"("pincode");

-- CreateIndex
CREATE INDEX "PincodeLocality_officeName_idx" ON "PincodeLocality"("officeName");

-- CreateIndex
CREATE INDEX "PincodeLocality_stateName_districtName_idx" ON "PincodeLocality"("stateName", "districtName");

-- CreateIndex
CREATE UNIQUE INDEX "PincodeLocality_pincode_officeName_districtName_key" ON "PincodeLocality"("pincode", "officeName", "districtName");

-- CreateIndex
CREATE INDEX "Post_pinCode_idx" ON "Post"("pinCode");
