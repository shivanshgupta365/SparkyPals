# Data retention map

| Data class | Store | Default retention | Deletion trigger |
| --- | --- | --- | --- |
| Journal content | child device only | until child deletes it | local delete or account/device wipe |
| Message ciphertext | cloud relay | until all active recipient devices acknowledge, max 30 days | acknowledgement or expiry |
| Attachment ciphertext | S3-compatible relay | 24 hours after all downloads, max 7 days incomplete | acknowledgement cleanup job or expiry |
| Local social history | approved child devices | until child deletes, storage review, or account deletion | local delete/export workflow |
| Presence | Valkey | max 60 seconds | TTL |
| Device records | PostgreSQL | account life plus security/audit window | account deletion policy |
| Consent evidence | PostgreSQL/token reference | legal-policy retention | withdrawal plus legal retention rule |
| Submitted safety cases | case system | 12 months after closure by default | regional override, legal hold, or scheduled delete |
| Audit actions | PostgreSQL append-only | policy/legal retention | counsel-approved schedule |
| Entitlements/receipts | PostgreSQL/provider | financial-policy retention | regional financial retention rule |

Regional overrides belong in `RegionPolicy` and require qualified counsel approval. Retention jobs must produce auditable deletion results without retaining deleted content.
