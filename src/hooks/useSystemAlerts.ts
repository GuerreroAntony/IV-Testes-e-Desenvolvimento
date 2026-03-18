import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface SystemAlert {
  id: string;
  alert_type: string;
  severity: string;
  title: string;
  message: string;
  metadata: Record<string, any> | null;
  is_resolved: boolean;
  is_read: boolean;
  created_at: string;
  updated_at: string;
}

export function useSystemAlerts() {
  const queryClient = useQueryClient();

  const { data: alerts = [], ...rest } = useQuery({
    queryKey: ["system-alerts-active"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_alerts")
        .select("*")
        .eq("is_resolved", false)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as SystemAlert[];
    },
    refetchInterval: 60_000, // poll every minute as fallback
  });

  // Realtime subscription
  useEffect(() => {
    const channel = supabase
      .channel("system-alerts-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "system_alerts" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["system-alerts-active"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const unreadCritical = alerts.filter(
    (a) => !a.is_read && (a.severity === "critical" || a.severity === "warning")
  );

  const hasActiveAlerts = alerts.length > 0;
  const hasCriticalUnread = unreadCritical.length > 0;

  const markAsRead = useMutation({
    mutationFn: async (alertId: string) => {
      const { error } = await supabase
        .from("system_alerts")
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq("id", alertId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system-alerts-active"] });
    },
  });

  const resolveAlert = useMutation({
    mutationFn: async (alertId: string) => {
      const { error } = await supabase
        .from("system_alerts")
        .update({
          is_resolved: true,
          resolved_at: new Date().toISOString(),
          resolved_by: "admin",
        })
        .eq("id", alertId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system-alerts-active"] });
    },
  });

  const runHealthCheck = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke(
        "publishing-health-check"
      );
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system-alerts-active"] });
    },
  });

  return {
    alerts,
    unreadCritical,
    hasActiveAlerts,
    hasCriticalUnread,
    markAsRead,
    resolveAlert,
    runHealthCheck,
    ...rest,
  };
}
