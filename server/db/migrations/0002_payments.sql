CREATE TABLE "payment_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"provider" text NOT NULL,
	"event_id" text NOT NULL,
	"intent_id" uuid,
	"status" text,
	"payload" jsonb NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_intents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" text NOT NULL,
	"purpose" text NOT NULL,
	"reference_id" text NOT NULL,
	"nis" text,
	"branch_key" text,
	"payer_name" text DEFAULT '' NOT NULL,
	"payer_email" text,
	"payer_phone" text,
	"description" text DEFAULT '' NOT NULL,
	"provider" text NOT NULL,
	"method" text NOT NULL,
	"channel_type" text NOT NULL,
	"provider_ref" text,
	"base_amount" integer NOT NULL,
	"fee_amount" integer DEFAULT 0 NOT NULL,
	"total_amount" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"instructions" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"paid_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_intents_order_id_unique" UNIQUE("order_id"),
	CONSTRAINT "payment_intents_purpose_check" CHECK ("payment_intents"."purpose" in ('registration', 'bill')),
	CONSTRAINT "payment_intents_status_check" CHECK ("payment_intents"."status" in ('pending','review','paid','failed','expired','cancelled')),
	CONSTRAINT "payment_intents_amounts_check" CHECK ("payment_intents"."base_amount" >= 0 and "payment_intents"."fee_amount" >= 0 and "payment_intents"."total_amount" = "payment_intents"."base_amount" + "payment_intents"."fee_amount")
);
--> statement-breakpoint
ALTER TABLE "payment_events" ADD CONSTRAINT "payment_events_intent_id_payment_intents_id_fk" FOREIGN KEY ("intent_id") REFERENCES "public"."payment_intents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_intents" ADD CONSTRAINT "payment_intents_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "payment_events_provider_event_key" ON "payment_events" USING btree ("provider","event_id");--> statement-breakpoint
CREATE INDEX "payment_events_intent_idx" ON "payment_events" USING btree ("intent_id");--> statement-breakpoint
CREATE INDEX "payment_intents_reference_idx" ON "payment_intents" USING btree ("purpose","reference_id");--> statement-breakpoint
CREATE INDEX "payment_intents_provider_ref_idx" ON "payment_intents" USING btree ("provider","provider_ref");--> statement-breakpoint
CREATE INDEX "payment_intents_open_idx" ON "payment_intents" USING btree ("status") WHERE "payment_intents"."status" in ('pending', 'review');--> statement-breakpoint
CREATE INDEX "payment_intents_created_by_idx" ON "payment_intents" USING btree ("created_by");