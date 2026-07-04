-- Create table for storing RSS tech blogs
CREATE TABLE IF NOT EXISTS public.tech_blogs_feed (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    url TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    company TEXT NOT NULL,
    image_url TEXT,
    skills TEXT[] DEFAULT '{}'::TEXT[],
    reviewer TEXT,
    summary TEXT,
    ai_score INTEGER DEFAULT 0,
    published_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Add indexes for common queries
CREATE INDEX IF NOT EXISTS idx_tech_blogs_published_at ON public.tech_blogs_feed(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_tech_blogs_company ON public.tech_blogs_feed(company);

-- Enable RLS
ALTER TABLE public.tech_blogs_feed ENABLE ROW LEVEL SECURITY;

-- Allow read access to authenticated users
CREATE POLICY "Allow read access to all authenticated users for tech blogs"
    ON public.tech_blogs_feed FOR SELECT
    TO authenticated
    USING (true);

-- Allow anon to read for demo purposes
CREATE POLICY "Allow read access to anon for tech blogs"
    ON public.tech_blogs_feed FOR SELECT
    TO anon
    USING (true);
