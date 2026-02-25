ALTER TABLE `scan_results`
  ADD COLUMN `share_visibility` ENUM('private', 'unlisted', 'public') NOT NULL DEFAULT 'private';
