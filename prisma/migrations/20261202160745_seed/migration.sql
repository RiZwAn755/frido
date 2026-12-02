-- AlterTable
ALTER TABLE "return_requests" ALTER COLUMN "reference" SET DEFAULT ('RD-' || lpad(nextval('return_reference_seq')::text, 5, '0'));
