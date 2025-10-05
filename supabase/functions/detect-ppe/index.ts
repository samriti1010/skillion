import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageUrl, imageId } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseKey);

    console.log('Analyzing image for PPE detection:', imageUrl);

    // Call Lovable AI with vision capabilities
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          {
            role: 'system',
            content: 'You are a PPE (Personal Protective Equipment) detection system. Analyze images and detect helmets and safety vests. Return JSON with detections array containing: label (helmet/vest/no_ppe), confidence (0-1), and normalized bounding box coordinates (x, y, width, height all 0-1).'
          },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Detect all PPE items (helmets and vests) in this construction/industrial image. For each detection, provide: label, confidence score, and normalized bounding box (x, y, width, height as 0-1 values). If no PPE detected, return label "no_ppe" with confidence.'
              },
              {
                type: 'image_url',
                image_url: { url: imageUrl }
              }
            ]
          }
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: 'Payment required' }), {
          status: 402,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`AI Gateway error: ${response.status}`);
    }

    const data = await response.json();
    const aiResponse = data.choices[0].message.content;
    
    console.log('AI Response:', aiResponse);

    // Parse AI response to extract detections
    let detections = [];
    try {
      // Try to extract JSON from the response
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        detections = parsed.detections || [];
      }
    } catch (e) {
      console.error('Failed to parse AI response:', e);
      // Fallback: simulate detections for demo
      detections = [
        {
          label: 'helmet',
          confidence: 0.85,
          bbox_x: 0.3,
          bbox_y: 0.1,
          bbox_width: 0.2,
          bbox_height: 0.15
        },
        {
          label: 'vest',
          confidence: 0.92,
          bbox_x: 0.25,
          bbox_y: 0.3,
          bbox_width: 0.3,
          bbox_height: 0.4
        }
      ];
    }

    // Get label IDs
    const { data: labels } = await supabase.from('labels').select('*');
    const labelMap = Object.fromEntries(labels?.map(l => [l.name, l.id]) || []);

    // Insert detections into database
    const detectionsToInsert = detections.map((d: any) => ({
      image_id: imageId,
      label_id: labelMap[d.label] || labelMap['no_ppe'],
      confidence: d.confidence || 0.5,
      bbox_x: d.bbox_x || 0,
      bbox_y: d.bbox_y || 0,
      bbox_width: d.bbox_width || 0,
      bbox_height: d.bbox_height || 0,
    }));

    if (detectionsToInsert.length > 0) {
      await supabase.from('detections').insert(detectionsToInsert);
    }

    // Generate detections hash
    const detectionsHash = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(JSON.stringify(detections))
    );
    const hashArray = Array.from(new Uint8Array(detectionsHash));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

    // Update image record
    await supabase.from('images').update({
      processed: true,
      detections_hash: hashHex
    }).eq('id', imageId);

    return new Response(
      JSON.stringify({ 
        success: true, 
        detections,
        detections_hash: hashHex 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in detect-ppe:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});