"use client";

import React from "react";
import AppShell from "@/components/AppShell";
import WorldPerformanceMap from "@/components/WorldPerformanceMap";

export default function GlobalMapPage() {
  return (
    <AppShell
      title="Global Operations & Trade Route Map"
      subtitle="Full-screen regional performance telemetry and cross-border Stripe Connect settlement corridors"
    >
      <WorldPerformanceMap />
    </AppShell>
  );
}
