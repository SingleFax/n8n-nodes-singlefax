# SingleFax for n8n

Get a price before sending, submit a file, check delivery and react to incoming faxes. This integration is for ordinary fax only. **Keep protected health information out of n8n.** SingleFax Secure Mode is available on the website.

## Install and connect

1. On **n8n Cloud**, an owner or admin can search for **SingleFax** on the canvas and install the verified community node. If missing, enable verified community nodes and restart the instance. See [installation instructions](https://docs.n8n.io/integrations/community-nodes/installation-and-management/install-verified-community-nodes/). On self-hosted n8n open **Settings → Community nodes → Install** and enter `@singlefax/n8n-nodes-singlefax`.
2. With a Standard or Business plan, create a key in [SingleFax API keys](https://singlefax.com/dashboard/api-keys). Choose only the permissions your workflow needs. Create a **SingleFax API** credential in n8n, paste the key and save. The connection test validates the credential without reading any fax. A successful test does not grant extra scopes.
3. For a team inbox, set **Inbox Team ID** to the workspace ID displayed beside the inbound endpoint. Leave it empty for a personal inbox. Configure **Webhook Signing Secret** only for a webhook trigger.

| Resource | Operation | Scope |
| --- | --- | --- |
| Fax | Quote, Get Fax Status | `fax:read` |
| Fax | Send | `fax:send` with a live key |
| Account | Get Credits | `credits:read` |
| Inbox | List Received Faxes, Get Received Fax, polling trigger | `inbox:read` |

## Workflow templates

[Setup guide and previews in 11 languages](https://singlefax.com/n8n). Import a JSON file in a new workflow, follow the notes and select your own credentials.

- [Google Drive PDF to fax](https://singlefax.com/workflows/n8n/drive-fax.json) checks the destination, approval and PDF type. Each approved manual run can incur charges. Reset approval after sending.
- [Slack inbox alerts](https://singlefax.com/workflows/n8n/slack-inbox.json) posts the event time and inbox link to a private channel. It filters repeat event IDs within the stored history.
- [Google Sheets delivery log](https://singlefax.com/workflows/n8n/sheets-delivery.json) tracks successful and failed deliveries and updates rows by event ID.

## Basic examples

- [Quote a three-page fax](workflows/quote.json) uses a reserved example number. The result includes billable pages and subtotal in cents. No fax is sent. To use it as an AI Agent tool, connect SingleFax to the Tool port, choose **Fax → Quote**, set the number and pages, and use a read-only credential.
- [Create and send a text file](workflows/send-fax.json) requires a destination you control. Enter it in international format and review the document before running. Replace the first two processing steps with a file source that supplies binary `data`, or use a public HTTPS URL. Upload the original file, up to 10 MB. A cover page is optional. Some destinations charge when dialing starts. If the result is `awaiting_payment`, finish checkout first. Pass the order `id` to **Get Fax Status**. A queued order is not a delivery confirmation.
- [Receive and fetch](workflows/receive-fax.json) connects the signed **Fax Received** event to **Inbox → Get Received Fax** using `{{ $json.data.id }}`. Select the credential on both nodes. The detail response may include a time-limited document URL and a transcript slice. Protect execution logs and avoid saving sensitive output. Use **Transcript Offset** for subsequent slices. Stop on lost access (403 or 404).

## Webhook setup

1. Copy the SingleFax Webhook production URL on a public HTTPS n8n instance. Choose **Fax Received** for the inbox or **Delivery Status** for outbound results.
2. At [Dashboard → Webhooks](https://singlefax.com/dashboard/webhooks), add the URL in the correct workspace. Choose `fax.received` for the inbox or the outbound event set for `fax.delivered` and `fax.failed`. Use a separate endpoint and credential per signing secret.
3. Copy the one-time signing secret into the credential and publish the workflow. The trigger checks the signature on the raw request body and ignores other events. Existing delivery workflows keep their previous behavior.

Only released, accessible, non-Secure inbox documents qualify. The event carries an opaque inbox ID. The trigger acknowledges receipt before downstream processing, so retry a failed fetch separately. Deduplicate side effects on the event `id` across retries. A polling item uses its own `id` for lookup. **SingleFax Received Fax** records the first 50 inbox items without emitting them and polls the latest 50 on subsequent runs. For busy inboxes, reconcile with **List Received Faxes** using the next cursor and filter for released receipts.

## Development

Run `npm ci`, `npm run typecheck`, `npm test` and `npm run build`. Version 2 groups actions by resource. Existing version 1 workflows keep their original parameters. Changes to package files on main publish through GitHub Actions with npm provenance. See the [API guide](https://singlefax.com/developers.md) and [MIT license](LICENSE).
