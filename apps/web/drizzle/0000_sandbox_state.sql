CREATE TABLE IF NOT EXISTS `sandbox_state` (
  `id` integer PRIMARY KEY NOT NULL,
  `payload` text NOT NULL,
  `updated_at` text NOT NULL,
  CHECK (`id` = 1)
);
