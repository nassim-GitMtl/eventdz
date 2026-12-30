import { createSupabaseClient } from '@/lib/supabase'
import type { OrganizerRegistration, PaymentEntry, RegistrationExtra } from '@/types'

// Organizer payment actions. Every write is a database function that checks the
// caller organizes the outing; errors are thrown as-is for paymentErrorMessage().

export async function recordPayment(registrationId: string, amount: number, method: string, note: string): Promise<void> {
  const { error } = await createSupabaseClient().rpc('record_payment', { registration_id: registrationId, amount, method, note: note.trim() || null })
  if (error) throw error
}

export async function correctPayment(paymentId: string, amount: number, method: string, note: string): Promise<void> {
  const { error } = await createSupabaseClient().rpc('correct_payment', { payment_id: paymentId, amount, method, note: note.trim() || null })
  if (error) throw error
}

export async function voidPayment(paymentId: string, reason: string): Promise<void> {
  const { error } = await createSupabaseClient().rpc('void_payment', { payment_id: paymentId, reason: reason.trim() || null })
  if (error) throw error
}

export async function addRegistrationExtra(registrationId: string, label: string, amount: number): Promise<void> {
  const { error } = await createSupabaseClient().rpc('add_registration_extra', { registration_id: registrationId, label, amount })
  if (error) throw error
}

export async function removeRegistrationExtra(extraId: string): Promise<void> {
  const { error } = await createSupabaseClient().rpc('remove_registration_extra', { extra_id: extraId })
  if (error) throw error
}

export async function sendPaymentReminder(registrationId: string): Promise<void> {
  const { error } = await createSupabaseClient().rpc('send_payment_reminder', { registration_id: registrationId })
  if (error) throw error
}

export async function sendPaymentReminders(eventId: string): Promise<{ sent: number; skipped: number }> {
  const { data, error } = await createSupabaseClient().rpc('send_payment_reminders', { target_event: eventId })
  if (error) throw error
  const result = (data ?? {}) as { sent?: number; skipped?: number }
  return { sent: Number(result.sent ?? 0), skipped: Number(result.skipped ?? 0) }
}

export async function getOrganizerRegistrations(eventId?: string): Promise<OrganizerRegistration[]> {
  const { data, error } = await createSupabaseClient().rpc('get_organizer_registrations', eventId ? { target_event: eventId } : {})
  if (error) throw error
  return ((data ?? []) as unknown as OrganizerRegistration[]).map(row => ({
    ...row,
    amount_paid: row.amount_paid == null ? null : Number(row.amount_paid),
    extras_total: Number(row.extras_total ?? 0),
    last_reminder_at: row.last_reminder_at ?? null,
    event: {
      ...row.event,
      price: Number(row.event.price ?? 0),
      deposit_amount: row.event.deposit_amount == null ? null : Number(row.event.deposit_amount),
      payment_methods: row.event.payment_methods ?? [],
    },
  }))
}

export async function getRegistrationLedger(registrationId: string): Promise<{ payments: PaymentEntry[]; extras: RegistrationExtra[] }> {
  const supabase = createSupabaseClient()
  const [payments, extras] = await Promise.all([
    supabase.from('payments').select('*').eq('participant_id', registrationId)
      .in('status', ['confirmed', 'rejected', 'proof_uploaded']).order('created_at', { ascending: false }),
    supabase.from('registration_extras').select('*').eq('participant_id', registrationId).order('created_at'),
  ])
  if (payments.error) throw payments.error
  if (extras.error) throw extras.error
  return {
    payments: ((payments.data ?? []) as unknown as PaymentEntry[]).map(row => ({ ...row, amount: Number(row.amount) })),
    extras: ((extras.data ?? []) as unknown as RegistrationExtra[]).map(row => ({ ...row, amount: Number(row.amount) })),
  }
}
