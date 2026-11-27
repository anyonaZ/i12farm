#!/usr/bin/env node
// i12farm · create (or promote) an admin account on a fresh production database.
// No seed data needed. The password is hashed like the app does (scrypt) and never stored in plain text.
//
//   DATABASE_URL="<direct connection string>" node scripts/create-admin.mjs
//
// Asks for name, phone and/or email, and a password (hidden while typing).
// If the phone or email already belongs to an account, that account is made admin instead
// (its password is left as it is).

import { randomBytes, scrypt } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
for (const name of ['.env.local', '.env']) {
  const file = join(ROOT, name);
  if (!existsSync(file)) continue;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}
if (!process.env.DATABASE_URL) {
  console.error('Set DATABASE_URL first (use the direct, non-pooler string).');
  process.exit(1);
}

const tty = Boolean(process.stdin.isTTY);
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: tty });
let muted = false;
const write = rl._writeToOutput?.bind(rl);
if (write) rl._writeToOutput = (s) => write(muted && s !== '\r\n' && s !== '\n' ? '' : s);
const lines = rl[Symbol.asyncIterator]();
async function ask(q) {
  process.stdout.write(q);
  const { value } = await lines.next();
  return (value ?? '').trim();
}
async function askHidden(q) {
  muted = tty;
  const answer = await ask(q);
  muted = false;
  if (tty) process.stdout.write('\n');
  return answer;
}

function normalisePhone(input) {
  if (!input) return null;
  let d = input.replace(/[\s\-()]/g, '').replace(/^\+/, '');
  if (/^0[17]\d{8}$/.test(d)) d = '254' + d.slice(1);
  if (/^[17]\d{8}$/.test(d)) d = '254' + d;
  return /^254[17]\d{8}$/.test(d) ? d : undefined;
}

const hash = (password) =>
  new Promise((resolve, reject) => {
    const salt = randomBytes(16);
    scrypt(password.normalize('NFKC'), salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(`scrypt$16384$8$1$${salt.toString('base64')}$${key.toString('base64')}`),
    );
  });

const fullName = await ask('Full name: ');
const phoneIn = await ask('Phone (07XXXXXXXX, Enter to skip): ');
const phone = normalisePhone(phoneIn);
if (phone === undefined) {
  console.error('That phone number is not a Kenyan mobile number.');
  process.exit(1);
}
const emailIn = (await ask('Email (Enter to skip): ')).toLowerCase();
const email = emailIn || null;
if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error('That email address does not look right.');
  process.exit(1);
}
if (!phone && !email) {
  console.error('Give a phone number, an email, or both.');
  process.exit(1);
}

const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false, onnotice: () => {} });
try {
  const [existing] = await sql`
    select id from auth.users
    where (${phone}::text is not null and phone = ${phone}) or (${email}::text is not null and email = ${email})
    limit 1`;

  let id;
  if (existing) {
    id = existing.id;
    console.log('An account with that phone/email exists; making it admin (password unchanged).');
  } else {
    const password = await askHidden('Password (8+ characters): ');
    const again = await askHidden('Password again: ');
    if (password !== again) throw new Error('The passwords do not match.');
    if (password.length < 8) throw new Error('The password must be at least 8 characters.');
    const passwordHash = await hash(password);
    [{ id }] = await sql`
      insert into auth.users (email, email_verified_at, phone, phone_verified_at, password_hash, password_changed_at, meta)
      values (${email}, ${email ? sql`now()` : null}, ${phone}, ${phone ? sql`now()` : null},
              ${passwordHash}, now(), ${sql.json({ full_name: fullName || null })})
      returning id`;
  }

  await sql`
    update public.profiles
    set roles = (select array(select distinct unnest(roles || array['admin','buyer']::public.user_role[]))),
        full_name = coalesce(nullif(${fullName}, ''), full_name)
    where id = ${id}`;
  const [p] = await sql`select full_name, roles from public.profiles where id = ${id}`;
  if (!p) throw new Error('The account was created but has no profile row (check the migrations ran).');
  console.log(`Done: ${p.full_name ?? '(no name)'} · ${phone ?? ''} ${email ?? ''} · roles ${p.roles.join(', ')}`);
  console.log('Sign in on the site with that phone or email and password, then open /admin.');
} catch (err) {
  console.error('Failed:', err.message);
  process.exitCode = 1;
} finally {
  rl.close();
  await sql.end();
}
