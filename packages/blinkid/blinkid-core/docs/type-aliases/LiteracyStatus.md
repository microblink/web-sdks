[**@microblink/blinkid-core**](../README.md)

***

[@microblink/blinkid-core](../README.md) / LiteracyStatus

# Type Alias: LiteracyStatus

> **LiteracyStatus** = `"unknown"` \| `"literate"` \| `"illiterate"`

Whether the document owner is literate, determined from the signature field of the document.

- `unknown` The signature field is blank, unreadable or contains remarks that do not state illiteracy.
- `literate` The signature field contains a handwritten signature and no remarks stating illiteracy.
- `illiterate` The signature field contains remarks stating illiteracy, such as `NÃO ALFABETIZADO`, instead of a
  signature.
