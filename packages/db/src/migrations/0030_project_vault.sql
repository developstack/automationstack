CREATE TYPE "public"."vault_entry_type" AS ENUM('plain', 'masked');--> statement-breakpoint
CREATE TABLE "vault_entries" (
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"description" text,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"project_id" uuid NOT NULL,
	"type" "vault_entry_type" NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"value" text,
	"value_cipher" text,
	CONSTRAINT "vault_entries_value_matches_type" CHECK (("vault_entries"."type" = 'plain') = ("vault_entries"."value" is not null) and ("vault_entries"."type" = 'masked') = ("vault_entries"."value_cipher" is not null))
);
--> statement-breakpoint
ALTER TABLE "vault_entries" ADD CONSTRAINT "vault_entries_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vault_entries" ADD CONSTRAINT "vault_entries_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "vault_entries_project_id_name_uq" ON "vault_entries" USING btree ("project_id","name");