import { bigint, integer, pgTable, text } from 'drizzle-orm/pg-core';

// Row-level security is on with no policies, so Supabase's public API can't read or change any table.
// Only this site's server, which connects as the database owner, can.
const time = (name: string) => bigint(name, { mode: 'number' }); // milliseconds

export const portal = pgTable('portal', {
  id: integer('id').primaryKey(),
  // Kept from the first version. Sign-in now uses the auth table; this column is not trusted.
  owner: text('owner').notNull(),
  revision: integer('revision').notNull().default(0),
  content: text('content')
}).enableRLS();

export const enquiries = pgTable('enquiries', {
  id: text('id').primaryKey(),
  added: time('added').notNull(),
  customer: text('customer').notNull(),
  status: text('status').notNull().default('New'),
  // Owner alert email: off | pending | sent | failed
  alert: text('alert').notNull().default('off'),
  notes: text('notes').notNull().default(''),
  followup: text('followup').notNull().default(''),
  quote: integer('quote')
}).enableRLS();

export const limits = pgTable('limits', {
  key: text('key').primaryKey(),
  count: time('count').notNull(),
  reset: time('reset').notNull()
}).enableRLS();

// One row: the site has exactly one owner.
export const auth = pgTable('auth', {
  id: integer('id').primaryKey(),
  password: text('password').notNull(),
  // Hash of the last setup code used, so each code works only once.
  code: text('code').notNull(),
  changed: time('changed').notNull()
}).enableRLS();

export const sessions = pgTable('sessions', {
  id: text('id').primaryKey(), // SHA-256 of the cookie value, never the value itself
  created: time('created').notNull(),
  expires: time('expires').notNull()
}).enableRLS();

export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull()
}).enableRLS();

export const history = pgTable('history', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  saved: time('saved').notNull(),
  label: text('label').notNull(),
  content: text('content')
}).enableRLS();

export const photos = pgTable('photos', {
  key: text('key').primaryKey(),
  name: text('name').notNull(),
  added: time('added').notNull()
}).enableRLS();

// Link tokens are stored readable so the owner can copy a link again. They are 256-bit random values.
export const quotes = pgTable('quotes', {
  id: text('id').primaryKey(),
  token: text('token').notNull().unique(),
  enquiry: text('enquiry').notNull().default(''),
  created: time('created').notNull(),
  updated: time('updated').notNull(),
  version: integer('version').notNull().default(1),
  data: text('data').notNull(),
  expires: text('expires').notNull(), // last valid day in India, YYYY-MM-DD
  revoked: integer('revoked').notNull().default(0),
  approved: time('approved'), // time of approval; the quote cannot change afterwards
  approver: text('approver').notNull().default('')
}).enableRLS();

export const trips = pgTable('trips', {
  id: text('id').primaryKey(),
  token: text('token').notNull().unique(),
  created: time('created').notNull(),
  updated: time('updated').notNull(),
  data: text('data').notNull(),
  expires: text('expires').notNull(),
  revoked: integer('revoked').notNull().default(0)
}).enableRLS();

// Files live in Supabase Storage under private/, which no public route can reach.
export const documents = pgTable('documents', {
  id: text('id').primaryKey(),
  trip: text('trip').notNull(),
  name: text('name').notNull(),
  type: text('type').notNull(),
  size: integer('size').notNull(),
  added: time('added').notNull()
}).enableRLS();

export const payments = pgTable('payments', {
  id: text('id').primaryKey(),
  quote: text('quote').notNull().unique(),
  provider: text('provider').notNull(),
  amount: integer('amount').notNull(), // rupees
  status: text('status').notNull(), // pending | paid
  live: integer('live').notNull().default(0),
  created: time('created').notNull(),
  updated: time('updated').notNull()
}).enableRLS();
