import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import Navigation from "@/components/Navigation";
import { useToast } from "@/hooks/use-toast";
import { Image, ShieldCheck, ShieldAlert, TrendingUp } from "lucide-react";

const Analytics = () => {
  const [stats, setStats] = useState({
    totalImages: 0,
    totalDetections: 0,
    helmetCount: 0,
    vestCount: 0,
    noPpeCount: 0,
    avgConfidence: 0,
  });
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    loadAnalytics();
  }, []);

  const loadAnalytics = async () => {
    try {
      // Get total images
      const { count: imageCount } = await supabase
        .from('images')
        .select('*', { count: 'exact', head: true });

      // Get all detections with labels
      const { data: detections } = await supabase
        .from('detections')
        .select('*, labels(name)');

      const totalDet = detections?.length || 0;
      const helmetDet = detections?.filter(d => d.labels?.name === 'helmet').length || 0;
      const vestDet = detections?.filter(d => d.labels?.name === 'vest').length || 0;
      const noPpeDet = detections?.filter(d => d.labels?.name === 'no_ppe').length || 0;
      
      const avgConf = detections?.length 
        ? detections.reduce((acc, d) => acc + parseFloat(String(d.confidence)), 0) / detections.length
        : 0;

      setStats({
        totalImages: imageCount || 0,
        totalDetections: totalDet,
        helmetCount: helmetDet,
        vestCount: vestDet,
        noPpeCount: noPpeDet,
        avgConfidence: avgConf,
      });

    } catch (error: any) {
      toast({
        title: "Error loading analytics",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const StatCard = ({ title, value, icon: Icon, color }: any) => (
    <Card className="p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground mb-1">{title}</p>
          <p className="text-3xl font-bold">{value}</p>
        </div>
        <div className={`p-3 rounded-lg ${color}`}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
    </Card>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <div className="flex items-center justify-center py-20">
          <p className="text-muted-foreground">Loading analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-2">Analytics Dashboard</h1>
          <p className="text-muted-foreground">Overview of PPE detection statistics</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          <StatCard
            title="Total Images"
            value={stats.totalImages}
            icon={Image}
            color="bg-primary/10 text-primary"
          />
          <StatCard
            title="Total Detections"
            value={stats.totalDetections}
            icon={TrendingUp}
            color="bg-accent/10 text-accent"
          />
          <StatCard
            title="Average Confidence"
            value={`${(stats.avgConfidence * 100).toFixed(1)}%`}
            icon={ShieldCheck}
            color="bg-success/10 text-success"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Helmets Detected</h3>
              <div className="w-3 h-3 rounded-full bg-primary"></div>
            </div>
            <p className="text-4xl font-bold text-primary">{stats.helmetCount}</p>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Vests Detected</h3>
              <div className="w-3 h-3 rounded-full bg-accent"></div>
            </div>
            <p className="text-4xl font-bold text-accent">{stats.vestCount}</p>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">No PPE Found</h3>
              <div className="w-3 h-3 rounded-full bg-destructive"></div>
            </div>
            <p className="text-4xl font-bold text-destructive">{stats.noPpeCount}</p>
          </Card>
        </div>

        <Card className="mt-8 p-6">
          <h3 className="text-lg font-semibold mb-4">Detection Distribution</h3>
          <div className="space-y-4">
            {[
              { label: 'Helmets', count: stats.helmetCount, color: 'bg-primary' },
              { label: 'Vests', count: stats.vestCount, color: 'bg-accent' },
              { label: 'No PPE', count: stats.noPpeCount, color: 'bg-destructive' },
            ].map(item => {
              const percentage = stats.totalDetections 
                ? (item.count / stats.totalDetections) * 100 
                : 0;
              
              return (
                <div key={item.label}>
                  <div className="flex justify-between text-sm mb-2">
                    <span>{item.label}</span>
                    <span className="text-muted-foreground">{percentage.toFixed(1)}%</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${item.color}`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </main>
    </div>
  );
};

export default Analytics;