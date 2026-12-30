-- ADR 0064: a craft list made of what people in Biliran do.
-- The seed only inserts (ADR 0049), so a database that already has the first 81
-- crafts is brought to the new list here. On a new database every statement
-- finds nothing, and the seed inserts the list. A label an administrator has
-- changed is left alone. Nothing is deleted from "creative_subdomains".

-- 1. The new crafts that take over from an old one. The seed, which runs next,
-- adds the other new ones.
INSERT INTO "creative_subdomains" ("domain_id", "slug", "name", "singular_name", "display_order")
SELECT "domain"."id", "craft"."slug", "craft"."name", "craft"."singular_name", "craft"."display_order"
FROM (VALUES
  ('digital-interactive-media', 'website-developers', 'Website Developers', 'Website Developer', 1),
  ('traditional-cultural-expressions', 'weavers', 'Weavers', 'Weaver', 1),
  ('publishing-print-media', 'editors-proofreaders', 'Editors and Proofreaders', 'Editor or Proofreader', 5)
) AS "craft" ("domain_slug", "slug", "name", "singular_name", "display_order")
JOIN "creative_domains" AS "domain" ON "domain"."slug" = "craft"."domain_slug"
ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint

-- 2. Whoever holds a merged craft moves to the one that took it over.
-- 'website-developer' was added by hand on staging; other databases lack it.
CREATE TEMPORARY TABLE "craft_merges" AS
SELECT "old"."id" AS "old_id", "new"."id" AS "new_id"
FROM (VALUES
  ('augmented-reality-specialists', 'virtual-reality-creators'),
  ('digital-content-producers', 'vloggers'),
  ('website-developer', 'website-developers'),
  ('textile-developers', 'weavers'),
  ('novelists', 'authors'),
  ('cartoonists', 'comic-artists-publishers'),
  ('magazine-editors', 'editors-proofreaders'),
  ('monumental-sculptors', 'sculptors')
) AS "pair" ("old_slug", "new_slug")
JOIN "creative_subdomains" AS "old" ON "old"."slug" = "pair"."old_slug"
JOIN "creative_subdomains" AS "new" ON "new"."slug" = "pair"."new_slug";--> statement-breakpoint
UPDATE "creative_profile_subdomains" AS "held"
SET "subdomain_id" = "merge"."new_id"
FROM "craft_merges" AS "merge"
WHERE "held"."subdomain_id" = "merge"."old_id"
  AND NOT EXISTS (
    SELECT 1 FROM "creative_profile_subdomains" AS "other"
    WHERE "other"."profile_id" = "held"."profile_id" AND "other"."subdomain_id" = "merge"."new_id"
  );--> statement-breakpoint
WITH "dropped" AS (
  DELETE FROM "creative_profile_subdomains" AS "held"
  USING "craft_merges" AS "merge"
  WHERE "held"."subdomain_id" = "merge"."old_id"
  RETURNING "held"."profile_id", "held"."is_primary", "merge"."new_id"
)
UPDATE "creative_profile_subdomains" AS "kept"
SET "is_primary" = true
FROM "dropped"
WHERE "dropped"."is_primary"
  AND "kept"."profile_id" = "dropped"."profile_id"
  AND "kept"."subdomain_id" = "dropped"."new_id";--> statement-breakpoint
UPDATE "organization_subdomains" AS "held"
SET "subdomain_id" = "merge"."new_id"
FROM "craft_merges" AS "merge"
WHERE "held"."subdomain_id" = "merge"."old_id"
  AND NOT EXISTS (
    SELECT 1 FROM "organization_subdomains" AS "other"
    WHERE "other"."organization_id" = "held"."organization_id" AND "other"."subdomain_id" = "merge"."new_id"
  );--> statement-breakpoint
WITH "dropped" AS (
  DELETE FROM "organization_subdomains" AS "held"
  USING "craft_merges" AS "merge"
  WHERE "held"."subdomain_id" = "merge"."old_id"
  RETURNING "held"."organization_id", "held"."is_primary", "merge"."new_id"
)
UPDATE "organization_subdomains" AS "kept"
SET "is_primary" = true
FROM "dropped"
WHERE "dropped"."is_primary"
  AND "kept"."organization_id" = "dropped"."organization_id"
  AND "kept"."subdomain_id" = "dropped"."new_id";--> statement-breakpoint
UPDATE "offers" SET "subdomain_id" = "merge"."new_id" FROM "craft_merges" AS "merge" WHERE "offers"."subdomain_id" = "merge"."old_id";--> statement-breakpoint
UPDATE "offer_revisions" SET "subdomain_id" = "merge"."new_id" FROM "craft_merges" AS "merge" WHERE "offer_revisions"."subdomain_id" = "merge"."old_id";--> statement-breakpoint
UPDATE "postings" SET "subdomain_id" = "merge"."new_id" FROM "craft_merges" AS "merge" WHERE "postings"."subdomain_id" = "merge"."old_id";--> statement-breakpoint
UPDATE "subdomain_aliases" AS "alias"
SET "subdomain_id" = "merge"."new_id"
FROM "craft_merges" AS "merge"
WHERE "alias"."subdomain_id" = "merge"."old_id"
  AND NOT EXISTS (
    SELECT 1 FROM "subdomain_aliases" AS "other"
    WHERE "other"."term" = "alias"."term" AND "other"."subdomain_id" = "merge"."new_id"
  );--> statement-breakpoint
DROP TABLE "craft_merges";--> statement-breakpoint

-- 3. The 29 crafts that left the list, and staging's 'website-developer'.
-- Archived, not deleted: a profile, offer or posting that has one keeps it.
UPDATE "creative_subdomains"
SET "archived_at" = now(), "updated_at" = now()
WHERE "archived_at" IS NULL AND "slug" IN (
  'film-production-companies',
  'broadcasting-stations',
  'animation-studios',
  'digital-streaming-platforms',
  'augmented-reality-specialists',
  'digital-content-producers',
  'gaming-studios',
  'mobile-app-development-firms',
  'digital-content-platforms',
  'research-development-experts',
  'live-performance-artists',
  'cultural-experience-providers',
  'communication-specialists',
  'environmental-planners',
  'textile-developers',
  'novelists',
  'cartoonists',
  'magazine-editors',
  'newspaper-editors-companies',
  'orchestras',
  'theater-companies',
  'art-galleries-studios',
  'photography-studios',
  'crafts-cooperatives',
  'cultural-festivals',
  'traditional-cuisine-restaurants',
  'folk-music-ensembles',
  'provincial-municipal-city-planners',
  'monumental-sculptors',
  'website-developer'
);--> statement-breakpoint

-- 4. Clearer names. The slug stays: it is in links people have shared.
UPDATE "creative_subdomains" AS "craft"
SET "name" = "label"."name", "singular_name" = "label"."singular_name", "updated_at" = now()
FROM (VALUES
  ('music-composers', 'Music Composers', 'Composers and Songwriters', 'Composer or Songwriter'),
  ('podcasts', 'Podcasts', 'Podcasters', 'Podcaster'),
  ('vloggers', 'Vloggers', 'Vloggers and Content Creators', 'Vlogger or Content Creator'),
  ('video-game-designers', 'Video Game Designers', 'Game Designers', 'Game Designer'),
  ('virtual-reality-creators', 'Virtual Reality Creators', 'AR and VR Creators', 'AR and VR Creator'),
  ('urban-landscape-artists', 'Urban Landscape Artists', 'Landscape and Garden Artists', 'Landscape and Garden Artist'),
  ('jewelry-artisans', 'Jewelry Artisans', 'Jewelry Makers', 'Jewelry Maker'),
  ('authors', 'Authors', 'Authors and Writers', 'Author or Writer'),
  ('print-journalists', 'Print Journalists', 'Journalists', 'Journalist'),
  ('comic-artists-publishers', 'Comic Artists and Publishers', 'Comic Artists and Cartoonists', 'Comic Artist or Cartoonist'),
  ('dance-choreographers', 'Dance Choreographers', 'Choreographers', 'Choreographer'),
  ('circus-performers', 'Circus Performers', 'Magicians and Circus Performers', 'Magician or Circus Performer'),
  ('collage-artists', 'Collage Artists', 'Collage and Mixed Media Artists', 'Collage or Mixed Media Artist'),
  ('traditional-craftsmen', 'Traditional Craftsmen and Craftswomen', 'Traditional Craftspeople', 'Traditional Craftsperson'),
  ('event-curators', 'Event Curators', 'Exhibit Curators', 'Exhibit Curator')
) AS "label" ("slug", "old_name", "name", "singular_name")
WHERE "craft"."slug" = "label"."slug" AND "craft"."name" = "label"."old_name";--> statement-breakpoint

-- 5. The order people see them in, everyday work first.
UPDATE "creative_subdomains" AS "craft"
SET "display_order" = "place"."display_order"
FROM (VALUES
  ('filmmakers', 1),
  ('animators', 5),
  ('music-composers', 7),
  ('voiceover-artists', 10),
  ('podcasts', 11),
  ('vloggers', 12),
  ('radio-tv-hosts', 13),
  ('radio-tv-producers', 14),
  ('news-anchors-reporters', 15),
  ('mobile-app-developers', 2),
  ('game-developers', 5),
  ('video-game-designers', 6),
  ('virtual-reality-creators', 8),
  ('graphic-designers', 1),
  ('advertising-creatives', 2),
  ('marketing-professionals', 3),
  ('event-planners-coordinators', 6),
  ('architects', 1),
  ('urban-landscape-artists', 2),
  ('interior-spatial-planners', 3),
  ('product-designers', 4),
  ('fashion-designers', 5),
  ('accessory-makers', 9),
  ('jewelry-artisans', 10),
  ('furniture-makers', 11),
  ('toy-makers', 12),
  ('authors', 1),
  ('print-journalists', 2),
  ('editorial-writers-columnists', 3),
  ('comic-artists-publishers', 4),
  ('musicians', 3),
  ('actors', 5),
  ('dancers-dance-troupes', 7),
  ('dance-choreographers', 8),
  ('theater-directors', 9),
  ('choir-directors-trainers', 10),
  ('spoken-word-poets', 11),
  ('circus-performers', 12),
  ('photographers', 1),
  ('painters', 2),
  ('sculptors', 7),
  ('tattoo-artists', 8),
  ('multimedia-artists', 9),
  ('collage-artists', 10),
  ('folk-musicians', 6),
  ('traditional-craftsmen', 8),
  ('indigenous-craft-artisans', 9),
  ('cultural-event-organizers', 10),
  ('museum-curators', 4),
  ('event-curators', 5),
  ('archeologists', 6),
  ('librarians', 7)
) AS "place" ("slug", "display_order")
WHERE "craft"."slug" = "place"."slug";
