-- ================================================
-- MIGRATION: B2C Campaign Dual Approval & Financial Flow
-- ================================================

-- Add campaign owner approval fields to content_items
ALTER TABLE content_items
ADD COLUMN IF NOT EXISTS advertiser_approval_status TEXT DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS advertiser_approved_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS text_revision_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS text_revision_notes TEXT,
ADD COLUMN IF NOT EXISTS is_watermarked BOOLEAN DEFAULT true;

-- Add campaign financial tracking
ALTER TABLE campaigns
ADD COLUMN IF NOT EXISTS total_cost_cents INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS reserved_cost_cents INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS charged_cost_cents INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS advertiser_approval_status TEXT DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS advertiser_approved_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS influencer_approval_status TEXT DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS influencer_approved_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS influencer_rejected_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS influencer_rejection_reason TEXT;

-- Update campaign_influencers for better tracking
ALTER TABLE campaign_influencers
ADD COLUMN IF NOT EXISTS advertiser_approval_status TEXT DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS advertiser_approved_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS cost_cents INTEGER DEFAULT 0;

-- Create campaign_wallet_transactions to track campaign-specific wallet movements
CREATE TABLE IF NOT EXISTS campaign_wallet_transactions (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL,
    campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    amount_cents INTEGER NOT NULL,
    balance_after_cents INTEGER NOT NULL,
    transaction_type TEXT NOT NULL, -- 'reserve', 'charge', 'refund', 'release'
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on campaign_wallet_transactions
ALTER TABLE campaign_wallet_transactions ENABLE ROW LEVEL SECURITY;

-- Users can view their own campaign wallet transactions
CREATE POLICY "Users can view own campaign wallet transactions"
ON campaign_wallet_transactions
FOR SELECT
USING (user_id = auth.uid());

-- Users can insert their own campaign wallet transactions
CREATE POLICY "Users can insert own campaign wallet transactions"
ON campaign_wallet_transactions
FOR INSERT
WITH CHECK (user_id = auth.uid());

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_campaign_wallet_tx_campaign ON campaign_wallet_transactions(campaign_id);
CREATE INDEX IF NOT EXISTS idx_campaign_wallet_tx_user ON campaign_wallet_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_content_items_advertiser_status ON content_items(advertiser_approval_status);
CREATE INDEX IF NOT EXISTS idx_campaigns_b2c_user ON campaigns(b2c_user_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_status ON campaigns(status);