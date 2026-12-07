import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_related_links_links_group" AS ENUM('official', 'simulator', 'making', 'other');
  CREATE TABLE "related_links_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"label_en" varchar,
  	"url" varchar NOT NULL,
  	"note" varchar,
  	"note_en" varchar,
  	"group" "enum_related_links_links_group" DEFAULT 'official' NOT NULL,
  	"show_in_footer" boolean DEFAULT false
  );
  
  CREATE TABLE "related_links" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "categories" ADD COLUMN "name_en" varchar;
  ALTER TABLE "categories" ADD COLUMN "parent_id" integer;
  ALTER TABLE "categories" ADD COLUMN "description_en" varchar;
  ALTER TABLE "related_links_links" ADD CONSTRAINT "related_links_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."related_links"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "related_links_links_order_idx" ON "related_links_links" USING btree ("_order");
  CREATE INDEX "related_links_links_parent_id_idx" ON "related_links_links" USING btree ("_parent_id");
  ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "categories_parent_idx" ON "categories" USING btree ("parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "related_links_links" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "related_links" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "related_links_links" CASCADE;
  DROP TABLE "related_links" CASCADE;
  ALTER TABLE "categories" DROP CONSTRAINT "categories_parent_id_categories_id_fk";
  
  DROP INDEX "categories_parent_idx";
  ALTER TABLE "categories" DROP COLUMN "name_en";
  ALTER TABLE "categories" DROP COLUMN "parent_id";
  ALTER TABLE "categories" DROP COLUMN "description_en";
  DROP TYPE "public"."enum_related_links_links_group";`)
}
