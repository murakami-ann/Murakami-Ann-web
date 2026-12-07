import * as migration_20261207_103414_initial from './20261207_103414_initial';
import * as migration_20261207_114424_categories_parent_related_links from './20261207_114424_categories_parent_related_links';
import * as migration_20261207_120346_related_link_lists from './20261207_120346_related_link_lists';
import * as migration_20261207_125937_announcements_member_discord from './20261207_125937_announcements_member_discord';

export const migrations = [
  {
    up: migration_20261207_103414_initial.up,
    down: migration_20261207_103414_initial.down,
    name: '20261207_103414_initial',
  },
  {
    up: migration_20261207_114424_categories_parent_related_links.up,
    down: migration_20261207_114424_categories_parent_related_links.down,
    name: '20261207_114424_categories_parent_related_links',
  },
  {
    up: migration_20261207_120346_related_link_lists.up,
    down: migration_20261207_120346_related_link_lists.down,
    name: '20261207_120346_related_link_lists',
  },
  {
    up: migration_20261207_125937_announcements_member_discord.up,
    down: migration_20261207_125937_announcements_member_discord.down,
    name: '20261207_125937_announcements_member_discord'
  },
];
