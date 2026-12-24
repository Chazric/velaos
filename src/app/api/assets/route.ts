import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionContext } from "@/lib/auth";
import { analyzeAssetMaintenance } from "@/lib/ai";

export async function GET() {
  try {
    const { orgId } = await getSessionContext();
    const assets = await prisma.asset.findMany({
      where: { orgId },
      include: {
        maintenanceRecords: { orderBy: { performedAt: "desc" } },
      },
      orderBy: { healthScore: "asc" },
    });
    return NextResponse.json({ assets });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Assets fetch error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const { orgId } = await getSessionContext();
    const body = await req.json();

    const asset = await prisma.asset.create({
      data: {
        orgId,
        name: String(body.name || "New Industrial Asset"),
        category: String(body.category || "Industrial Machinery"),
        serialNumber: String(body.serialNumber || `VLA-${Date.now().toString().slice(-6)}`),
        location: String(body.location || "New York Hub, USA"),
        region: String(body.region || "North America"),
        purchaseCost: Number(body.purchaseCost) || 125000,
        usageHours: Number(body.usageHours) || 120,
        serviceIntervalHours: Number(body.serviceIntervalHours) || 500,
        healthScore: 95,
        status: "OPERATIONAL",
        predictedNextService: new Date(Date.now() + 45 * 86400000),
        forecast90DayCost: Math.round((Number(body.purchaseCost) || 125000) * 0.015),
        aiSummary: "Newly registered asset. Baseline telemetry nominal.",
      },
      include: { maintenanceRecords: true },
    });

    return NextResponse.json({ asset }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Asset creation failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { orgId } = await getSessionContext();
    const body = await req.json();
    const assetId = String(body.assetId || "");

    const asset = await prisma.asset.findFirst({
      where: { id: assetId, orgId },
      include: { maintenanceRecords: { orderBy: { performedAt: "desc" } } },
    });
    if (!asset) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    if (body.action === "log_maintenance") {
      await prisma.maintenanceRecord.create({
        data: {
          orgId,
          assetId: asset.id,
          performedAt: new Date(),
          description: String(body.description || "Preventive service & calibration"),
          cost: Number(body.cost) || 1850,
          usageHoursAtService: asset.usageHours,
          technician: String(body.technician || "Field Specialist"),
        },
      });
    }

    const updatedUsage =
      body.usageHours !== undefined ? Number(body.usageHours) : asset.usageHours;

    const refreshed = await prisma.asset.update({
      where: { id: asset.id },
      data: { usageHours: updatedUsage },
      include: { maintenanceRecords: { orderBy: { performedAt: "desc" } } },
    });

    // Run AI Predictive Maintenance Engine
    const analysis = await analyzeAssetMaintenance(refreshed, refreshed.maintenanceRecords);

    const finalAsset = await prisma.asset.update({
      where: { id: asset.id },
      data: {
        healthScore: analysis.healthScore,
        status: analysis.status,
        predictedNextService: analysis.predictedNextService,
        forecast90DayCost: analysis.forecast90DayCost,
        aiSummary: analysis.aiSummary,
      },
      include: { maintenanceRecords: { orderBy: { performedAt: "desc" } } },
    });

    return NextResponse.json({ asset: finalAsset, analysis });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Predictive analysis failed" },
      { status: 500 }
    );
  }
}
