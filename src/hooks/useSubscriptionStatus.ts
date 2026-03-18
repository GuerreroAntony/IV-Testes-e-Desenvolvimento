import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

// Check and update subscription status based on dates
export function useSubscriptionStatusCheck(
  subscriptionId: string | undefined,
  cycleEnd: string | undefined,
  currentStatus: string | undefined,
  onStatusChange?: () => void
) {
  useEffect(() => {
    if (!subscriptionId || !cycleEnd || !currentStatus) return;

    const checkStatus = async () => {
      const now = new Date();
      const endDate = new Date(cycleEnd);
      const daysUntilEnd = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      let newStatus: 'active' | 'grace' | 'suspended' | null = null;

      // Determine new status based on dates
      if (daysUntilEnd > 0 && currentStatus !== 'active') {
        // If still within cycle but status is wrong, don't change automatically
        // This handles payments that have been made
      } else if (daysUntilEnd <= 0 && daysUntilEnd > -3) {
        // Grace period (3 days after expiry)
        if (currentStatus === 'active') {
          newStatus = 'grace';
        }
      } else if (daysUntilEnd <= -3) {
        // Suspended after grace period
        if (currentStatus !== 'suspended') {
          newStatus = 'suspended';
        }
      }

      // Update if needed
      if (newStatus && newStatus !== currentStatus) {
        console.log(`[useSubscriptionStatusCheck] Updating status from ${currentStatus} to ${newStatus}`);
        
        const { error } = await supabase
          .from('brand_subscriptions')
          .update({ status: newStatus })
          .eq('id', subscriptionId);

        if (!error) {
          // Also update brand_client status if suspended
          if (newStatus === 'suspended') {
            const { data: sub } = await supabase
              .from('brand_subscriptions')
              .select('brand_client_id')
              .eq('id', subscriptionId)
              .single();
            
            if (sub?.brand_client_id) {
              await supabase
                .from('brand_clients')
                .update({ status: 'suspended' })
                .eq('id', sub.brand_client_id);
            }
          }

          onStatusChange?.();
        }
      }
    };

    checkStatus();
  }, [subscriptionId, cycleEnd, currentStatus, onStatusChange]);
}

// Utility function to calculate if generation should be blocked
export function isGenerationBlocked(status: string | undefined, daysRemaining: number): boolean {
  if (!status) return true;
  if (status === 'suspended') return true;
  if (status === 'grace') return true;
  if (daysRemaining < 0) return true;
  return false;
}
