import { DEMO_EMAIL } from '@/config';
import type { ClientDetail, ClientIndexEntry, DeliveryEvent, Task } from './types';

/** Made-up fixtures for demo mode (the SHIPBOTS-DEMO sign-in code, used by App
 *  Review and for store screenshots) and FORCE_MOCK. Every company, person and
 *  address here is fictional. Keys match the web ClientInfo names so they render
 *  with the field registry. Dates are relative to today so the demo stays fresh. */

function isoDay(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const ME = DEMO_EMAIL;
const JORDAN = 'jordan@shipbots-demo.com';
const SAM = 'sam@shipbots-demo.com';

export const MOCK_CLIENTS: ClientDetail[] = [
  {
    id: '1', name: 'Bluebird Botanicals', legalEntity: 'Bluebird Goods LLC', clientStatus: 'Active',
    quickbooksName: 'Bluebird Botanicals', shipHeroName: 'Bluebird', productCategory: 'Beauty',
    contactName: 'Maya Torres', contactEmail: 'maya@bluebird.example', contactPhone: '+1 310 555 0142',
    warehouseLocation: 'Gardena', subWarehouse: 'Gardena-A', supportAgentEmail: ME, portalDropdown: 'ShipHero Portal',
    paymentOnFile: 'Yes', initialInventoryMethod: 'Parcel', initialInventoryQty: '150 boxes',
    additionalNotes: 'Skincare — DTC, small light SKUs.',
  },
  {
    id: '2', name: 'Cedar & Pine Outfitters', legalEntity: 'Cedar Pine Co.', clientStatus: 'Active',
    contactName: 'Ethan Brooks', contactEmail: 'ethan@cedarpine.example', contactPhone: '+1 408 555 0199',
    warehouseLocation: 'Gardena', subWarehouse: 'Gardena-C', supportAgentEmail: ME, portalDropdown: 'AppDot',
    paymentOnFile: 'Yes', initialInventoryMethod: 'LTL Freight', initialInventoryQty: '1,200 units',
    additionalNotes: 'Outdoor gear, some bulky items on pallets.',
  },
  {
    id: '3', name: 'Golden Hour Candles', legalEntity: 'Golden Hour Home Inc', clientStatus: 'Active',
    contactName: 'Priya Shah', contactEmail: 'priya@goldenhour.example', contactPhone: '+1 305 555 0110',
    warehouseLocation: 'Dallas', subWarehouse: 'Dallas-B', supportAgentEmail: JORDAN, portalDropdown: 'ShipHero Portal',
    paymentOnFile: 'Yes', initialInventoryMethod: 'Parcel', initialInventoryQty: '300',
  },
  {
    id: '4', name: 'Kindred Coffee Co.', legalEntity: 'Kindred Roasters LLC', clientStatus: 'Active',
    contactName: 'Leo Martin', contactEmail: 'leo@kindred.example', contactPhone: '+1 512 555 0173',
    warehouseLocation: 'Dallas', subWarehouse: 'Dallas-A', supportAgentEmail: ME, portalDropdown: 'ShipHero Portal',
    paymentOnFile: 'Yes', initialInventoryMethod: 'FTL', initialInventoryQty: '5,000',
    additionalNotes: 'Food-grade, lot codes required.',
  },
  {
    id: '5', name: 'Lumen Audio', legalEntity: 'Lumen Labs Inc', clientStatus: 'Active',
    contactName: 'Grace Kim', contactEmail: 'grace@lumenaudio.example', contactPhone: '+1 206 555 0188',
    warehouseLocation: 'Gardena', subWarehouse: 'Gardena-B', supportAgentEmail: SAM, portalDropdown: 'AppDot',
    paymentOnFile: 'No', initialInventoryMethod: 'Parcel', initialInventoryQty: '800 units',
  },
  {
    id: '6', name: 'Northwind Pet Supply', legalEntity: 'Northwind Pets LLC', clientStatus: 'Active',
    contactName: 'Sofia Reyes', contactEmail: 'sofia@northwind.example', contactPhone: '+1 702 555 0121',
    warehouseLocation: 'Gardena', subWarehouse: 'Gardena-A', supportAgentEmail: JORDAN, portalDropdown: 'ShipHero Portal',
    paymentOnFile: 'Yes', initialInventoryMethod: 'LTL Freight', initialInventoryQty: '24 pallets',
  },
  {
    id: '7', name: 'Paper Lantern Stationery', legalEntity: 'Paper Lantern Studio', clientStatus: 'Active',
    contactName: 'Hana Ito', contactEmail: 'hana@paperlantern.example',
    warehouseLocation: 'Dallas', subWarehouse: '', supportAgentEmail: ME, portalDropdown: 'ShipHero Portal',
    paymentOnFile: 'No', additionalNotes: 'Awaiting first inventory delivery.',
  },
  {
    id: '8', name: 'Summit Supplements', legalEntity: 'Summit Nutrition Inc', clientStatus: 'Active',
    contactName: 'Marcus Lee', contactEmail: 'marcus@summit.example', contactPhone: '+1 303 555 0164',
    warehouseLocation: 'Gardena', subWarehouse: 'Gardena-C', supportAgentEmail: SAM, portalDropdown: 'AppDot',
    paymentOnFile: 'Yes', initialInventoryMethod: 'Parcel', initialInventoryQty: '2,000 units',
  },
];

export const MOCK_INDEX: ClientIndexEntry[] = MOCK_CLIENTS.map(c => ({
  id: c.id,
  name: c.name,
  legalEntity: c.legalEntity ?? '',
  contactName: c.contactName ?? '',
  contactEmail: c.contactEmail ?? '',
  contactPhone: c.contactPhone ?? '',
  warehouse: c.warehouseLocation ?? '',
  subWarehouse: c.subWarehouse ?? '',
  agentEmail: c.supportAgentEmail ?? '',
  portal: c.portalDropdown ?? '',
  groupId: '',
}));

export const MOCK_TASKS: Task[] = [
  { id: 't1', name: 'Confirm sub-warehouse assignment', status: 'Not Started', dueDate: isoDay(-1), clientName: 'Paper Lantern Stationery', notes: 'Dallas — suggest A or B.' },
  { id: 't2', name: 'Retrieve payment info', status: 'Working on it', dueDate: isoDay(0), clientName: 'Cedar & Pine Outfitters', notes: 'Send ACH form.' },
  { id: 't3', name: 'Send onboarding summary', status: 'Not Started', dueDate: isoDay(1), clientName: 'Kindred Coffee Co.', notes: '' },
  { id: 't4', name: 'Schedule kickoff call', status: 'Not Started', dueDate: isoDay(3), clientName: 'Bluebird Botanicals', notes: '' },
  { id: 't5', name: 'Review packaging requirements', status: 'Working on it', dueDate: isoDay(5), clientName: 'Kindred Coffee Co.', notes: 'Lot codes + best-by dates.' },
  { id: 't6', name: 'Book onboarding call', status: 'Done', dueDate: isoDay(-6), clientName: 'Bluebird Botanicals', notes: '' },
];

export const MOCK_DELIVERIES: DeliveryEvent[] = [
  { id: 'd1', clientId: '7', name: 'Paper Lantern Stationery', date: isoDay(-2), delivered: false, method: 'Parcel', qty: '40 boxes', warehouse: 'Dallas', agentEmail: ME },
  { id: 'd2', clientId: '2', name: 'Cedar & Pine Outfitters', date: isoDay(2), delivered: false, method: 'LTL Freight', qty: '6 pallets', warehouse: 'Gardena', subWarehouse: 'Gardena-C', agentEmail: ME },
  { id: 'd3', clientId: '4', name: 'Kindred Coffee Co.', date: isoDay(6), delivered: false, method: 'FTL', qty: '5,000 bags', warehouse: 'Dallas', subWarehouse: 'Dallas-A', agentEmail: ME },
  { id: 'd4', clientId: '6', name: 'Northwind Pet Supply', date: isoDay(11), delivered: false, method: 'LTL Freight', qty: '24 pallets', warehouse: 'Gardena', subWarehouse: 'Gardena-A', agentEmail: JORDAN },
];

export const MOCK_RECENTLY_DELIVERED: DeliveryEvent[] = [
  { id: 'r1', clientId: '1', name: 'Bluebird Botanicals', date: isoDay(-4), delivered: true, method: 'Parcel', qty: '150 boxes', warehouse: 'Gardena', subWarehouse: 'Gardena-A', agentEmail: ME },
  { id: 'r2', clientId: '3', name: 'Golden Hour Candles', date: isoDay(-9), delivered: true, method: 'Parcel', qty: '300 units', warehouse: 'Dallas', subWarehouse: 'Dallas-B', agentEmail: JORDAN },
];
