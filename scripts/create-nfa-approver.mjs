#!/usr/bin/env node
/**
 * Creates one NFA approver login (Dean, Assistant Director or Director).
 *   node scripts/create-nfa-approver.mjs DEAN email@example.com
 *
 * The printed name and designation are fixed in src/modules/nfa/nfa.service.js.
 * No password is set or printed: the person uses "Forgot Password" on the login
 * page to choose their own. An email that already has an account is refused.
 */
import { randomUUID } from "node:crypto";

import hodPrisma from "../src/config/prisma.hod.js";
import { NFA_ONLY_ROLES } from "../src/shared/constants.js";

const [role, rawEmail] = process.argv.slice(2);
const email = rawEmail?.trim().toLowerCase();

if (!NFA_ONLY_ROLES.includes(role) || !email?.includes("@")) {
  console.error(`Usage: create-nfa-approver.mjs <${NFA_ONLY_ROLES.join("|")}> <email>`);
  process.exit(1);
}

const existing = await hodPrisma.user_accounts.findFirst({
  where: { OR: [{ email }, { username: email }] },
});
if (existing) {
  console.error(`${email} already has a ${existing.role} account. Nothing was changed.`);
  process.exit(1);
}

const now = new Date();
await hodPrisma.user_accounts.create({
  data: {
    id: randomUUID(),
    username: email,
    email,
    role,
    updatedAt: now,
  },
});
console.log(`Created ${role} login for ${email}. They set a password with "Forgot Password".`);
process.exit(0);
