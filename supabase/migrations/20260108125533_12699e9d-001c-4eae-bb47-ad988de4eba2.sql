-- Add B2C credits columns to settings table
ALTER TABLE public.settings 
ADD COLUMN IF NOT EXISTS b2c_credits_balance integer NOT NULL DEFAULT 100,
ADD COLUMN IF NOT EXISTS b2c_credits_used integer NOT NULL DEFAULT 0;

-- Create b2c_credit_transactions table for tracking
CREATE TABLE IF NOT EXISTS public.b2c_credit_transactions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NULL,
  campaign_id uuid NULL,
  transaction_type text NOT NULL, -- 'charge', 'refund', 'bonus', 'purchase'
  amount integer NOT NULL, -- positive for credits added, negative for used
  balance_after integer NOT NULL,
  description text NOT NULL,
  cost_breakdown jsonb DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.b2c_credit_transactions ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Public read access for b2c_credit_transactions" 
  ON public.b2c_credit_transactions 
  FOR SELECT USING (true);

CREATE POLICY "Public insert access for b2c_credit_transactions" 
  ON public.b2c_credit_transactions 
  FOR INSERT WITH CHECK (true);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_b2c_credit_transactions_campaign 
  ON public.b2c_credit_transactions(campaign_id);

CREATE INDEX IF NOT EXISTS idx_b2c_credit_transactions_user 
  ON public.b2c_credit_transactions(user_id);