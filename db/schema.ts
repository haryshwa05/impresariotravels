import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const portal = sqliteTable('portal', {
  id: integer('id').primaryKey(),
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
  alert: text('alert').notNull().default('off')
});

export const limits = sqliteTable('limits', {
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  reset: integer('reset').notNull()
});
