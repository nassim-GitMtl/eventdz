// Apple Push Notification service, over HTTP/2 with a token (.p8) key.
// Node built-ins only, so the worker needs no extra dependency.
import { createPrivateKey, createSign } from 'node:crypto'
import { connect, type ClientHttp2Session } from 'node:http2'

export interface ApnsConfig { key: string; keyId: string; teamId: string; bundleId: string }

/** Reads APNS_KEY (the .p8 contents, "\n" escapes allowed), APNS_KEY_ID, APNS_TEAM_ID and APNS_BUNDLE_ID. */
export function apnsConfigFromEnv(env: Record<string, string | undefined> = process.env): ApnsConfig | null {
  const key = env.APNS_KEY?.replace(/\\n/g, '\n').trim()
  if (!key || !env.APNS_KEY_ID || !env.APNS_TEAM_ID) return null
  return { key, keyId: env.APNS_KEY_ID, teamId: env.APNS_TEAM_ID, bundleId: env.APNS_BUNDLE_ID || 'com.eventdz.mobile' }
}

const base64url = (input: string | Buffer) => Buffer.from(input).toString('base64url')

/** The provider token: an ES256 JWT, valid for up to an hour. */
export function apnsJwt(config: Pick<ApnsConfig, 'key' | 'keyId' | 'teamId'>, nowSeconds = Math.floor(Date.now() / 1000)): string {
  const header = base64url(JSON.stringify({ alg: 'ES256', kid: config.keyId }))
  const claims = base64url(JSON.stringify({ iss: config.teamId, iat: nowSeconds }))
  const signature = createSign('SHA256').update(`${header}.${claims}`).sign({ key: createPrivateKey(config.key), dsaEncoding: 'ieee-p1363' })
  return `${header}.${claims}.${base64url(signature)}`
}

/**
 * What the lock screen shows. Message text stays private: chats only say a
 * message arrived, as for browser push.
 */
export function apnsPayload(notification: { id: string; type: string; title: string; body: string | null }, url: string) {
  const isMessage = notification.type === 'new_message'
  return {
    aps: {
      alert: isMessage ? { title: 'Nouveau message', body: 'Ouvrez EventDZ pour le lire.' } : { title: notification.title.slice(0, 120), body: (notification.body ?? '').slice(0, 240) },
      sound: 'default',
      'thread-id': isMessage ? 'messages' : notification.type,
      ...(notification.type === 'urgent_announcement' ? { 'interruption-level': 'time-sensitive' } : {}),
    },
    id: notification.id,
    url,
  }
}

export type ApnsResult = 'sent' | 'gone' | 'failed'

/** Sends to many devices over one connection per environment, then closes. */
export class ApnsSender {
  private sessions = new Map<string, ClientHttp2Session>()
  private token: { value: string; at: number } | null = null
  private config: ApnsConfig
  constructor(config: ApnsConfig) { this.config = config }

  private jwt() {
    const now = Math.floor(Date.now() / 1000)
    if (!this.token || now - this.token.at > 45 * 60) this.token = { value: apnsJwt(this.config, now), at: now }
    return this.token.value
  }

  private session(environment: 'production' | 'sandbox') {
    const existing = this.sessions.get(environment)
    if (existing && !existing.closed && !existing.destroyed) return existing
    const session = connect(environment === 'sandbox' ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com')
    session.on('error', () => this.sessions.delete(environment))
    this.sessions.set(environment, session)
    return session
  }

  send(deviceToken: string, environment: 'production' | 'sandbox', payload: object, options: { collapseId?: string } = {}): Promise<ApnsResult> {
    return new Promise(resolve => {
      let settled = false
      const done = (result: ApnsResult) => { if (!settled) { settled = true; resolve(result) } }
      try {
        const request = this.session(environment).request({
          ':method': 'POST', ':path': `/3/device/${deviceToken}`,
          authorization: `bearer ${this.jwt()}`, 'apns-topic': this.config.bundleId,
          'apns-push-type': 'alert', 'apns-priority': '10', 'apns-expiration': String(Math.floor(Date.now() / 1000) + 3600),
          ...(options.collapseId ? { 'apns-collapse-id': options.collapseId.slice(0, 64) } : {}),
        })
        let status = 0
        let body = ''
        request.setTimeout(5000, () => { request.close(); done('failed') })
        request.on('response', headers => { status = Number(headers[':status']) })
        request.on('data', chunk => { body += chunk })
        request.on('end', () => {
          if (status === 200) return done('sent')
          // 410: the app was removed. 400 BadDeviceToken: a token from the other environment or garbage.
          if (status === 410 || (status === 400 && /BadDeviceToken|DeviceTokenNotForTopic/.test(body))) return done('gone')
          done('failed')
        })
        request.on('error', () => done('failed'))
        request.end(JSON.stringify(payload))
      } catch { done('failed') }
    })
  }

  close() {
    for (const session of this.sessions.values()) session.close()
    this.sessions.clear()
  }
}
