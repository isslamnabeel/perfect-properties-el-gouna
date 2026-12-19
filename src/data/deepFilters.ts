import type { DeepSectionKey } from '../core/types';

/** Deep Filter: 5 El Gouna sections. Labels are i18n keys `df_<option>` and `dfs_<section>`. */
export const DEEP_FILTERS: { section: DeepSectionKey; options: string[] }[] = [
  { section: 'type', options: ['villa', 'apartment', 'chalet', 'townhouse', 'penthouse'] },
  { section: 'water', options: ['seaview', 'lagoonview', 'beachfront', 'lagoonaccess', 'poolview'] },
  { section: 'amenities', options: ['privatepool', 'heatedpool', 'garden', 'bbq', 'wifi', 'parking'] },
  { section: 'policies', options: ['freecancel', 'petfriendly', 'longstay', 'selfcheckin'] },
  { section: 'perks', options: ['kiteaccess', 'golfaccess', 'beachclub', 'airportpickup', 'kidfriendly'] },
];
