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
