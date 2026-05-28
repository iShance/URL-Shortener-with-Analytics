export { SCHEMA_SQL } from './schema';
export {
  createPool,
  getLink,
  insertLink,
  updateLink,
  deleteLink,
  listLinks,
  insertClick,
  getClickAnalytics,
  getClicksByDate,
  getClicksByCountry,
  getClicksByDevice,
  getClicksByBrowser,
  getClicksByReferrer,
  getTotalClicks,
} from './queries';

export type { LinkRow, ClickRow } from './queries';
