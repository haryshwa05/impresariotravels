import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const portal = sqliteTable('portal', {
  id: integer('id').primaryKey(),
  // Kept from the first version. Sign-in now uses the auth table; this column is not trusted.
  owner: text('owner').notNull(),
  revision: integer('revision').notNull().default(0),
  content: text('content')
});

export const enquiries = sqliteTable('enquiries', {
  id: text('id').primaryKey(),
  added: integer('added').notNull(),
  customer: text('customer').notNull(),
  status: text('status').notNull().default('New'),
  // Owner alert email: off | pending | sent | failed
  alert: text('alert').notNull().default('off'),
  notes: text('notes').notNull().default(''),
  followup: text('followup').notNull().default(''),
  quote: integer('quote')
});

export const limits = sqliteTable('limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  reset: integer('reset').notNull()
});

// One row: the site has exactly one owner.
export const auth = sqliteTable('auth', {
  id: integer('id').primaryKey(),
  password: text('password').notNull(),
  // Hash of the last setup code used, so each code works only once.
  code: text('code').notNull(),
  changed: integer('changed').notNull()
});

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(), // SHA-256 of the cookie value, never the value itself
  created: integer('created').notNull(),
  expires: integer('expires').notNull()
});

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull()
});

export const history = sqliteTable('history', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  saved: integer('saved').notNull(),
  label: text('label').notNull(),
  content: text('content')
});

export const photos = sqliteTable('photos', {
  key: text('key').primaryKey(),
  name: text('name').notNull(),
  added: integer('added').notNull()
});

// Link tokens are stored readable so the owner can copy a link again. They are 256-bit random values.
export const quotes = sqliteTable('quotes', {
  id: text('id').primaryKey(),
  token: text('token').notNull().unique(),
  enquiry: text('enquiry').notNull().default(''),
  created: integer('created').notNull(),
  updated: integer('updated').notNull(),
  version: integer('version').notNull().default(1),
  data: text('data').notNull(),
  expires: text('expires').notNull(), // last valid day in India, YYYY-MM-DD
  revoked: integer('revoked').notNull().default(0),
  approved: integer('approved'), // time of approval; the quote cannot change afterwards
  approver: text('approver').notNull().default('')
});

export const trips = sqliteTable('trips', {
  id: text('id').primaryKey(),
  token: text('token').notNull().unique(),
  created: integer('created').notNull(),
  updated: integer('updated').notNull(),
  data: text('data').notNull(),
  expires: text('expires').notNull(),
  revoked: integer('revoked').notNull().default(0)
});

// Files live in R2 under private/, which no public route can reach.
export const documents = sqliteTable('documents', {
  id: text('id').primaryKey(),
  trip: text('trip').notNull(),
  name: text('name').notNull(),
  type: text('type').notNull(),
  size: integer('size').notNull(),
  added: integer('added').notNull()
});

export const payments = sqliteTable('payments', {
  id: text('id').primaryKey(),
  quote: text('quote').notNull().unique(),
  provider: text('provider').notNull(),
  amount: integer('amount').notNull(), // rupees
  status: text('status').notNull(), // pending | paid
  live: integer('live').notNull().default(0),
  created: integer('created').notNull(),
  updated: integer('updated').notNull()
});
