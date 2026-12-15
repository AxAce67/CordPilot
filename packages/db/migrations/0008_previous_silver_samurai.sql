UPDATE module_configs
SET config = jsonb_set(config, '{panels}', (
  SELECT jsonb_agg(
    CASE WHEN panel->>'format' = '3' THEN panel - 'format'
         ELSE panel - 'format' - 'rendered' END
    ORDER BY position
  )
  FROM jsonb_array_elements(config->'panels') WITH ORDINALITY AS panels(panel, position)
))
WHERE module = 'tickets' AND jsonb_array_length(config->'panels') > 0;
--> statement-breakpoint
ALTER TABLE "tickets" DROP COLUMN "classic";
