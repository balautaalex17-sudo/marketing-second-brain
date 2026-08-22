# Lane A source coverage

Counts include only qualified first-party sources in the Lane A v0.2 candidate. Existing v0.1 records are not counted until explicitly migrated and revalidated.

| Sub-pack | Status  | Qualified sources | Supported claims | Qualifications | Notes                                                                                            |
| -------- | ------- | ----------------: | ---------------: | -------------: | ------------------------------------------------------------------------------------------------ |
| A0       | PASSED  |                10 |               11 |              8 | Canonical measurement foundation frozen at `be5106d5…114fd`.                                     |
| A1       | PASSED  |                87 |              201 |            201 | Google ecosystem frozen at `49052726…9733`; semantic metric provenance repaired.                 |
| A2       | PASSED  |                27 |               39 |             39 | Meta frozen at `717caa70…5f077`; evidence-quality source-count exception retained.               |
| A3       | PASSED  |                25 |               34 |             34 | TikTok frozen at `057ed328…22a8d`.                                                               |
| A4       | PASSED  |                17 |               24 |             24 | LinkedIn frozen at `8d7e19cd…aed18`.                                                             |
| A5       | PASSED  |                15 |               25 |             25 | Microsoft/Bing frozen at `7b33c7c7…bf58`.                                                        |
| A6       | PASSED  |                15 |               22 |             22 | Organic publishing frozen at `7b490e58…19d076`.                                                  |
| A7       | PASSED  |                20 |               22 |             22 | Email/deliverability frozen at `6415d07d…06168`.                                                 |
| A8       | PASSED  |                 9 |               20 |             20 | SEO/GEO repinned at `32a757eb…8c485`; Search Console source is reused from A1.                    |
| A9       | PASSED  |                25 |               36 |             36 | CMS/commerce frozen at `36fc1eef…998e0`; Shopify checkout mapping narrowed.                      |
| A10      | PASSED  |                22 |               31 |             31 | Pinterest/Reddit frozen at `8c4afb19…a92ccd`; other secondary platforms deferred.                |
| A11      | PASSED  |                 0 |                0 |              0 | Normalization adds no sources or claims; repinned at `2ababdfa…6a3cc`.                            |
| A12      | PASSED  |                 0 |                0 |              0 | 13 playbooks and 15 anti-playbooks repinned at `02bb7613…f3866`; no new claims.                  |
| A13      | PASSED  |                 0 |                0 |              0 | 104 scenario variants and 26 retrieval tests frozen at `c288d48c…24c59`; release is CANDIDATE.  |

Total: 272 unique official source records and 465 source-supported claims across A0–A10. A11–A13 add normalized projections, procedures, and evaluation fixtures without new vendor sources or claims.
