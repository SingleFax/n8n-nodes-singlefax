import type {
  IDataObject,
  IHookFunctions,
  INodeType,
  INodeTypeDescription,
  IWebhookFunctions,
  IWebhookResponseData,
} from 'n8n-workflow'
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow'
import { singlefaxIcon } from '../icons'
import { headerValue, rawRequestBody, verifySingleFaxSignature } from '../../src/api'

const DELIVERY_EVENTS = new Set(['fax.delivered', 'fax.failed'])

export class SingleFaxDelivered implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'SingleFax Webhook',
    name: 'singleFaxDelivered',
    icon: singlefaxIcon,
    group: ['trigger'],
    version: 1,
    subtitle: '={{$parameter["event"] === "received" ? "Fax Received" : "Delivery Status"}}',
    description: 'Starts on signed fax delivery or inbox events. Paste this production URL into Dashboard → Webhooks and store the signing secret on the credential. Not for protected health information.',
    defaults: { name: 'SingleFax Webhook' },
    inputs: [],
    outputs: [NodeConnectionTypes.Main],
    credentials: [{ name: 'singleFaxApi', required: true }],
    webhooks: [
      {
        name: 'default',
        httpMethod: 'POST',
        responseMode: 'onReceived',
        path: 'singlefax',
      },
    ],
    properties: [
      {
        displayName: 'Event',
        name: 'event',
        type: 'options',
        required: true,
        default: 'delivery',
        options: [
          { name: 'Delivery Status', value: 'delivery', description: 'Fax delivered or failed' },
          { name: 'Fax Received', value: 'received', description: 'Released inbox fax' },
        ],
      },
      {
        displayName: 'Select the same events at Dashboard → Webhooks. For fax.received, pass the inbox ID to Get Received Fax. Other events are ignored.',
        name: 'notice',
        type: 'notice',
        default: '',
      },
    ],
  }

  webhookMethods = {
    default: {
      async checkExists(this: IHookFunctions): Promise<boolean> {
        return true
      },
      async create(this: IHookFunctions): Promise<boolean> {
        // SingleFax registers webhook URLs in the dashboard; there is no API to create them.
        return true
      },
      async delete(this: IHookFunctions): Promise<boolean> {
        return true
      },
    },
  }

  async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
    const credentials = await this.getCredentials('singleFaxApi')
    const secret = String(credentials.webhookSecret || '')
    if (!secret.trim()) {
      throw new NodeOperationError(this.getNode(), 'Webhook signing secret is required')
    }
    const req = this.getRequestObject() as { rawBody?: Buffer | string; body?: unknown }
    const raw = rawRequestBody(req)
    const signature = headerValue(this.getHeaderData() as Record<string, string | string[] | undefined>, 'singlefax-signature')
    const reject = (status: number) => {
      this.getResponseObject().status(status).json({ ok: false })
      return { noWebhookResponse: true }
    }
    if (!raw || !verifySingleFaxSignature(raw, signature, secret)) {
      return reject(401)
    }
    let event: { id?: string; type?: string; data?: { id?: string } }
    try {
      event = JSON.parse(raw) as { type?: string }
    } catch {
      return reject(400)
    }
    const inbound = this.getNodeParameter('event', 'delivery') === 'received'
    if (!event?.type || (inbound ? event.type !== 'fax.received' : !DELIVERY_EVENTS.has(event.type))) {
      return { webhookResponse: { statusCode: 200, body: { ignored: true } } }
    }
    if (inbound && (typeof event.id !== 'string' || !event.id || typeof event.data?.id !== 'string' || !event.data.id)) {
      return reject(400)
    }
    return { workflowData: [[{ json: event as IDataObject }]] }
  }
}
