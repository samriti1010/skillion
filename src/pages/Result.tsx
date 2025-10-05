import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Navigation from "@/components/Navigation";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Download } from "lucide-react";

const Result = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [image, setImage] = useState<any>(null);
  const [detections, setDetections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) loadResult();
  }, [id]);

  const loadResult = async () => {
    try {
      const { data: imageData } = await supabase
        .from('images')
        .select(`
          *,
          detections(
            *,
            labels(name)
          )
        `)
        .eq('id', id)
        .single();

      if (imageData) {
        setImage(imageData);
        setDetections(imageData.detections || []);
      }
    } catch (error: any) {
      toast({
        title: "Error loading result",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const downloadJson = () => {
    const jsonData = {
      image_id: image.id,
      detections_hash: image.detections_hash,
      uploaded_at: image.uploaded_at,
      detections: detections.map(d => ({
        label: d.labels.name,
        confidence: parseFloat(d.confidence),
        bounding_box: {
          x: parseFloat(d.bbox_x),
          y: parseFloat(d.bbox_y),
          width: parseFloat(d.bbox_width),
          height: parseFloat(d.bbox_height),
        }
      }))
    };

    const blob = new Blob([JSON.stringify(jsonData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ppe-detection-${image.id}.json`;
    a.click();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="flex items-center justify-center py-20">
          <p className="text-muted-foreground">Loading result...</p>
        </div>
      </div>
    );
  }

  if (!image) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="flex items-center justify-center py-20">
          <p className="text-muted-foreground">Result not found</p>
        </div>
      </div>
    );
  }

  const imageUrl = supabase.storage.from('safety-images').getPublicUrl(image.file_path).data.publicUrl;

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8 max-w-6xl">
        <Button variant="ghost" onClick={() => navigate('/history')} className="mb-4">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to History
        </Button>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Image with overlays */}
          <div>
            <Card className="p-4">
              <div className="relative">
                <img src={imageUrl} alt="Analysis" className="w-full rounded-lg" />
                {/* Bounding boxes overlay */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none">
                  {detections.map((det, idx) => {
                    const x = parseFloat(det.bbox_x) * 100;
                    const y = parseFloat(det.bbox_y) * 100;
                    const width = parseFloat(det.bbox_width) * 100;
                    const height = parseFloat(det.bbox_height) * 100;
                    
                    const color = det.labels.name === 'helmet' ? '#3b82f6' :
                                det.labels.name === 'vest' ? '#f97316' : '#ef4444';
                    
                    return (
                      <rect
                        key={idx}
                        x={`${x}%`}
                        y={`${y}%`}
                        width={`${width}%`}
                        height={`${height}%`}
                        fill="none"
                        stroke={color}
                        strokeWidth="3"
                        rx="4"
                      />
                    );
                  })}
                </svg>
              </div>
            </Card>
          </div>

          {/* Detection Details */}
          <div className="space-y-6">
            <Card className="p-6">
              <h2 className="text-2xl font-bold mb-4">Detection Results</h2>
              
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Detections Hash</p>
                  <code className="text-xs bg-muted p-2 rounded block break-all">
                    {image.detections_hash || 'Processing...'}
                  </code>
                </div>

                <div>
                  <p className="text-sm text-muted-foreground mb-1">Upload Date</p>
                  <p className="font-medium">{new Date(image.uploaded_at).toLocaleString()}</p>
                </div>

                <div>
                  <p className="text-sm text-muted-foreground mb-2">Detected Items</p>
                  <div className="space-y-3">
                    {detections.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No detections yet</p>
                    ) : (
                      detections.map((det, idx) => (
                        <div key={idx} className="border rounded-lg p-3">
                          <div className="flex items-center justify-between mb-2">
                            <Badge 
                              variant={det.labels.name === 'no_ppe' ? 'destructive' : 'default'}
                            >
                              {det.labels.name}
                            </Badge>
                            <span className="text-sm text-muted-foreground">
                              {(parseFloat(det.confidence) * 100).toFixed(1)}%
                            </span>
                          </div>
                          <div className="text-xs text-muted-foreground space-y-1">
                            <p>Position: ({parseFloat(det.bbox_x).toFixed(2)}, {parseFloat(det.bbox_y).toFixed(2)})</p>
                            <p>Size: {parseFloat(det.bbox_width).toFixed(2)} × {parseFloat(det.bbox_height).toFixed(2)}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <Button onClick={downloadJson} className="w-full" variant="outline">
                  <Download className="mr-2 h-4 w-4" />
                  Download JSON
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Result;