import {parentPort,workerData} from 'node:worker_threads';
import {run} from './job.mjs';
parentPort.postMessage(await run(workerData));
