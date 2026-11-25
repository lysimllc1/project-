// Fictional companies, brokers, drivers and freight attributes. All names, phones (555) and emails are fictional.

export const EQUIP = {
  'Dry Van': { maxWt: 45000, base: 2.15, short: 'V' },
  'Reefer': { maxWt: 43500, base: 2.55, short: 'R' },
  'Flatbed': { maxWt: 48000, base: 2.7, short: 'F' },
  'Step Deck': { maxWt: 46000, base: 2.85, short: 'SD' },
  'Power Only': { maxWt: 45000, base: 1.9, short: 'PO' },
};
export const EQ_LIST = Object.keys(EQUIP);
export const COMMODITY = {
  'Dry Van': ['Paper products', 'Packaged foods', 'Retail goods', 'Auto parts', 'Beverages', 'Furniture', 'Appliances', 'Plastic resin', 'Electronics', 'Holiday merchandise'],
  'Reefer': ['Fresh produce', 'Frozen meals', 'Dairy', 'Meat (frozen)', 'Pharmaceuticals', 'Ice cream', 'Floral'],
  'Flatbed': ['Steel coils', 'Lumber', 'Pipe', 'Building materials', 'Rebar', 'Roofing shingles'],
  'Step Deck': ['Construction machinery', 'Generators', 'Farm equipment', 'Transformers', 'HVAC units'],
  'Power Only': ['Preloaded trailer (retail)', 'Preloaded trailer (empties)', 'Drop trailer – consumer goods'],
};
export const REQS = {
  any: ['Drop & hook', 'Live load', 'Driver assist unload', 'Lumper at receiver (broker reimburses)', 'TWIC card required', 'Appointment required', 'FCFS (first come, first served)', 'Seal must remain intact', 'Load bars required', 'No touch freight'],
  'Reefer': ['Continuous 34°F', 'Pre-cool to -10°F', 'Pulp temp check at pickup'],
  'Flatbed': ['Tarps required (6 ft)', '8 straps + edge protectors', 'Chains & binders'],
  'Step Deck': ['Chains & binders', 'Oversize permit (wide load)'],
  'Power Only': ['Trailer provided by shipper', 'Drop at receiver yard'],
};
export const TEAM_REQ = 'Team drivers only';
export const HAZMAT_REQ = 'Hazmat endorsement (Class 3)';

// Brokers: style drives negotiation; budget = typical room above the posted rate.
// credit 0-100 (simulated), days = standard pay terms, quick = quick-pay fee %.
export const BROKERS = [
  { name: 'Summit Freight Partners', contact: 'Dana Whitfield', phone: '(312) 555-0142', style: 'fair', budget: .09, credit: 94, days: 30, quick: 2, reliability: .95, speed: 'fast' },
  { name: 'Prairie Lane Logistics', contact: 'Marcus Hale', phone: '(612) 555-0177', style: 'flexible', budget: .12, credit: 88, days: 30, quick: 3, reliability: .9, speed: 'normal' },
  { name: 'BlueLine Brokerage', contact: 'Priya Nair', phone: '(214) 555-0119', style: 'tough', budget: .05, credit: 91, days: 21, quick: 2, reliability: .93, speed: 'fast' },
  { name: 'Northstar Freight Desk', contact: 'Tom Okafor', phone: '(414) 555-0163', style: 'fair', budget: .08, credit: 79, days: 30, quick: 3, reliability: .85, speed: 'slow' },
  { name: 'Ironwood Freight', contact: 'Lena Brandt', phone: '(317) 555-0108', style: 'rushed', budget: .11, credit: 85, days: 15, quick: 2, reliability: .9, speed: 'fast' },
  { name: 'Redline Cargo Brokers', contact: 'Jake Moreno', phone: '(901) 555-0134', style: 'tough', budget: .04, credit: 66, days: 45, quick: 5, reliability: .75, speed: 'slow' },
  { name: 'Keystone Load Partners', contact: 'Carla Pierce', phone: '(816) 555-0121', style: 'fair', budget: .07, credit: 72, days: 30, quick: 4, reliability: .8, speed: 'normal' },
  { name: 'Harborview Logistics', contact: 'Sam Rivera', phone: '(404) 555-0156', style: 'shady', budget: .15, credit: 48, days: 60, quick: 6, reliability: .55, speed: 'fast' },
  { name: 'Cardinal Freight Group', contact: 'Nora Quinn', phone: '(614) 555-0190', style: 'flexible', budget: .1, credit: 97, days: 30, quick: 1.5, reliability: .97, speed: 'normal' },
  { name: 'Lakeshore Transport Brokerage', contact: 'Eli Foster', phone: '(216) 555-0125', style: 'fair', budget: .08, credit: 83, days: 30, quick: 3, reliability: .88, speed: 'normal' },
  { name: 'Redwood Coast Logistics', contact: 'Amy Tran', phone: '(503) 555-0148', style: 'rushed', budget: .13, credit: 90, days: 20, quick: 2, reliability: .92, speed: 'fast' },
  { name: 'Gulf Breeze Brokers', contact: 'Ray Duval', phone: '(713) 555-0172', style: 'tough', budget: .05, credit: 61, days: 45, quick: 5, reliability: .7, speed: 'slow' },
  { name: 'Mesa Verde Freight', contact: 'Isabel Ortega', phone: '(505) 555-0183', style: 'flexible', budget: .11, credit: 86, days: 30, quick: 3, reliability: .9, speed: 'normal' },
  { name: 'Patriot Load Exchange', contact: 'Greg Holloway', phone: '(717) 555-0114', style: 'fair', budget: .07, credit: 77, days: 30, quick: 3, reliability: .83, speed: 'normal' },
  { name: 'QuickHaul Connect', contact: 'Tyler Banks', phone: '(702) 555-0199', style: 'shady', budget: .18, credit: 39, days: 60, quick: 7, reliability: .45, speed: 'fast' },
  { name: 'Magnolia Freight Solutions', contact: 'Hannah Boyd', phone: '(601) 555-0137', style: 'fair', budget: .09, credit: 89, days: 30, quick: 2.5, reliability: .9, speed: 'slow' },
];
export const brokerEmail = b => b.contact.split(' ')[0][0].toLowerCase() + b.contact.split(' ')[1].toLowerCase() + '@' + b.name.toLowerCase().replace(/[^a-z]/g, '').slice(0, 14) + '.example';

// Employers. Each has a manager persona and weekly targets scale.
export const COMPANIES = [
  { id: 'gpf', name: 'Great Plains Freightways', city: 'Chicago', mgr: { name: 'Linda Park', title: 'Operations Manager', style: 'direct', strict: 1.0, warmth: 0.6 }, blurb: 'Mid-size Midwest carrier. Fair but expects results.' },
  { id: 'lsc', name: 'Lakeside Carriers', city: 'Indianapolis', mgr: { name: 'Frank Dolan', title: 'Fleet Manager', style: 'demanding', strict: 1.3, warmth: 0.3 }, blurb: 'Fast-paced fleet with demanding targets.' },
  { id: 'bwt', name: 'Bluewater Transport', city: 'Atlanta', mgr: { name: 'Sofia Reyes', title: 'Dispatch Manager', style: 'supportive', strict: 0.8, warmth: 0.85 }, blurb: 'Supportive company that invests in new dispatchers.' },
  { id: 'rmh', name: 'Rocky Mountain Haulers', city: 'Denver', mgr: { name: 'Curtis Wade', title: 'Director of Operations', style: 'analytical', strict: 1.15, warmth: 0.5 }, blurb: 'Data-driven western carrier.' },
];

// Driver roster templates. Personalities: friendly quiet aggressive experienced inexperienced impatient demanding loyal lazy professional unpredictable
export const DRIVER_POOL = [
  { name: 'Mike Kowalski', age: 47, exp: 19, pers: ['friendly', 'professional'], home: 'Chicago', pay: .62, patience: 70, reliability: 90, stressTol: 75, family: 'Married, two teenagers. Likes to be home Sunday.', prefs: ['MW', 'SE'], eq: 'Dry Van', hazmat: true },
  { name: 'Darnell Brooks', age: 38, exp: 11, pers: ['experienced', 'demanding'], home: 'Indianapolis', pay: .66, patience: 45, reliability: 85, stressTol: 70, family: 'Single dad, needs every other weekend home.', prefs: ['MW', 'NE'], eq: 'Reefer', hazmat: false },
  { name: 'Rosa Delgado', age: 52, exp: 24, pers: ['professional', 'loyal'], home: 'Dallas', pay: .64, patience: 80, reliability: 95, stressTol: 85, family: 'Grandmother of three; prefers southern lanes.', prefs: ['SC', 'SE'], eq: 'Flatbed', hazmat: true },
  { name: 'Kyle Jensen', age: 24, exp: 1, pers: ['inexperienced', 'friendly'], home: 'Des Moines', pay: .52, patience: 65, reliability: 70, stressTol: 45, family: 'Engaged; nervous about city deliveries.', prefs: ['MW'], eq: 'Dry Van', hazmat: false },
  { name: 'Victor Petrov', age: 44, exp: 16, pers: ['quiet', 'professional'], home: 'Cleveland', pay: .63, patience: 75, reliability: 92, stressTol: 80, family: 'Married; rarely asks for anything.', prefs: ['NE', 'MW'], eq: 'Step Deck', hazmat: true },
  { name: 'Tasha Greene', age: 33, exp: 7, pers: ['impatient', 'aggressive'], home: 'Atlanta', pay: .6, patience: 30, reliability: 78, stressTol: 50, family: 'Caring for her mother.', prefs: ['SE'], eq: 'Dry Van', hazmat: false },
  { name: 'Bill Harmon', age: 61, exp: 35, pers: ['experienced', 'loyal'], home: 'Kansas City', pay: .65, patience: 85, reliability: 88, stressTol: 90, family: 'Widower; planning retirement in two years.', prefs: ['MW', 'MTN'], eq: 'Reefer', hazmat: true },
  { name: 'Andre Silva', age: 29, exp: 4, pers: ['unpredictable', 'friendly'], home: 'Phoenix', pay: .56, patience: 55, reliability: 62, stressTol: 55, family: 'Young family; money matters most.', prefs: ['MTN', 'W'], eq: 'Dry Van', hazmat: false },
  { name: 'Gary Lutz', age: 50, exp: 20, pers: ['lazy', 'experienced'], home: 'Milwaukee', pay: .6, patience: 60, reliability: 60, stressTol: 70, family: 'Hates early starts.', prefs: ['MW'], eq: 'Dry Van', hazmat: false },
  { name: 'Mei Chen', age: 36, exp: 9, pers: ['professional', 'quiet'], home: 'Seattle', pay: .64, patience: 70, reliability: 93, stressTol: 75, family: 'Partner also drives; coordinates home time.', prefs: ['W', 'MTN'], eq: 'Reefer', hazmat: true },
  { name: 'Ray Castillo', age: 41, exp: 13, pers: ['demanding', 'aggressive'], home: 'Houston', pay: .67, patience: 35, reliability: 80, stressTol: 60, family: 'Will walk if pay is low.', prefs: ['SC'], eq: 'Flatbed', hazmat: true },
  { name: 'Jenna Walsh', age: 27, exp: 3, pers: ['friendly', 'inexperienced'], home: 'Nashville', pay: .55, patience: 70, reliability: 75, stressTol: 60, family: 'Studying for a CDL instructor job.', prefs: ['SE', 'MW'], eq: 'Dry Van', hazmat: false },
  { name: 'Omar Haddad', age: 45, exp: 18, pers: ['loyal', 'professional'], home: 'Detroit', pay: .64, patience: 80, reliability: 91, stressTol: 80, family: 'Married, four kids; home every weekend if possible.', prefs: ['MW', 'NE'], eq: 'Power Only', hazmat: false },
  { name: 'Luke Barrett', age: 34, exp: 8, pers: ['quiet', 'unpredictable'], home: 'Memphis', pay: .58, patience: 50, reliability: 68, stressTol: 50, family: 'Recently divorced.', prefs: ['SE', 'SC'], eq: 'Dry Van', hazmat: false },
];

// Monthly freight seasonality multipliers by equipment (0 = Jan).
export const SEASON = {
  'Dry Van': [0.94, 0.93, 0.98, 1.0, 1.02, 1.04, 1.0, 1.0, 1.03, 1.05, 1.08, 1.12],
  'Reefer': [0.95, 0.96, 1.02, 1.06, 1.1, 1.12, 1.08, 1.05, 1.03, 1.02, 1.08, 1.1],
  'Flatbed': [0.9, 0.95, 1.06, 1.12, 1.15, 1.12, 1.05, 1.02, 1.0, 0.98, 0.92, 0.88],
  'Step Deck': [0.9, 0.95, 1.06, 1.12, 1.15, 1.12, 1.05, 1.02, 1.0, 0.98, 0.92, 0.88],
  'Power Only': [0.96, 0.95, 0.98, 1.0, 1.0, 1.02, 1.0, 1.0, 1.02, 1.04, 1.06, 1.1],
};
// Regional outbound strength (higher = more freight / better rates leaving that region).
export const REGION_OUT = { MW: 1.03, SE: 1.02, SC: 1.04, NE: 0.95, W: 1.08, MTN: 0.92 };
export const REGION_IN = { MW: 1.0, SE: 1.0, SC: 0.98, NE: 1.04, W: 0.96, MTN: 1.06 };

export const POSITIONS = [
  { id: 'trainee', name: 'Trainee', xp: 0, salary: 700, trucks: 1 },
  { id: 'junior', name: 'Junior Dispatcher', xp: 400, salary: 900, trucks: 2 },
  { id: 'dispatcher', name: 'Dispatcher', xp: 1200, salary: 1150, trucks: 3 },
  { id: 'senior', name: 'Senior Dispatcher', xp: 2600, salary: 1400, trucks: 5 },
  { id: 'dmgr', name: 'Dispatch Manager', xp: 4500, salary: 1750, trucks: 7 },
  { id: 'ops', name: 'Operations Manager', xp: 7000, salary: 2200, trucks: 9 },
  { id: 'owner', name: 'Company Owner', xp: 10000, salary: 0, trucks: 12 },
];

export const MODES = {
  academy: { trucks: 1, hints: true, terminate: false, retry: true, evMul: 0.45, tierBoost: 0, market: 'simple', strictAppt: false, unsolicited: true },
  junior: { trucks: 1, hints: true, terminate: false, retry: false, evMul: 0.8, tierBoost: 0, market: 'simple', strictAppt: false, unsolicited: true },
  professional: { trucks: 3, hints: false, terminate: true, retry: false, evMul: 1.0, tierBoost: 1, market: 'real', strictAppt: true, unsolicited: false },
  hardcore: { trucks: 5, hints: false, terminate: true, retry: false, evMul: 2.0, tierBoost: 2, market: 'hard', strictAppt: true, unsolicited: false },
  sandbox: { trucks: 2, hints: true, terminate: false, retry: true, evMul: 1.0, tierBoost: 0, market: 'real', strictAppt: false, unsolicited: true },
  exam: { trucks: 2, hints: false, terminate: false, retry: false, evMul: 1.4, tierBoost: 1, market: 'real', strictAppt: true, unsolicited: false, examHours: 48 },
};
