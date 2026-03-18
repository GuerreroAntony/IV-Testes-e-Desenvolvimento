# Memory: features/b2b-internal-campaign-collab-system-v2026
Updated: 2026-03-08

## Summary
Internal campaigns support collab mode where 2+ brand influencers appear together in a single image. Identity preservation is enforced via anchor photos with a minimum 92% similarity score (automatic retry up to 3 times). Personas (tone, voice style) are applied automatically and invisibly. Captions are generated in the voice of the primary influencer, naturally mentioning collab partners. Collab assets consume exactly 1 credit per approved piece from the **client's** `brand_credits_ledger` (not influencer-level). The `campaign_asset_influencers` junction table ensures these assets are visible in the campaign tabs of all involved influencers.

## Key Implementation Details

### Credit Source
- **Internal campaign credits belong to the CLIENT (brand_client), NOT to individual influencers**
- Source: `brand_credits_ledger` table with `credit_type = 'internal_asset'`
- Consumption: 1 credit per approved asset, regardless of number of influencers in collab

### Collab Generation
- Wizard at `/client/campaign/new` allows multi-select of influencers
- Per-influencer `action` and `expression` instructions are optional
- Persona is automatically applied from `personas` table (voice_style, personality, bio)
- Generated caption is written in the voice of the primary influencer, mentioning collab partners

### Identity Enforcement
- Anchor photos from each influencer are passed to Gemini 3 Pro Image Preview
- Validation checks facial similarity with 92% minimum threshold
- Up to 3 automatic retries on identity mismatch
- **STRICT POLICY**: If all attempts fail validation, the function returns an ERROR, never an unvalidated image
- No time-budget shortcuts: if there's not enough time for validation, the image is rejected
- Identity is the heart of the platform — no exceptions, no fallbacks to unvalidated images

### Critical Array Alignment Rule (Fixed 2026-03-08)
- `influencerAnchors`, `influencerNames`, and `influencer_ids` arrays MUST always have the SAME length
- If ANY influencer lacks an anchor photo, the request is REJECTED immediately (HTTP 400) instead of silently skipping
- This prevents the catastrophic bug where anchor[0] would validate against the wrong influencer's name/ID
- A safety check verifies array lengths match before proceeding to generation

### Persona Text in Image Prompts (Fixed 2026-03-08)
- **NEVER** include bio, personality, or voice_style in IMAGE generation prompts
- These cause "textual noise" that makes the AI reinterpret faces instead of preserving anchor identity
- Persona data is reserved EXCLUSIVELY for caption/text generation via `generateCaption()`
- Image prompts reference influencers as "SAME PERSON as anchor reference image N"

### Database Tables
- `campaign_assets`: Main asset record with `influencer_id` (primary)
- `campaign_asset_influencers`: Junction table for all participating influencers
- `brand_credits_ledger`: Credit consumption tracking per client

### Edge Functions
- `generate-internal-campaign-preview`: Handles collab prompt building and image generation
- `approve-internal-campaign-asset`: Consumes credit from client ledger, creates content_item
