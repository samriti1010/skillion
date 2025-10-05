import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Upload as UploadIcon, Image as ImageIcon } from "lucide-react";
import Navigation from "@/components/Navigation";

const Upload = () => {
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Calculate file hash
      const arrayBuffer = await selectedFile.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const fileHash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

      // Check if file already exists
      const { data: existing } = await supabase
        .from('images')
        .select('id')
        .eq('file_hash', fileHash)
        .maybeSingle();

      if (existing) {
        toast({
          title: "Duplicate detected",
          description: "This image was already uploaded. Redirecting to results...",
        });
        navigate(`/result/${existing.id}`);
        return;
      }

      // Upload to storage
      const fileName = `${Date.now()}_${selectedFile.name}`;
      const { error: uploadError } = await supabase.storage
        .from('safety-images')
        .upload(fileName, selectedFile);

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('safety-images')
        .getPublicUrl(fileName);

      // Insert image record
      const { data: imageRecord, error: insertError } = await supabase
        .from('images')
        .insert({
          user_id: user.id,
          file_path: fileName,
          file_hash: fileHash,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      // Trigger PPE detection
      const { error: functionError } = await supabase.functions.invoke('detect-ppe', {
        body: { imageUrl: publicUrl, imageId: imageRecord.id }
      });

      if (functionError) {
        console.error('Detection error:', functionError);
        toast({
          title: "Warning",
          description: "Image uploaded but detection failed. You can retry later.",
          variant: "destructive",
        });
      }

      toast({
        title: "Success!",
        description: "Image uploaded and processing started",
      });

      navigate(`/result/${imageRecord.id}`);

    } catch (error: any) {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-2">Upload Image</h1>
          <p className="text-muted-foreground">Upload construction/industrial images for PPE detection</p>
        </div>

        <Card className="p-8">
          <div className="space-y-6">
            <div className="border-2 border-dashed border-border rounded-lg p-12 text-center hover:border-primary transition-colors">
              <input
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
                id="file-upload"
              />
              <label htmlFor="file-upload" className="cursor-pointer">
                {previewUrl ? (
                  <div className="space-y-4">
                    <img src={previewUrl} alt="Preview" className="max-h-64 mx-auto rounded-lg" />
                    <p className="text-sm text-muted-foreground">{selectedFile?.name}</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <ImageIcon className="w-16 h-16 mx-auto text-muted-foreground" />
                    <div>
                      <p className="text-lg font-medium">Click to select image</p>
                      <p className="text-sm text-muted-foreground">or drag and drop</p>
                    </div>
                  </div>
                )}
              </label>
            </div>

            <Button
              onClick={handleUpload}
              disabled={!selectedFile || uploading}
              className="w-full"
              size="lg"
            >
              <UploadIcon className="mr-2 h-5 w-5" />
              {uploading ? "Processing..." : "Upload & Analyze"}
            </Button>
          </div>
        </Card>
      </main>
    </div>
  );
};

export default Upload;