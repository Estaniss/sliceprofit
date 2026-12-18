-- CreateEnum
CREATE TYPE "record_status" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "printer_technology" AS ENUM ('FDM', 'SLA', 'MSLA');

-- CreateEnum
CREATE TYPE "material_type" AS ENUM ('PLA', 'PLA_PLUS', 'PETG', 'ABS', 'ASA', 'TPU', 'CUSTOM');

-- CreateEnum
CREATE TYPE "weight_unit" AS ENUM ('G', 'KG');

-- CreateEnum
CREATE TYPE "extra_item_category" AS ENUM ('SCREW', 'NUT', 'MAGNET', 'INSERT', 'GLUE', 'PAINT', 'SANDPAPER', 'PACKAGING', 'OTHER');

-- CreateEnum
CREATE TYPE "labor_operation_kind" AS ENUM ('PREPARATION', 'SUPPORT_REMOVAL', 'SANDING', 'PAINTING', 'GLUING', 'ASSEMBLY', 'FINISHING', 'PACKAGING', 'OTHER');

-- CreateEnum
CREATE TYPE "billing_type" AS ENUM ('TIME', 'FIXED');

-- CreateTable
CREATE TABLE "printers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "manufacturer" TEXT,
    "model" TEXT,
    "technology" "printer_technology" NOT NULL DEFAULT 'FDM',
    "purchase_price" DECIMAL(12,2) NOT NULL,
    "lifespan_hours" INTEGER NOT NULL,
    "average_power_watts" DECIMAL(8,2) NOT NULL,
    "maintenance_cost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "maintenance_interval_hours" INTEGER,
    "status" "record_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "printers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "materials" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "manufacturer" TEXT,
    "type" "material_type" NOT NULL,
    "color" TEXT,
    "purchase_price" DECIMAL(12,2) NOT NULL,
    "net_weight" DECIMAL(12,3) NOT NULL,
    "weight_unit" "weight_unit" NOT NULL DEFAULT 'G',
    "density" DECIMAL(6,3),
    "waste_rate_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "status" "record_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "materials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "extra_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" "extra_item_category" NOT NULL,
    "unit_label" TEXT NOT NULL DEFAULT 'un',
    "unit_price" DECIMAL(12,4) NOT NULL,
    "status" "record_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "extra_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "labor_operations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "labor_operation_kind" NOT NULL,
    "billing_type" "billing_type" NOT NULL,
    "default_minutes" DECIMAL(8,2),
    "fixed_price" DECIMAL(12,2),
    "status" "record_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "labor_operations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pricing_profiles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "profit_margin_pct" DECIMAL(5,2) NOT NULL,
    "failure_rate_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "labor_hourly_rate" DECIMAL(12,2) NOT NULL,
    "energy_tariff_kwh" DECIMAL(10,4) NOT NULL,
    "productive_hours_per_month" DECIMAL(7,2) NOT NULL,
    "tax_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "marketplace_fee_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "payment_fee_pct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "fixed_fee_per_transaction" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" "record_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "pricing_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "overhead_expenses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "monthly_amount" DECIMAL(12,2) NOT NULL,
    "status" "record_status" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "overhead_expenses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "printers_organization_id_status_idx" ON "printers"("organization_id", "status");

-- CreateIndex
CREATE INDEX "printers_organization_id_name_idx" ON "printers"("organization_id", "name");

-- CreateIndex
CREATE INDEX "printers_organization_id_created_at_idx" ON "printers"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "materials_organization_id_status_idx" ON "materials"("organization_id", "status");

-- CreateIndex
CREATE INDEX "materials_organization_id_name_idx" ON "materials"("organization_id", "name");

-- CreateIndex
CREATE INDEX "materials_organization_id_created_at_idx" ON "materials"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "extra_items_organization_id_status_idx" ON "extra_items"("organization_id", "status");

-- CreateIndex
CREATE INDEX "extra_items_organization_id_name_idx" ON "extra_items"("organization_id", "name");

-- CreateIndex
CREATE INDEX "extra_items_organization_id_created_at_idx" ON "extra_items"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "labor_operations_organization_id_status_idx" ON "labor_operations"("organization_id", "status");

-- CreateIndex
CREATE INDEX "labor_operations_organization_id_name_idx" ON "labor_operations"("organization_id", "name");

-- CreateIndex
CREATE INDEX "labor_operations_organization_id_created_at_idx" ON "labor_operations"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "pricing_profiles_organization_id_status_idx" ON "pricing_profiles"("organization_id", "status");

-- CreateIndex
CREATE INDEX "pricing_profiles_organization_id_name_idx" ON "pricing_profiles"("organization_id", "name");

-- CreateIndex
CREATE INDEX "pricing_profiles_organization_id_created_at_idx" ON "pricing_profiles"("organization_id", "created_at");

-- CreateIndex
CREATE INDEX "overhead_expenses_organization_id_status_idx" ON "overhead_expenses"("organization_id", "status");

-- CreateIndex
CREATE INDEX "overhead_expenses_organization_id_name_idx" ON "overhead_expenses"("organization_id", "name");

-- CreateIndex
CREATE INDEX "overhead_expenses_organization_id_created_at_idx" ON "overhead_expenses"("organization_id", "created_at");

-- AddForeignKey
ALTER TABLE "printers" ADD CONSTRAINT "printers_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "materials" ADD CONSTRAINT "materials_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extra_items" ADD CONSTRAINT "extra_items_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "labor_operations" ADD CONSTRAINT "labor_operations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pricing_profiles" ADD CONSTRAINT "pricing_profiles_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "overhead_expenses" ADD CONSTRAINT "overhead_expenses_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
