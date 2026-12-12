CREATE TABLE "provider_credentials" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"ciphertext" "bytea" NOT NULL,
	"iv" "bytea" NOT NULL,
	"tag" "bytea" NOT NULL,
	"key_version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"rotated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "provider_route_versions" (
	"route_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_route_versions_route_id_version_pk" PRIMARY KEY("route_id","version")
);
--> statement-breakpoint
CREATE TABLE "provider_routes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"capability" text NOT NULL,
	"base_url" text NOT NULL,
	"model" text NOT NULL,
	"upstream" text,
	"status" text DEFAULT 'disabled' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"credential_id" uuid,
	"limits" jsonb NOT NULL,
	"policy" jsonb NOT NULL,
	"monthly_budget_paise" bigint DEFAULT 0 NOT NULL,
	"spent_month" text,
	"spent_paise" bigint DEFAULT 0 NOT NULL,
	"last_probe_at" timestamp with time zone,
	"last_probe_ok" boolean,
	"last_probe_latency_ms" integer,
	"last_probe_code" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "provider_routes_name_check" CHECK (char_length("name") BETWEEN 1 AND 60),
	CONSTRAINT "provider_routes_kind_check" CHECK ("kind" IN ('openai_compatible', 'openrouter', 'groq', 'gemini', 'sarvam')),
	CONSTRAINT "provider_routes_capability_check" CHECK ("capability" IN ('intent', 'extraction', 'stt_short', 'stt_long', 'tts')),
	CONSTRAINT "provider_routes_status_check" CHECK ("status" IN ('disabled', 'enabled'))
);
--> statement-breakpoint
ALTER TABLE "provider_route_versions" ADD CONSTRAINT "provider_route_versions_route_id_provider_routes_id_fk" FOREIGN KEY ("route_id") REFERENCES "public"."provider_routes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_routes" ADD CONSTRAINT "provider_routes_credential_id_provider_credentials_id_fk" FOREIGN KEY ("credential_id") REFERENCES "public"."provider_credentials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provider_routes" ADD CONSTRAINT "provider_routes_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;