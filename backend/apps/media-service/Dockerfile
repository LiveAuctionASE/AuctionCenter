FROM python:3.14-slim AS build
WORKDIR /app

COPY apps/media-service/requirements.txt ./

RUN python -m venv /opt/venv && \
    /opt/venv/bin/pip install --no-cache-dir -r requirements.txt


FROM python:3.14-slim AS runtime
ARG VERSION=dev

LABEL org.opencontainers.image.title="auctioncenter-media-service"
LABEL org.opencontainers.image.version="${VERSION}"

ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app/apps/media-service

COPY --from=build /opt/venv /opt/venv
COPY apps/media-service/*.py ./
COPY apps/media-service/migrations ./migrations

RUN groupadd --gid 10001 app && \
    useradd --uid 10001 --gid app --no-create-home app && \
    mkdir -p storage && \
    chown app:app storage

USER app

EXPOSE 3002

CMD ["sh", "-c", "python migrate.py && exec python -m uvicorn main:app --host 0.0.0.0 --port 3002"]