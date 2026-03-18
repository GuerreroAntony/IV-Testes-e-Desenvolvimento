-- Create app_role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'brand_viewer');

-- Create brands table
CREATE TABLE public.brands (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  logo_url text,
  description text,
  website text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS on brands
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;

-- Create user_roles table (linked to Supabase Auth)
CREATE TABLE public.user_roles (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

-- Enable RLS on user_roles
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Create brand_users table to link users to brands
CREATE TABLE public.brand_users (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE CASCADE,
  can_view_active boolean NOT NULL DEFAULT true,
  can_view_ended boolean NOT NULL DEFAULT true,
  invited_by text,
  invited_at timestamp with time zone NOT NULL DEFAULT now(),
  last_login_at timestamp with time zone,
  UNIQUE (user_id, brand_id)
);

-- Enable RLS on brand_users
ALTER TABLE public.brand_users ENABLE ROW LEVEL SECURITY;

-- Add brand_id to campaigns table
ALTER TABLE public.campaigns 
ADD COLUMN brand_id uuid REFERENCES public.brands(id) ON DELETE SET NULL;

-- Create index for faster queries
CREATE INDEX idx_campaigns_brand_id ON public.campaigns(brand_id);
CREATE INDEX idx_brand_users_user_id ON public.brand_users(user_id);
CREATE INDEX idx_brand_users_brand_id ON public.brand_users(brand_id);
CREATE INDEX idx_user_roles_user_id ON public.user_roles(user_id);

-- Security definer function to check user role
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Security definer function to check if user is admin
CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = 'admin'
  )
$$;

-- Security definer function to check if user has access to brand
CREATE OR REPLACE FUNCTION public.has_brand_access(_user_id uuid, _brand_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.brand_users
    WHERE user_id = _user_id
      AND brand_id = _brand_id
  )
$$;

-- Security definer function to get user's brand_id
CREATE OR REPLACE FUNCTION public.get_user_brand_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT brand_id
  FROM public.brand_users
  WHERE user_id = _user_id
  LIMIT 1
$$;

-- RLS Policies for brands
CREATE POLICY "Admins can manage all brands" 
ON public.brands 
FOR ALL 
USING (public.is_admin(auth.uid()));

CREATE POLICY "Brand viewers can see their brand" 
ON public.brands 
FOR SELECT 
USING (public.has_brand_access(auth.uid(), id));

-- RLS Policies for user_roles (only admins can manage)
CREATE POLICY "Admins can manage user_roles" 
ON public.user_roles 
FOR ALL 
USING (public.is_admin(auth.uid()));

CREATE POLICY "Users can see their own roles" 
ON public.user_roles 
FOR SELECT 
USING (user_id = auth.uid());

-- RLS Policies for brand_users
CREATE POLICY "Admins can manage brand_users" 
ON public.brand_users 
FOR ALL 
USING (public.is_admin(auth.uid()));

CREATE POLICY "Users can see their own brand association" 
ON public.brand_users 
FOR SELECT 
USING (user_id = auth.uid());

-- Update campaigns RLS to include brand_viewer access
CREATE POLICY "Brand viewers can see their brand campaigns" 
ON public.campaigns 
FOR SELECT 
USING (
  brand_id IS NOT NULL 
  AND public.has_brand_access(auth.uid(), brand_id)
);

-- Add trigger for updated_at on brands
CREATE TRIGGER update_brands_updated_at
BEFORE UPDATE ON public.brands
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();