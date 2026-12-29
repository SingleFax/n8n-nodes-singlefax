import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import test from 'node:test'
import type { IWebhookFunctions } from 'n8n-workflow'
import { SingleFaxDelivered } from '../nodes/SingleFaxDelivered/SingleFaxDelivered.node.ts'
import { createClient, receivedFaxPath } from './api.ts'

test('inbox detail uses the scoped workspace, encoded ID and transcript offset only on inbox calls', async () => {
  const calls: { url: string; team?: string }[] = []
  const client = createClient({ apiKey: 'fixture', teamId: ' team ',
    fetch: async (url, opts) => {
      calls.push({ url, team: opts?.headers?.['x-singlefax-team'] })
      return new Response('{}')
    },
  })
  for (const path of [receivedFaxPath('a/b', 20), '/api/v1/received-faxes?limit=50', '/api/v1/faxes/quote']) {
    await client.request({ method: 'GET', path })
  }
  assert.equal(calls[0]?.url, 'https://api.singlefax.com/api/v1/received-faxes/a%2Fb?offset=20')
  assert.deepEqual(calls.map(c => c.team), ['team', 'team', undefined])
  assert.throws(() => receivedFaxPath('', 0))
  assert.throws(() => receivedFaxPath('..', 0))
})

test('inbound is opt-in, authenticates the raw body and preserves event IDs on retries', async () => {
  const hook = new SingleFaxDelivered()
  const send = async (type: string, mode?: string, valid = true, id = 'receipt') => {
    const rawBody = Buffer.from(JSON.stringify({ type, id: 'event-1', data: { id } }))
    const t = Math.floor(Date.now() / 1000)
    const v1 = createHmac('sha256', valid ? 'fixture' : 'different').update(`${t}.${rawBody}`).digest('hex')
    let status = 200
    const response = { status(code: number) { status = code; return this }, json() {} }
    const result = await hook.webhook.call({
      getCredentials: async () => ({ webhookSecret: 'fixture' }),
      getRequestObject: () => ({ rawBody }),
      getHeaderData: () => ({ 'singlefax-signature': `t=${t},v1=${v1}` }),
      getNodeParameter: (_: string, fallback: string) => mode ?? fallback,
      getResponseObject: () => response,
    } as unknown as IWebhookFunctions)
    return { status, item: result.workflowData?.[0]?.[0]?.json }
  }
  assert.equal((await send('fax.received')).item, undefined)
  assert.equal((await send('fax.failed')).item?.type, 'fax.failed')
  assert.equal((await send('fax.delivered')).item?.type, 'fax.delivered')
  assert.equal((await send('fax.delivered', 'received')).item, undefined)
  assert.deepEqual(await send('fax.received', 'received', false), { status: 401, item: undefined })
  assert.equal((await send('fax.received', 'received', true, '')).status, 400)
  for (let i = 0; i < 2; i++) {
    assert.deepEqual((await send('fax.received', 'received')).item, { type: 'fax.received', id: 'event-1', data: { id: 'receipt' } })
  }
})
