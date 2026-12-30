export function groupLink(input: string) {
  const match = /^https:\/\/chat\.whatsapp\.com\/([A-Za-z0-9_-]{10,64})(?:\?[^\s]*)?$/.exec(input.trim())
  return match ? 'https://chat.whatsapp.com/' + match[1] : null
}

export function contactCards(contacts: { name: string; phone: string }[]) {
  return contacts.map(({ name, phone }) => {
    const label = name.replace(/[\r\n]+/g, ' ').replace(/[\\;,]/g, '\\$&')
    return ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + label, 'N:' + label + ';;;;',
      'TEL;TYPE=CELL:' + phone, 'END:VCARD', ''].join('\r\n')
  }).join('')
}

export function uniqueContacts<T extends { phone: string }>(contacts: T[]) {
  return [...new Map(contacts.filter(c => c.phone).map(c => [c.phone, c])).values()]
}
