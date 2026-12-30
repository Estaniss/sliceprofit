-- CreateEnum
CREATE TYPE "quote_status" AS ENUM ('DRAFT', 'SENT', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "quote_line_scope" AS ENUM ('JOB', 'ATTEMPT', 'UNIT');

-- CreateTable
CREATE TABLE "customers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "notes" TEXT,
    "status" "record_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "customer_id" UUID,
    "status" "quote_status" NOT NULL DEFAULT 'DRAFT',
    "current_version" INTEGER NOT NULL DEFAULT 1,
    "duplicated_from_id" UUID,
    "created_by_id" UUID NOT NULL,
    "sent_at" TIMESTAMPTZ(6),
    "decided_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "quotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "quote_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "engine_version" TEXT NOT NULL,
    "request_snapshot" JSONB NOT NULL,
    "input_snapshot" JSONB NOT NULL,
    "result_snapshot" JSONB NOT NULL,
    "quantity" INTEGER NOT NULL,
    "total_cost" DECIMAL(14,2) NOT NULL,
    "minimum_unit_price" DECIMAL(14,2) NOT NULL,
    "suggested_unit_price" DECIMAL(14,2) NOT NULL,
    "suggested_total_price" DECIMAL(14,2) NOT NULL,
    "final_unit_price" DECIMAL(14,2) NOT NULL,
    "final_total_price" DECIMAL(14,2) NOT NULL,
    "estimated_profit" DECIMAL(14,2) NOT NULL,
    "effective_margin_pct" DECIMAL(7,2) NOT NULL,
    "notes" TEXT,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quote_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "version_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "printer_name" TEXT NOT NULL,
    "profile_name" TEXT NOT NULL,
    "print_time_hours" DECIMAL(10,4) NOT NULL,

    CONSTRAINT "quote_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_materials" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "grams_per_unit" DECIMAL(12,3) NOT NULL,
    "cost_per_gram" DECIMAL(14,6) NOT NULL,
    "waste_factor" DECIMAL(8,4) NOT NULL,
    "waste_included" BOOLEAN NOT NULL DEFAULT false,
    "cost_per_unit" DECIMAL(14,4) NOT NULL,

    CONSTRAINT "quote_materials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_operations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "scope" "quote_line_scope" NOT NULL,
    "billing" "billing_type" NOT NULL,
    "minutes" DECIMAL(10,2),
    "amount" DECIMAL(14,2),

    CONSTRAINT "quote_operations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_extras" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "scope" "quote_line_scope" NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "unit_price" DECIMAL(14,4) NOT NULL,

    CONSTRAINT "quote_extras_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "customers_organization_id_status_idx" ON "customers"("organization_id", "status");

-- CreateIndex
CREATE INDEX "customers_organization_id_name_idx" ON "customers"("organization_id", "name");

-- CreateIndex
CREATE INDEX "customers_organization_id_created_at_idx" ON "customers"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "quotes_organization_id_status_idx" ON "quotes"("organization_id", "status");

-- CreateIndex
CREATE INDEX "quotes_organization_id_created_at_idx" ON "quotes"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "quotes_customer_id_idx" ON "quotes"("customer_id");

-- CreateIndex
CREATE INDEX "quotes_duplicated_from_id_idx" ON "quotes"("duplicated_from_id");

-- CreateIndex
CREATE INDEX "quotes_created_by_id_idx" ON "quotes"("created_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "quotes_organization_id_number_key" ON "quotes"("organization_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "quotes_organization_id_id_key" ON "quotes"("organization_id", "id");

-- CreateIndex
CREATE INDEX "quote_versions_organization_id_quote_id_idx" ON "quote_versions"("organization_id", "quote_id");

-- CreateIndex
CREATE INDEX "quote_versions_created_by_id_idx" ON "quote_versions"("created_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "quote_versions_quote_id_version_number_key" ON "quote_versions"("quote_id", "version_number");

-- CreateIndex
CREATE UNIQUE INDEX "quote_versions_organization_id_id_key" ON "quote_versions"("organization_id", "id");

-- CreateIndex
CREATE INDEX "quote_items_organization_id_version_id_idx" ON "quote_items"("organization_id", "version_id");

-- CreateIndex
CREATE UNIQUE INDEX "quote_items_organization_id_id_key" ON "quote_items"("organization_id", "id");

-- CreateIndex
CREATE INDEX "quote_materials_organization_id_item_id_idx" ON "quote_materials"("organization_id", "item_id");

-- CreateIndex
CREATE INDEX "quote_operations_organization_id_item_id_idx" ON "quote_operations"("organization_id", "item_id");

-- CreateIndex
CREATE INDEX "quote_extras_organization_id_item_id_idx" ON "quote_extras"("organization_id", "item_id");

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_duplicated_from_id_fkey" FOREIGN KEY ("duplicated_from_id") REFERENCES "quotes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_versions" ADD CONSTRAINT "quote_versions_organization_id_quote_id_fkey" FOREIGN KEY ("organization_id", "quote_id") REFERENCES "quotes"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_versions" ADD CONSTRAINT "quote_versions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_items" ADD CONSTRAINT "quote_items_organization_id_version_id_fkey" FOREIGN KEY ("organization_id", "version_id") REFERENCES "quote_versions"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_materials" ADD CONSTRAINT "quote_materials_organization_id_item_id_fkey" FOREIGN KEY ("organization_id", "item_id") REFERENCES "quote_items"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_operations" ADD CONSTRAINT "quote_operations_organization_id_item_id_fkey" FOREIGN KEY ("organization_id", "item_id") REFERENCES "quote_items"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_extras" ADD CONSTRAINT "quote_extras_organization_id_item_id_fkey" FOREIGN KEY ("organization_id", "item_id") REFERENCES "quote_items"("organization_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
