-- Create storage bucket for uploaded images
INSERT INTO storage.buckets (id, name, public)
VALUES ('safety-images', 'safety-images', true)
ON CONFLICT (id) DO NOTHING;

-- Enable storage policies for public read
CREATE POLICY "Public read access for safety images"
ON storage.objects FOR SELECT
USING (bucket_id = 'safety-images');

CREATE POLICY "Authenticated users can upload safety images"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'safety-images' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can delete their own safety images"
ON storage.objects FOR DELETE
USING (bucket_id = 'safety-images' AND auth.role() = 'authenticated');

-- Create labels table for PPE types
CREATE TABLE public.labels (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Insert default PPE labels
INSERT INTO public.labels (name) VALUES 
  ('helmet'),
  ('vest'),
  ('no_ppe');

-- Enable RLS on labels
ALTER TABLE public.labels ENABLE ROW LEVEL SECURITY;

-- Public read access for labels
CREATE POLICY "Public read access for labels"
ON public.labels FOR SELECT
USING (true);

-- Create images table
CREATE TABLE public.images (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  file_path TEXT NOT NULL,
  file_hash TEXT NOT NULL UNIQUE,
  detections_hash TEXT,
  uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  processed BOOLEAN DEFAULT false
);

-- Enable RLS on images
ALTER TABLE public.images ENABLE ROW LEVEL SECURITY;

-- Users can view all images
CREATE POLICY "Authenticated users can view all images"
ON public.images FOR SELECT
USING (auth.role() = 'authenticated');

-- Users can insert images
CREATE POLICY "Authenticated users can insert images"
ON public.images FOR INSERT
WITH CHECK (auth.role() = 'authenticated' AND auth.uid() = user_id);

-- Users can delete their own images
CREATE POLICY "Users can delete their own images"
ON public.images FOR DELETE
USING (auth.uid() = user_id);

-- Create detections table (bounding boxes)
CREATE TABLE public.detections (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  image_id UUID NOT NULL REFERENCES public.images(id) ON DELETE CASCADE,
  label_id UUID NOT NULL REFERENCES public.labels(id),
  confidence DECIMAL(5,4) CHECK (confidence >= 0 AND confidence <= 1),
  bbox_x DECIMAL(5,4) CHECK (bbox_x >= 0 AND bbox_x <= 1),
  bbox_y DECIMAL(5,4) CHECK (bbox_y >= 0 AND bbox_y <= 1),
  bbox_width DECIMAL(5,4) CHECK (bbox_width >= 0 AND bbox_width <= 1),
  bbox_height DECIMAL(5,4) CHECK (bbox_height >= 0 AND bbox_height <= 1),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS on detections
ALTER TABLE public.detections ENABLE ROW LEVEL SECURITY;

-- Authenticated users can view all detections
CREATE POLICY "Authenticated users can view all detections"
ON public.detections FOR SELECT
USING (auth.role() = 'authenticated');

-- System can insert detections
CREATE POLICY "Authenticated users can insert detections"
ON public.detections FOR INSERT
WITH CHECK (auth.role() = 'authenticated');

-- Create indexes for better query performance
CREATE INDEX idx_images_user_id ON public.images(user_id);
CREATE INDEX idx_images_uploaded_at ON public.images(uploaded_at);
CREATE INDEX idx_images_file_hash ON public.images(file_hash);
CREATE INDEX idx_detections_image_id ON public.detections(image_id);
CREATE INDEX idx_detections_label_id ON public.detections(label_id);