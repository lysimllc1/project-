// Offline geography for the lower 48 states. Boundaries and highways are SIMPLIFIED approximations
// drawn for training purposes (not survey-accurate). Routing uses an interstate graph built from
// the highway chains below; road miles are estimated as great-circle distance x 1.07 per segment.

// name: [lat, lon, state, tz]  tz: E C M P, A = Arizona (no DST)
export const CITIES = {
  'Seattle': [47.61, -122.33, 'WA', 'P'], 'Ellensburg': [46.99, -120.55, 'WA', 'P'], 'Spokane': [47.66, -117.43, 'WA', 'P'],
  'Portland': [45.52, -122.68, 'OR', 'P'], 'Pendleton': [45.67, -118.79, 'OR', 'P'], 'Eugene': [44.05, -123.09, 'OR', 'P'], 'Medford': [42.33, -122.87, 'OR', 'P'],
  'Redding': [40.59, -122.39, 'CA', 'P'], 'Sacramento': [38.58, -121.49, 'CA', 'P'], 'Oakland': [37.8, -122.27, 'CA', 'P'], 'Stockton': [37.96, -121.29, 'CA', 'P'],
  'Fresno': [36.74, -119.79, 'CA', 'P'], 'Bakersfield': [35.37, -119.02, 'CA', 'P'], 'Los Angeles': [34.05, -118.24, 'CA', 'P'], 'Riverside': [33.95, -117.4, 'CA', 'P'],
  'San Diego': [32.72, -117.16, 'CA', 'P'], 'Barstow': [34.9, -117.02, 'CA', 'P'], 'Palm Springs': [33.83, -116.55, 'CA', 'P'], 'Blythe': [33.61, -114.6, 'CA', 'P'],
  'Reno': [39.53, -119.81, 'NV', 'P'], 'Winnemucca': [40.97, -117.74, 'NV', 'P'], 'Elko': [40.83, -115.76, 'NV', 'P'], 'Las Vegas': [36.17, -115.14, 'NV', 'P'],
  'Boise': [43.62, -116.2, 'ID', 'M'], 'Twin Falls': [42.56, -114.46, 'ID', 'M'], 'Pocatello': [42.87, -112.45, 'ID', 'M'], 'Idaho Falls': [43.49, -112.03, 'ID', 'M'],
  'Missoula': [46.87, -114.0, 'MT', 'M'], 'Butte': [46.0, -112.53, 'MT', 'M'], 'Bozeman': [45.68, -111.04, 'MT', 'M'], 'Great Falls': [47.5, -111.3, 'MT', 'M'], 'Billings': [45.78, -108.5, 'MT', 'M'],
  'Sheridan': [44.8, -106.96, 'WY', 'M'], 'Gillette': [44.29, -105.5, 'WY', 'M'], 'Casper': [42.85, -106.3, 'WY', 'M'], 'Cheyenne': [41.14, -104.82, 'WY', 'M'], 'Rock Springs': [41.59, -109.2, 'WY', 'M'],
  'Salt Lake City': [40.76, -111.89, 'UT', 'M'], 'Ogden': [41.22, -111.97, 'UT', 'M'], 'Cedar City': [37.68, -113.06, 'UT', 'M'], 'Cove Fort': [38.6, -112.59, 'UT', 'M'],
  'Denver': [39.74, -104.99, 'CO', 'M'], 'Colorado Springs': [38.83, -104.82, 'CO', 'M'], 'Pueblo': [38.25, -104.6, 'CO', 'M'], 'Grand Junction': [39.06, -108.55, 'CO', 'M'],
  'Phoenix': [33.45, -112.07, 'AZ', 'A'], 'Casa Grande': [32.88, -111.76, 'AZ', 'A'], 'Tucson': [32.22, -110.97, 'AZ', 'A'], 'Flagstaff': [35.2, -111.65, 'AZ', 'A'], 'Kingman': [35.19, -114.05, 'AZ', 'A'], 'Yuma': [32.69, -114.63, 'AZ', 'A'],
  'Albuquerque': [35.08, -106.65, 'NM', 'M'], 'Las Cruces': [32.31, -106.78, 'NM', 'M'],
  'El Paso': [31.76, -106.49, 'TX', 'M'], 'Van Horn': [31.04, -104.83, 'TX', 'C'], 'Pecos': [31.42, -103.49, 'TX', 'C'], 'Fort Stockton': [30.89, -102.88, 'TX', 'C'], 'Midland': [32.0, -102.08, 'TX', 'C'],
  'Abilene': [32.45, -99.73, 'TX', 'C'], 'Amarillo': [35.22, -101.83, 'TX', 'C'], 'Wichita Falls': [33.91, -98.49, 'TX', 'C'], 'Dallas': [32.78, -96.8, 'TX', 'C'], 'Houston': [29.76, -95.37, 'TX', 'C'],
  'San Antonio': [29.42, -98.49, 'TX', 'C'], 'Austin': [30.27, -97.74, 'TX', 'C'], 'Laredo': [27.51, -99.51, 'TX', 'C'], 'Texarkana': [33.43, -94.05, 'TX', 'C'],
  'Oklahoma City': [35.47, -97.52, 'OK', 'C'], 'Tulsa': [36.15, -95.99, 'OK', 'C'], 'Wichita': [37.69, -97.34, 'KS', 'C'], 'Hays': [38.88, -99.33, 'KS', 'C'], 'Salina': [38.84, -97.61, 'KS', 'C'], 'Topeka': [39.05, -95.68, 'KS', 'C'],
  'Kansas City': [39.1, -94.58, 'MO', 'C'], 'Columbia': [38.95, -92.33, 'MO', 'C'], 'St. Louis': [38.63, -90.2, 'MO', 'C'], 'Springfield MO': [37.21, -93.29, 'MO', 'C'], 'Joplin': [37.08, -94.51, 'MO', 'C'], 'Sikeston': [36.88, -89.59, 'MO', 'C'],
  'Omaha': [41.26, -95.93, 'NE', 'C'], 'Lincoln': [40.81, -96.7, 'NE', 'C'], 'North Platte': [41.12, -100.77, 'NE', 'C'],
  'Des Moines': [41.59, -93.62, 'IA', 'C'], 'Davenport': [41.52, -90.58, 'IA', 'C'], 'Sioux City': [42.5, -96.4, 'IA', 'C'],
  'Sioux Falls': [43.55, -96.73, 'SD', 'C'], 'Rapid City': [44.08, -103.23, 'SD', 'M'], 'Fargo': [46.88, -96.79, 'ND', 'C'], 'Bismarck': [46.81, -100.78, 'ND', 'C'],
  'Minneapolis': [44.98, -93.27, 'MN', 'C'], 'Duluth': [46.79, -92.1, 'MN', 'C'], 'Albert Lea': [43.65, -93.37, 'MN', 'C'],
  'Madison': [43.07, -89.4, 'WI', 'C'], 'Milwaukee': [43.04, -87.91, 'WI', 'C'], 'Green Bay': [44.51, -88.02, 'WI', 'C'], 'Eau Claire': [44.81, -91.5, 'WI', 'C'], 'La Crosse': [43.8, -91.24, 'WI', 'C'],
  'Chicago': [41.88, -87.63, 'IL', 'C'], 'Joliet': [41.53, -88.08, 'IL', 'C'], 'Rockford': [42.27, -89.09, 'IL', 'C'], 'Springfield IL': [39.78, -89.65, 'IL', 'C'], 'Champaign': [40.12, -88.24, 'IL', 'C'], 'Effingham': [39.12, -88.54, 'IL', 'C'], 'Mount Vernon': [38.32, -88.9, 'IL', 'C'],
  'Gary': [41.6, -87.35, 'IN', 'C'], 'South Bend': [41.68, -86.25, 'IN', 'E'], 'Fort Wayne': [41.08, -85.14, 'IN', 'E'], 'Indianapolis': [39.77, -86.16, 'IN', 'E'], 'Terre Haute': [39.47, -87.41, 'IN', 'E'],
  'Detroit': [42.33, -83.05, 'MI', 'E'], 'Lansing': [42.73, -84.56, 'MI', 'E'], 'Grand Rapids': [42.96, -85.67, 'MI', 'E'], 'Kalamazoo': [42.29, -85.59, 'MI', 'E'],
  'Toledo': [41.65, -83.54, 'OH', 'E'], 'Cleveland': [41.5, -81.69, 'OH', 'E'], 'Youngstown': [41.1, -80.65, 'OH', 'E'], 'Columbus': [39.96, -83.0, 'OH', 'E'], 'Dayton': [39.76, -84.19, 'OH', 'E'], 'Cincinnati': [39.1, -84.51, 'OH', 'E'],
  'Louisville': [38.25, -85.76, 'KY', 'E'], 'Lexington': [38.04, -84.5, 'KY', 'E'], 'Paducah': [37.08, -88.6, 'KY', 'C'],
  'Nashville': [36.16, -86.78, 'TN', 'C'], 'Memphis': [35.15, -90.05, 'TN', 'C'], 'Knoxville': [35.96, -83.92, 'TN', 'E'], 'Chattanooga': [35.05, -85.31, 'TN', 'E'], 'Bristol': [36.6, -82.19, 'TN', 'E'],
  'Little Rock': [34.75, -92.29, 'AR', 'C'], 'Fort Smith': [35.39, -94.4, 'AR', 'C'],
  'Shreveport': [32.52, -93.75, 'LA', 'C'], 'Baton Rouge': [30.45, -91.15, 'LA', 'C'], 'New Orleans': [29.95, -90.07, 'LA', 'C'], 'Lake Charles': [30.23, -93.22, 'LA', 'C'],
  'Jackson': [32.3, -90.18, 'MS', 'C'], 'Meridian': [32.36, -88.7, 'MS', 'C'],
  'Mobile': [30.69, -88.04, 'AL', 'C'], 'Montgomery': [32.37, -86.3, 'AL', 'C'], 'Birmingham': [33.52, -86.8, 'AL', 'C'],
  'Atlanta': [33.75, -84.39, 'GA', 'E'], 'Macon': [32.84, -83.63, 'GA', 'E'], 'Savannah': [32.08, -81.09, 'GA', 'E'], 'Augusta': [33.47, -81.97, 'GA', 'E'], 'Valdosta': [30.83, -83.28, 'GA', 'E'],
  'Pensacola': [30.42, -87.22, 'FL', 'C'], 'Tallahassee': [30.44, -84.28, 'FL', 'E'], 'Lake City': [30.19, -82.64, 'FL', 'E'], 'Jacksonville': [30.33, -81.66, 'FL', 'E'], 'Daytona Beach': [29.21, -81.02, 'FL', 'E'],
  'Ocala': [29.19, -82.14, 'FL', 'E'], 'Orlando': [28.54, -81.38, 'FL', 'E'], 'Tampa': [27.95, -82.46, 'FL', 'E'], 'Naples': [26.14, -81.79, 'FL', 'E'], 'West Palm Beach': [26.71, -80.05, 'FL', 'E'], 'Miami': [25.76, -80.19, 'FL', 'E'],
  'Charlotte': [35.23, -80.84, 'NC', 'E'], 'Greensboro': [36.07, -79.79, 'NC', 'E'], 'Raleigh': [35.78, -78.64, 'NC', 'E'], 'Fayetteville': [35.05, -78.88, 'NC', 'E'], 'Wilmington': [34.23, -77.94, 'NC', 'E'], 'Asheville': [35.6, -82.55, 'NC', 'E'],
  'Columbia SC': [34.0, -81.03, 'SC', 'E'], 'Florence': [34.2, -79.76, 'SC', 'E'], 'Greenville': [34.85, -82.4, 'SC', 'E'],
  'Richmond': [37.54, -77.44, 'VA', 'E'], 'Norfolk': [36.85, -76.29, 'VA', 'E'], 'Roanoke': [37.27, -79.94, 'VA', 'E'], 'Charleston WV': [38.35, -81.63, 'WV', 'E'], 'Wheeling': [40.06, -80.72, 'WV', 'E'],
  'Washington': [38.9, -77.04, 'DC', 'E'], 'Baltimore': [39.29, -76.61, 'MD', 'E'], 'Hagerstown': [39.64, -77.72, 'MD', 'E'],
  'Pittsburgh': [40.44, -80.0, 'PA', 'E'], 'Washington PA': [40.17, -80.25, 'PA', 'E'], 'Breezewood': [40.0, -78.24, 'PA', 'E'], 'Harrisburg': [40.27, -76.88, 'PA', 'E'], 'Philadelphia': [39.95, -75.17, 'PA', 'E'],
  'Allentown': [40.6, -75.47, 'PA', 'E'], 'Scranton': [41.41, -75.66, 'PA', 'E'], 'Clearfield': [41.03, -78.44, 'PA', 'E'], 'Hazleton': [40.96, -75.97, 'PA', 'E'], 'Erie': [42.13, -80.09, 'PA', 'E'],
  'Newark': [40.74, -74.17, 'NJ', 'E'], 'Albany': [42.65, -73.75, 'NY', 'E'], 'Syracuse': [43.05, -76.15, 'NY', 'E'], 'Buffalo': [42.89, -78.88, 'NY', 'E'],
  'New Haven': [41.31, -72.92, 'CT', 'E'], 'Hartford': [41.76, -72.67, 'CT', 'E'], 'Providence': [41.82, -71.41, 'RI', 'E'], 'Boston': [42.36, -71.06, 'MA', 'E'],
  'Portland ME': [43.66, -70.26, 'ME', 'E'], 'Bangor': [44.8, -68.77, 'ME', 'E'],
};

// Interstate chains (approximate). toll: $ per mile for a 5-axle truck on that chain (fictional estimates).
export const HIGHWAYS = [
  ['I-5', ['San Diego', 'Los Angeles', 'Stockton', 'Sacramento', 'Redding', 'Medford', 'Eugene', 'Portland', 'Seattle']],
  ['CA-99', ['Los Angeles', 'Bakersfield', 'Fresno', 'Stockton']], ['I-580', ['Oakland', 'Stockton']],
  ['I-8', ['San Diego', 'Yuma', 'Casa Grande']],
  ['I-10', ['Los Angeles', 'Riverside', 'Palm Springs', 'Blythe', 'Phoenix', 'Casa Grande', 'Tucson', 'Las Cruces', 'El Paso', 'Van Horn', 'Fort Stockton', 'San Antonio', 'Houston', 'Lake Charles', 'Baton Rouge', 'New Orleans', 'Mobile', 'Pensacola', 'Tallahassee', 'Lake City', 'Jacksonville']],
  ['I-15', ['San Diego', 'Riverside', 'Barstow', 'Las Vegas', 'Cedar City', 'Cove Fort', 'Salt Lake City', 'Ogden', 'Pocatello', 'Idaho Falls', 'Butte', 'Great Falls']],
  ['I-17', ['Phoenix', 'Flagstaff']],
  ['I-40', ['Barstow', 'Kingman', 'Flagstaff', 'Albuquerque', 'Amarillo', 'Oklahoma City', 'Fort Smith', 'Little Rock', 'Memphis', 'Nashville', 'Knoxville', 'Asheville', 'Greensboro', 'Raleigh', 'Wilmington']],
  ['I-25', ['Las Cruces', 'Albuquerque', 'Pueblo', 'Colorado Springs', 'Denver', 'Cheyenne', 'Casper', 'Sheridan']],
  ['I-80', ['Oakland', 'Sacramento', 'Reno', 'Winnemucca', 'Elko', 'Salt Lake City', 'Rock Springs', 'Cheyenne', 'North Platte', 'Lincoln', 'Omaha', 'Des Moines', 'Davenport', 'Joliet', 'Gary']],
  ['I-80/90 Toll', ['Gary', 'South Bend', 'Toledo', 'Cleveland', 'Youngstown'], 0.21],
  ['I-80', ['Youngstown', 'Clearfield', 'Hazleton', 'Newark']],
  ['I-84', ['Portland', 'Pendleton', 'Boise', 'Twin Falls', 'Ogden']], ['I-82', ['Ellensburg', 'Pendleton']],
  ['I-84', ['Scranton', 'Hartford', 'Boston']],
  ['I-90', ['Seattle', 'Ellensburg', 'Spokane', 'Missoula', 'Butte', 'Bozeman', 'Billings', 'Sheridan', 'Gillette', 'Rapid City', 'Sioux Falls', 'Albert Lea', 'La Crosse', 'Madison', 'Rockford', 'Chicago']],
  ['I-90', ['Cleveland', 'Erie', 'Buffalo']], ['I-90 Thruway', ['Buffalo', 'Syracuse', 'Albany', 'Boston'], 0.17],
  ['I-94', ['Billings', 'Bismarck', 'Fargo', 'Minneapolis', 'Eau Claire', 'Madison', 'Milwaukee', 'Chicago', 'Gary', 'Kalamazoo', 'Detroit']],
  ['I-29', ['Kansas City', 'Omaha', 'Sioux City', 'Sioux Falls', 'Fargo']],
  ['I-35', ['Laredo', 'San Antonio', 'Austin', 'Dallas', 'Oklahoma City', 'Wichita']], ['I-35 KS Tpk', ['Wichita', 'Kansas City'], 0.09],
  ['I-35', ['Kansas City', 'Des Moines', 'Albert Lea', 'Minneapolis', 'Duluth']],
  ['I-44', ['St. Louis', 'Springfield MO', 'Joplin']], ['I-44 OK Tpk', ['Joplin', 'Tulsa', 'Oklahoma City'], 0.12], ['I-44', ['Oklahoma City', 'Wichita Falls']],
  ['US-287', ['Dallas', 'Wichita Falls', 'Amarillo']], ['I-45', ['Dallas', 'Houston']], ['I-30', ['Dallas', 'Texarkana', 'Little Rock']],
  ['I-20', ['Van Horn', 'Pecos', 'Midland', 'Abilene', 'Dallas', 'Shreveport', 'Jackson', 'Meridian', 'Birmingham', 'Atlanta', 'Augusta', 'Columbia SC', 'Florence']],
  ['I-70', ['Cove Fort', 'Grand Junction', 'Denver', 'Hays', 'Salina', 'Topeka', 'Kansas City', 'Columbia', 'St. Louis', 'Effingham', 'Terre Haute', 'Indianapolis', 'Dayton', 'Columbus', 'Wheeling', 'Washington PA', 'Breezewood', 'Hagerstown', 'Baltimore']],
  ['I-76 PA Tpk', ['Youngstown', 'Pittsburgh', 'Breezewood', 'Harrisburg', 'Philadelphia'], 0.29], ['I-79', ['Washington PA', 'Pittsburgh', 'Erie']],
  ['I-78', ['Harrisburg', 'Allentown', 'Newark']], ['I-83', ['Harrisburg', 'Baltimore']],
  ['I-55', ['Chicago', 'Joliet', 'Springfield IL', 'St. Louis', 'Sikeston', 'Memphis', 'Jackson', 'New Orleans']],
  ['I-57', ['Chicago', 'Champaign', 'Effingham', 'Mount Vernon', 'Sikeston']],
  ['I-64', ['St. Louis', 'Mount Vernon', 'Louisville', 'Lexington', 'Charleston WV', 'Richmond', 'Norfolk']],
  ['I-24', ['Mount Vernon', 'Paducah', 'Nashville', 'Chattanooga']],
  ['I-65', ['Gary', 'Indianapolis', 'Louisville', 'Nashville', 'Birmingham', 'Montgomery', 'Mobile']],
  ['I-75', ['Detroit', 'Toledo', 'Dayton', 'Cincinnati', 'Lexington', 'Knoxville', 'Chattanooga', 'Atlanta', 'Macon', 'Valdosta', 'Lake City', 'Ocala', 'Tampa', 'Naples', 'Miami']],
  ['I-71', ['Louisville', 'Cincinnati', 'Columbus', 'Cleveland']], ['I-77', ['Cleveland', 'Charleston WV', 'Charlotte', 'Columbia SC']],
  ['I-81', ['Knoxville', 'Bristol', 'Roanoke', 'Hagerstown', 'Harrisburg', 'Scranton', 'Syracuse']],
  ['I-85', ['Montgomery', 'Atlanta', 'Greenville', 'Charlotte', 'Greensboro', 'Richmond']], ['I-26', ['Asheville', 'Greenville']],
  ['I-59', ['Chattanooga', 'Birmingham', 'Meridian', 'New Orleans']], ['I-16', ['Macon', 'Savannah']], ['I-4', ['Tampa', 'Orlando', 'Daytona Beach']],
  ['FL Tpk', ['Miami', 'West Palm Beach', 'Orlando'], 0.11],
  ['I-95', ['Miami', 'West Palm Beach', 'Daytona Beach', 'Jacksonville', 'Savannah', 'Florence', 'Fayetteville', 'Richmond', 'Washington', 'Baltimore']],
  ['I-95 NE Tpk', ['Baltimore', 'Philadelphia', 'Newark'], 0.32], ['I-95', ['Newark', 'New Haven', 'Providence', 'Boston', 'Portland ME', 'Bangor']],
  ['I-87', ['Newark', 'Albany']], ['I-91', ['New Haven', 'Hartford']],
  ['I-69', ['Indianapolis', 'Fort Wayne', 'Lansing']], ['I-96', ['Grand Rapids', 'Lansing', 'Detroit']], ['US-131', ['Grand Rapids', 'Kalamazoo']], ['I-43', ['Milwaukee', 'Green Bay']],
  ['I-80/94', ['Chicago', 'Gary']], ['I-55', ['Chicago', 'Joliet']], ['I-69', ['Fort Wayne', 'South Bend']],
];

export const REGION_OF = st => ({
  ME: 'NE', NH: 'NE', VT: 'NE', MA: 'NE', RI: 'NE', CT: 'NE', NY: 'NE', NJ: 'NE', PA: 'NE',
  DE: 'SE', MD: 'SE', DC: 'SE', VA: 'SE', WV: 'SE', NC: 'SE', SC: 'SE', GA: 'SE', FL: 'SE', KY: 'SE', TN: 'SE', AL: 'SE', MS: 'SE',
  OH: 'MW', MI: 'MW', IN: 'MW', IL: 'MW', WI: 'MW', MN: 'MW', IA: 'MW', MO: 'MW', ND: 'MW', SD: 'MW', NE: 'MW', KS: 'MW',
  TX: 'SC', OK: 'SC', AR: 'SC', LA: 'SC', MT: 'MTN', ID: 'MTN', WY: 'MTN', CO: 'MTN', UT: 'MTN', NV: 'MTN', AZ: 'MTN', NM: 'MTN', WA: 'W', OR: 'W', CA: 'W',
}[st] || 'MW');
export const REGIONS = { NE: 'Northeast', SE: 'Southeast', MW: 'Midwest', SC: 'South Central', MTN: 'Mountain', W: 'West Coast' };

// Freight hubs (load origins/destinations) with relative freight volume.
export const HUBS = {
  'Chicago': 10, 'Los Angeles': 10, 'Dallas': 9, 'Atlanta': 9, 'Houston': 8, 'Newark': 7, 'Indianapolis': 6, 'Memphis': 6, 'Columbus': 6, 'Kansas City': 5,
  'St. Louis': 5, 'Nashville': 5, 'Charlotte': 5, 'Phoenix': 5, 'Denver': 4, 'Minneapolis': 4, 'Detroit': 5, 'Cincinnati': 4, 'Louisville': 4, 'Jacksonville': 4,
  'Laredo': 5, 'Philadelphia': 5, 'Harrisburg': 4, 'Allentown': 4, 'Baltimore': 3, 'Miami': 3, 'Orlando': 3, 'Tampa': 3, 'Savannah': 4, 'Seattle': 4, 'Portland': 3,
  'Oakland': 4, 'Stockton': 3, 'Fresno': 3, 'Sacramento': 3, 'Salt Lake City': 4, 'Las Vegas': 2, 'Albuquerque': 2, 'El Paso': 3, 'San Antonio': 3, 'Austin': 2,
  'Oklahoma City': 3, 'Tulsa': 2, 'Omaha': 3, 'Des Moines': 3, 'Milwaukee': 3, 'Madison': 2, 'Grand Rapids': 3, 'Toledo': 2, 'Cleveland': 3, 'Pittsburgh': 3,
  'Buffalo': 2, 'Syracuse': 2, 'Albany': 2, 'Boston': 3, 'Hartford': 2, 'Richmond': 3, 'Raleigh': 3, 'Greensboro': 3, 'Columbia SC': 2, 'Greenville': 3,
  'Birmingham': 3, 'Montgomery': 2, 'Mobile': 2, 'New Orleans': 3, 'Baton Rouge': 2, 'Little Rock': 3, 'Shreveport': 2, 'Jackson': 2, 'Knoxville': 2, 'Chattanooga': 3,
  'Lexington': 2, 'Fort Wayne': 2, 'Wichita': 2, 'Springfield MO': 2, 'Joplin': 2, 'Boise': 2, 'Spokane': 2, 'Fargo': 2, 'Sioux Falls': 2, 'Green Bay': 2,
  'Bakersfield': 2, 'Riverside': 4, 'San Diego': 2, 'Tucson': 2, 'Amarillo': 2, 'Lansing': 1, 'Davenport': 2, 'Lincoln': 1, 'Norfolk': 3, 'Macon': 2, 'Valdosta': 1,
};

// Simplified lower-48 outline (lat, lon), clockwise from Cape Flattery; passes through the Great Lakes along the border.
export const OUTLINE = [[48.38,-124.72],[47.9,-124.6],[46.9,-124.1],[46.25,-124.0],[45.5,-123.95],[44.6,-124.05],[43.4,-124.3],[42.0,-124.2],[41.0,-124.1],[40.4,-124.4],[39.0,-123.7],[38.0,-123.0],[37.8,-122.5],[37.2,-122.4],[36.6,-121.9],[35.6,-121.2],[34.6,-120.6],[34.4,-119.6],[34.0,-118.5],[33.7,-118.2],[33.2,-117.4],[32.53,-117.12],[32.72,-114.72],[32.49,-114.81],[31.33,-111.07],[31.33,-108.21],[31.78,-108.21],[31.78,-106.53],[30.6,-104.9],[29.6,-104.5],[29.0,-103.3],[29.8,-102.4],[29.36,-100.9],[28.7,-100.5],[27.5,-99.5],[26.4,-99.0],[26.05,-98.0],[25.95,-97.15],[26.5,-97.3],[27.8,-97.1],[28.4,-96.4],[29.1,-95.1],[29.6,-94.0],[29.75,-93.4],[29.55,-92.3],[29.3,-91.2],[29.0,-90.2],[29.0,-89.2],[30.0,-89.6],[30.4,-89.0],[30.3,-88.0],[30.25,-87.6],[30.4,-86.5],[30.0,-85.4],[29.7,-84.9],[30.1,-84.0],[29.2,-83.1],[28.0,-82.8],[27.0,-82.3],[26.0,-81.7],[25.2,-81.1],[25.3,-80.4],[25.8,-80.15],[26.7,-80.04],[27.8,-80.4],[28.5,-80.6],[29.9,-81.3],[30.7,-81.45],[31.4,-81.3],[32.1,-80.9],[32.8,-79.9],[33.8,-78.5],[34.6,-76.6],[35.2,-75.5],[36.0,-75.7],[36.9,-76.0],[37.5,-75.6],[38.4,-75.05],[38.8,-75.1],[39.4,-74.4],[40.1,-74.0],[40.5,-74.0],[40.75,-73.9],[41.0,-72.3],[41.3,-72.0],[41.4,-71.4],[41.6,-70.6],[41.6,-69.95],[42.05,-70.2],[42.4,-70.9],[42.85,-70.8],[43.6,-70.2],[44.3,-69.0],[44.4,-68.0],[44.8,-67.0],[45.2,-67.2],[47.1,-67.8],[47.35,-68.3],[46.4,-70.0],[45.3,-70.8],[45.0,-71.5],[45.0,-74.7],[44.1,-76.3],[43.6,-77.5],[43.25,-79.05],[42.5,-80.0],[41.8,-82.6],[42.05,-83.1],[42.3,-83.0],[42.6,-82.5],[43.0,-82.4],[44.5,-82.3],[45.6,-82.4],[45.9,-83.4],[46.1,-83.9],[46.5,-84.4],[46.9,-84.9],[47.5,-86.0],[48.2,-88.4],[48.0,-89.6],[48.1,-90.0],[48.6,-93.0],[48.7,-94.6],[49.0,-95.15],[49.0,-123.0],[48.4,-123.2]];

export const LAKES = [
  [[46.6,-92.1],[47.1,-91.4],[47.9,-89.9],[48.5,-88.5],[48.8,-87.2],[48.6,-86.0],[47.6,-84.9],[46.5,-84.6],[46.5,-85.5],[46.75,-86.6],[46.45,-87.4],[46.9,-88.2],[46.8,-89.5],[46.6,-90.4]],
  [[45.8,-84.8],[45.9,-85.5],[45.95,-86.5],[45.5,-87.0],[44.6,-87.5],[43.5,-87.8],[42.5,-87.8],[41.7,-87.5],[41.65,-87.0],[42.1,-86.5],[43.2,-86.3],[44.0,-86.5],[44.8,-86.0],[45.2,-85.4],[45.75,-84.75]],
  [[45.9,-83.5],[45.5,-81.7],[45.0,-81.3],[44.5,-81.7],[43.6,-81.7],[43.0,-82.4],[43.6,-83.6],[44.0,-83.3],[44.6,-83.3],[45.4,-83.4],[45.8,-84.4]],
  [[42.9,-78.9],[42.15,-80.1],[41.9,-80.8],[41.5,-81.7],[41.4,-82.7],[41.7,-83.45],[42.0,-83.2],[42.6,-81.5],[42.8,-80.3]],
  [[43.3,-79.05],[43.2,-78.0],[43.3,-77.0],[43.5,-76.2],[44.1,-76.3],[44.0,-77.0],[43.9,-78.5],[43.6,-79.4]],
];

// Interior state borders as polylines (each drawn once). Simplified.
export const BORDERS = [
  [[46.25,-124.0],[46.2,-123.2],[45.6,-122.4],[45.7,-121.2],[45.9,-119.3],[46.0,-118.98],[46.0,-116.92]],
  [[46.0,-116.92],[46.4,-117.04],[49.0,-117.04]], [[46.0,-116.92],[45.5,-116.6],[44.8,-117.2],[44.3,-117.0],[43.6,-117.03],[42.0,-117.03]],
  [[42.0,-124.2],[42.0,-111.05]], [[42.0,-120.0],[39.0,-120.0],[35.0,-114.63]], [[35.0,-114.63],[34.3,-114.15],[33.6,-114.5],[32.72,-114.72]],
  [[35.0,-114.63],[36.0,-114.74],[36.1,-114.05],[37.0,-114.05],[42.0,-114.05]],
  [[49.0,-116.05],[47.98,-116.05],[47.0,-115.2],[46.4,-114.4],[45.6,-114.6],[45.45,-113.8],[44.5,-112.4],[44.47,-111.05]],
  [[45.0,-111.05],[41.0,-111.05],[41.0,-102.05],[37.0,-102.05]], [[45.0,-111.05],[45.0,-104.05]], [[41.0,-104.05],[49.0,-104.05]],
  [[41.0,-109.05],[31.33,-109.05]], [[37.0,-114.05],[37.0,-94.62]], [[37.0,-103.0],[32.0,-103.05],[32.0,-106.62],[31.78,-106.53]],
  [[36.5,-103.0],[36.5,-100.0],[34.56,-100.0],[34.2,-99.2],[33.85,-97.5],[33.7,-96.6],[33.9,-95.5],[33.64,-94.48],[33.55,-94.04],[31.99,-94.04],[31.0,-93.55],[30.0,-93.7],[29.7,-93.85]],
  [[39.1,-94.6],[37.0,-94.62],[36.5,-94.62],[35.4,-94.43],[33.64,-94.48]], [[33.02,-94.04],[33.02,-91.15]],
  [[46.7,-92.1],[46.0,-92.3],[45.4,-92.75],[44.75,-92.8],[44.4,-92.0],[43.5,-91.22],[42.5,-90.64],[41.45,-90.6],[40.6,-91.1],[40.4,-91.4],[39.7,-91.35],[38.9,-90.2],[37.3,-89.5],[37.0,-89.17],[36.5,-89.5],[35.15,-90.07],[34.0,-91.0],[33.0,-91.15],[32.3,-90.9],[31.0,-91.6],[31.0,-89.73],[30.18,-89.6]],
  [[36.5,-94.62],[36.5,-90.15],[36.0,-90.37],[36.0,-89.7]], [[40.58,-95.77],[40.6,-91.73],[40.4,-91.4]],
  [[39.1,-94.6],[39.6,-95.1],[40.0,-95.3],[40.58,-95.77],[41.25,-95.92],[42.0,-96.2],[42.5,-96.45],[43.5,-96.45],[45.3,-96.45],[45.9,-96.56],[47.0,-96.8],[48.0,-97.1],[49.0,-97.2]],
  [[43.5,-96.45],[43.5,-91.22]], [[40.0,-102.05],[40.0,-95.3]], [[43.0,-104.05],[43.0,-98.5],[42.75,-97.5],[42.5,-96.45]], [[45.94,-104.05],[45.94,-96.56]],
  [[45.1,-87.6],[45.8,-88.1],[46.0,-89.0],[46.57,-90.42]], [[42.5,-90.64],[42.5,-87.8]],
  [[41.76,-87.53],[39.35,-87.53],[38.7,-87.5],[37.9,-88.03],[37.78,-88.05]],
  [[37.0,-89.17],[37.1,-88.5],[37.6,-88.1],[37.78,-88.05],[37.9,-87.6],[37.95,-86.5],[38.27,-85.76],[38.75,-84.9],[39.1,-84.82],[39.1,-84.51],[38.75,-83.5],[38.42,-82.6],[38.9,-82.15],[39.3,-81.6],[39.7,-80.85],[40.1,-80.7],[40.64,-80.52]],
  [[38.42,-82.6],[37.6,-82.3],[37.25,-81.97],[36.6,-83.68],[36.63,-86.0],[36.5,-88.05],[36.5,-89.5]],
  [[36.6,-83.68],[36.6,-81.65],[36.0,-82.4],[35.5,-83.5],[35.0,-84.32],[35.0,-90.1]], [[36.6,-81.65],[36.55,-75.87]],
  [[35.0,-84.32],[35.0,-83.1],[35.2,-82.3],[35.15,-81.05],[34.8,-79.7],[33.85,-78.55]], [[35.0,-83.1],[34.4,-82.8],[33.5,-82.0],[32.6,-81.4],[32.05,-80.85]],
  [[35.0,-85.6],[32.85,-85.18],[32.3,-84.95],[31.0,-85.0],[30.7,-84.86],[30.6,-82.0],[30.72,-81.45]], [[31.0,-85.0],[31.0,-87.6],[30.3,-87.45]],
  [[35.0,-88.2],[34.0,-88.2],[32.0,-88.45],[31.0,-88.45],[30.4,-88.4]],
  [[41.76,-86.8],[41.7,-84.8],[41.73,-83.45]], [[41.7,-84.82],[39.1,-84.82]], [[42.0,-80.52],[39.72,-80.52],[39.72,-75.79],[38.45,-75.79],[38.45,-75.05]],
  [[39.72,-79.48],[39.2,-79.48],[39.6,-78.5],[39.3,-77.7],[38.9,-77.05],[38.0,-76.3]], [[39.3,-77.7],[38.9,-78.2],[38.4,-79.7],[37.4,-80.9],[37.25,-81.97]],
  [[42.27,-79.76],[42.0,-79.76],[42.0,-75.35],[41.4,-74.7],[40.6,-75.2],[40.2,-74.75],[39.8,-75.4]], [[41.36,-74.7],[41.0,-73.9]],
  [[41.0,-73.65],[42.05,-73.5],[42.75,-73.27],[43.6,-73.35],[45.0,-73.35]], [[42.73,-72.46],[43.6,-72.3],[44.5,-71.7],[45.0,-71.5]],
  [[42.73,-73.27],[42.7,-71.3],[42.87,-70.8]], [[42.05,-73.5],[42.03,-71.38],[41.5,-71.12]], [[42.03,-71.8],[41.33,-71.85]], [[45.3,-71.08],[43.1,-70.7]],
];

// Albers equal-area conic tuned for the lower 48, scaled into a 1000 x 620 SVG frame.
const RAD = Math.PI / 180, p1 = 29.5 * RAD, p2 = 45.5 * RAD, p0 = 37.5 * RAD, l0 = -96 * RAD;
const n = (Math.sin(p1) + Math.sin(p2)) / 2, Cc = Math.cos(p1) ** 2 + 2 * n * Math.sin(p1), r0 = Math.sqrt(Cc - 2 * n * Math.sin(p0)) / n;
const raw = ([lat, lon]) => { const r = Math.sqrt(Cc - 2 * n * Math.sin(lat * RAD)) / n, th = n * (lon * RAD - l0); return [r * Math.sin(th), r0 - r * Math.cos(th)]; };
const bb = OUTLINE.map(raw), minX = Math.min(...bb.map(p => p[0])), maxX = Math.max(...bb.map(p => p[0])), minY = Math.min(...bb.map(p => p[1])), maxY = Math.max(...bb.map(p => p[1]));
const SC = Math.min(960 / (maxX - minX), 580 / (maxY - minY));
export const MAP_W = 1000, MAP_H = 620;
export const project = ll => { const [x, y] = raw(ll); return [20 + (x - minX) * SC, 600 - (y - minY) * SC]; };
