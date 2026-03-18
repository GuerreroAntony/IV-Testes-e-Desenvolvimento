import { useState } from "react";
import { Lock, Loader2, Eye, EyeOff } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthGate } from "@/contexts/AuthGateContext";
import { toast } from "sonner";

export function AccessControlSection() {
  const { isGateEnabled, updatePassword } = useAuthGate();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const handleUpdatePassword = async () => {
    if (newPassword.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setIsUpdating(true);
    const result = await updatePassword(newPassword);
    setIsUpdating(false);

    if (result.success) {
      toast.success("Password updated successfully");
      setNewPassword("");
      setConfirmPassword("");
    } else {
      toast.error(result.error || "Failed to update password");
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Lock className="h-5 w-5 text-primary" />
          <CardTitle className="text-lg">Access Control</CardTitle>
        </div>
        <CardDescription>
          Manage password protection for the entire application
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Status */}
        <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
          <div>
            <p className="font-medium">Password Protection</p>
            <p className="text-sm text-muted-foreground">
              {isGateEnabled 
                ? "All routes require password to access" 
                : "Password protection is disabled"}
            </p>
          </div>
          <span className={`px-2 py-1 rounded text-xs font-medium ${
            isGateEnabled 
              ? "bg-primary/20 text-primary" 
              : "bg-muted text-muted-foreground"
          }`}>
            {isGateEnabled ? "Enabled" : "Disabled"}
          </span>
        </div>

        {/* Update Password */}
        <div className="space-y-4">
          <h4 className="font-medium">Update Password</h4>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <div className="relative">
                <Input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 characters"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm Password</Label>
              <Input
                id="confirm-password"
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
              />
            </div>
          </div>
          <Button
            onClick={handleUpdatePassword}
            disabled={isUpdating || !newPassword || !confirmPassword}
          >
            {isUpdating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Updating...
              </>
            ) : (
              "Update Password"
            )}
          </Button>
          <p className="text-xs text-muted-foreground">
            Updating the password will invalidate all other active sessions.
          </p>
        </div>

        {/* Instructions */}
        <div className="p-4 rounded-lg bg-info/10 border border-info/20">
          <p className="text-sm text-info">
            <strong>Initial password:</strong> Use "TEMP-CHANGE-ME" for first login, then change it immediately.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}