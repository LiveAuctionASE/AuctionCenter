from fastapi import FastAPI

app = FastAPI(title="Media Service")


@app.get("/api/health")
def health_check():
    return {"status": "ok"}