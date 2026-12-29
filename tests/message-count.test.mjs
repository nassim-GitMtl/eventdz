import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const source = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8')

test('the activity counter also counts unread messages', async () => {
  const activity = await source('src/contexts/ActivityContext.tsx')
  assert.match(activity, /unreadMessages/)
  assert.match(activity, /\.eq\('type', 'new_message'\)/)
  assert.match(activity, /\.eq\('is_read', false\)/)
})

test('the Messages tab shows the count', async () => {
  for (const file of ['src/components/layout/BottomNav.tsx', 'src/components/layout/TopNav.tsx']) {
    const nav = await source(file)
    assert.match(nav, /unreadMessages/, file)
    assert.match(nav, /useActivity\(\)/, file)
    assert.match(nav, /unreadMessages > 99 \? '99\+' : unreadMessages/, `${file} caps the count`)
    assert.match(nav, /`\$\{[^`]+\}, \$\{unreadMessages\} non lus`/, `${file} says the count out loud`)
  }
})

test('opening a conversation clears its message alerts', async () => {
  const messages = await source('src/app/messages/page.tsx')
  assert.match(messages, /from\('notifications'\)\s*\.update\(\{ is_read: true \}\)/)
  assert.match(messages, /\.eq\('type', 'new_message'\)/)
  assert.match(messages, /\.eq\('data->>chat_id', /)
  assert.match(messages, /refresh(Activity)?\(\)/)
  assert.match(messages, /useActivity\(\)/)
})
