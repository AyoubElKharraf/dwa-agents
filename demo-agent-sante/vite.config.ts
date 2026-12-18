import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite'

const MAX_TEXT_LENGTH = 4000

function jsonResponse(res: Parameters<Connect.NextHandleFunction>[1], status: number, error: string) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify({ error }))
}

function escapeXml(text: string): string {
  return text.replace(/[<>&'"]/g, (character) => {
    const entities: Record<string, string> = {
      '<': '&lt;',
      '>': '&gt;',
      '&': '&amp;',
      "'": '&apos;',
      '"': '&quot;',
    }
    return entities[character]
  })
}

function azureSpeechPlugin(env: Record<string, string>): Plugin {
  const speechKey = env.AZURE_SPEECH_KEY?.trim()
  const speechRegion = env.AZURE_SPEECH_REGION?.trim().toLowerCase()
  const configuredVoice = env.AZURE_SPEECH_VOICE?.trim()
  const voice = configuredVoice === 'ar-MA-JamalNeural' ? configuredVoice : 'ar-MA-MounaNeural'

  const handler: Connect.NextHandleFunction = (req, res, next) => {
    if (req.method !== 'POST') {
      next()
      return
    }

    if (!speechKey || !speechRegion || !/^[a-z0-9]+$/.test(speechRegion)) {
      jsonResponse(res, 503, 'Azure Speech n’est pas configuré. Ajoute la clé et la région dans .env.local.')
      return
    }

    let body = ''
    let tooLarge = false
    req.setEncoding('utf8')
    req.on('data', (chunk: string) => {
      if (tooLarge) return
      body += chunk
      if (body.length > MAX_TEXT_LENGTH * 3) {
        tooLarge = true
        jsonResponse(res, 413, 'Le texte à lire est trop long.')
      }
    })
    req.on('end', () => {
      if (tooLarge) return

      let text: unknown
      try {
        text = (JSON.parse(body) as { text?: unknown }).text
      } catch {
        jsonResponse(res, 400, 'La requête audio est invalide.')
        return
      }
      if (typeof text !== 'string' || !text.trim() || text.length > MAX_TEXT_LENGTH) {
        jsonResponse(res, 400, `Le texte doit contenir entre 1 et ${MAX_TEXT_LENGTH} caractères.`)
        return
      }

      const ssml = `<speak version="1.0" xml:lang="ar-MA"><voice name="${voice}"><prosody rate="-5%">${escapeXml(text.trim())}</prosody></voice></speak>`
      void fetch(`https://${speechRegion}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': speechKey,
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
          'User-Agent': 'MarocPulse-Sante',
        },
        body: ssml,
      }).then(async (speechResponse) => {
        if (!speechResponse.ok) {
          console.error(`Azure Speech request failed with status ${speechResponse.status}`)
          jsonResponse(res, 502, 'Azure Speech n’a pas pu générer la voix. Vérifie la clé et la région Azure.')
          return
        }
        res.statusCode = 200
        res.setHeader('Content-Type', 'audio/mpeg')
        res.setHeader('Cache-Control', 'no-store')
        res.end(Buffer.from(await speechResponse.arrayBuffer()))
      }).catch((error: unknown) => {
        console.error('Azure Speech request failed', error)
        jsonResponse(res, 502, 'Impossible de joindre Azure Speech. Vérifie ta connexion internet.')
      })
    })
  }

  return {
    name: 'marocpulse-azure-speech',
    configureServer(server) {
      server.middlewares.use('/api/tts', handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/tts', handler)
    },
  }
}

function anthropicClaudePlugin(apiKey: string | undefined): Plugin {
  const key = apiKey?.trim()

  const handler: Connect.NextHandleFunction = (req, res, next) => {
    if (req.method !== 'POST') {
      next()
      return
    }

    if (!key) {
      jsonResponse(res, 503, 'Clé API Anthropic non configurée (ANTHEROPIA-CLAUDECODE ou ANTHROPIC_API_KEY).')
      return
    }

    let body = ''
    req.setEncoding('utf8')
    req.on('data', (chunk: string) => {
      body += chunk
    })
    req.on('end', () => {
      let payload: { system?: string; messages?: Array<{ role: string; content: string }>; model?: string; max_tokens?: number }
      try {
        payload = JSON.parse(body)
      } catch {
        jsonResponse(res, 400, 'Requête JSON invalide.')
        return
      }

      fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: payload.model || 'claude-sonnet-4-6',
          max_tokens: payload.max_tokens || 1024,
          ...(payload.system ? { system: payload.system } : {}),
          messages: payload.messages || [],
        }),
      })
        .then(async (anthropicRes) => {
          const text = await anthropicRes.text()
          res.statusCode = anthropicRes.status
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          res.end(text)
        })
        .catch((error: unknown) => {
          console.error('Anthropic Claude request failed', error)
          jsonResponse(res, 502, 'Impossible de joindre l’API Anthropic Claude.')
        })
    })
  }

  return {
    name: 'marocpulse-anthropic-claude',
    configureServer(server) {
      server.middlewares.use('/api/claude', handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/claude', handler)
    },
  }
}

function readKeyFromRootEnv(): string | undefined {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '..', '.env'),
    path.resolve(import.meta.dirname ?? process.cwd(), '..', '.env'),
  ]
  for (const envPath of candidates) {
    try {
      const raw = fs.readFileSync(envPath, 'utf8')
      for (const line of raw.split(/\r?\n/)) {
        const idx = line.indexOf('=')
        if (idx === -1) continue
        const k = line.slice(0, idx).trim()
        const v = line.slice(idx + 1).trim()
        if ((k === 'ANTHEROPIA-CLAUDECODE' || k === 'ANTHROPIC_API_KEY') && v) {
          return v
        }
      }
    } catch {
      // ignore
    }
  }
  return undefined
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const rootEnv = loadEnv(mode, path.resolve(process.cwd(), '..'), '')
  const anthropicKey =
    env['ANTHEROPIA-CLAUDECODE'] ||
    rootEnv['ANTHEROPIA-CLAUDECODE'] ||
    env.ANTHROPIC_API_KEY ||
    rootEnv.ANTHROPIC_API_KEY ||
    readKeyFromRootEnv()

  return {
    plugins: [react(), tailwindcss(), azureSpeechPlugin(env), anthropicClaudePlugin(anthropicKey)],
  }
})
