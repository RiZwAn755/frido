-- Sequence behind the human-readable reference (RD-00001, RD-00002, ...)
CREATE SEQUENCE "return_reference_seq" START 1;

-- CreateEnum
CREATE TYPE "ReturnReason" AS ENUM ('DAMAGED', 'WRONG_ITEM', 'SIZE_ISSUE', 'NOT_AS_DESCRIBED', 'CHANGED_MIND');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'APPROVED', 'REJECTED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "Resolution" AS ENUM ('REFUND', 'REPLACEMENT', 'STORE_CREDIT');

-- CreateTable
CREATE TABLE "return_requests" (
    "id" SERIAL NOT NULL,
    "reference" TEXT NOT NULL DEFAULT ('RD-' || lpad(nextval('return_reference_seq')::text, 5, '0')),
    "customer_name" VARCHAR(120) NOT NULL,
    "customer_email" VARCHAR(254) NOT NULL,
    "customer_phone" VARCHAR(20),
    "order_number" VARCHAR(40) NOT NULL,
    "item_sku" VARCHAR(40) NOT NULL,
    "item_name" VARCHAR(160) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" "ReturnReason" NOT NULL,
    "status" "RequestStatus" NOT NULL DEFAULT 'OPEN',
    "resolution" "Resolution",
    "refund_amount" DECIMAL(10,2),
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "return_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notes" (
    "id" SERIAL NOT NULL,
    "request_id" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "return_requests_reference_key" ON "return_requests"("reference");

-- CreateIndex
CREATE INDEX "return_requests_status_idx" ON "return_requests"("status");

-- CreateIndex
CREATE INDEX "return_requests_reason_idx" ON "return_requests"("reason");

-- CreateIndex
CREATE INDEX "return_requests_created_at_idx" ON "return_requests"("created_at");

-- CreateIndex
CREATE INDEX "notes_request_id_created_at_idx" ON "notes"("request_id", "created_at");

-- AddForeignKey
ALTER TABLE "notes" ADD CONSTRAINT "notes_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "return_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Rule 3: only one live request per order + item.
-- Rejected/completed requests and removed ones don't count.
CREATE UNIQUE INDEX "return_requests_one_live_per_item"
  ON "return_requests" ("order_number", "item_sku")
  WHERE "status" NOT IN ('REJECTED', 'COMPLETED') AND "deleted_at" IS NULL;

-- Last line of defence for rules the API also checks
ALTER TABLE "return_requests"
  ADD CONSTRAINT "quantity_positive" CHECK ("quantity" > 0),
  ADD CONSTRAINT "refund_amount_positive" CHECK ("refund_amount" IS NULL OR "refund_amount" > 0),
  ADD CONSTRAINT "refund_amount_only_for_refund" CHECK (
    ("resolution" = 'REFUND' AND "refund_amount" IS NOT NULL)
    OR ("resolution" IS DISTINCT FROM 'REFUND' AND "refund_amount" IS NULL)
  ),
  ADD CONSTRAINT "resolution_only_when_approved" CHECK (
    ("status" IN ('APPROVED', 'COMPLETED')) = ("resolution" IS NOT NULL)
  );