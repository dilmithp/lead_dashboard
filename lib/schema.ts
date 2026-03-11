import { pgTable, serial, text, timestamp, integer } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

export const agents = pgTable('agents', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  tp: text('tp').notNull(),
  branch: text('branch').notNull(), // e.g. "Colombo", "Galle"
  agentCode: text('agent_code').unique().notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const branches = pgTable('branches', {
  id: serial('id').primaryKey(),
  placeId: text('place_id').unique(),
  name: text('name').notNull(),
  company: text('company').notNull(),
  location: text('location').notNull(),
  lat: text('lat'),
  lng: text('lng'),
  address: text('address'),
  phone: text('phone'),
  rating: text('rating'),
  hours: text('hours'),
  website: text('website'),
  mapsUrl: text('maps_url'),
  raw: text('raw'),
  assignedAgentId: integer('assigned_agent_id').references(() => agents.id),
  createdAt: timestamp('created_at').defaultNow(),
});

export const agentsRelations = relations(agents, ({ many }) => ({
  leads: many(branches),
}));

export const branchesRelations = relations(branches, ({ one }) => ({
  agent: one(agents, {
    fields: [branches.assignedAgentId],
    references: [agents.id],
  }),
}));
