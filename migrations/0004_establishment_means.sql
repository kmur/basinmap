-- Stage 18 part 4: the contributor's answer to "introduced?" (Darwin Core establishmentMeans:
-- native | introduced | uncertain) and where the point fell against the species' known basins
-- in the map they submitted from (new_basin | introduced_only | known_basin | no_basin | not_in_map).
ALTER TABLE observations ADD COLUMN establishment_means TEXT;
ALTER TABLE observations ADD COLUMN range_check TEXT;
