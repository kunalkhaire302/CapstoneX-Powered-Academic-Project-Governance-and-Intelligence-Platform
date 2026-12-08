"""Record the API-to-inference span without storing inference inputs."""
import json
import logging
import re
import secrets
import time

from fastapi import Request

logger = logging.getLogger("capstonex.trace")


async def trace_request(request: Request, call_next):
    parent = re.fullmatch(r"00-([0-9a-f]{32})-([0-9a-f]{16})-[0-9a-f]{2}",
                          request.headers.get("traceparent", ""))
    valid = parent and int(parent[1], 16) and int(parent[2], 16)
    trace_id = parent[1] if valid else secrets.token_hex(16)
    span_id = secrets.token_hex(8)
    started = time.monotonic()
    status = 500
    try:
        response = await call_next(request)
        status = response.status_code
        response.headers["traceparent"] = f"00-{trace_id}-{span_id}-01"
        return response
    finally:
        route = request.scope.get("route")
        logger.info(json.dumps({"service": "capstonex-ai", "trace_id": trace_id,
                    "span_id": span_id, "parent_span_id": parent[2] if valid else None,
                    "route": getattr(route, "path", "unmatched"), "status": status,
                    "duration_ms": round(1000 * (time.monotonic() - started), 2)}))
