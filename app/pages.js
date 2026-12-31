// Starter copy for the landing pages. Everything here can be edited or hidden in the portal.
// Distances and flight times are approximate geography, not promises about a booking.
export const pageSections = {
  trips: 'Trips for you',
  'from-chennai': 'From Chennai',
  guides: 'Travel guides',
};
export const defaultPages = [
  {
    id: 'honeymoon',
    section: 'trips',
    slug: 'honeymoon',
    title: 'Honeymoons',
    intro: 'A quiet beach, a mountain view or a bit of both. Tell us the dates and we’ll plan the days around the two of you.',
    photo: 'railay',
    suits: 'honeymoon',
    body: `## Start with the pace
Weddings are tiring. We suggest keeping the first day free, choosing one or two bases instead of four, and leaving at least one day with nothing booked.

## Beach, hills or city?
- Beach: the Andamans need no passport. Krabi and the Phi Phi Islands pair well with a few days in Bangkok.
- Hills: Manali suits couples who like cool weather and long drives. Coorg is closer to home and works for a short break.
- City: Dubai and Singapore are easy to get around and good for first trips abroad.

## Check these early
- The name on the ticket must match the passport. If you plan to change your name, book in the name on your current passport.
- Many countries ask for a passport with at least six months of validity.
- Ferries, seaplanes and boat trips depend on the weather, so keep a spare half-day beside them.`,
    faqs: [
      { q: 'How early should we plan?', a: 'As soon as the wedding date is fixed, especially if you travel in December, January or the May holidays. Shorter notice can still work with flexible dates.' },
      { q: 'Can you arrange a surprise?', a: 'Tell us in the enquiry notes which phone number to use and who should not see the plan. We’ll confirm what the hotel or operator can do.' },
    ],
    visible: true,
  },
  {
    id: 'family',
    section: 'trips',
    slug: 'family-holidays',
    title: 'Family holidays',
    intro: 'Trips that work for grandparents and five-year-olds on the same day.',
    photo: 'singapore',
    suits: 'family',
    body: `## Plan for the youngest and the oldest
Share everyone’s ages when you enquire. It changes the hotel, the vehicle, the walking and how early the day starts.

## What helps
- Fewer hotel changes, with two or three nights in each place.
- Connecting rooms or an apartment for families of four or more.
- One main sight before lunch and something easy after it.
- Vegetarian, Jain or other food needs noted before we choose hotels.

## Travelling with children
Children need their own passport for trips abroad, and some countries ask for extra papers when a child travels with one parent. Check the rules for your destination before booking.`,
    faqs: [
      { q: 'Can you plan around school holidays?', a: 'Yes. Popular routes fill early during the summer, Pongal, Dasara and Christmas holidays, so send your dates as soon as you know them.' },
      { q: 'Can one trip include elderly parents?', a: 'Yes. Tell us about stairs, walking distance, medical needs and food so we can suggest a route that suits them.' },
    ],
    visible: true,
  },
  {
    id: 'school',
    section: 'trips',
    slug: 'school-groups',
    title: 'School & college groups',
    intro: 'Educational tours planned around your syllabus, your group size and your supervision rules.',
    photo: 'taj',
    suits: 'school',
    body: `## Tell us about the group
- Class or year, number of students and number of teachers travelling.
- What the trip should teach: history, geography, science, language or outdoor skills.
- Your school’s rules on rooms, supervision, food and return times.

## What to settle before parents are told
- A day-by-day plan with travel times.
- Room lists and the number of accompanying teachers.
- Emergency contacts, medical notes and consent forms collected by the school.
- What is included, what is extra and when each payment is due.

## Good first routes
Delhi, Agra and Jaipur cover several history chapters in one week. Singapore works well for science and urban planning. Manali suits a mountain camp outside the monsoon.`,
    faqs: [
      { q: 'Can you quote per student?', a: 'Yes. Send the approximate student and teacher numbers. We’ll set out what the price covers and how it changes with group size.' },
      { q: 'Do you handle consent forms?', a: 'The school should collect consent and medical details from parents. We can tell you which details hotels and operators need.' },
    ],
    visible: true,
  },
  {
    id: 'corporate',
    section: 'trips',
    slug: 'corporate-trips',
    title: 'Corporate trips',
    intro: 'Offsites, incentive trips and conferences, with one plan your whole team can follow.',
    photo: 'marina',
    suits: 'corporate',
    body: `## Send us the brief
- Dates, city of departure and approximate headcount.
- The purpose: a reward trip, an offsite with meeting time, or a conference.
- Meeting room, projector, dinner or team activity needs.
- Your budget range and billing details, so the quote matches your approval process.

## Keep it workable
- For a two-night offsite, choose somewhere reachable in half a day.
- Put the meeting in the morning and the activity after lunch.
- Agree on one person who can approve changes while the team is travelling.

## Travelling abroad
Collect passport copies early. One expired passport can hold up a group booking. Visa decisions rest with the authorities, so leave time for processing.`,
    faqs: [
      { q: 'Can the group arrive from different cities?', a: 'Yes. Share the number of people starting from each city and we’ll plan arrivals around them.' },
      { q: 'Can you plan only part of the trip?', a: 'Yes. Tell us which parts you need, such as flights, rooms, transport or activities.' },
    ],
    visible: true,
  },
  {
    id: 'chennai-weekends',
    section: 'from-chennai',
    slug: 'weekend-trips',
    title: 'Weekend trips from Chennai',
    intro: 'Short drives and overnight breaks you can take without using much leave.',
    photo: 'walking',
    body: `Distances are approximate road distances from the city. Weekend traffic leaving Chennai can add an hour or more, so early starts help.

## Under 100 km
- Mahabalipuram, about 60 km down the East Coast Road, for the Shore Temple, rock carvings and the beach.
- Kanchipuram, about 75 km, for its temples and silk weavers.

## An overnight stay
- Puducherry, about 150 km, for the French quarter, cafés and the seafront promenade.
- Tirupati and Tirumala, about 135 km. Book darshan tickets and rooms through the temple’s official channels.
- Yelagiri, about 230 km, for a small, quiet hill station.

## A long weekend
- Yercaud, about 360 km, for coffee estates and cooler evenings.
- Coorg, close to 600 km by road, or fly or take a train part of the way.

## When to go
November to February is the most comfortable time for the coast and temple towns. The north-east monsoon brings heavy rain to Chennai and the coast, mostly from October to December, so check the forecast.`,
    tours: ['coorg'],
    faqs: [
      { q: 'Can you arrange only a car and hotel?', a: 'Yes. Send your dates, group size and pickup area and we’ll check what is available.' },
    ],
    visible: true,
  },
  {
    id: 'chennai-international',
    section: 'from-chennai',
    slug: 'international-holidays',
    title: 'International holidays from Chennai',
    intro: 'Places abroad that are a short flight from Chennai, and what to sort out before you book.',
    photo: 'emirates',
    body: `Flight times below are typical for a non-stop flight. Airlines change their routes, so we’ll check what is running on your dates.

## Around four hours or less
- Colombo: under an hour and a half.
- Bangkok: a little over three hours. Add Pattaya, or fly on to Krabi.
- Singapore, Kuala Lumpur and Dubai: around four hours each.

## Before you book
- Check that every passport has at least six months left and enough blank pages.
- Visa rules change often. Confirm them with the embassy or official visa site, or ask us for help with the paperwork.
- Tell your bank you are travelling, and check its charges for cards used abroad.
- Buy travel insurance before the trip starts.

## Seasons to know
- Krabi and the Andaman Sea side of Thailand are drier from about November to April.
- Dubai is hottest from June to September and pleasant from November to March.
- Singapore is warm and showery all year.`,
    tours: ['krabi', 'dubai', 'singapore', 'bangkok'],
    faqs: [
      { q: 'Do you help with visas?', a: 'We help with paperwork and application steps. The decision always rests with the authorities.' },
      { q: 'Which trip suits a first holiday abroad?', a: 'Singapore, Dubai and Bangkok are simple to get around. Tell us your dates and who is travelling and we’ll compare them for you.' },
    ],
    visible: true,
  },
  {
    id: 'chennai-hills',
    section: 'from-chennai',
    slug: 'hill-stations',
    title: 'Hill stations from Chennai',
    intro: 'Cooler places to go when the city heats up, from an overnight drive to a week in the Himalayas.',
    photo: 'ghats',
    body: `## Reachable by road or overnight train
- Yercaud, about 360 km, is the easiest choice for two nights.
- Kodaikanal and Ooty are each more than 500 km away. Allow at least three nights so the journey is worth it.
- Coorg is close to 600 km and suits walkers and coffee lovers.

## Fly north for the big mountains
Manali has no direct flight from Chennai. Most travellers fly to Delhi or Chandigarh and continue by road, so plan for five days or more.

## Picking a month
- April to June is the busy season in the southern hills. Book rooms early.
- June to September is wet in the Western Ghats. Trails can close and leeches are common.
- For snow near Manali, December to February is the usual season, though roads may close.

## Pack for it
Bring a light jacket for the southern hills even in summer. For Manali in winter you’ll need proper layers, gloves and shoes with grip.`,
    tours: ['coorg', 'manali'],
    faqs: [
      { q: 'Do I need an e-pass for Ooty or Kodaikanal?', a: 'Vehicle e-pass rules have applied to both and can change with the season. Check the Tamil Nadu government’s site before you drive, or ask us.' },
    ],
    visible: true,
  },
  {
    id: 'chennai-andaman',
    section: 'from-chennai',
    slug: 'andaman-islands',
    title: 'The Andamans from Chennai',
    intro: 'Island beaches a little over two hours away by air, with no passport needed for Indian citizens.',
    photo: 'andaman',
    body: `## Getting there
Non-stop flights from Chennai to Sri Vijaya Puram (Port Blair) take a little over two hours. From there, ferries run to Swaraj Dweep (Havelock) and Shaheed Dweep (Neil Island).

## How long to stay
- Four days covers Cellular Jail, one ferry crossing and Radhanagar Beach.
- Five or six days leaves room for diving, a second island or a weather delay.

## When to go
October to May is the usual season, with the calmest seas from about January to April. The monsoon can cancel ferries, so avoid tight connections.

## Good to know
- Carry government photo ID for flights, ferries and hotel check-in.
- Mobile data can be slow on the smaller islands. Carry some cash.
- Leave a gap between scuba diving and flying. Your dive operator will tell you how long.`,
    tours: ['andaman', 'scuba'],
    faqs: [
      { q: 'Do non-swimmers have something to do?', a: 'Yes. Beaches, Cellular Jail, glass-bottom boats and short nature walks need no swimming.' },
      { q: 'Can foreign nationals visit?', a: 'Many can, but permit rules differ by nationality and island. Tell us each traveller’s nationality so we can check.' },
    ],
    visible: true,
  },
];
export const pagePath = (p) => '/' + p.section + '/' + p.slug + '/';
