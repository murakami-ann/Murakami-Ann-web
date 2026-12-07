import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "related_links_lists_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"label_en" varchar,
  	"url" varchar NOT NULL,
  	"note" varchar,
  	"note_en" varchar,
  	"show_in_footer" boolean DEFAULT false
  );
  
  CREATE TABLE "related_links_lists" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"title_en" varchar,
  	"description" varchar,
  	"description_en" varchar
  );
  
  -- 既存のリンクを、旧「分類」ごとのリンク一覧へ移す
  INSERT INTO "related_links_lists" ("_order", "_parent_id", "id", "title", "title_en")
  SELECT g.ord, p._parent_id, p._parent_id || '-' || g.value, g.title, g.title_en
  FROM (SELECT DISTINCT "_parent_id", "group" FROM "related_links_links") p
  JOIN (VALUES (1, 'official', '公式情報', 'Official sources'), (2, 'simulator', 'シミュレーター', 'Simulators'),
               (3, 'making', '制作ツール・資料', 'Tools for making'), (4, 'other', 'その他', 'Other')) AS g(ord, value, title, title_en)
    ON g.value = p."group"::text;
  INSERT INTO "related_links_lists_links" ("_order", "_parent_id", "id", "label", "label_en", "url", "note", "note_en", "show_in_footer")
  SELECT "_order", "_parent_id" || '-' || "group"::text, "id", "label", "label_en", "url", "note", "note_en", "show_in_footer"
  FROM "related_links_links";

  DROP TABLE "related_links_links" CASCADE;
  ALTER TABLE "related_links_lists_links" ADD CONSTRAINT "related_links_lists_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."related_links_lists"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "related_links_lists" ADD CONSTRAINT "related_links_lists_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."related_links"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "related_links_lists_links_order_idx" ON "related_links_lists_links" USING btree ("_order");
  CREATE INDEX "related_links_lists_links_parent_id_idx" ON "related_links_lists_links" USING btree ("_parent_id");
  CREATE INDEX "related_links_lists_order_idx" ON "related_links_lists" USING btree ("_order");
  CREATE INDEX "related_links_lists_parent_id_idx" ON "related_links_lists" USING btree ("_parent_id");
  DROP TYPE "public"."enum_related_links_links_group";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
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
  
  DROP TABLE "related_links_lists_links" CASCADE;
  DROP TABLE "related_links_lists" CASCADE;
  ALTER TABLE "related_links_links" ADD CONSTRAINT "related_links_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."related_links"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "related_links_links_order_idx" ON "related_links_links" USING btree ("_order");
  CREATE INDEX "related_links_links_parent_id_idx" ON "related_links_links" USING btree ("_parent_id");`)
}
