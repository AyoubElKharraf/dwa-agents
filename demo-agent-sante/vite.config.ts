import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite'

function jsonResponse(res: Parameters<Connect.NextHandleFunction>[1], status: number, error: string) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify({ error }))
}

/**
 * Middleware Vite exposant `/api/claude` côté serveur de développement/preview.
 * Maintient la clé API Anthropic hors du bundle client navigateur.
 */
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

      const postToAnthropic = async (attempt = 1): Promise<void> => {
        try {
          const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            signal: AbortSignal.timeout(45000),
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
          const text = await anthropicRes.text()
          res.statusCode = anthropicRes.status
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          res.end(text)
        } catch (error: unknown) {
          if (attempt < 2) {
            await postToAnthropic(attempt + 1)
            return
          }
          console.error('Anthropic Claude request failed', error)
          jsonResponse(res, 502, 'Impossible de joindre l’API Anthropic Claude.')
        }
      }

      void postToAnthropic()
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

/** Lit `.env` à la racine du dépôt en tolérant les espaces autour du signe `=` et les clés avec tirets. */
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
    plugins: [react(), tailwindcss(), anthropicClaudePlugin(anthropicKey)],
    server: {
      host: true,
      port: 5173,
      allowedHosts: true,
    },
    preview: {
      host: true,
      port: 4173,
      allowedHosts: true,
    },
  }
})
