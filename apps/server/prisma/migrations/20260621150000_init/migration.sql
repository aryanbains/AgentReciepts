-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "RiskLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "ChainIntegrity" AS ENUM ('INTACT', 'COMPROMISED', 'UNVERIFIED');

-- CreateTable
CREATE TABLE "Agent" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "publicKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Agent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Receipt" (
    "id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "chainIndex" INTEGER NOT NULL,
    "agentId" TEXT NOT NULL,
    "agentName" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "resource" TEXT NOT NULL,
    "inputHash" TEXT NOT NULL,
    "outputHash" TEXT NOT NULL,
    "riskLevel" "RiskLevel" NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL,
    "prevHash" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "metadata" JSONB NOT NULL,
    "hash" TEXT NOT NULL,
    "signature" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Receipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChainStatus" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "headHash" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "integrity" "ChainIntegrity" NOT NULL DEFAULT 'UNVERIFIED',
    "lastVerifiedAt" TIMESTAMP(3),
    "brokenAt" JSONB,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChainStatus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Alert" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "receiptId" TEXT,
    "chainIndex" INTEGER,
    "reason" TEXT,
    "ruleId" TEXT,
    "message" TEXT NOT NULL,
    "observed" INTEGER,
    "threshold" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Alert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Receipt_chainIndex_key" ON "Receipt"("chainIndex");

-- CreateIndex
CREATE UNIQUE INDEX "Receipt_hash_key" ON "Receipt"("hash");

-- CreateIndex
CREATE INDEX "Receipt_agentId_timestamp_idx" ON "Receipt"("agentId", "timestamp");

-- CreateIndex
CREATE INDEX "Receipt_riskLevel_timestamp_idx" ON "Receipt"("riskLevel", "timestamp");

-- CreateIndex
CREATE INDEX "Receipt_sessionId_idx" ON "Receipt"("sessionId");

-- CreateIndex
CREATE INDEX "Receipt_action_idx" ON "Receipt"("action");

-- AddForeignKey
ALTER TABLE "Receipt" ADD CONSTRAINT "Receipt_agentId_fkey"
FOREIGN KEY ("agentId") REFERENCES "Agent"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
