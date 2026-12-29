# Media Service Performance Testing

## Objective

Evaluate the performance of the media retrieval endpoint
under normal and peak workloads using k6.

Endpoint: `GET /api/media/{file_id}`

## Performance Targets

| Metric | Target |
|---|---|
| P95 response time | < 500 ms |
| HTTP error rate | < 1% |
| Dropped iterations | 0 |

These are initial service-level targets defined for the Media Service,
not validated production traffic requirements.

## Workloads

| Scenario | Request Rate | Duration | Repetitions |
|---|---:|---:|---:|
| Normal | 5 requests/s | 60 seconds | 3 |
| Peak | 20 requests/s | 60 seconds | 3 |

The same five images are retrieved repeatedly using a
constant-arrival-rate workload.

A short 10-second warm-up is performed before the measured tests.

## Test Environment

- Windows with Docker Desktop
- Intel Core i5-1235U
- 10 physical cores and 12 logical processors
- Docker: 12 CPUs and 3.74 GiB available memory
- Docker Engine: 29.9.3
- PostgreSQL 16
- k6 v2.4.0
- One Media Service container and one PostgreSQL container
- Local Docker network

## Test Data

Five synthetic JPEG images are generated reproducibly using a fixed
random seed and uploaded through the Media Service API.

| Resolution | File Size (bytes) |
|---|---:|
| 480 x 360 | 131717 |
| 640 x 480 | 232765 |
| 800 x 600 | 364273 |
| 1024 x 768 | 594860 |
| 1280 x 960 | 929458 |

Images and metadata are persisted in the existing Docker volumes.

## Running the Tests

Run the following PowerShell commands from `backend/`.

Start the Media Service and PostgreSQL:

```powershell
docker compose up -d --build --wait media-service
```

Prepare the test data:

```powershell
$data = Get-Content -Raw apps/media-service/performance/prepare_data.py |
    docker compose exec -T media-service python - |
    ForEach-Object { $_ | ConvertFrom-Json }

$fileIds = $data.id -join ","
$ownerId = $data[0].owner_id
```

The following commands assume the Docker network is `backend_default`.
Verify the network name if using a different Compose project name.

Warm-up:

```powershell
Get-Content -Raw apps/media-service/performance/retrieve.js |
    docker run --rm -i --network backend_default `
    -e "FILE_IDS=$fileIds" -e RATE=5 -e DURATION=10s `
    grafana/k6 run -
```

Normal workload:

```powershell
Get-Content -Raw apps/media-service/performance/retrieve.js |
    docker run --rm -i --network backend_default `
    -e "FILE_IDS=$fileIds" -e RATE=5 -e DURATION=60s `
    grafana/k6 run -
```

Peak workload:

```powershell
Get-Content -Raw apps/media-service/performance/retrieve.js |
    docker run --rm -i --network backend_default `
    -e "FILE_IDS=$fileIds" -e RATE=20 -e DURATION=60s `
    grafana/k6 run -
```

Repeat each measured workload three times and retain all results.

## Resource Monitoring

CPU and memory usage are recorded for the Media Service and
PostgreSQL containers during the tests using Docker Stats.

```powershell
docker stats --no-stream --format "{{.Name}},{{.CPUPerc}},{{.MemUsage}},{{.MemPerc}}" auctioncenter-media-service auctioncenter-postgres
```

Samples are collected repeatedly in a separate terminal, with a
two-second delay between sampling commands.

Each sample is timestamped. Only samples within the execution
window of the k6 command are included in the reported statistics.

Average and maximum sampled CPU and memory usage are reported
for each container.

## Test Data Cleanup

After completing all performance tests, remove the generated
images and their metadata:

```powershell
Get-Content -Raw apps/media-service/performance/cleanup_data.py |
    docker compose exec -T -e "PERF_OWNER_ID=$ownerId" `
    -e "FILE_IDS=$fileIds" media-service python -
```

The cleanup script validates the test owner, file IDs,
filenames, storage paths, and file sizes before deletion.

It removes only the specified test records and their
corresponding physical files without deleting Docker volumes.

Cleanup was verified by comparing the database records and
stored filenames before and after execution. All five test
records and files were removed, while unrelated metadata
and filenames remained unchanged.

Use this script only in a local test environment. Database
and filesystem deletion are not a single atomic operation.

## Performance Results

Test date: 2026-12-28.

All response times are in milliseconds.

| Run | Requests | Avg | P50 | P95 | Max | Req/s | Error Rate | Dropped | Result |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Normal 1 | 301 | 60.15 | 41.82 | 113.10 | 959.24 | 5.01 | 0% | 0 | PASS |
| Normal 2 | 300 | 40.05 | 34.47 | 67.13 | 223.54 | 5.00 | 0% | 0 | PASS |
| Normal 3 | 301 | 52.93 | 39.94 | 116.08 | 287.18 | 5.01 | 0% | 0 | PASS |
| Peak 1 | 1197 | 107.41 | 38.94 | 607.47 | ~1700 | 19.94 | 0% | 4 | FAIL |
| Peak 2 | 1201 | 54.39 | 36.77 | 143.03 | 575.54 | 20.00 | 0% | 0 | PASS |
| Peak 3 | 1201 | 57.51 | 37.63 | 150.45 | 794.05 | 19.98 | 0% | 0 | PASS |

## Resource Usage

### Media Service

| Run | Samples | Avg CPU (%) | Max CPU (%) | Avg RAM (MiB) | Max RAM (MiB) |
|---|---:|---:|---:|---:|---:|
| Normal 1 | 16 | 25.77 | 120.67 | 78.11 | 88.54 |
| Normal 2 | 16 | 15.77 | 39.50 | 78.77 | 90.31 |
| Normal 3 | 15 | 27.79 | 146.97 | 83.54 | 94.46 |
| Peak 1 | 15 | 87.50 | 244.07 | 94.85 | 104.50 |
| Peak 2 | 15 | 70.46 | 200.97 | 94.89 | 103.20 |
| Peak 3 | 15 | 63.45 | 104.74 | 96.26 | 105.30 |

### PostgreSQL

| Run | Samples | Avg CPU (%) | Max CPU (%) | Avg RAM (MiB) | Max RAM (MiB) |
|---|---:|---:|---:|---:|---:|
| Normal 1 | 16 | 14.29 | 52.57 | 40.44 | 41.98 |
| Normal 2 | 16 | 9.12 | 18.90 | 40.54 | 42.05 |
| Normal 3 | 15 | 12.30 | 32.27 | 38.18 | 39.03 |
| Peak 1 | 15 | 45.42 | 201.50 | 38.86 | 42.69 |
| Peak 2 | 15 | 35.65 | 47.22 | 38.95 | 40.31 |
| Peak 3 | 15 | 39.54 | 72.35 | 38.78 | 41.84 |

Docker CPU usage can exceed 100% when multiple CPU cores are used.

## Evaluation

All three normal workload runs met the performance targets.

Two of the three peak workload runs met all targets. The first
peak run exceeded the P95 target and recorded four dropped iterations.

All 4501 executed HTTP requests completed successfully.

Average CPU usage increased under the peak workload, while
memory usage remained relatively stable.

The observed CPU increase and response-time variation indicate
potential performance limitations under higher load. However,
the exact bottleneck has not been established.

The normal workload targets were consistently achieved.
Consistent achievement of the peak workload targets has not
yet been demonstrated.

## Limitations

- Tests were executed on a single local development machine.
- The load generator and service containers shared host resources.
- The dataset contained only five synthetic images.
- Repeated retrieval may benefit from filesystem caching.
- Resource measurements were sampled rather than continuous.
- Measurement windows include minor k6 startup and shutdown overhead.
- A warm-up after a container restart recorded a P95 of 2.55 seconds.
  A subsequent warm-up improved to 131.14 ms. The exact cause
  of this initial latency was not established.
- The tests cover media retrieval only, not the complete auction system.
- Results do not establish production capacity or system-wide scalability.

Performance tests are executed manually. Automated functional
and integration tests remain part of the existing backend CI pipeline.