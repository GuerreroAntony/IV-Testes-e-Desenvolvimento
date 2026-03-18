-- Função para calcular preços sugeridos baseado em métricas
CREATE OR REPLACE FUNCTION calculate_suggested_prices(
  p_followers INTEGER,
  p_reach_pct DECIMAL,
  p_engagement DECIMAL,
  p_credibility INTEGER,
  p_niche TEXT
) RETURNS TABLE (
  price_feed DECIMAL,
  price_story DECIMAL,
  price_pack DECIMAL,
  price_video_short DECIMAL,
  price_video_medium DECIMAL,
  price_video_long DECIMAL
) AS $$
DECLARE
  base_cpm DECIMAL;
  tier_multiplier DECIMAL;
  niche_multiplier DECIMAL;
  engagement_factor DECIMAL;
  credibility_factor DECIMAL;
  estimated_reach DECIMAL;
BEGIN
  -- Base CPM (custo por mil alcance)
  base_cpm := 5.0;
  
  -- Multiplicador por tier de seguidores
  tier_multiplier := CASE
    WHEN p_followers < 1000 THEN 0.5
    WHEN p_followers < 10000 THEN 1.0
    WHEN p_followers < 50000 THEN 1.5
    WHEN p_followers < 100000 THEN 2.0
    WHEN p_followers < 300000 THEN 2.5
    WHEN p_followers < 1000000 THEN 3.5
    ELSE 5.0
  END;
  
  -- Multiplicador por nicho
  niche_multiplier := CASE p_niche
    WHEN 'Fashion' THEN 1.4
    WHEN 'Beauty' THEN 1.5
    WHEN 'Fitness' THEN 1.3
    WHEN 'Food' THEN 1.2
    WHEN 'Travel' THEN 1.25
    WHEN 'Tech' THEN 1.1
    WHEN 'Lifestyle' THEN 1.15
    WHEN 'Humor' THEN 1.6
    WHEN 'Gaming' THEN 1.25
    WHEN 'Pets' THEN 1.35
    WHEN 'Finance' THEN 1.0
    WHEN 'Business' THEN 1.05
    ELSE 1.0
  END;
  
  -- Fator de engajamento (acima de 5% é excelente)
  engagement_factor := CASE
    WHEN p_engagement >= 8 THEN 2.0
    WHEN p_engagement >= 5 THEN 1.5
    WHEN p_engagement >= 3 THEN 1.2
    WHEN p_engagement >= 1.5 THEN 1.0
    ELSE 0.7
  END;
  
  -- Fator de credibilidade
  credibility_factor := 0.7 + (p_credibility / 100.0) * 0.6;
  
  -- Calcular alcance estimado
  estimated_reach := p_followers * (p_reach_pct / 100.0);
  
  -- Cálculo dos preços
  RETURN QUERY SELECT
    -- Feed Post
    ROUND((estimated_reach / 1000) * base_cpm * tier_multiplier * niche_multiplier * engagement_factor * credibility_factor, 2)::DECIMAL AS price_feed,
    
    -- Story (40% do preço do feed)
    ROUND((estimated_reach / 1000) * base_cpm * tier_multiplier * niche_multiplier * engagement_factor * credibility_factor * 0.4, 2)::DECIMAL AS price_story,
    
    -- Pack Feed + Stories (desconto de 15%)
    ROUND(((estimated_reach / 1000) * base_cpm * tier_multiplier * niche_multiplier * engagement_factor * credibility_factor) * 1.4 * 0.85, 2)::DECIMAL AS price_pack,
    
    -- Vídeo curto (3x feed)
    ROUND((estimated_reach / 1000) * base_cpm * tier_multiplier * niche_multiplier * engagement_factor * credibility_factor * 3, 2)::DECIMAL AS price_video_short,
    
    -- Vídeo médio (5x feed)
    ROUND((estimated_reach / 1000) * base_cpm * tier_multiplier * niche_multiplier * engagement_factor * credibility_factor * 5, 2)::DECIMAL AS price_video_medium,
    
    -- Vídeo longo (8x feed)
    ROUND((estimated_reach / 1000) * base_cpm * tier_multiplier * niche_multiplier * engagement_factor * credibility_factor * 8, 2)::DECIMAL AS price_video_long;
END;
$$ LANGUAGE plpgsql SET search_path = public;