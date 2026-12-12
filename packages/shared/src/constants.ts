export const API_VERSION = "v1";

/** All times are stored as UTC epoch milliseconds and shown in this zone. */
export const DISPLAY_TIME_ZONE = "Africa/Lagos";

/** BKG 01: seat hold length; configurable through HOLD_MINUTES. */
export const DEFAULT_HOLD_MINUTES = 10;

/** CAN 01: wait at a stop before a no-show can be marked; configurable through WAIT_MINUTES. */
export const DEFAULT_WAIT_MINUTES = 5;

export const REQUEST_ID_HEADER = "x-request-id";
export const IDEMPOTENCY_KEY_HEADER = "idempotency-key";
