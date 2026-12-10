# WhatsApp demo channel

What it is: an optional, off-by-default server adapter for the WhatsApp Cloud API test number. It sends one fixed message, "Sva: you have an update. Open Sva.", to at most 5 allowlisted testers. It is a **demo channel**, not production. The admin outbox stats label it "demo channel" (M2-17).

What it is not: it never carries a name, medicine, reading, SOS detail or any other health content. Meta's policy bars health information on WhatsApp, so the template is a pre-approved generic string with no variables. Personal-number automation is rejected by ADR 0010 and is not used anywhere. Share buttons are separate: they open a `wa.me` link that the user sends themselves, with no API.

## Set up the Meta test number

1. In Meta for Developers, create an app with the WhatsApp product (a Meta developer account is needed; the test number is free). The deploy owner holds the access token.
2. In the WhatsApp API setup page, add up to 5 recipient numbers and verify each with its one-time code. A send to any other number fails with error 131030.
3. Create a message template on the test number: category utility, language `en_US`, body text exactly `Sva: you have an update. Open Sva.` with no variables. Templates made on the test number do not carry over to a production number.
4. Set these on the server (the lead asks the deploy owner to add them to `.env.example`):

| Key | Meaning |
| --- | --- |
| `WHATSAPP_ENABLED` | `true` to turn the adapter on. Default `false`. |
| `WHATSAPP_PHONE_NUMBER_ID` | Test number id from the API setup page. |
| `WHATSAPP_ACCESS_TOKEN` | Access token. Never logged, never stored in the outbox. |
| `WHATSAPP_TEMPLATE_NAME` | Template name from step 3. |
| `WHATSAPP_TEMPLATE_LANG` | Template language code. Default `en_US`. |
| `WHATSAPP_GRAPH_VERSION` | Graph API version, for example `v23.0`. Check Meta's current docs. |
| `WHATSAPP_ALLOWLIST` | Comma separated E.164 numbers, at most 5, for example `+919000000001,+919000000002`. |

5. Turn on the `whatsapp_demo` feature flag (admin console). The server refuses to boot if the allowlist has more than 5 entries or a number is not E.164.
6. Each tester needs the same phone number on their Sva account. A number that is not on the allowlist is skipped with `recipient_not_allowed` before any request to Meta.

## Send a nudge

```sh
cd apps/server
npm run demo:wa-nudge -- --email tester@example.com
```

It refuses unless the channel is enabled, prints "demo channel, content-free" and the outbox row id (never the phone number), and queues one nudge per user per hour. The worker sends it like any other outbox row.

## Disable

Set `WHATSAPP_ENABLED=false` (or unset it) and restart: the channel is not registered and nothing calls Meta. Switching the `whatsapp_demo` flag off stops sends immediately, without a restart; queued rows end as `disabled`.
