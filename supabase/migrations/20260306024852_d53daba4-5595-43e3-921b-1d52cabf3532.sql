CREATE POLICY "Allow public select on brand_credits_ledger"
ON public.brand_credits_ledger
FOR SELECT
USING (true);