import { DISCORD_ID } from '../data/socials'

export type Activity = {
  id?: string
  type: number
  name: string
  details?: string
  state?: string
  application_id?: string
  timestamps?: { start?: number; end?: number }
  assets?: { large_image?: string; large_text?: string; small_image?: string; small_text?: string }
  emoji?: { name: string; id?: string }
}

export type Presence = {
  discord_user: { id: string; username: string; global_name?: string; avatar?: string }
  discord_status: 'online' | 'idle' | 'dnd' | 'offline'
  activities: Activity[]
  listening_to_spotify: boolean
  spotify: {
    song: string
    artist: string
    album_art_url: string
    track_id: string
    timestamps: { start: number; end: number }
  } | null
}

/**
 * Loads the Discord presence from Lanyard and keeps it up to date over a WebSocket.
 * Reconnects after a drop, at most a few times. onMissing runs if Lanyard doesn't track the user.
 */
export function subscribe(onData: (p: Presence) => void, onMissing: () => void) {
  let beat: ReturnType<typeof setInterval> | undefined
  let retry = 0

  fetch(`https://api.lanyard.rest/v1/users/${DISCORD_ID}`)
    .then((r) => r.json())
    // Lanyard only tracks users who are on its Discord server.
    .then((j) => (j.success ? onData(j.data) : j.error?.code === 'user_not_monitored' && onMissing()))
    .catch(() => {})

  /** Opens the WebSocket, subscribes to the user and answers Lanyard's heartbeat. */
  function connect() {
    let ws: WebSocket
    try {
      ws = new WebSocket('wss://api.lanyard.rest/socket')
    } catch {
      return
    }
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data)
      // Lanyard ops: 0 = event, 1 = hello, 2 = initialize, 3 = heartbeat.
      if (msg.op === 1) {
        clearInterval(beat)
        beat = setInterval(() => ws.send(JSON.stringify({ op: 3 })), msg.d.heartbeat_interval)
        ws.send(JSON.stringify({ op: 2, d: { subscribe_to_id: DISCORD_ID } }))
      } else if (msg.op === 0 && (msg.t === 'INIT_STATE' || msg.t === 'PRESENCE_UPDATE')) {
        retry = 0
        onData(msg.d)
      }
    }
    ws.onclose = () => {
      clearInterval(beat)
      if (retry++ > 5) return
      setTimeout(connect, 2000 * retry)
    }
  }

  connect()
}

/**
 * The image URL of an activity (large or small asset), for Discord media, Spotify and app assets.
 * Null if the activity has no image.
 */
export function activityImage(a: Activity, small = false) {
  const img = small ? a.assets?.small_image : a.assets?.large_image
  if (!img) return null
  if (img.startsWith('mp:')) return `https://media.discordapp.net/${img.slice(3)}`
  if (img.startsWith('spotify:')) return `https://i.scdn.co/image/${img.slice(8)}`
  if (a.application_id) return `https://cdn.discordapp.com/app-assets/${a.application_id}/${img}.png`
  return null
}

/** Formats milliseconds as m:ss, or h:mm:ss from one hour on. */
export function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}
