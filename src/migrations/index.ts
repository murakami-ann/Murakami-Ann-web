import * as migration_20261207_103414_initial from './20261207_103414_initial';
import * as migration_20261207_114424_categories_parent_related_links from './20261207_114424_categories_parent_related_links';

export const migrations = [
  {
    up: migration_20261207_103414_initial.up,
    down: migration_20261207_103414_initial.down,
    name: '20261207_103414_initial',
  },
  {
    up: migration_20261207_114424_categories_parent_related_links.up,
    down: migration_20261207_114424_categories_parent_related_links.down,
    name: '20261207_114424_categories_parent_related_links'
  },
];
