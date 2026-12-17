import https from 'node:https'
import { checkServerIdentity } from 'node:tls'
import { createHash, X509Certificate } from 'node:crypto'

// Verify both public PKI and the EC2 public key. A recycled IP must never
// receive admin passwords. Certbot renews with --reuse-key.
const origin = '15.207.112.36'
const pin = 'iW4OQ9xt/ZSkS08AxM3RWCE1ai+nR04HBQ9DXf4iOr8='

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  const url = new URL(req.url, 'https://desora-blush.vercel.app')
  const resource = url.searchParams.get('resource') || req.query?.resource || url.pathname.slice(1)
  url.searchParams.delete('resource')
  if (typeof resource !== 'string' || !/^(api|media)\/[\w./ -]+$/.test(resource) || resource.includes('..')) {
    return res.status(400).end()
  }
  const path = '/' + resource.replace(/\/+$/, '') + (resource.startsWith('api/') ? '/' : '')
  const headers = {}
  for (const name of ['content-type', 'authorization', 'accept']) {
    if (req.headers[name]) headers[name] = req.headers[name]
  }
  return new Promise(resolve => {
    const fail = () => {
      if (!res.headersSent) res.status(502).json({ detail: 'Desora server unavailable. Please retry.' })
      else res.end()
      resolve()
    }
    const upstream = https.request({
      hostname: origin, path: encodeURI(path) + url.search, method: req.method, headers,
      timeout: 20000,
      checkServerIdentity(host, cert) {
        const error = checkServerIdentity(origin, cert)
        if (error) return error
        const key = new X509Certificate(cert.raw).publicKey.export({type:'spki', format:'der'})
        if (createHash('sha256').update(key).digest('base64') !== pin) return new Error('Origin changed')
      },
    }, response => {
      res.statusCode = response.statusCode
      for (const name of ['content-type', 'content-disposition']) {
        if (response.headers[name]) res.setHeader(name, response.headers[name])
      }
      response.on('error', fail)
      response.pipe(res)
      res.once('finish', resolve)
    })
    upstream.on('timeout', () => upstream.destroy(new Error('Origin timeout')))
    upstream.on('error', fail)
    if (req.method === 'GET' || req.method === 'HEAD') upstream.end()
    else if (req.body == null) req.pipe(upstream)
    else upstream.end(Buffer.isBuffer(req.body) || typeof req.body === 'string' ? req.body : JSON.stringify(req.body))
  })
}
