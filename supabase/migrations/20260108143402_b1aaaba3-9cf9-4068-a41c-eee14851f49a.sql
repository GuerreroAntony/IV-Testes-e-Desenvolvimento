-- Create 5 B2C demo campaigns for landing page showcase
INSERT INTO campaigns (
  id, name, campaign_type, status, brand_name, brand_segment, objective, 
  b2c_company_description, generated_at, approved_at
) VALUES 
  (
    'a0000001-0001-4000-8000-000000000001',
    'Pizza Hut - Campanha Sabor',
    'B2C',
    'Active',
    'Pizza Hut',
    'Alimentação',
    'Divulgar a nova pizza artesanal com borda recheada',
    'Pizza Hut é uma das maiores redes de pizzarias do mundo, famosa pelas pizzas artesanais e bordas recheadas.',
    now(),
    now()
  ),
  (
    'a0000001-0002-4000-8000-000000000002',
    'Krispy Kreme - Doçura em Família',
    'B2C',
    'Active',
    'Krispy Kreme',
    'Alimentação',
    'Promover os donuts glazed como momento especial em família',
    'Krispy Kreme é famosa mundialmente pelos seus donuts frescos e glazed, perfeitos para momentos especiais.',
    now(),
    now()
  ),
  (
    'a0000001-0003-4000-8000-000000000003',
    'MorumbiShopping - Expansão',
    'B2C',
    'Active',
    'MorumbiShopping',
    'Varejo',
    'Divulgar a 6ª expansão do shopping mais sofisticado de São Paulo',
    'MorumbiShopping é o shopping mais completo e sofisticado de São Paulo, com a nova 6ª expansão trazendo experiências únicas.',
    now(),
    now()
  ),
  (
    'a0000001-0004-4000-8000-000000000004',
    'Volkswagen - 70 Anos Brasil',
    'B2C',
    'Active',
    'Volkswagen',
    'Automotivo',
    'Celebrar os 70 anos da Volkswagen no Brasil com os novos modelos',
    'Volkswagen do Brasil celebra 70 anos de história, inovação e paixão automotiva com os brasileiros.',
    now(),
    now()
  ),
  (
    'a0000001-0005-4000-8000-000000000005',
    'Gatorade - Is It In You?',
    'B2C',
    'Active',
    'Gatorade',
    'Esportes',
    'Campanha Is It In You para inspirar a nova geração de atletas',
    'Gatorade é o isotônico número 1 do mundo, agora com a campanha icônica Is It In You de volta.',
    now(),
    now()
  )
ON CONFLICT (id) DO UPDATE SET
  status = EXCLUDED.status,
  generated_at = EXCLUDED.generated_at,
  approved_at = EXCLUDED.approved_at;

-- Link influencers to campaigns
INSERT INTO campaign_influencers (campaign_id, influencer_id, status, content_generated_at)
VALUES
  ('a0000001-0001-4000-8000-000000000001', '4875cb41-2997-4607-a356-fe901de8361c', 'Generated', now()),
  ('a0000001-0002-4000-8000-000000000002', '848b6a84-10a7-421f-ba21-eb60168a8f94', 'Generated', now()),
  ('a0000001-0003-4000-8000-000000000003', '04ce6480-6804-429b-af08-d21b2170b120', 'Generated', now()),
  ('a0000001-0004-4000-8000-000000000004', 'c67d3a12-dfa6-4d0e-9b7c-c452f5b81a6a', 'Generated', now()),
  ('a0000001-0005-4000-8000-000000000005', 'e0a1d34f-3011-40fe-92f1-6ed167a124a1', 'Generated', now())
ON CONFLICT DO NOTHING;