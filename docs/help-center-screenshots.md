# Help Center screenshot shot list

Total: **29 screenshots** across 7 guides.

Every guide step marked with a dashed amber box on the live preview needs a real screenshot before the placeholders are switched off.

## Rules

- **Demo data only.** Use a throwaway account. Never capture production, and never show a real serial number, name, email, address, or photo of a real firearm.
- Fake serials look like `DEMO-000123`. Fake emails use `example.com`.
- Blur or replace the 2FA QR code, the manual 2FA key, passphrases, and the recovery phrase, even when they are demo values.
- Capture at 1280 px wide on a desktop browser, light theme, PNG. Crop to the relevant area, about 1200 px wide max.
- Cloud app only. Do not show the desktop app.

## How to add a screenshot

1. Save the PNG as `img/help/<shot-id>.png`.
2. Add it to `src/_data/helpCenter.js` under `screenshots`, for example `"gs-01-register-email": { src: "/img/help/gs-01-register-email.png", width: 1200, height: 700 }`.
3. Once every shot is mapped, set `showPlaceholders: false`. `npm run check` fails if a mapped file is missing.

A shot that is not mapped keeps showing its placeholder while `showPlaceholders` is `true`. With it `false`, unmapped steps simply show no image.

## Getting started

Page: `/support/getting-started.html`

| Shot ID | Step | What it must show |
|---|---|---|
| `gs-01-register-email` | 1 | Sign-up page, first step: the Email field and the Continue button. Use a demo address such as demo.collector@example.com. |
| `gs-02-register-account` | 2 | Sign-up page, second step: Username, Password, Confirm Password, and Create Free Account. Leave the password fields masked. |
| `gs-03-dashboard-free` | 3 | Dashboard of a brand-new Free account: the Free Plan banner, the gold lock icons in the top menu, and the empty-vault import card. |
| `gs-04-verification-email` | 4 | The verification email in a demo inbox, with the sender and the verify link visible. |

## Add a firearm

Page: `/support/add-a-firearm.html`

| Shot ID | Step | What it must show |
|---|---|---|
| `af-01-nav-add-firearm` | 1 | Top menu with the Firearms dropdown open and Add Firearm highlighted. |
| `af-02-form-basic` | 2 | Top of the Add Firearm form, Basic Information filled in with a demo firearm and a fake serial such as DEMO-000123. |
| `af-03-form-purchase` | 5 | Lower half of the form: Purchase Information, Classifications, the Photos field, and the Save Firearm button. |
| `af-04-detail-photos` | 6 | A demo firearm's detail page with the Photos section and the Upload Photo button. |
| `af-05-documents` | 7 | Documents & Attachments section with a demo receipt listed. Use a blank or fake receipt. |

## Import from a spreadsheet

Page: `/support/import-firearms-from-spreadsheet.html`

| Shot ID | Step | What it must show |
|---|---|---|
| `im-01-import-page` | 1 | The CSV Import page with the Firearms, Ammunition, Accessories, and Parts boxes, each with Download Template and Upload. |
| `im-02-template-open` | 2 | The template open in a spreadsheet app with three demo rows (fake names and DEMO- serials). |
| `im-03-preview` | 5 | Import Preview - Firearms with three demo rows and the Confirm Import (3 items) button. |

## Track ammunition

Page: `/support/track-ammunition.html`

| Shot ID | Step | What it must show |
|---|---|---|
| `am-01-add-form` | 1 | The Add Ammunition form with a demo load filled in: 9mm, Federal, 115 grain, FMJ, 500 rounds. |
| `am-02-list` | 4 | Ammunition list with three demo loads, the Columns button, and Export CSV. |
| `am-03-shooting-deduct` | 5 | Add Activity form, Firearms & Ammunition section, with Rounds Fired and Deduct from inventory ticked (demo data). |
| `am-04-low-stock` | 6 | Dashboard Low Stock Ammunition panel with two demo loads under 100 rounds. |

## Invite a vault member

Page: `/support/share-vault-with-spouse.html`

| Shot ID | Step | What it must show |
|---|---|---|
| `vm-01-vault-access` | 1 | Username menu open with Vault Access highlighted, next to the Vault Access page with an empty member list. |
| `vm-02-invite-form` | 2 | Invite Someone to Your Vault card with a demo email (spouse@example.com) and the Role list open. |
| `vm-03-accept-page` | 4 | Vault Invitation page as the invitee sees it, with a demo owner name and the Accept Invitation button. |
| `vm-04-switch-vault` | 5 | The vault menu on the invitee's account showing My Vault and the owner's vault with a role badge (demo names). |
| `vm-05-members-table` | 6 | Vault Members table with one Active and one Pending demo member, and the Permissions window open on Custom. |

## Insurance-ready PDF

Page: `/support/inventory-firearms-for-insurance.html`

| Shot ID | Step | What it must show |
|---|---|---|
| `in-01-photos` | 2 | A demo firearm with three photos: full view, serial close-up, and a detail shot. |
| `in-02-reports-page` | 4 | Reports page with the Collection Value card and its Generate PDF button highlighted. |
| `in-03-selector` | 5 | Collection Value Report selector with three demo firearms ticked and Include Photos on. |
| `in-04-pdf-sample` | 6 | First two pages of a sample PDF built from demo data: summary page and one firearm page with photos. |

## Private Vault and security

Page: `/support/private-vault-security.html`

| Shot ID | Step | What it must show |
|---|---|---|
| `sec-01-profile-password` | 2 | My Profile page with the Change Password card. Leave fields empty or masked. |
| `sec-02-mfa-setup` | 3 | Enable Two-Factor Authentication page showing the QR code area and the code field. Blur or replace the QR code and the manual key. |
| `sec-03-private-vault-enable` | 6 | Enable Private Vault form with fake passphrase fields (masked) and the generated recovery phrase area blurred. |
| `sec-04-private-vault-status` | 7 | Private Vault page showing Status: Unlocked with the Lock now button and the Return to managed keys section. |
