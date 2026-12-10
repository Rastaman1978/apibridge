-- CreateEnum
CREATE TYPE "ConnectorType" AS ENUM ('input', 'output');

-- CreateEnum
CREATE TYPE "ConnectorTier" AS ENUM ('free', 'paid');

-- CreateEnum
CREATE TYPE "ConnectorStatus" AS ENUM ('active', 'paused', 'circuit_open');

-- CreateTable
CREATE TABLE "Connector" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "ConnectorType" NOT NULL,
    "tier" "ConnectorTier" NOT NULL DEFAULT 'free',
    "status" "ConnectorStatus" NOT NULL DEFAULT 'active',
    "quotaLimit" INTEGER,
    "quotaUsed" INTEGER NOT NULL DEFAULT 0,
    "healthScore" INTEGER NOT NULL DEFAULT 100,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Connector_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Connector_name_key" ON "Connector"("name");
