/**
 * Prize redemption (D1042-D1050): a lucky-draw winner collects their prize at the counter and
 * signs for it, on their phone or the counter's, as the client's proof of the handover.
 * Server entry; the client components it exports are marked "use client" themselves.
 */
export { prizeFor, getPrize, markScanned, collect, collectedCount, eventHasPrizes, signatureBytes, type PrizeRow } from "./db";
export { PrizeCounter } from "./PrizeCounter";
export { PrizeCounterLink } from "./PrizeCounterLink";
export { prizeStatus, watchState, pngFromDataUrl, SCAN_TTL_MS, type PrizeStatus } from "./status";
export { PrizeBanner } from "./PrizeBanner";
export { PrizeWatch } from "./PrizeWatch";
