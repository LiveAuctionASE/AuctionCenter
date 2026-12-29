import http from 'k6/http';
import exec from 'k6/execution';

const fileIds = (__ENV.FILE_IDS || '').split(',').filter(Boolean);

if (fileIds.length === 0) {
    throw new Error('FILE_IDS must contain at least one file ID');
}

const baseUrl = __ENV.BASE_URL || 'http://media-service:3002';

http.setResponseCallback(http.expectedStatuses(200));

export const options = {
    discardResponseBodies: true,
    summaryTrendStats: ['avg', 'med', 'p(95)', 'max'],

    scenarios: {
        retrieval: {
            executor: 'constant-arrival-rate',
            rate: Number(__ENV.RATE || 5),
            timeUnit: '1s',
            duration: __ENV.DURATION || '60s',
            preAllocatedVUs: 20,
            maxVUs: 40,
        },
    },

    thresholds: {
        http_req_duration: ['p(95)<500'],
        http_req_failed: ['rate<0.01'],
        dropped_iterations: ['count==0'],
    },
};

export default function () {
    const index = exec.scenario.iterationInTest % fileIds.length;
    const fileId = fileIds[index];

    http.get(`${baseUrl}/api/media/${fileId}`, {
        redirects: 0,
        timeout: '10s',
    });
}