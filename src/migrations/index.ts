import * as migration_20261207_103414_initial from './20261207_103414_initial';
import * as migration_20261207_114424_categories_parent_related_links from './20261207_114424_categories_parent_related_links';
import * as migration_20261207_120346_related_link_lists from './20261207_120346_related_link_lists';
import * as migration_20261207_125937_announcements_member_discord from './20261207_125937_announcements_member_discord';
import * as migration_20261208_052913_media_storage_fields from './20261208_052913_media_storage_fields';
import * as migration_20261208_095656_mcp_api_keys from './20261208_095656_mcp_api_keys';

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
    name: '20261207_125937_announcements_member_discord',
  },
  {
    up: migration_20261208_052913_media_storage_fields.up,
    down: migration_20261208_052913_media_storage_fields.down,
    name: '20261208_052913_media_storage_fields',
  },
  {
    up: migration_20261208_095656_mcp_api_keys.up,
    down: migration_20261208_095656_mcp_api_keys.down,
    name: '20261208_095656_mcp_api_keys'
  },
];
