// The words of each SearchPicker in the app, in one place. In a form, `all` is the prompt
// ("Choose a building") or the empty choice of an optional field ("No owner"); in a filter it is
// the "All …" choice and `clear` names the × button.
import type { PickerWords } from '../components/list/SearchPicker.vue'

export const FIELD_WORDS = {
  office: { all: 'Choose a site', search: 'Search sites', unknown: 'Unknown site', none: 'No site matches' },
  building: { all: 'Choose a building', search: 'Search buildings', unknown: 'Unknown building', none: 'No building matches' },
  floor: { all: 'Choose a floor', search: 'Search floors', unknown: 'Unknown floor', none: 'No floor matches' },
  roomType: { all: 'Choose a room type', search: 'Search room types', unknown: 'Unknown room type', none: 'No room type matches' },
  owner: { all: 'No owner', search: 'Search people', unknown: 'Unknown owner', none: 'No one matches' },
  head: { all: 'No head', search: 'Search people', unknown: 'Unknown person', none: 'No one matches' },
  director: { all: 'No director', search: 'Search people', unknown: 'Unknown person', none: 'No one matches' },
  province: { all: 'Choose a province/city', search: 'Search provinces/cities', unknown: 'Unknown province/city', none: 'No province/city matches' },
  department: { all: 'Choose a department', search: 'Search departments', unknown: 'Unknown department', none: 'No department matches' },
  title: { all: 'No title', search: 'Search titles', unknown: 'Unknown title', none: 'No title matches' },
  division: { all: 'No division', search: 'Search divisions', unknown: 'Unknown division', none: 'No division matches' },
  position: { all: 'Choose a position', search: 'Search positions', unknown: 'Unknown position', none: 'No position matches' },
} satisfies Record<string, PickerWords>

export const FILTER_WORDS = {
  office: { all: 'All sites', search: 'Search sites', unknown: 'Unknown site', none: 'No site matches', clear: 'Show all sites' },
  building: { all: 'All buildings', search: 'Search buildings', unknown: 'Unknown building', none: 'No building matches', clear: 'Show all buildings' },
  floor: { all: 'All floors', search: 'Search floors', unknown: 'Unknown floor', none: 'No floor matches', clear: 'Show all floors' },
  roomType: { all: 'All types', search: 'Search room types', unknown: 'Unknown room type', none: 'No room type matches', clear: 'Show all types' },
  owner: { all: 'Any owner', search: 'Search people', unknown: 'Unknown owner', none: 'No one matches', clear: 'Show any owner' },
  province: { all: 'All provinces/cities', search: 'Search provinces/cities', unknown: 'Unknown province/city', none: 'No province/city matches', clear: 'Show all provinces/cities' },
  department: { all: 'All departments', search: 'Search departments', unknown: 'Unknown department', none: 'No department matches', clear: 'Show all departments' },
  bookable: { all: 'Bookable or not', search: 'Search', unknown: 'Unknown', none: 'Nothing matches', clear: 'Show bookable or not' },
  private: { all: 'Private or public', search: 'Search', unknown: 'Unknown', none: 'Nothing matches', clear: 'Show private or public' },
  freeAt: { all: 'Any time', search: 'Search times', unknown: 'Unknown time', none: 'No time matches', clear: 'Show any time' },
  roomKind: { all: 'Shared and private', search: 'Search', unknown: 'Unknown', none: 'Nothing matches', clear: 'Show shared and private' },
  division: { all: 'All divisions', search: 'Search divisions', unknown: 'Unknown division', none: 'No division matches', clear: 'Show all divisions' },
  position: { all: 'All positions', search: 'Search positions', unknown: 'Unknown position', none: 'No position matches', clear: 'Show all positions' },
  bookingStatus: { all: 'Any status', search: 'Search statuses', unknown: 'Unknown status', none: 'No status matches', clear: 'Show any status' },
  room: { all: 'All rooms', search: 'Search rooms', unknown: 'Unknown room', none: 'No room matches', clear: 'Show all rooms' },
  role: { all: 'All roles', search: 'Search roles', unknown: 'Unknown role', none: 'No role matches', clear: 'Show all roles' },
} satisfies Record<string, PickerWords>
