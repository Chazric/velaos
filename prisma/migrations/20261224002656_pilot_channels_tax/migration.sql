-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "taxId" TEXT;

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "complianceNotes" TEXT,
ADD COLUMN     "reverseCharge" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "taxIdUsed" TEXT,
ADD COLUMN     "taxLabel" TEXT NOT NULL DEFAULT 'Sales Tax (8%)',
ADD COLUMN     "taxRateBps" INTEGER NOT NULL DEFAULT 800;

-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "pilotChecklistJson" JSONB,
ADD COLUMN     "pilotEndsAt" TIMESTAMP(3),
ADD COLUMN     "pilotStartedAt" TIMESTAMP(3),
ADD COLUMN     "pilotStatus" TEXT NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "stripeTaxEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "taxRegistrationId" TEXT,
ADD COLUMN     "twilioVoiceNumber" TEXT,
ADD COLUMN     "twilioWhatsAppNumber" TEXT;
