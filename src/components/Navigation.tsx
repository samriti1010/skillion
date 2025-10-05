import { Link, useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ShieldCheck, Upload, History, BarChart3, LogOut } from "lucide-react";

const Navigation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    toast({ title: "Signed out successfully" });
    navigate('/');
  };

  const isActive = (path: string) => location.pathname === path;

  return (
    <nav className="border-b bg-card">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <Link to="/upload" className="flex items-center space-x-2">
            <ShieldCheck className="w-6 h-6 text-primary" />
            <span className="font-bold text-xl">SafetySnap</span>
          </Link>

          <div className="flex items-center space-x-1">
            <Button
              variant={isActive('/upload') ? 'default' : 'ghost'}
              onClick={() => navigate('/upload')}
            >
              <Upload className="w-4 h-4 mr-2" />
              Upload
            </Button>
            <Button
              variant={isActive('/history') ? 'default' : 'ghost'}
              onClick={() => navigate('/history')}
            >
              <History className="w-4 h-4 mr-2" />
              History
            </Button>
            <Button
              variant={isActive('/analytics') ? 'default' : 'ghost'}
              onClick={() => navigate('/analytics')}
            >
              <BarChart3 className="w-4 h-4 mr-2" />
              Analytics
            </Button>
            <Button variant="ghost" onClick={handleLogout}>
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navigation;