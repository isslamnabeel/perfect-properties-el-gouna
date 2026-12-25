/** OpenAPI 3.1 summary of the public contract (served at GET /api/v1/openapi.json). */
const json = (schema: object) => ({ content: { 'application/json': { schema } } });
const ref = (n: string) => ({ $ref: `#/components/schemas/${n}` });
const partner = [{ partnerKey: [] }];
const admin = [{ adminToken: [] }];

export const openapi = {
  openapi: '3.1.0',
  info: { title: 'Perfect Properties API', version: '1.0.0', description: 'Single source of truth for pricing, availability and bookings of Perfect Properties — El Gouna Holiday Rentals. All prices are integers in EGP. Dates are YYYY-MM-DD in El Gouna time; a night is the date you sleep; checkOut is exclusive.' },
  servers: [{ url: '/' }],
  components: {
    securitySchemes: { partnerKey: { type: 'http', scheme: 'bearer', description: 'One of PARTNER_API_KEYS' }, adminToken: { type: 'http', scheme: 'bearer', description: 'ADMIN_TOKEN' } },
    schemas: {
      Property: { type: 'object', required: ['id', 'area', 'bedrooms', 'bathrooms', 'maxGuests', 'nightlyRate', 'cleaningFee', 'blockedDates', 'unbookedDates'], properties: { id: { type: 'string' }, area: { enum: ['mangroovy', 'westgolf', 'marina', 'ancient', 'downtown', 'scarab', 'southmarina', 'newmarina', 'kamaran', 'sabina', 'tawila', 'whitevillas', 'cyan', 'shedwan', 'maraya', 'sholan', 'hills', 'ancienthills', 'uppernubia', 'oldnubia', 'thenines', 'southgolf'] }, bedrooms: { type: 'integer' }, bathrooms: { type: 'integer' }, maxGuests: { type: 'integer' }, nightlyRate: { type: 'integer' }, seasonalRates: { type: 'array', items: ref('SeasonalRate') }, cleaningFee: { type: 'integer' }, freeCancelDays: { type: 'integer' }, features: { type: 'array', items: { type: 'string' } }, deep: { type: 'array', items: { type: 'string' } }, airbnbIcalUrl: { type: ['string', 'null'] }, bookingComIcalUrl: { type: ['string', 'null'] }, lastSyncedAt: { type: ['string', 'null'] }, blockedDates: { type: 'array', items: { type: 'string' } }, unbookedDates: { type: 'array', items: { type: 'string' } } } },
      SeasonalRate: { type: 'object', required: ['from', 'to', 'nightlyRate'], properties: { from: { type: 'string' }, to: { type: 'string' }, nightlyRate: { type: 'integer' }, label: { type: 'string' } } },
      Quote: { type: 'object', properties: { propertyId: { type: 'string' }, checkIn: { type: 'string' }, checkOut: { type: 'string' }, nights: { type: 'integer' }, base: { type: 'integer' }, discount: { type: 'integer' }, loyaltyCredit: { type: 'integer' }, cleaning: { type: 'integer' }, service: { type: 'integer' }, total: { type: 'integer' }, currency: { const: 'EGP' }, freeCancelUntil: { type: ['string', 'null'], description: 'Last free-cancellation day; null when already passed' }, available: { type: 'boolean' } } },
      BookingRequest: { type: 'object', required: ['propertyId', 'checkIn', 'checkOut', 'guests', 'guest'], properties: { propertyId: { type: 'string' }, checkIn: { type: 'string' }, checkOut: { type: 'string' }, guests: { type: 'integer' }, guest: { type: 'object', required: ['name', 'email', 'phone'], properties: { name: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' }, country: { type: 'string' }, notes: { type: 'string' } } }, addOns: { type: 'array', items: { type: 'object', properties: { providerId: { type: 'string' }, name: { type: 'string' }, date: { type: 'string' }, price: { type: 'integer' } } } }, status: { enum: ['preview', 'confirmed'], description: 'confirmed only with a partner key' }, source: { type: 'string' } } },
      Error: { type: 'object', properties: { error: { type: 'string' }, code: { enum: ['invalid', 'not_found', 'unavailable', 'unauthorized', 'internal'] } } },
    },
  },
  paths: {
    '/api/v1/properties': { get: { summary: 'List or search properties', parameters: ['checkIn', 'checkOut', 'guests', 'area', 'bedrooms', 'bathrooms', 'maxBudget', 'features', 'deep'].map((name) => ({ name, in: 'query', schema: { type: 'string' } })), responses: { 200: json({ type: 'object', properties: { data: { type: 'array', items: ref('Property') } } }) } } },
    '/api/v1/properties/{id}': { get: { summary: 'One property', responses: { 200: json(ref('Property')), 404: json(ref('Error')) } } },
    '/api/v1/properties/{id}/availability': { get: { summary: 'Blocked and unbooked nights' }, put: { summary: 'Block / unblock nights (channel manager)', security: partner } },
    '/api/v1/properties/{id}/rates': { put: { summary: 'Set nightly, seasonal and cleaning rates (channel manager)', security: partner } },
    '/api/v1/properties/{id}/ical': { put: { summary: 'Set Airbnb / Booking.com iCal export URLs', security: partner } },
    '/api/v1/quote': { post: { summary: 'Exact EGP price for a stay', requestBody: json({ type: 'object', required: ['propertyId', 'checkIn', 'checkOut'], properties: { propertyId: { type: 'string' }, checkIn: { type: 'string' }, checkOut: { type: 'string' }, guestEmail: { type: 'string' } } }), responses: { 200: json(ref('Quote')) } } },
    '/api/v1/bookings': { post: { summary: 'Create a booking (preview for guests; confirmed for partners)', requestBody: json(ref('BookingRequest')), responses: { 201: { description: 'Booking' }, 409: json(ref('Error')) } } },
    '/api/v1/bookings/{ref}': { get: { summary: 'Booking by reference (guests add ?email=)' } },
    '/api/v1/bookings/{ref}/confirm': { post: { summary: 'Confirm a booking request (blocks its nights, fires booking.confirmed)', security: partner } },
    '/api/v1/bookings/{ref}/cancel': { post: { summary: 'Cancel a booking', security: partner } },
    '/api/v1/inquiries': { post: { summary: 'Booking inquiry from a partner or concierge' } },
    '/api/v1/filters': { get: { summary: 'Search filters and limits' } },
    '/api/v1/promotions': { get: { summary: 'Auto Rewards config and current Unbooked Dates offers' } },
    '/api/v1/promotions/rules': { put: { summary: 'Replace Auto Rewards rules', security: admin } },
    '/api/v1/promotions/notify': { post: { summary: 'Notify Me with Unbooked Dates (whatsapp | email | call)' } },
    '/api/v1/loyalty': { get: { summary: 'Night Rewards progress for ?email=' } },
    '/api/v1/split-trip/{id}': { get: { summary: 'Admin base price for Split the Trip' }, put: { summary: 'Set it', security: admin } },
    '/api/v1/events': { get: { summary: 'El Gouna events feed' } },
    '/api/v1/webhooks': { get: { summary: 'List subscriptions', security: partner }, post: { summary: 'Subscribe (https URL, events, optional HMAC secret)', security: partner } },
    '/api/ical/{id}.ics': { get: { summary: 'iCal export of blocked nights for one property' } },
    '/api/ical/sync': { post: { summary: 'Import all configured iCal feeds now', security: partner } },
    '/api/chat': { post: { summary: 'AI concierge message', requestBody: json({ type: 'object', required: ['message', 'locale'], properties: { sessionId: { type: 'string' }, message: { type: 'string' }, locale: { type: 'string' }, channel: { enum: ['web', 'whatsapp-inapp'] } } }) } },
    '/api/admin/chats': { get: { summary: 'All chat transcripts', security: admin } },
    '/api/admin/analytics': { get: { summary: 'Analytics summary', security: admin } },
    '/api/admin/notify': { get: { summary: 'Notify-me requests and which are due', security: admin } },
    '/api/admin/contracts': { get: { summary: 'List rental agreements', security: admin }, post: { summary: 'Create a rental agreement and signing token', security: admin } },
    '/api/admin/contracts/signature': { get: { summary: 'Saved First Party signature', security: admin }, put: { summary: 'Save the First Party handwritten signature', security: admin } },
    '/api/admin/contracts/{id}': { get: { summary: 'One rental agreement (includes ID photo when signed)', security: admin } },
    '/api/contracts/sign/{token}': { get: { summary: 'Guest view of a rental agreement' }, post: { summary: 'Guest e-sign (locks the contract)' } },
  },
} as const;
