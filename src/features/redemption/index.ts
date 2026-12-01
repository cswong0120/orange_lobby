/**
 * Prize redemption (D1042-D1050): a lucky-draw winner collects their prize at the counter and
 * signs for it, on their phone or the counter's, as the client's proof of the handover.
 * Server entry; components that run in the browser come from `./client`.
 */
export { prizeFor, getPrize, markScanned, collect, collectedCount, signatureBytes, type PrizeRow } from "./db";
export { prizeStatus, pngFromDataUrl, SCAN_TTL_MS, type PrizeStatus } from "./status";
export { PrizeBanner } from "./PrizeBanner";
export { PrizeWatch } from "./PrizeWatch";
