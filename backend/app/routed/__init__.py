"""Routed model providers: external processing over an admin-configured, versioned route."""

import logging


class _Silent(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        return False


# httpx and httpcore log request URLs at INFO and DEBUG; drop them whatever the level.
for _name in ("httpx", "httpcore", "httpcore.connection", "httpcore.http11", "httpcore.http2", "httpcore.proxy"):
    logging.getLogger(_name).addFilter(_Silent())
