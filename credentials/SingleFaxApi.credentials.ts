import type {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from 'n8n-workflow'
import { singlefaxIcon } from '../nodes/icons'

export class SingleFaxApi implements ICredentialType {
  name = 'singleFaxApi'

  displayName = 'SingleFax API'

  icon = singlefaxIcon

  documentationUrl = 'https://singlefax.com/developers'

  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      required: true,
      description: 'Dashboard API key. Send needs fax:send. Status and quote need fax:read. Inbox needs inbox:read. Credits need credits:read.',
    },
    {
      displayName: 'Inbox Team ID',
      name: 'teamId',
      type: 'string',
      default: '',
      description: 'For a team inbox, copy the workspace ID shown beside the dashboard webhook. Leave blank for personal inboxes.',
    },
    {
      displayName: 'Webhook Signing Secret',
      name: 'webhookSecret',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      description: 'whsec_… shown once when you add the trigger URL under Dashboard → Webhooks. Leave blank if you only send or poll.',
    },
  ]

  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: {
      headers: {
        Authorization: '=Bearer {{$credentials.apiKey}}',
      },
    },
  }

  test: ICredentialTestRequest = {
    request: {
      baseURL: 'https://api.singlefax.com',
      url: '/api/v1/auth-check',
    },
  }
}
