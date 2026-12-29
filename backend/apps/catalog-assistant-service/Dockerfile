FROM python:3.14-slim AS build
WORKDIR /app

COPY apps/catalog-assistant-service/requirements.txt ./

RUN python -m venv /opt/venv && \
    /opt/venv/bin/pip install --no-cache-dir -r requirements.txt


FROM python:3.14-slim AS runtime
ARG VERSION=dev

LABEL org.opencontainers.image.title="auctioncenter-catalog-assistant-service"
LABEL org.opencontainers.image.version="${VERSION}"

ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app/apps/catalog-assistant-service

COPY --from=build /opt/venv /opt/venv
COPY apps/catalog-assistant-service/*.py ./

RUN groupadd --gid 10001 app && \
    useradd --uid 10001 --gid app --no-create-home app

USER app

EXPOSE 3004

CMD ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "3004"]