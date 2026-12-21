/** Copyright (c) 2026 Microblink Ltd. All rights reserved. */

/**
 * Whether the document owner is literate, determined from the signature field of the document.
 *
 * - `unknown` The signature field is blank, unreadable or contains remarks that do not state illiteracy.
 * - `literate` The signature field contains a handwritten signature and no remarks stating illiteracy.
 * - `illiterate` The signature field contains remarks stating illiteracy, such as `NÃO ALFABETIZADO`, instead of a
 *   signature.
 */
export type LiteracyStatus = "unknown" | "literate" | "illiterate";
