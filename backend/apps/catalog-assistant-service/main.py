from fastapi import FastAPI

app = FastAPI(title="Catalog Assistant Service")


@app.get("/api/health")
def health_check():
    return {"status": "ok"}
