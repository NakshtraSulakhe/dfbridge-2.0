# API Standards — DemandFlow Bridge 2.0

## 1. Versioning & Envelope

- All endpoints are mounted under `/api/v1`.
- OpenAPI / Swagger UI is served at `/api/docs`.
- Standard response envelope (`ResponseTransformInterceptor`):

```json
{
  "success": true,
  "data": {},
  "requestId": "uuid",
  "timestamp": "2026-12-18T00:00:00.000Z"
}
```

## 2. Error Handling & Security

- `AllExceptionsFilter` catches all errors, logs internal stack traces server-side with `requestId`, and returns sanitized error payloads (`success: false`, `message`, `errorCode`, `requestId`, `timestamp`) — never leaking SQL or credentials.
- `X-Request-Id` header is attached to every request/response.
- `ThrottlerGuard` enforces global rate limiting (`RATE_LIMIT_MAX` per `RATE_LIMIT_TTL_MS`) with stricter limits on `/api/v1/auth/login`.
- Health endpoints: `GET /api/v1/health` (liveness) and `GET /api/v1/health/ready` (MySQL + Redis readiness).
