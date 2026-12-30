# EventDZ billing rollout

1. Apply [the billing migration](supabase/migrations/202612300006_billing.sql) after earlier Supabase migrations. This enables quotas immediately. Existing outings are grandfathered. New submissions count once per outing in the Algiers calendar month, even if withdrawn or rejected. Drafts are free.
2. Set `NEXT_PUBLIC_EVENTDZ_BARIDIMOB` to the public recipient details organizers should use for a transfer, then rebuild the web app. Never put credentials in this variable. If omitted, the purchase controls are disabled. The trial remains available.
3. Open /dashboard/subscription with an organizer account. Confirm the recipient and prices before inviting customers. A one-time 30-day trial is available until the first approved subscription. There is no automatic debit.
4. Under /admin, open “Paiements des abonnements et mises à la une”. Match the payer, amount and reference against the actual BaridiMob statement before approving. A submitted reference alone is insufficient. Resolve discrepancies or refunds directly with the payer. A rejected order can be resubmitted. Approved references cannot be approved again.

A Pro month costs 2,500 DA and includes two placements. An Agency month costs 6,000 DA and includes five. Both allow unlimited submissions subject to the existing moderation process. Paid months queue after any current or scheduled subscription. Included credits expire at the end of their own period. Purchased credits cost 1,000 DA each and remain until redeemed. Redemption uses included credits first. Placement runs for up to seven days, stops displaying when the outing is no longer public and published, and ends no later than the original outing end. Editing or deleting the outing does not restore a credit.

Run `node --test tests/billing.test.mjs` for local database checks. Before a price change, update the migration's catalog and billing function in a new migration and align src/lib/billing.ts.
