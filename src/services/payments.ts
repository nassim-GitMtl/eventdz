import { createSupabaseClient } from '@/lib/supabase'

const PROOF_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf',
}

export async function submitPaymentProof(participantId: string, eventId: string, file: File, notes: string) {
  const extension = PROOF_TYPES[file.type]
  if (!extension || file.size === 0 || file.size > 10 * 1024 * 1024) {
    throw new Error('Choisissez un fichier JPG, PNG, WebP ou PDF de moins de 10 Mo.')
  }
  const supabase = createSupabaseClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) throw new Error('Veuillez vous reconnecter.')
  const path = `${user.id}/${eventId}/${crypto.randomUUID()}.${extension}`
  const { error: uploadError } = await supabase.storage.from('payment-proofs').upload(path, file, {
    contentType: file.type, upsert: false,
  })
  if (uploadError) throw uploadError
  const { error } = await supabase.rpc('submit_payment_proof', {
    participant_id: participantId, object_path: path, proof_notes: notes.trim(),
  })
  if (error) {
    await supabase.storage.from('payment-proofs').remove([path])
    throw error
  }
}

export async function getPaymentProofUrl(participantId: string) {
  const supabase = createSupabaseClient()
  const { data: payment, error: paymentError } = await supabase.from('payments')
    .select('id').eq('participant_id', participantId).eq('status', 'proof_uploaded').order('created_at', { ascending: false }).limit(1).single()
  if (paymentError) throw paymentError
  const { data: proof, error: proofError } = await supabase.from('payment_proofs')
    .select('file_url').eq('payment_id', payment.id).order('created_at', { ascending: false }).limit(1).single()
  if (proofError) throw proofError
  const marker = '/storage/v1/object/public/payment-proofs/'
  const path = proof.file_url.includes(marker)
    ? decodeURIComponent(proof.file_url.split(marker)[1]) : proof.file_url
  if (!path || path.startsWith('http') || path.includes('..')) throw new Error('Fichier de paiement invalide.')
  const { data, error } = await supabase.storage.from('payment-proofs').createSignedUrl(path, 300)
  if (error) throw error
  return data.signedUrl
}
