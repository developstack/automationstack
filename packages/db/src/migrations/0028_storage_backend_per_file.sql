ALTER TYPE "public"."storage_backend" ADD VALUE 'oss';--> statement-breakpoint
ALTER TABLE "case_attachments" ADD COLUMN "storage_backend" "storage_backend";--> statement-breakpoint
ALTER TABLE "storage_settings" ADD COLUMN "oss_access_key_id" text;--> statement-breakpoint
ALTER TABLE "storage_settings" ADD COLUMN "oss_access_key_secret_cipher" text;--> statement-breakpoint
ALTER TABLE "storage_settings" ADD COLUMN "oss_bucket" text;--> statement-breakpoint
ALTER TABLE "storage_settings" ADD COLUMN "oss_public_base_url" text;--> statement-breakpoint
ALTER TABLE "storage_settings" ADD COLUMN "oss_region" text;--> statement-breakpoint
ALTER TABLE "test_run_attachments" ADD COLUMN "storage_backend" "storage_backend";--> statement-breakpoint
-- 已有的附件没有记录所在的存储，storage_backend 保持为空。读取这些文件时，先查本地目录，本地没有时查 R2（ADR 0012）。
