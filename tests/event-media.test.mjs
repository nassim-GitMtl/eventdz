import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { eventMediaErrors, socialLink } from '../src/lib/event-media.ts'

test('event photos require one cover, allow two extras, and count saved images', () => {
  const photo = { type: 'image/jpeg', size: 1000 }
  assert.ok(eventMediaErrors([], 0, []).images)
  assert.deepEqual(eventMediaErrors([], 0, [], false), {})
  assert.deepEqual(eventMediaErrors([photo, photo], 1, []), {})
  assert.ok(eventMediaErrors([photo, photo, photo], 1, []).images)
  assert.ok(eventMediaErrors([{ type: 'image/svg+xml', size: 1 }], 0, []).images)
  assert.ok(eventMediaErrors([{ type: 'image/jpeg', size: 11 * 1024 * 1024 }], 0, []).images)
})

test('social links allow known HTTPS platforms and reject unsafe or spoofed addresses', () => {
  for (const link of ['https://www.instagram.com/trips', 'https://wa.me/213555555555', 'https://youtu.be/example']) assert.ok(socialLink(link))
  for (const link of ['javascript:alert(1)', 'http://facebook.com/a', 'https://facebook.com.evil.test/a', 'https://user:pass@instagram.com/a', 'https://instagram.com:8443/a']) assert.equal(socialLink(link), null)
  assert.ok(eventMediaErrors([], 1, ['https://evil.test']).social_links)
})

test('database enforces photo limits, required cover on submission, and safe social links', async () => {
  const db = new PGlite()
  try {
    await db.exec(`CREATE TABLE events (id uuid PRIMARY KEY, status text DEFAULT 'draft');
      CREATE TABLE event_images (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid REFERENCES events(id), is_cover boolean DEFAULT false);`)
    const migration = await readFile(new URL('../supabase/migrations/202612050003_event_media.sql', import.meta.url), 'utf8')
    await db.exec(migration)
    await db.exec(migration)
    const id = '10000000-0000-0000-0000-000000000001'
    await db.query('INSERT INTO events(id) VALUES ($1)', [id])
    await assert.rejects(db.query("UPDATE events SET status='pending_approval' WHERE id=$1", [id]), /photo principale/)
    await db.query('INSERT INTO event_images(event_id,is_cover) VALUES ($1,true),($1,false),($1,false)', [id])
    await assert.rejects(db.query('INSERT INTO event_images(event_id) VALUES ($1)', [id]), /Trois photos/)
    await db.query("UPDATE events SET status='pending_approval',social_links=ARRAY['https://instagram.com/trips'] WHERE id=$1", [id])
    await assert.rejects(db.query('DELETE FROM event_images WHERE event_id=$1 AND is_cover', [id]), /brouillon/)
    await assert.rejects(db.query("UPDATE events SET social_links=ARRAY['javascript:alert(1)'] WHERE id=$1", [id]), /events_social_links_valid/)
  } finally { await db.close() }
})
