'use client'

import { useState } from 'react'
import { Mail, MessageSquare, AlertTriangle } from 'lucide-react'
import { Input, Textarea, Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import toast from 'react-hot-toast'

export default function ContactPage() {
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name || !form.email || !form.message) {
      toast.error('Remplissez tous les champs requis')
      return
    }
    setLoading(true)
    // Simulate sending
    await new Promise(r => setTimeout(r, 1000))
    setSent(true)
    setLoading(false)
    toast.success('Message envoyé ! Nous répondrons sous 24h.')
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <div className="text-center mb-8">
        <span className="text-4xl">💬</span>
        <h1 className="text-2xl font-bold text-gray-900 mt-3 mb-2">Contactez-nous</h1>
        <p className="text-gray-500">Notre équipe vous répond sous 24 heures.</p>
      </div>

      <div className="grid sm:grid-cols-3 gap-4 mb-8">
        {[
          { icon: <Mail className="w-5 h-5" />, label: 'Email', value: 'support@event-dz.com' },
          { icon: <MessageSquare className="w-5 h-5" />, label: 'WhatsApp', value: '+213 555 000 000' },
          { icon: <AlertTriangle className="w-5 h-5" />, label: 'Urgence', value: 'urgence@event-dz.com' },
        ].map((c, i) => (
          <div key={i} className="bg-white rounded-xl border border-gray-100 p-4 text-center">
            <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center text-orange-500 mx-auto mb-2">
              {c.icon}
            </div>
            <p className="text-xs text-gray-500 mb-1">{c.label}</p>
            <p className="text-sm font-medium text-gray-900">{c.value}</p>
          </div>
        ))}
      </div>

      {sent ? (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-8 text-center">
          <span className="text-4xl">✅</span>
          <h2 className="font-bold text-green-800 mt-3 mb-2">Message envoyé !</h2>
          <p className="text-green-700 text-sm">Nous vous répondrons dans les 24 heures.</p>
          <Button className="mt-4" onClick={() => setSent(false)}>Envoyer un autre message</Button>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3">
              <Input label="Nom" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required />
              <Input label="Email" type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} required />
            </div>
            <Select
              label="Sujet"
              value={form.subject}
              onChange={e => setForm(p => ({ ...p, subject: e.target.value }))}
              options={[
                { value: 'support', label: '🛠 Support technique' },
                { value: 'report', label: '🚨 Signaler un problème' },
                { value: 'organizer', label: '🎫 Devenir organisateur' },
                { value: 'partnership', label: '🤝 Partenariat' },
                { value: 'other', label: '💬 Autre' },
              ]}
              placeholder="Choisir un sujet"
            />
            <Textarea label="Message" value={form.message} onChange={e => setForm(p => ({ ...p, message: e.target.value }))} placeholder="Décrivez votre demande..." rows={5} required />
            <Button type="submit" fullWidth loading={loading} size="lg">Envoyer le message</Button>
          </form>
        </div>
      )}
    </div>
  )
}
