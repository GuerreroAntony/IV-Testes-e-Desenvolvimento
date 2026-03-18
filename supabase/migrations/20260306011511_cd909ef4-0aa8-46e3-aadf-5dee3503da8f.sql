SELECT cron.schedule(
  'heygen-poll-jobs-every-2min',
  '*/2 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://xsnctpdzlffqhvzauxnf.supabase.co/functions/v1/heygen-poll-jobs',
    headers := '{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhzbmN0cGR6bGZmcWh2emF1eG5mIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU3MjIwODIsImV4cCI6MjA4MTI5ODA4Mn0.Z7FkkLBcnrdeI8ZNS6xfCpQkzGed4-ej11xzzvOwNn8"}'::jsonb,
    body := '{}'::jsonb
  ) AS request_id;
  $$
);