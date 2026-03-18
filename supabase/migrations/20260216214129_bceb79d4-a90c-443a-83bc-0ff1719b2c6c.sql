
-- RLS policies for shareboost tables (admin-managed via service role from edge functions)
-- Frontend reads via admin session, so allow authenticated reads

CREATE POLICY "Allow all access to shareboost_integrations" ON public.shareboost_integrations
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Allow all access to shareboost_accounts" ON public.shareboost_accounts
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Allow all access to influencer_shareboost_links" ON public.influencer_shareboost_links
  FOR ALL USING (true) WITH CHECK (true);
