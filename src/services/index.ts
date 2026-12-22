import "server-only";

import type { Services } from "./contracts";
import { sampleServices } from "./sample";

/** The single place that decides which backend the app talks to. */
export const services: Services = sampleServices;
