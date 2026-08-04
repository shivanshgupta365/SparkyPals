# Region policy and age branching

SparkyPals ships one global-English technical build but enables registration and download by approved region policy.

| Age band | Default registration | Relationship/club policy | Device policy |
| --- | --- | --- | --- |
| Ages 8–12 | verified guardian setup and consent | guardian approval required | guardian approval required |
| Ages 13–16 | self-registration only where approved; otherwise guardian consent | region and guardian policy | recovery-code or policy approval |
| Adult guardian | passkey preferred, verified email fallback | controls child policy; cannot routinely read chats | manages approvals and recovery |

Every `RegionPolicy` records:

- registration method and guardian-consent requirement
- proportionate age-assurance method
- friend and club approval defaults
- enabled feature set
- message/media relay retention overrides
- compliance approval version and effective date

The development `/api/v2/age-policy` resolver is deliberately conservative. It is not a substitute for counsel approval. Production download and registration must fail closed for unapproved regions.
