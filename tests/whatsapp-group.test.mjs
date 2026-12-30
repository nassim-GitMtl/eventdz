import test from 'node:test'
import assert from 'node:assert/strict'
import { contactCards, groupLink, uniqueContacts } from '../src/lib/whatsapp-group.ts'

test('only WhatsApp group links are clickable', () => {
  const url = 'https://chat.whatsapp.com/AbC123456789'
  assert.equal(groupLink(url + '?mode=share'), url)
  assert.equal(groupLink('https://chat.whatsapp.com.example.org/AbC123456789'), null)
  assert.equal(groupLink('https://chat.whatsapp.com/'), null)
  assert.equal(groupLink('javascript:alert(1)'), null)
})

test('contact export removes empty and repeated numbers and escapes names', () => {
  const phone = '+213555000000'
  const contacts = uniqueContacts([{ name: 'A', phone }, { name: 'B, C;\nTEL:123', phone }, { name: 'D', phone: '' }])
  assert.equal(contacts.length, 1)
  const vcf = contactCards(contacts)
  assert.equal(vcf.split('\r\n').filter(l => l.startsWith('TEL')).length, 1)
  assert.ok(vcf.includes('TEL;TYPE=CELL:' + phone))
  assert.ok(vcf.includes('B\\, C\\; TEL:123'))
})
