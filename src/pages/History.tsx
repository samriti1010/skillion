import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Navigation from "@/components/Navigation";
import { useToast } from "@/hooks/use-toast";
import { Trash2, Calendar } from "lucide-react";

const History = () => {
  const [images, setImages] = useState<any[]>([]);
  const [labels, setLabels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLabel, setSelectedLabel] = useState<string>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    loadData();
  }, [selectedLabel, fromDate, toDate]);

  const loadData = async () => {
    setLoading(true);
    try {
      // Load labels
      const { data: labelsData } = await supabase.from('labels').select('*');
      setLabels(labelsData || []);

      // Build query
      let query = supabase
        .from('images')
        .select(`
          *,
          detections(
            *,
            labels(name)
          )
        `)
        .order('uploaded_at', { ascending: false });

      // Apply filters
      if (fromDate) {
        query = query.gte('uploaded_at', new Date(fromDate).toISOString());
      }
      if (toDate) {
        query = query.lte('uploaded_at', new Date(toDate).toISOString());
      }

      const { data: imagesData } = await query;

      // Filter by label if needed
      let filtered = imagesData || [];
      if (selectedLabel !== "all") {
        filtered = filtered.filter(img => 
          img.detections?.some((d: any) => d.labels?.name === selectedLabel)
        );
      }

      setImages(filtered);
    } catch (error: any) {
      toast({
        title: "Error loading history",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, filePath: string) => {
    try {
      await supabase.storage.from('safety-images').remove([filePath]);
      await supabase.from('images').delete().eq('id', id);
      
      toast({ title: "Image deleted successfully" });
      loadData();
    } catch (error: any) {
      toast({
        title: "Delete failed",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-2">Upload History</h1>
          <p className="text-muted-foreground">View and filter your uploaded images</p>
        </div>

        {/* Filters */}
        <Card className="p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Label Filter</label>
              <Select value={selectedLabel} onValueChange={setSelectedLabel}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Labels</SelectItem>
                  {labels.map(label => (
                    <SelectItem key={label.id} value={label.name}>
                      {label.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">From Date</label>
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">To Date</label>
              <Input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </div>
          </div>
        </Card>

        {/* Images Grid */}
        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">Loading...</p>
          </div>
        ) : images.length === 0 ? (
          <Card className="p-12 text-center">
            <p className="text-muted-foreground">No images found</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {images.map((image) => {
              const imageUrl = supabase.storage.from('safety-images').getPublicUrl(image.file_path).data.publicUrl;
              
              return (
                <Card key={image.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                  <div 
                    className="aspect-video bg-muted cursor-pointer relative group"
                    onClick={() => navigate(`/result/${image.id}`)}
                  >
                    <img 
                      src={imageUrl} 
                      alt="Safety inspection" 
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center text-sm text-muted-foreground">
                        <Calendar className="w-4 h-4 mr-1" />
                        {new Date(image.uploaded_at).toLocaleDateString()}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(image.id, image.file_path)}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {image.detections?.slice(0, 3).map((det: any, idx: number) => (
                        <span 
                          key={idx}
                          className="text-xs px-2 py-1 rounded-full bg-primary/10 text-primary"
                        >
                          {det.labels?.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export default History;