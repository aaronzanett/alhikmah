CREATE TABLE "records" (
	"collection" text NOT NULL,
	"id" text NOT NULL,
	"data" jsonb NOT NULL,
	"branch_key" text,
	"nis" text,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	CONSTRAINT "records_collection_id_pk" PRIMARY KEY("collection","id")
);
--> statement-breakpoint
ALTER TABLE "records" ADD CONSTRAINT "records_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "records_collection_position_idx" ON "records" USING btree ("collection","position");--> statement-breakpoint
CREATE INDEX "records_collection_branch_idx" ON "records" USING btree ("collection","branch_key");--> statement-breakpoint
CREATE INDEX "records_collection_nis_idx" ON "records" USING btree ("collection","nis");--> statement-breakpoint
CREATE INDEX "records_updated_by_idx" ON "records" USING btree ("updated_by");