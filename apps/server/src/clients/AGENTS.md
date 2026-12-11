# Internal clients

Follow [server guidance](../../AGENTS.md). The speech client uses the configured internal API and shared request and response schemas. Keep Telegram speech bounded by byte size, duration, and timeout. Use local command processing and sanitize provider failures before passing them on. Never persist or log audio, provider payloads, or transcripts.

From `apps/server`, run `npm test -- tests/inbox-relay.test.ts` for transport and relay coverage.
