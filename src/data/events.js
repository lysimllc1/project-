// Event scenario templates. Each row: [id, category, tier, context, title, description, costRange, delayRangeHours, extra]
// context: drive (moving), pu (at pickup), del (at delivery), loaded (load on truck), active (has a load), any, idle
// extra.cause: 'random' (unavoidable) | 'maint' (preventable via maintenance) | 'behavior' (driver relationship) | 'player' | 'broker'
// Options come from category builders below; each option has q (decision quality 0-100), tag and effects.

const T = [];
const add = (cat, tier, ctx, rows, extra = {}) => rows.forEach(r => T.push({ id: r[0], cat, tier: r[4] ?? tier, ctx: r[5] ?? ctx, title: r[1], text: r[2], ...extra, ...r[3], ...(r[6] || {}) }));

// ---- Mechanical (truck & trailer) ----
add('mech', 3, 'drive', [
  ['flat_steer', 'Flat steer tire', '{d} reports a blown steer tire near {city}. The truck is on the shoulder.', { cost: [450, 750], delay: [2, 4], severe: true }],
  ['flat_drive', 'Flat drive tire', '{d}: one of the drive tires is flat. Can limp to the next exit slowly.', { cost: [380, 600], delay: [1.5, 3] }],
  ['flat_trailer', 'Trailer tire blowout', '{d} lost a trailer tire outside {city}.', { cost: [350, 550], delay: [1.5, 3] }, 2],
  ['air_leak', 'Air leak', 'Air pressure is dropping. {d} hears a leak at the gladhands.', { cost: [180, 420], delay: [1, 2.5], severe: true }],
  ['brake_chamber', 'Brake chamber failure', 'A brake chamber failed on the trailer. Not safe to continue.', { cost: [300, 700], delay: [2, 5], severe: true }],
  ['def_derate', 'DEF system derate', 'Dash shows a DEF fault; engine will derate to 5 mph soon.', { cost: [600, 1800], delay: [3, 8], severe: true }],
  ['coolant', 'Coolant leak', 'Engine temp is rising and coolant is dripping.', { cost: [400, 1400], delay: [3, 7], severe: true }],
  ['alternator', 'Alternator failure', 'Battery light on; voltage dropping. {d} is worried the truck will die.', { cost: [500, 900], delay: [2, 5], severe: true }],
  ['starter', 'Truck will not start', '{d} stopped for fuel and now the truck won\'t crank.', { cost: [450, 850], delay: [2, 6], severe: true }, 3, 'any'],
  ['turbo', 'Turbo failure', 'Loss of power and black smoke. Likely turbo.', { cost: [2800, 4800], delay: [10, 24], severe: true }, 4],
  ['injector', 'Injector problem', 'Engine misfiring, check-engine light flashing.', { cost: [1200, 2600], delay: [6, 14], severe: true }, 4],
  ['battery_cold', 'Dead batteries (cold)', 'Overnight cold drained the batteries. Truck won\'t start.', { cost: [150, 450], delay: [1, 3] }, 3, 'any'],
  ['light_out', 'Trailer marker light out', 'A trailer marker light is out. Minor, but a DOT officer could write it up.', { cost: [40, 90], delay: [0.3, 0.8], minor: true }, 2],
  ['abs_light', 'ABS warning light', 'Trailer ABS light stays on.', { cost: [200, 500], delay: [1, 3] }],
  ['apu_fail', 'APU failure', 'The APU (sleeper heat/AC) died. {d} can\'t rest comfortably without idling.', { cost: [700, 1500], delay: [0, 1], minor: true }],
  ['windshield', 'Cracked windshield', 'A rock cracked the windshield in the driver\'s line of sight.', { cost: [450, 900], delay: [2, 4] }],
  ['door_latch', 'Trailer door latch broken', 'Trailer door latch is broken; door won\'t secure.', { cost: [120, 300], delay: [1, 2] }, 3, 'pu'],
  ['landing_gear', 'Landing gear stuck', 'Can\'t crank the landing gear down at the dock.', { cost: [250, 600], delay: [1.5, 4] }, 3, 'del'],
  ['mirror', 'Broken mirror', 'A mirror broke while backing in.', { cost: [150, 400], delay: [0.5, 1.5], minor: true }, 2, 'pu'],
  ['reefer_unit', 'Reefer unit failure', 'The reefer unit shut down. Box temperature is climbing.', { cost: [600, 2200], delay: [2, 6], severe: true, eq: 'Reefer' }, 3, 'loaded'],
  ['reefer_fuel', 'Reefer fuel low', 'Reefer fuel tank is almost empty.', { cost: [120, 250], delay: [0.5, 1], eq: 'Reefer' }, 2, 'loaded'],
  ['tarp_torn', 'Torn tarp', 'Wind tore a tarp; the load is exposed to rain.', { cost: [250, 500], delay: [1, 2.5], eq: 'Flatbed' }, 3, 'loaded'],
  ['strap_fail', 'Strap failure', 'A strap snapped; the load needs re-securing.', { cost: [60, 200], delay: [0.5, 1.5], eq: 'Flatbed' }, 3, 'loaded'],
  ['suspension', 'Air bag suspension leak', 'Trailer air bag is leaking; trailer sits low.', { cost: [350, 800], delay: [2, 4] }, 4],
  ['clutch', 'Clutch failure', 'Clutch is slipping badly.', { cost: [3000, 5200], delay: [20, 36], severe: true }, 5],
], { cause: 'maint' });

// ---- Weather ----
add('weather', 3, 'drive', [
  ['snow', 'Snowstorm', 'Heavy snow and low visibility on the route near {city}.', { cost: [0, 0], delay: [3, 8] }],
  ['ice', 'Ice storm', 'Freezing rain is glazing the interstate near {city}.', { cost: [0, 0], delay: [5, 12] }, 4],
  ['fog', 'Dense fog', 'Visibility under 1/4 mile near {city}.', { cost: [0, 0], delay: [1, 3] }, 2],
  ['wind', 'High wind warning', 'Gusts to 65 mph. {d} is running light and worried about a blowover.', { cost: [0, 0], delay: [3, 7] }],
  ['flood', 'Flooded highway', 'Flash flooding closed lanes ahead near {city}.', { cost: [0, 0], delay: [3, 9] }, 4],
  ['hurricane', 'Hurricane evacuation', 'A hurricane is approaching the coast. Evacuation traffic everywhere.', { cost: [0, 0], delay: [12, 30] }, 5],
  ['tornado', 'Tornado warning', 'Tornado warning in the county ahead.', { cost: [0, 0], delay: [1, 3] }, 4],
  ['heat', 'Extreme heat', 'Heat wave; reefer is struggling to hold temp.', { cost: [0, 150], delay: [0.5, 2], eq: 'Reefer' }, 3, 'loaded'],
  ['blizzard', 'Interstate closed (blizzard)', 'DOT closed the interstate due to a blizzard.', { cost: [0, 0], delay: [10, 24] }, 5],
  ['heavyrain', 'Heavy rain', 'Torrential rain slowing traffic near {city}.', { cost: [0, 0], delay: [1, 2] }, 2],
  ['dust', 'Dust storm', 'Blowing dust reduces visibility to near zero.', { cost: [0, 0], delay: [1, 4] }, 4],
], { cause: 'random' });

// ---- Road ----
add('road', 2, 'drive', [
  ['closure', 'Road closure', 'The interstate is closed ahead near {city} for a crash investigation.', { cost: [0, 0], delay: [2, 5], miles: [40, 110] }],
  ['crash_ahead', 'Accident ahead', 'Multi-vehicle accident ahead; traffic at a standstill.', { cost: [0, 0], delay: [1, 3], miles: [20, 60] }],
  ['construction', 'Construction zone', 'Long construction zone with one lane open.', { cost: [0, 0], delay: [0.5, 2], miles: [15, 40] }, 1],
  ['low_bridge', 'Low clearance on detour', 'The detour has a 12\'6" bridge; the trailer is 13\'6".', { cost: [0, 0], delay: [1, 2], miles: [30, 80] }, 3],
  ['traffic', 'Rush hour traffic', 'Heavy city traffic around {city}.', { cost: [0, 0], delay: [0.5, 1.5], miles: [10, 30] }, 1],
  ['event_closure', 'Event closure', 'Stadium event closed downtown exits.', { cost: [0, 0], delay: [0.5, 1.5], miles: [10, 25] }, 2],
  ['scale_line', 'Long weigh station line', 'Weigh station backed up onto the shoulder.', { cost: [0, 0], delay: [0.5, 1], miles: [0, 0] }, 1],
  ['bridge_out', 'Bridge restriction', 'Bridge weight restriction; trucks over 40,000 lb detoured.', { cost: [0, 0], delay: [1, 2], miles: [35, 90] }, 3],
  ['wrong_turn', 'Missed exit', '{d} missed an exit and is heading the wrong way.', { cost: [0, 0], delay: [0.5, 1.5], miles: [20, 60], cause: 'behavior' }, 2],
], { cause: 'random' });

// ---- Pickup / shipper ----
add('pickup', 2, 'pu', [
  ['pu_delay', 'Pickup delay', 'Shipper\'s dock is backed up. They say {h} hours before loading.', { cost: [0, 0], delay: [2, 5] }],
  ['shipper_closed', 'Shipper closed', 'Gate is locked and nobody answers. Hours on the rate con may be wrong.', { cost: [0, 0], delay: [3, 10], cause: 'broker' }, 3],
  ['not_ready', 'Freight not ready', 'Shipper says the freight is still being produced.', { cost: [0, 0], delay: [3, 8] }, 2],
  ['wrong_pu_no', 'Wrong pickup number', 'Shipper can\'t find the PU number on the rate confirmation.', { cost: [0, 0], delay: [0.5, 2], cause: 'broker' }, 2],
  ['overweight', 'Overweight load', 'Scale ticket shows the load is overweight on the drive axles.', { cost: [0, 80], delay: [1, 3] }, 3],
  ['seal_mismatch', 'Seal number mismatch', 'Seal number on the BOL doesn\'t match the trailer seal.', { cost: [0, 0], delay: [0.5, 1.5] }, 3],
  ['lumper_pu', 'Lumper required at pickup', 'Shipper requires a lumper to load: ${cost}.', { cost: [150, 350], delay: [1, 2] }, 3],
  ['dirty_trailer', 'Trailer rejected', 'Shipper rejected the trailer as dirty (food-grade required).', { cost: [80, 200], delay: [1.5, 3], cause: 'player' }, 3],
  ['wrong_wh_pu', 'Wrong warehouse', '{d} went to the wrong building; the correct dock is 6 miles away.', { cost: [0, 0], delay: [0.7, 1.5], cause: 'behavior' }, 2],
  ['short_pu', 'Short-loaded', 'Shipper loaded fewer pieces than the BOL says.', { cost: [0, 0], delay: [0.5, 1] }, 3],
  ['pulp_temp', 'Pulp temperature too warm', 'Produce pulp temp is above spec at loading.', { cost: [0, 0], delay: [0.5, 2], eq: 'Reefer' }, 3],
  ['pu_appt_moved', 'Shipper moved appointment', 'Shipper pushed the pickup appointment by {h} hours.', { cost: [0, 0], delay: [2, 6], cause: 'broker' }, 2],
], { cause: 'random' });

// ---- Delivery / receiver ----
add('delivery', 2, 'del', [
  ['del_delay', 'Delivery delay', 'Receiver says {h} hours before they can unload.', { cost: [0, 0], delay: [2, 6] }],
  ['refused', 'Receiver refuses freight', 'Receiver refuses the load: "We didn\'t order this quantity."', { cost: [0, 0], delay: [2, 6] }, 4],
  ['damaged', 'Damaged cargo', 'Receiver found crushed pallets and wants to refuse part of the load.', { cost: [0, 0], delay: [1, 3] }, 3],
  ['rcv_closed', 'Receiver closed', 'Receiver closed early. Next opening is tomorrow morning.', { cost: [0, 0], delay: [8, 16] }, 3],
  ['lumper_del', 'Lumper fee', 'Receiver requires a lumper: ${cost} cash or Comchek.', { cost: [150, 450], delay: [0.5, 1.5] }, 2],
  ['wrong_wh_del', 'Wrong delivery address', 'The address on the rate con is a different warehouse.', { cost: [0, 0], delay: [1, 2], cause: 'broker' }, 3],
  ['shortage', 'Shortage at delivery', 'Receiver counts 2 pallets short.', { cost: [0, 0], delay: [0.5, 1.5] }, 3],
  ['overage', 'Overage at delivery', 'There is an extra pallet that isn\'t on the BOL.', { cost: [0, 0], delay: [0.5, 1] }, 3],
  ['rcv_resched', 'Receiver reschedules', 'Receiver wants to move the appointment to tomorrow.', { cost: [0, 0], delay: [10, 18], cause: 'broker' }, 2],
  ['no_pod_sign', 'POD not signed', 'Receiver unloaded but nobody will sign the POD.', { cost: [0, 0], delay: [0.5, 1.5] }, 3],
  ['temp_reject', 'Temperature rejection', 'Receiver rejects the load: temperature out of range.', { cost: [0, 0], delay: [2, 5], eq: 'Reefer' }, 4],
], { cause: 'random' });

// ---- Broker / money ----
add('broker', 3, 'active', [
  ['bk_cancel', 'Broker cancels load', '{bk} cancelled load {id}: "Shipper cancelled the order."', { cost: [0, 0], delay: [0, 0] }, 3, 'active'],
  ['rate_dispute', 'Rate dispute', '{bk} says the agreed rate on {id} was lower than your rate con shows.', { cost: [0, 0], delay: [0, 0] }, 4],
  ['det_dispute', 'Detention dispute', '{bk} refuses detention: "No timestamps were sent."', { cost: [0, 0], delay: [0, 0] }, 3, 'any'],
  ['lay_dispute', 'Layover dispute', '{bk} says layover isn\'t covered.', { cost: [0, 0], delay: [0, 0] }, 4, 'any'],
  ['tonu_dispute', 'TONU dispute', '{bk} refuses to pay TONU for a cancelled load.', { cost: [0, 0], delay: [0, 0] }, 4, 'any'],
  ['no_pay', 'Broker refuses payment', '{bk} is refusing to pay invoice for {id}, citing paperwork.', { cost: [0, 0], delay: [0, 0] }, 4, 'any'],
  ['slow_pay', 'Slow payment', '{bk} payment is 10 days late.', { cost: [0, 0], delay: [0, 0] }, 4, 'any'],
  ['suspicious', 'Suspicious broker', 'A "broker" calls offering a high-paying load and asks your truck to pick up a different address with no rate con.', { cost: [0, 0], delay: [0, 0], cause: 'broker' }, 4, 'any'],
  ['double_broker', 'Double-brokering warning', 'The shipper at {o} says they never hired {bk}. Possible double-brokering.', { cost: [0, 0], delay: [0, 0], cause: 'broker' }, 5, 'active'],
  ['appt_change', 'Appointment change request', '{bk} asks to move the delivery appointment {h} hours later.', { cost: [0, 0], delay: [2, 8], cause: 'broker' }, 2, 'active'],
  ['extra_stop', 'Extra stop requested', '{bk} wants to add a second stop 40 miles away for $75.', { cost: [0, 0], delay: [1, 2], cause: 'broker' }, 3, 'loaded'],
  ['reconsign', 'Reconsignment', '{bk} wants to re-route the load to a new receiver 120 miles further.', { cost: [0, 0], delay: [2, 4], cause: 'broker' }, 4, 'loaded'],
  ['short_pay', 'Short payment', '{bk} paid $150 less than the invoice for {id}.', { cost: [0, 0], delay: [0, 0] }, 4, 'any'],
], { cause: 'broker' });

// ---- Driver ----
add('driver', 3, 'any', [
  ['exhausted', 'Driver exhausted', '{d}: "I\'m beat. I can barely keep my eyes open. I need to sleep now."', { cost: [0, 0], delay: [10, 10], fatigue: 75 }, 3, 'drive'],
  ['overslept', 'Driver overslept', '{d} overslept and will start {h} hours late.', { cost: [0, 0], delay: [1, 3], cause: 'behavior' }, 2, 'active'],
  ['wants_home', 'Driver wants home time', '{d}: "I\'ve been out 3 weeks. I need to get home this weekend."', { cost: [0, 0], delay: [0, 0], cause: 'behavior' }, 3, 'any'],
  ['family', 'Family emergency', '{d}: "My kid is in the hospital. I need to go home now."', { cost: [0, 0], delay: [0, 0] }, 4, 'any'],
  ['raise', 'Driver demands raise', '{d}: "Other companies pay 5 cents more. I want a raise or I\'m looking."', { cost: [0, 0], delay: [0, 0], cause: 'behavior' }, 4, 'any'],
  ['dislike', 'Driver dislikes dispatcher', '{d}: "Honestly, I don\'t like how you dispatch me. You never listen."', { cost: [0, 0], delay: [0, 0], cause: 'behavior', relBelow: 40 }, 4, 'any'],
  ['resign', 'Driver resigns', '{d}: "I\'m done. Two weeks notice, or sooner."', { cost: [0, 0], delay: [0, 0], cause: 'behavior', relBelow: 30 }, 4, 'any'],
  ['abandon', 'Driver abandons truck', '{d} left the truck at a truck stop near {city} and stopped answering.', { cost: [0, 0], delay: [0, 0], cause: 'behavior', relBelow: 15 }, 5, 'any'],
  ['no_answer', 'Driver not answering', '{d} hasn\'t answered for 3 hours. Last ping near {city}.', { cost: [0, 0], delay: [0, 0], cause: 'behavior' }, 3, 'active'],
  ['sick', 'Driver sick', '{d}: "I think I have the flu. Fever, chills."', { cost: [0, 0], delay: [12, 24] }, 3, 'any'],
  ['route_pref', 'Driver wants a different route', '{d} wants to take a route that is 40 miles longer to avoid a city.', { cost: [0, 0], delay: [0.5, 1] }, 2, 'drive'],
  ['shipper_argument', 'Argument with shipper', '{d} got into a heated argument with the shipping clerk.', { cost: [0, 0], delay: [0.5, 2], cause: 'behavior' }, 4, 'pu'],
  ['refuse_load', 'Driver refuses next load', '{d}: "I\'m not taking that next load. It\'s going the wrong way."', { cost: [0, 0], delay: [0, 0], cause: 'behavior' }, 4, 'any'],
  ['phone_broken', 'Driver\'s phone broken', '{d} cracked his phone; can only take short calls from the truck stop.', { cost: [0, 0], delay: [0.5, 1] }, 2, 'any'],
  ['detention_share', 'Driver wants detention pay', '{d}: "I sat 4 hours at that dock. Do I get detention pay?"', { cost: [0, 0], delay: [0, 0], cause: 'behavior' }, 3, 'any'],
  ['driver_conflict', 'Conflict between drivers', 'Two of your drivers argued over who gets the better loads.', { cost: [0, 0], delay: [0, 0], cause: 'behavior', multi: true }, 4, 'any'],
  ['more_miles', 'Driver wants more miles', '{d}: "I only ran 1,800 miles last week. I need more miles."', { cost: [0, 0], delay: [0, 0], cause: 'behavior' }, 3, 'any'],
  ['late_break', 'Driver late from break', '{d} took a 2-hour lunch.', { cost: [0, 0], delay: [1, 2], cause: 'behavior' }, 2, 'drive'],
  ['unsafe_request', 'Driver asks to skip rest', '{d}: "I can make it if I skip my 10-hour break. Want me to?"', { cost: [0, 0], delay: [0, 0] }, 3, 'drive'],
  ['take_truck_home', 'Driver wants to take truck home', '{d} wants to park the truck at home over the weekend instead of the yard.', { cost: [0, 0], delay: [0, 0] }, 3, 'idle'],
], { cause: 'random' });

// ---- Compliance / documents ----
add('compliance', 3, 'drive', [
  ['dot_l1', 'DOT Level 1 inspection', '{d} was pulled into a full Level 1 inspection near {city}.', { cost: [0, 0], delay: [1, 2] }],
  ['eld_issue', 'ELD malfunction', 'The ELD stopped recording. {d} must switch to paper logs.', { cost: [0, 150], delay: [0.5, 1] }],
  ['missing_bol', 'Missing BOL', '{d} left without a copy of the BOL.', { cost: [0, 0], delay: [0.5, 1.5] }, 2, 'loaded'],
  ['wrong_paper', 'Incorrect paperwork', 'BOL shows the wrong consignee address.', { cost: [0, 0], delay: [0.5, 1.5] }, 2, 'loaded'],
  ['missing_pod', 'Missing POD', '{d} lost the signed POD before taking a photo.', { cost: [0, 0], delay: [0, 0] }, 3, 'any'],
  ['permit', 'Oversize permit issue', 'State permit for the wide load is missing a route segment.', { cost: [120, 300], delay: [2, 6], eq: 'Step Deck' }, 4, 'loaded'],
  ['seal_broken', 'Seal broken', 'Trailer seal is broken. Possible tampering.', { cost: [0, 0], delay: [1, 2] }, 4, 'loaded'],
  ['axle_overweight', 'Axle overweight at scale', 'State scale: drive axles at 35,200 lb (limit 34,000).', { cost: [0, 150], delay: [1, 2] }, 3, 'loaded'],
  ['insurance_cert', 'Insurance certificate request', '{bk} needs an updated insurance certificate before releasing the load.', { cost: [0, 0], delay: [0.5, 2] }, 2, 'active'],
  ['med_card', 'Expired medical card', '{d}\'s DOT medical card expires tomorrow.', { cost: [120, 200], delay: [3, 6] }, 4, 'any'],
  ['logbook_form', 'Log form & manner violation', 'Inspector found missing shipping document number in the ELD.', { cost: [0, 0], delay: [0.3, 0.8] }, 3],
], { cause: 'random' });

// ---- Misc ----
add('misc', 2, 'drive', [
  ['fuel_low', 'Fuel running low', '{d}: fuel is at 1/8. Next planned stop is 140 miles away.', { cost: [0, 0], delay: [0.3, 0.6] }, 1],
  ['fuel_card', 'Fuel card declined', 'Fuel card declined at the pump.', { cost: [0, 0], delay: [0.5, 1.5] }, 2],
  ['no_parking', 'No truck parking', 'Every truck stop near {city} is full. {d} has 30 minutes of drive time left.', { cost: [0, 0], delay: [0.5, 1] }, 3],
  ['theft_attempt', 'Cargo theft attempt', 'Someone cut the lock on the trailer at a truck stop overnight.', { cost: [0, 0], delay: [2, 4] }, 5, 'loaded'],
  ['cargo_shift', 'Cargo shifted', '{d} heard the load shift on a curve.', { cost: [0, 0], delay: [1, 2.5] }, 3, 'loaded'],
  ['trailer_swap', 'Trailer swap needed', 'The trailer is due for annual inspection; needs a swap at the yard.', { cost: [0, 200], delay: [2, 4] }, 3, 'idle'],
  ['hot_load', 'Hot load offer', '{bk} begs for a truck: "Hot load, pays well, picks up in 2 hours."', { cost: [0, 0], delay: [0, 0] }, 2, 'idle'],
  ['mgr_request', 'Manager special request', 'Your manager asks you to cover a key customer load today.', { cost: [0, 0], delay: [0, 0] }, 3, 'idle'],
  ['weigh_station', 'Weigh station open', 'Weigh station ahead is open; {d} must cross the scale.', { cost: [0, 0], delay: [0.2, 0.5] }, 1],
  ['deer', 'Deer strike', '{d} hit a deer. Headlight and bumper damaged.', { cost: [600, 1500], delay: [1, 3] }, 3],
  ['minor_accident', 'Minor accident', '{d} clipped a car while backing at the dock. No injuries.', { cost: [800, 2500], delay: [2, 4], cause: 'behavior' }, 4, 'pu'],
  ['major_accident', 'Serious accident', '{d} was involved in a collision; truck towed. {d} is shaken but OK.', { cost: [6000, 18000], delay: [24, 48] }, 5],
  ['trailer_stolen', 'Trailer stolen from drop yard', 'A dropped trailer was stolen from an unsecured lot.', { cost: [2500, 6000], delay: [0, 0] }, 5, 'idle'],
], { cause: 'random' });

export const TEMPLATES = T;

// Option sets. Each returns an array of options given the event params p (cost, delay, miles) and helpers.
// Effects keys: delay, cost, cat, notify, reschedule, cancel, tonu, rest, drv{...}, why, rep, mgr, cust,
// unsafe (driver decides), risk{p, eff, text}, promise{what,hours}, resign, extraMiles, shop, detention, maintFix, quickFix, income
const o = (label, q, tag, eff, explain) => ({ label, q, tag, eff, explain });
export const OPTIONS = {
  mech: (p, ev) => [
    o('Send roadside service and notify the broker with a new ETA', 95, 'safe', { delay: p.delay, cost: p.cost, cat: 'repairs', notify: true, shop: false, drv: { trust: 3 }, why: 'Dispatcher got help quickly and kept everyone informed', mgr: 1 }, 'Getting help fast and telling the broker early protects the appointment and your reputation.'),
    o('Send roadside service only', 70, 'ok', { delay: p.delay, cost: p.cost, cat: 'repairs', drv: { trust: 1 }, why: 'Dispatcher sent help' }, 'The repair was handled, but the broker learned about the delay late.'),
    o('Tow to the nearest repair shop', ev.severe ? 85 : 55, 'safe', { delay: p.delay * 2.2, cost: Math.round(p.cost * 1.8 + 450), cat: 'repairs', shop: true, notify: true, maintFix: true }, ev.severe ? 'For a serious failure a shop repair is the safest choice.' : 'A tow was more expensive and slower than needed for this problem.'),
    ev.minor
      ? o('Keep driving and fix it at the next stop', 50, 'risky', { delay: 0, risk: { p: 0.35, eff: { cost: 175, cat: 'fines', delay: 1, rep: -1 }, text: 'A DOT officer wrote a citation for the defect.' } }, 'Running with a known defect risks a citation and a CSA violation.')
      : o('Tell the driver to keep driving anyway', 0, 'unsafe', { unsafe: 'mech', drv: { trust: -10, rel: -6, stress: 8 }, why: 'Dispatcher told the driver to drive an unsafe truck' }, 'Never order a driver to operate a defective vehicle. Drivers can legally refuse, and it can cause a crash.'),
  ],
  weather: (p, ev) => [
    o('Park somewhere safe, wait it out and notify the broker', 100, 'safe', { delay: p.delay, notify: true, drv: { trust: 4, stress: -3 }, why: 'Dispatcher put safety first in bad weather', mgr: 1 }, 'Safety first, and the broker can adjust the appointment because you warned them.'),
    o('Wait it out', 75, 'safe', { delay: p.delay, drv: { trust: 2 }, why: 'Dispatcher let the driver wait out the weather' }, 'Safe choice, but the broker was not informed of the delay.'),
    o('Reroute around the weather', 70, 'ok', { delay: p.delay * 0.5, extraMiles: Math.round(40 + p.delay * 15), notify: true }, 'A reroute can help but adds miles and fuel cost.'),
    o('Push through to make the appointment', 0, 'unsafe', { unsafe: 'weather', drv: { trust: -8, stress: 10, rel: -4 }, why: 'Dispatcher pressured the driver to drive in dangerous weather', risk: { p: 0.25, eff: { cost: 9000, cat: 'claims', delay: 24, rep: -10, mgr: -15, severe: true }, text: 'The truck slid off the road. Tow, repairs and a cargo claim followed.' } }, 'Pressuring a driver into dangerous conditions is unsafe and can end careers.'),
  ],
  road: p => [
    o('Take the detour and notify the broker of the new ETA', 95, 'safe', { delay: p.delay * 0.6, extraMiles: p.miles, notify: true }, 'Rerouting early and informing the broker is the professional response.'),
    o('Wait in traffic', 65, 'ok', { delay: p.delay }, 'Waiting can work for short delays, but long closures cost hours.'),
    o('Take the detour', 75, 'ok', { delay: p.delay * 0.6, extraMiles: p.miles }, 'Good call, but the broker was not told about the delay.'),
  ],
  pickup: (p, ev) => [
    o('Wait, start the detention clock and email the broker timestamps', 100, 'safe', { delay: p.delay, notify: true, detention: true, drv: { trust: 2 }, why: 'Dispatcher handled the delay professionally' }, 'Documented timestamps make detention payable and keep the broker informed.'),
    o('Wait without telling anyone', 40, 'neglect', { delay: p.delay }, 'Without notifying the broker you lose detention and risk a late delivery.'),
    o('Wait and ask the broker to move the delivery appointment', 90, 'safe', { delay: p.delay, notify: true, reschedule: true }, 'Moving the delivery appointment early prevents a late delivery.'),
    o('Leave and request TONU (truck order not used)', p.delay >= 5 ? 75 : 35, 'risky', { cancel: true, tonu: true }, p.delay >= 5 ? 'A long delay can justify walking away, but you lose the linehaul revenue.' : 'Walking away from a short delay usually loses more money than it saves.'),
  ],
  delivery: (p, ev) => [
    o('Get the issue noted on the POD, take photos and call the broker', 100, 'safe', { delay: p.delay, notify: true, detention: true, why: 'Dispatcher protected the driver and the company at delivery', drv: { trust: 2 } }, 'Written exceptions and photos protect you from claims and payment disputes.'),
    o('Wait and handle it quietly', 45, 'neglect', { delay: p.delay, risk: { p: 0.4, eff: { cost: Math.round(250 + Math.random() * 900), cat: 'claims' }, text: 'Without documentation the broker deducted a claim from your invoice.' } }, 'Undocumented issues often turn into deductions later.'),
    o('Ask the broker to reschedule or re-consign', 80, 'safe', { delay: p.delay * 0.8, notify: true, reschedule: true }, 'Letting the broker solve customer issues is the right escalation.'),
  ],
  broker: (p, ev) => {
    if (ev.id === 'bk_cancel') return [
      o('Request TONU with proof of dispatch and find a new load', 95, 'safe', { cancel: true, tonu: true }, 'When a load cancels after dispatch, request TONU and rebook quickly.'),
      o('Accept the cancellation without asking for TONU', 40, 'neglect', { cancel: true }, 'You left money on the table: TONU is standard after dispatch.'),
    ];
    if (ev.id === 'suspicious' || ev.id === 'double_broker') return [
      o('Decline, verify the broker\'s authority and report it', 100, 'safe', { rep: 2, mgr: 2, cancel: ev.id === 'double_broker', why: 'Dispatcher spotted a likely scam' }, 'Verify MC authority and contacts. Changes of address with no paperwork are red flags.'),
      o('Take the load anyway, the pay is good', 0, 'risky', { risk: { p: 0.7, eff: { cost: 2500, cat: 'claims', rep: -8, mgr: -10, severe: true }, text: 'It was fraud: the freight was stolen and the carrier was never paid.' } }, 'Unverified loads with unusual instructions are a common cargo-theft pattern.'),
    ];
    if (ev.id === 'appt_change' || ev.id === 'extra_stop' || ev.id === 'reconsign') return [
      o('Check the driver\'s HOS, then agree in writing (updated rate con)', 95, 'safe', { delay: p.delay, reschedule: true, income: ev.id === 'reconsign' ? 250 : ev.id === 'extra_stop' ? 75 : 0, cat: 'accessorial' }, 'Accept changes only when HOS allows it, and always get an updated rate confirmation.'),
      o('Agree by phone without updated paperwork', 45, 'risky', { delay: p.delay, reschedule: true, risk: { p: 0.5, eff: { cost: 0, rep: -1 }, text: 'Without paperwork the broker later refused the extra pay.' } }, 'Verbal agreements are hard to collect on.'),
      o('Decline the change', 60, 'ok', {}, 'Declining protects your schedule but may hurt the broker relationship.'),
    ];
    return [
      o('Send documents (rate con, timestamps, POD) and calmly request payment', 100, 'safe', { income: ev.id === 'short_pay' ? 150 : ev.id === 'det_dispute' ? 100 : ev.id === 'lay_dispute' ? 150 : ev.id === 'tonu_dispute' ? 150 : 0, cat: 'accessorial', rep: 1 }, 'Disputes are won with documents, not arguments.'),
      o('Accept their position and move on', 40, 'neglect', { cost: ev.id === 'rate_dispute' ? 200 : 0, cat: 'adjustments' }, 'You may lose money you are owed.'),
      o('Argue angrily and threaten to post a bad review', 10, 'neglect', { rep: -3, brokerTrust: -15 }, 'Losing your temper damages relationships and rarely gets you paid.'),
    ];
  },
  driver: (p, ev) => {
    const id = ev.id;
    if (id === 'exhausted' || id === 'sick') return [
      o('Tell him to rest now; notify the broker about the delay', 100, 'safe', { rest: p.delay, notify: true, drv: { trust: 8, rel: 5, mood: 6 }, why: 'Dispatcher respected the driver\'s need to rest', mgr: 1 }, 'Fatigued driving causes crashes. Resting is always the right call.'),
      o('Ask him to push just two more hours', 0, 'unsafe', { unsafe: 'fatigue', drv: { trust: -10, rel: -8, stress: 10 }, why: 'Dispatcher pressured an exhausted driver to keep going' }, 'Never pressure a tired driver. It is unsafe and drivers will lose trust in you.'),
      o('Ignore the message', 0, 'neglect', { drv: { trust: -8, rel: -6, mood: -8 }, why: 'Dispatcher ignored a driver who said he was exhausted', rest: p.delay }, 'Ignoring a safety concern is a serious failure.'),
    ];
    if (id === 'unsafe_request') return [
      o('No. Take your full 10-hour break. I\'ll move the appointment.', 100, 'safe', { notify: true, reschedule: true, drv: { trust: 6, rel: 3 }, why: 'Dispatcher refused to break HOS rules', mgr: 2 }, 'HOS violations put the driver, public and company at risk. Never approve them.'),
      o('Sure, skip it this once', 0, 'unsafe', { unsafe: 'hos', drv: { trust: -2 }, why: 'Dispatcher approved skipping required rest' }, 'Approving an HOS violation is illegal and can get you fired.'),
    ];
    if (id === 'wants_home' || id === 'family') return [
      o(id === 'family' ? 'Send him home now; I\'ll handle the load with the broker' : 'Promise home time within 48 hours and plan it', 95, 'safe', id === 'family' ? { cancel: true, homeNow: true, drv: { trust: 10, rel: 10, loyal: 8 }, why: 'Dispatcher put the driver\'s family first', rep: -1 } : { promise: { what: 'home time within 48 hours', hours: 48 }, homeReq: 48, drv: { trust: 4, rel: 4, mood: 6 }, why: 'Dispatcher promised home time' }, id === 'family' ? 'Family emergencies come first; the broker can recover the load.' : 'Plan home time early and keep your promise.'),
      o('Tell him freight comes first', 15, 'neglect', { drv: { trust: -8, rel: -10, mood: -10, sat: -8 }, why: 'Dispatcher refused home time' }, 'Ignoring home time is the #1 reason drivers quit.'),
      o('Ask him to finish this load, then go home', 70, 'ok', { homeReq: 30, promise: { what: 'home after current load', hours: 30 }, drv: { trust: 1, rel: 1 }, why: 'Dispatcher negotiated home time after the current load' }, 'A reasonable compromise if you keep the promise.'),
    ];
    if (id === 'raise' || id === 'more_miles' || id === 'detention_share') return [
      o(id === 'detention_share' ? 'Yes: pay him $50/hr of collected detention' : id === 'raise' ? 'Offer +3¢/mile and better lanes' : 'Plan longer, well-paying runs next week', 90, 'safe', { cost: id === 'raise' ? 0 : id === 'detention_share' ? 100 : 0, cat: 'driver pay', payRaise: id === 'raise' ? 0.03 : 0, drv: { sat: 10, rel: 6, trust: 4, loyal: 4 }, why: 'Dispatcher addressed the driver\'s pay concerns' }, 'Fair pay and clear plans keep good drivers.'),
      o('Explain the pay structure politely and promise to review', 60, 'ok', { promise: { what: 'pay review', hours: 120 }, drv: { sat: 1, rel: 1 }, why: 'Dispatcher promised to review pay' }, 'Fine as long as you follow through.'),
      o('Tell him to take it or leave it', 5, 'neglect', { drv: { sat: -12, rel: -10, trust: -6, loyal: -8 }, why: 'Dispatcher dismissed pay concerns rudely' }, 'Dismissive responses push drivers to quit.'),
    ];
    if (id === 'resign' || id === 'dislike' || id === 'driver_conflict' || id === 'refuse_load') return [
      o('Have a calm conversation, listen and offer concrete changes', 90, 'safe', { retain: true, drv: { rel: 12, trust: 8, mood: 6, stress: -6 }, why: 'Dispatcher listened to the driver\'s concerns' }, 'Listening and acting on feedback is how you retain drivers.'),
      o('Escalate to your manager', 50, 'ok', { mgr: -2, drv: { rel: -2 }, why: 'Dispatcher escalated instead of talking' }, 'Escalation sometimes helps, but managers expect you to manage relationships.'),
      o(id === 'resign' ? 'Accept the resignation' : 'Tell him to do his job', id === 'resign' ? 35 : 10, 'neglect', id === 'resign' ? { resign: true } : { drv: { rel: -12, trust: -8 }, why: 'Dispatcher dismissed the driver\'s concerns' }, 'Losing drivers is expensive: recruiting and an idle truck cost thousands.'),
    ];
    if (id === 'abandon') return [
      o('Recover the truck with a recovery driver and report to safety', 85, 'safe', { cost: 1800, cat: 'recovery', resign: true, delay: 12, notify: true, cancel: true }, 'Secure equipment and freight first, then deal with the driver.'),
      o('Keep calling and wait', 30, 'neglect', { delay: 18, cancel: true, resign: true, rep: -4 }, 'Waiting leaves equipment and freight at risk.'),
    ];
    if (id === 'no_answer') return [
      o('Check the ELD/GPS, call the shipper/receiver and keep trying', 95, 'safe', { delay: 0.5 }, 'Use every tool to locate the driver before escalating.'),
      o('Report to your manager immediately', 55, 'ok', { mgr: -1 }, 'Escalating too early can look like you can\'t manage the situation.'),
      o('Ignore it and hope he calls back', 20, 'neglect', { risk: { p: 0.5, eff: { delay: 3 }, text: 'The driver was asleep in the berth with his phone off. You lost track of the load for 3 hours.' } }, 'Losing track of a loaded truck is a serious failure.'),
    ];
    return [
      o('Handle it calmly and make a clear plan', 85, 'safe', { delay: p.delay, drv: { trust: 2 }, why: 'Dispatcher handled the situation calmly' }, 'Clear instructions reduce stress for everyone.'),
      o('Approve whatever the driver wants', 60, 'ok', { delay: p.delay * 1.2, extraMiles: 20 }, 'Being flexible builds goodwill but can cost time.'),
      o('Scold the driver', 10, 'neglect', { drv: { rel: -8, mood: -8 }, why: 'Dispatcher scolded the driver' }, 'Scolding rarely fixes anything.'),
    ];
  },
  compliance: (p, ev) => [
    o('Let the driver handle it by the book and send any needed documents', 95, 'safe', { delay: p.delay, cost: p.cost, cat: 'compliance', notify: true, inspect: ev.id === 'dot_l1' }, 'Compliance issues are fixed by following procedure and supplying documents fast.'),
    o('Tell the driver to skip it / keep going', 0, 'unsafe', { unsafe: 'compliance', risk: { p: 0.6, eff: { cost: 1200, cat: 'fines', rep: -5, mgr: -8, severe: true }, text: 'The driver was cited and placed out of service.' }, drv: { trust: -6 }, why: 'Dispatcher told the driver to ignore a compliance issue' }, 'Ignoring compliance leads to fines, out-of-service orders and CSA points.'),
    o('Ask the broker or shipper for corrected documents and wait', 85, 'safe', { delay: p.delay * 1.3, notify: true }, 'Correct paperwork prevents payment problems later.'),
  ],
  misc: (p, ev) => {
    if (ev.id === 'hot_load' || ev.id === 'mgr_request') return [
      o('Check HOS and the map; accept only if it\'s legal and profitable', 95, 'safe', { income: 0, mgr: ev.id === 'mgr_request' ? 3 : 0, cust: 2 }, 'Evaluate quickly but never skip the feasibility check.'),
      o('Accept immediately', 50, 'risky', { mgr: ev.id === 'mgr_request' ? 2 : 0, risk: { p: 0.4, eff: { rep: -2 }, text: 'The schedule didn\'t work and the load delivered late.' } }, 'Fast "yes" answers without checking HOS cause service failures.'),
      o('Decline', 55, 'ok', { mgr: ev.id === 'mgr_request' ? -3 : 0 }, 'Declining is safe but may disappoint customers.'),
    ];
    if (ev.id === 'major_accident' || ev.id === 'minor_accident' || ev.id === 'deer' || ev.id === 'theft_attempt' || ev.id === 'trailer_stolen') return [
      o('Make sure the driver is safe, call police/insurance, notify broker', 100, 'safe', { delay: p.delay, cost: p.cost, cat: 'claims', notify: true, drv: { trust: 6, stress: -4 }, why: 'Dispatcher took care of the driver first' }, 'People first, then documentation, insurance and customers.'),
      o('Ask how fast he can get back on the road', 30, 'neglect', { delay: p.delay, cost: p.cost, cat: 'claims', drv: { trust: -6, rel: -6, stress: 6 }, why: 'Dispatcher cared more about the load than the driver after an incident' }, 'After an incident, the driver\'s wellbeing comes first.'),
    ];
    return [
      o('Handle it now (fuel/parking/inspection) and update the ETA', 95, 'safe', { delay: p.delay, cost: p.cost, cat: 'fuel', notify: true }, 'Small problems handled early stay small.'),
      o('Push on to the next planned stop', 40, 'risky', { risk: { p: 0.35, eff: { delay: 3, cost: 450, cat: 'repairs' }, text: 'It got worse: the truck ran out of fuel and needed a service call.' } }, 'Pushing past a warning sign often turns into a bigger problem.'),
    ];
  },
};
OPTIONS.pickup = OPTIONS.pickup; OPTIONS.delivery = OPTIONS.delivery;
