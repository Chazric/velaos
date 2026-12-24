import { PrismaClient, PlanTier, Role, WorkerType, PayType, OnboardingStatus, AssetStatus, JobStage, DocumentType, DocumentStatus, MessageSender, InvoiceStatus, TimeLogStatus, Customer } from "@prisma/client";
import bcrypt from "bcryptjs";
import { computeRegionalInvoiceTax } from "../src/lib/tax";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding VelaOS Global AI Business Operating System...");

  // Clean existing data in dependency order
  await prisma.transactionLedger.deleteMany();
  await prisma.invoiceLineItem.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.message.deleteMany();
  await prisma.document.deleteMany();
  await prisma.timeLog.deleteMany();
  await prisma.job.deleteMany();
  await prisma.maintenanceRecord.deleteMany();
  await prisma.asset.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  const defaultPassword = await bcrypt.hash("VelaOS2026!", 10);

  // 1. Primary Organization
  const org = await prisma.organization.create({
    data: {
      name: "Apex Global Industrial",
      slug: "apex-global",
      industry: "Enterprise Field Engineering & Fleet Operations",
      headquarters: "New York, USA",
      defaultCurrency: "USD",
      planTier: PlanTier.PROFESSIONAL,
      seatLimit: 25,
      platformFeeBps: 90, // 0.9%
      stripeCustomerId: "cus_demo_apex_global",
      stripeSubscriptionId: "sub_demo_apex_pro",
      stripeConnectAccountId: "acct_demo_apex_connect_001",
      stripeConnectOnboarded: true,
      stripeTaxEnabled: true,
      taxRegistrationId: "US-EIN-84-2910482",
      pilotStatus: "ACTIVE",
      pilotStartedAt: new Date(Date.now() - 4 * 86400000),
      pilotEndsAt: new Date(Date.now() + 10 * 86400000),
      twilioVoiceNumber: "+1-888-555-0199",
      twilioWhatsAppNumber: "whatsapp:+14155238886",
    },
  });

  // Secondary Organization (demonstrates strict multi-tenant isolation)
  const org2 = await prisma.organization.create({
    data: {
      name: "Helios Energy EMEA",
      slug: "helios-emea",
      industry: "Renewable Infrastructure Maintenance",
      headquarters: "Frankfurt, Germany",
      defaultCurrency: "EUR",
      planTier: PlanTier.ENTERPRISE,
      seatLimit: 250,
      platformFeeBps: 40, // 0.4%
      stripeCustomerId: "cus_demo_helios_emea",
      stripeSubscriptionId: "sub_demo_helios_ent",
      stripeConnectAccountId: "acct_demo_helios_connect_002",
      stripeConnectOnboarded: true,
    },
  });

  // 2. Users & 8 Staff / Contractors
  const now = new Date();
  const daysFromNow = (d: number) => new Date(now.getTime() + d * 86400000);
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000);

  const staffSpecs = [
    {
      name: "Elena Vance",
      email: "elena@apexglobal.io",
      role: Role.OWNER,
      title: "VP Global Operations",
      workerType: WorkerType.W2_EMPLOYEE,
      payType: PayType.FLAT_RATE,
      payRate: 14500,
      currency: "USD",
      region: "North America",
      country: "United States",
      onboardingStatus: OnboardingStatus.VERIFIED,
      taxFormStatus: "W-2 Verified",
      idExpiresAt: daysFromNow(540),
      insuranceExpiresAt: daysFromNow(365),
    },
    {
      name: "Marcus Thorne",
      email: "marcus@apexglobal.io",
      role: Role.MANAGER,
      title: "EMEA Regional Director",
      workerType: WorkerType.W2_EMPLOYEE,
      payType: PayType.FLAT_RATE,
      payRate: 11200,
      currency: "GBP",
      region: "Europe",
      country: "United Kingdom",
      onboardingStatus: OnboardingStatus.VERIFIED,
      taxFormStatus: "P45 / PAYE Verified",
      idExpiresAt: daysFromNow(410),
      insuranceExpiresAt: daysFromNow(280),
    },
    {
      name: "Lukas Weber",
      email: "lukas@apexglobal.io",
      role: Role.CONTRACTOR,
      title: "Lead Turbine & HVAC Engineer",
      workerType: WorkerType.INTL_CONTRACTOR,
      payType: PayType.HOURLY,
      payRate: 115,
      currency: "EUR",
      region: "Europe",
      country: "Germany",
      onboardingStatus: OnboardingStatus.VERIFIED,
      taxFormStatus: "W-8BEN-E Verified",
      idExpiresAt: daysFromNow(180),
      insuranceExpiresAt: daysFromNow(24),
    },
    {
      name: "Sofia Mendoza",
      email: "sofia@apexglobal.io",
      role: Role.MANAGER,
      title: "LATAM Fleet & Dispatch Lead",
      workerType: WorkerType.W2_EMPLOYEE,
      payType: PayType.HOURLY,
      payRate: 88,
      currency: "USD",
      region: "Latin America",
      country: "Mexico",
      onboardingStatus: OnboardingStatus.VERIFIED,
      taxFormStatus: "W-2 Verified",
      idExpiresAt: daysFromNow(620),
      insuranceExpiresAt: daysFromNow(300),
    },
    {
      name: "Tariq Al-Mansoor",
      email: "tariq@apexglobal.io",
      role: Role.CONTRACTOR,
      title: "Senior Diagnostics Specialist",
      workerType: WorkerType.INTL_CONTRACTOR,
      payType: PayType.HOURLY,
      payRate: 130,
      currency: "AED",
      region: "Middle East",
      country: "United Arab Emirates",
      onboardingStatus: OnboardingStatus.IN_REVIEW,
      taxFormStatus: "W-8BEN Pending Review",
      idExpiresAt: daysFromNow(45),
      insuranceExpiresAt: daysFromNow(14),
    },
    {
      name: "Mei-Ling Chen",
      email: "meiling@apexglobal.io",
      role: Role.MANAGER,
      title: "APAC Operations Manager",
      workerType: WorkerType.W2_EMPLOYEE,
      payType: PayType.FLAT_RATE,
      payRate: 10800,
      currency: "SGD",
      region: "Asia-Pacific",
      country: "Singapore",
      onboardingStatus: OnboardingStatus.VERIFIED,
      taxFormStatus: "IR8A Verified",
      idExpiresAt: daysFromNow(700),
      insuranceExpiresAt: daysFromNow(400),
    },
    {
      name: "Devon Brooks",
      email: "devon@apexglobal.io",
      role: Role.CONTRACTOR,
      title: "Heavy Fleet Hydraulic Tech",
      workerType: WorkerType.CONTRACTOR_1099,
      payType: PayType.HOURLY,
      payRate: 95,
      currency: "USD",
      region: "North America",
      country: "United States",
      onboardingStatus: OnboardingStatus.VERIFIED,
      taxFormStatus: "W-9 Verified",
      idExpiresAt: daysFromNow(220),
      insuranceExpiresAt: daysFromNow(190),
    },
    {
      name: "Camille Laurent",
      email: "camille@apexglobal.io",
      role: Role.CONTRACTOR,
      title: "Safety & Compliance Auditor",
      workerType: WorkerType.INTL_CONTRACTOR,
      payType: PayType.HOURLY,
      payRate: 105,
      currency: "EUR",
      region: "Europe",
      country: "France",
      onboardingStatus: OnboardingStatus.PENDING,
      taxFormStatus: "W-8BEN Required",
      idExpiresAt: daysFromNow(12),
      insuranceExpiresAt: daysAgo(5),
    },
  ];

  const memberships = [];
  for (const s of staffSpecs) {
    const user = await prisma.user.create({
      data: {
        email: s.email,
        name: s.name,
        passwordHash: defaultPassword,
        preferredLocale: "en",
      },
    });
    const m = await prisma.membership.create({
      data: {
        orgId: org.id,
        userId: user.id,
        role: s.role,
        title: s.title,
        workerType: s.workerType,
        payType: s.payType,
        payRate: s.payRate,
        currency: s.currency,
        region: s.region,
        country: s.country,
        onboardingStatus: s.onboardingStatus,
        taxFormStatus: s.taxFormStatus,
        idExpiresAt: s.idExpiresAt,
        insuranceExpiresAt: s.insuranceExpiresAt,
      },
    });
    memberships.push({ ...m, user });
  }

  // Also add Elena to Org 2 so tenant switching can be demonstrated
  await prisma.membership.create({
    data: {
      orgId: org2.id,
      userId: memberships[0].user.id,
      role: Role.OWNER,
      title: "Executive Advisor",
      workerType: WorkerType.W2_EMPLOYEE,
      payType: PayType.FLAT_RATE,
      payRate: 12000,
      currency: "EUR",
      region: "Europe",
      country: "Germany",
      onboardingStatus: OnboardingStatus.VERIFIED,
      taxFormStatus: "Verified",
    },
  });

  // 3. International Corporate Customers (6 languages)
  const customerSpecs = [
    {
      name: "Carlos Ruiz",
      company: "Grupo Industrial Monterrey",
      email: "c.ruiz@gimonterrey.mx",
      phone: "+52 81 8400 2291",
      country: "Mexico",
      region: "Latin America",
      preferredLanguage: "es",
      currency: "USD",
      taxId: "GIM920418-MX4",
    },
    {
      name: "Claire Dubois",
      company: "Meridian Logistics France",
      email: "claire.dubois@meridian-log.fr",
      phone: "+33 1 42 68 55 10",
      country: "France",
      region: "Europe",
      preferredLanguage: "fr",
      currency: "EUR",
      taxId: "FR82491029384",
    },
    {
      name: "Heinrich Vogel",
      company: "RheinWerk Manufacturing GmbH",
      email: "h.vogel@rheinwerk.de",
      phone: "+49 69 9001 4412",
      country: "Germany",
      region: "Europe",
      preferredLanguage: "de",
      currency: "EUR",
      taxId: "DE294810294",
    },
    {
      name: "Faisal Al-Harbi",
      company: "Gulf Horizon Energy",
      email: "faisal@gulfhorizon.ae",
      phone: "+971 4 390 8821",
      country: "United Arab Emirates",
      region: "Middle East",
      preferredLanguage: "ar",
      currency: "AED",
      taxId: "100492817400003",
    },
    {
      name: "Wei Zhang",
      company: "Pacific Rim Data Centers",
      email: "wzhang@pacificrimdc.sg",
      phone: "+65 6789 3310",
      country: "Singapore",
      region: "Asia-Pacific",
      preferredLanguage: "zh",
      currency: "SGD",
      taxId: "M90381294X",
    },
    {
      name: "Jonathan Miller",
      company: "NorthStar Aerospace Corp",
      email: "jmiller@northstaraero.com",
      phone: "+1 212 555 0194",
      country: "United States",
      region: "North America",
      preferredLanguage: "en",
      currency: "USD",
      taxId: "US-EIN-47-8821904",
    },
  ];

  const customers: Customer[] = [];
  for (const c of customerSpecs) {
    customers.push(await prisma.customer.create({ data: { ...c, orgId: org.id } }));
  }

  // 4. 12 Equipment, Fleet & Facility Assets with Maintenance History
  const assetSpecs = [
    { name: "CAT 3516B Backup Generator", category: "Power Generation", serialNumber: "CAT-3516-NY01", location: "Newark Hub, USA", region: "North America", purchaseCost: 420000, usageHours: 4820, serviceIntervalHours: 500, healthScore: 61, status: AssetStatus.MAINTENANCE_DUE, predictedNextService: daysFromNow(6), forecast90DayCost: 8400, aiSummary: "Oil pressure variance detected near 5,000h interval; schedule injector & filter overhaul within 7 days." },
    { name: "Liebherr LTM 1120 Mobile Crane", category: "Heavy Fleet", serialNumber: "LBH-1120-DE04", location: "Frankfurt Yard, DE", region: "Europe", purchaseCost: 890000, usageHours: 3120, serviceIntervalHours: 600, healthScore: 91, status: AssetStatus.OPERATIONAL, predictedNextService: daysFromNow(44), forecast90DayCost: 4100, aiSummary: "Hydraulic telemetry nominal. Routine boom lubrication scheduled in 6 weeks." },
    { name: "Trane CenTraVac Chiller #02", category: "Facility HVAC", serialNumber: "TRN-CV02-SG09", location: "Jurong DC, SG", region: "Asia-Pacific", purchaseCost: 315000, usageHours: 7640, serviceIntervalHours: 750, healthScore: 38, status: AssetStatus.CRITICAL, predictedNextService: daysFromNow(2), forecast90DayCost: 14900, aiSummary: "CRITICAL: Bearing vibration spike +19% above baseline. Immediate compressor bearing service required." },
    { name: "Mercedes-Benz Actros Fleet #14", category: "Logistics Fleet", serialNumber: "MB-ACT14-FR02", location: "Lyon Depot, FR", region: "Europe", purchaseCost: 165000, usageHours: 2450, mileage: 148200, serviceIntervalHours: 400, healthScore: 84, status: AssetStatus.OPERATIONAL, predictedNextService: daysFromNow(28), forecast90DayCost: 2650, aiSummary: "Drivetrain efficiency 94%. Brake pad replacement forecasted next quarter." },
    { name: "Atlas Copco GA 250 Compressor", category: "Industrial Machinery", serialNumber: "ATC-GA250-AE07", location: "Jebel Ali, UAE", region: "Middle East", purchaseCost: 128000, usageHours: 5390, serviceIntervalHours: 500, healthScore: 54, status: AssetStatus.MAINTENANCE_DUE, predictedNextService: daysFromNow(9), forecast90DayCost: 5300, aiSummary: "High ambient dust load accelerating intake filter wear; early service advised." },
    { name: "Volvo FH16 Heavy Hauler #08", category: "Logistics Fleet", serialNumber: "VLV-FH16-MX03", location: "Monterrey Plant, MX", region: "Latin America", purchaseCost: 185000, usageHours: 2890, mileage: 172400, serviceIntervalHours: 450, healthScore: 88, status: AssetStatus.OPERATIONAL, predictedNextService: daysFromNow(36), forecast90DayCost: 3100, aiSummary: "Fuel burn optimal. Standard transmission fluid flush in 5 weeks." },
    { name: "ABB IRB 6700 Robotic Arm", category: "Automation", serialNumber: "ABB-6700-US11", location: "Austin Fab, USA", region: "North America", purchaseCost: 210000, usageHours: 6100, serviceIntervalHours: 1000, healthScore: 95, status: AssetStatus.OPERATIONAL, predictedNextService: daysFromNow(62), forecast90DayCost: 1900, aiSummary: "Servo torque curves within 1.2% of factory spec. No near-term risk." },
    { name: "Komatsu PC360LC Excavator", category: "Heavy Fleet", serialNumber: "KMT-360-UK05", location: "Manchester Site, UK", region: "Europe", purchaseCost: 340000, usageHours: 4210, serviceIntervalHours: 500, healthScore: 76, status: AssetStatus.OPERATIONAL, predictedNextService: daysFromNow(19), forecast90DayCost: 4850, aiSummary: "Undercarriage tension slightly loose; bundle track adjustment with 4,500h service." },
    { name: "Siemens SGT-400 Gas Turbine", category: "Power Generation", serialNumber: "SIE-400-AE01", location: "Abu Dhabi Grid, UAE", region: "Middle East", purchaseCost: 1450000, usageHours: 8920, serviceIntervalHours: 1000, healthScore: 72, status: AssetStatus.IN_SERVICE, predictedNextService: daysFromNow(14), forecast90DayCost: 19200, aiSummary: "Hot-gas-path borescope inspection in progress; blade coating wear moderate." },
    { name: "Carrier AquaForce 30XV #04", category: "Facility HVAC", serialNumber: "CAR-30XV-US08", location: "Dallas Campus, USA", region: "North America", purchaseCost: 198000, usageHours: 3480, serviceIntervalHours: 600, healthScore: 93, status: AssetStatus.OPERATIONAL, predictedNextService: daysFromNow(51), forecast90DayCost: 2200, aiSummary: "Condenser coil delta-T optimal. Seasonal cleaning scheduled." },
    { name: "Toyota 8FGCU25 Forklift Fleet", category: "Warehouse Fleet", serialNumber: "TOY-8FG-SG02", location: "Tuas Terminal, SG", region: "Asia-Pacific", purchaseCost: 54000, usageHours: 1940, serviceIntervalHours: 300, healthScore: 81, status: AssetStatus.OPERATIONAL, predictedNextService: daysFromNow(22), forecast90DayCost: 1350, aiSummary: "Battery pack health 89%. Mast chain tension check due next month." },
    { name: "JLG 1350SJP Telescopic Boom", category: "Aerial Equipment", serialNumber: "JLG-1350-DE09", location: "Hamburg Port, DE", region: "Europe", purchaseCost: 245000, usageHours: 3890, serviceIntervalHours: 400, healthScore: 67, status: AssetStatus.MAINTENANCE_DUE, predictedNextService: daysFromNow(11), forecast90DayCost: 3900, aiSummary: "Hydraulic pressure relief valve cycling frequently; inspect seals at next PM." },
  ];

  const assets = [];
  for (const a of assetSpecs) {
    const created = await prisma.asset.create({ data: { ...a, orgId: org.id } });
    assets.push(created);
    await prisma.maintenanceRecord.create({
      data: {
        orgId: org.id,
        assetId: created.id,
        performedAt: daysAgo(45),
        description: `Scheduled ${a.serviceIntervalHours}h preventive service, fluid analysis & sensor calibration`,
        cost: Math.round(a.forecast90DayCost * 0.65),
        usageHoursAtService: Math.max(0, a.usageHours - 310),
        technician: memberships[2].user.name,
      },
    });
  }

  // 5. Jobs across all 5 Pipeline Stages
  const jobSpecs = [
    { jobCode: "VLA-1041", title: "Jurong Data Center Emergency Chiller Overhaul", description: "Replace compressor bearings and recalibrate Trane CenTraVac Chiller #02 under 24h SLA.", stage: JobStage.IN_PROGRESS, region: "Asia-Pacific", scheduledDate: daysFromNow(1), estimatedValue: 28500, currency: "SGD", customerId: customers[4].id, assignedMembershipId: memberships[5].id, assetId: assets[2].id, notes: "Vibration sensors triggered 19% threshold. Spare SKF bearing kit cleared Singapore customs." },
    { jobCode: "VLA-1042", title: "RheinWerk Plant Annual Turbine & Crane Certification", description: "ISO-9001 safety audit, hydraulic load testing, and preventive overhaul for Frankfurt yard.", stage: JobStage.SCHEDULED, region: "Europe", scheduledDate: daysFromNow(5), estimatedValue: 42000, currency: "EUR", customerId: customers[2].id, assignedMembershipId: memberships[2].id, assetId: assets[1].id, notes: "Requires dual-language German/English compliance certificate and e-signature from plant director." },
    { jobCode: "VLA-1043", title: "Gulf Horizon Gas Turbine Hot-Section Inspection", description: "Borescope diagnostics, intake filtration retrofit, and 90-day thermal telemetry setup.", stage: JobStage.IN_PROGRESS, region: "Middle East", scheduledDate: daysFromNow(2), estimatedValue: 64000, currency: "AED", customerId: customers[3].id, assignedMembershipId: memberships[4].id, assetId: assets[8].id, notes: "Coordinate night-shift shutdown window with Abu Dhabi grid control." },
    { jobCode: "VLA-1044", title: "NorthStar Aerospace Generator Load-Bank Testing", description: "Full 4-hour load-bank certification and injector service on CAT 3516B standby unit.", stage: JobStage.COMPLETED, region: "North America", scheduledDate: daysAgo(3), completedDate: daysAgo(1), estimatedValue: 19800, currency: "USD", customerId: customers[5].id, assignedMembershipId: memberships[6].id, assetId: assets[0].id, notes: "Passed 100% load test. Ready for final invoice and Stripe Connect payout." },
    { jobCode: "VLA-1045", title: "Monterrey Heavy Fleet Telemetry & Brake Retrofit", description: "Install predictive IoT gateways across 6 Volvo FH16 haulers and complete preventive maintenance.", stage: JobStage.INVOICED, region: "Latin America", scheduledDate: daysAgo(12), completedDate: daysAgo(6), estimatedValue: 31400, currency: "USD", customerId: customers[0].id, assignedMembershipId: memberships[3].id, assetId: assets[5].id, notes: "All 6 trucks live on VelaOS telemetry. Invoice paid via Stripe Connect." },
    { jobCode: "VLA-1046", title: "Meridian Logistics Lyon Cold-Chain Audit", description: "Cross-border fleet safety checklist, EU emissions compliance, and quarterly service contract.", stage: JobStage.INVOICED, region: "Europe", scheduledDate: daysAgo(18), completedDate: daysAgo(10), estimatedValue: 24600, currency: "EUR", customerId: customers[1].id, assignedMembershipId: memberships[1].id, assetId: assets[3].id, notes: "Signed master service agreement for 4 quarters." },
    { jobCode: "VLA-1047", title: "Austin Fab Robotic Cell Predictive Maintenance", description: "Quarterly servo calibration and AI wear analysis for ABB IRB 6700 line.", stage: JobStage.LEAD, region: "North America", scheduledDate: daysFromNow(14), estimatedValue: 36000, currency: "USD", customerId: customers[5].id, assignedMembershipId: memberships[0].id, assetId: assets[6].id, notes: "Enterprise expansion quote requested for Q1." },
    { jobCode: "VLA-1048", title: "Hamburg Port Aerial Boom Fleet Re-Certification", description: "Hydraulic seal inspection and TÜV certification for 4 JLG telescopic booms.", stage: JobStage.LEAD, region: "Europe", scheduledDate: daysFromNow(21), estimatedValue: 18500, currency: "EUR", customerId: customers[2].id, assignedMembershipId: memberships[7].id, assetId: assets[11].id, notes: "Awaiting customer approval on quote." },
  ];

  const jobs = [];
  for (const j of jobSpecs) {
    jobs.push(await prisma.job.create({ data: { ...j, orgId: org.id } }));
  }

  // 6. Time Logs for Workforce Approvals
  await prisma.timeLog.createMany({
    data: [
      { orgId: org.id, membershipId: memberships[2].id, jobId: jobs[1].id, workDate: daysAgo(2), hours: 9.5, notes: "Crane hydraulic pressure diagnostics & safety check", status: TimeLogStatus.APPROVED, approvedAt: daysAgo(1) },
      { orgId: org.id, membershipId: memberships[4].id, jobId: jobs[2].id, workDate: daysAgo(1), hours: 11.0, notes: "Night-shift turbine borescope prep", status: TimeLogStatus.PENDING },
      { orgId: org.id, membershipId: memberships[6].id, jobId: jobs[3].id, workDate: daysAgo(1), hours: 8.5, notes: "CAT 3516B load-bank test & injector swap", status: TimeLogStatus.PENDING },
      { orgId: org.id, membershipId: memberships[3].id, jobId: jobs[4].id, workDate: daysAgo(6), hours: 10.0, notes: "Volvo FH16 telemetry gateway deployment", status: TimeLogStatus.APPROVED, approvedAt: daysAgo(5) },
      { orgId: org.id, membershipId: memberships[7].id, jobId: jobs[7].id, workDate: daysAgo(1), hours: 6.0, notes: "Pre-audit compliance checklist review", status: TimeLogStatus.PENDING },
    ],
  });

  // 7. Multilingual Customer Conversations (Original + Translated + AI Concierge)
  await prisma.message.createMany({
    data: [
      {
        orgId: org.id,
        jobId: jobs[4].id,
        customerId: customers[0].id,
        senderType: MessageSender.CUSTOMER,
        senderName: customers[0].name,
        originalLanguage: "es",
        originalText: "Hola equipo, ¿pueden confirmar si los 6 camiones Volvo ya están reportando telemetría en tiempo real y enviarnos la factura final?",
        translatedLanguage: "en",
        translatedText: "Hello team, can you confirm whether all 6 Volvo trucks are already reporting real-time telemetry and send us the final invoice?",
        createdAt: daysAgo(2),
      },
      {
        orgId: org.id,
        jobId: jobs[4].id,
        customerId: customers[0].id,
        senderType: MessageSender.AI_AGENT,
        senderName: "VelaOS AI Concierge",
        originalLanguage: "en",
        originalText: "Yes Carlos! All 6 Volvo FH16 haulers are live on VelaOS telemetry with 88% fleet health. Your invoice INV-2026-0842 ($31,400 USD) is ready with a direct payment link.",
        translatedLanguage: "es",
        translatedText: "¡Sí Carlos! Los 6 camiones Volvo FH16 ya están activos en la telemetría de VelaOS con 88% de salud de flota. Su factura INV-2026-0842 ($31,400 USD) está lista con enlace de pago directo.",
        createdAt: daysAgo(2),
      },
      {
        orgId: org.id,
        jobId: jobs[5].id,
        customerId: customers[1].id,
        senderType: MessageSender.CUSTOMER,
        senderName: customers[1].name,
        originalLanguage: "fr",
        originalText: "Bonjour, nous avons bien reçu le contrat de maintenance pour notre dépôt de Lyon. Pouvons-nous planifier l'inspection Q2 dès cette semaine ?",
        translatedLanguage: "en",
        translatedText: "Hello, we received the maintenance contract for our Lyon depot. Can we schedule the Q2 inspection starting this week?",
        createdAt: daysAgo(1),
      },
      {
        orgId: org.id,
        jobId: jobs[1].id,
        customerId: customers[2].id,
        senderType: MessageSender.CUSTOMER,
        senderName: customers[2].name,
        originalLanguage: "de",
        originalText: "Guten Tag, bitte bestätigen Sie die Ankunftszeit von Lukas Weber für die Kranzertifizierung in Frankfurt.",
        translatedLanguage: "en",
        translatedText: "Good day, please confirm Lukas Weber's arrival time for the crane certification in Frankfurt.",
        createdAt: daysAgo(1),
      },
      {
        orgId: org.id,
        jobId: jobs[2].id,
        customerId: customers[3].id,
        senderType: MessageSender.CUSTOMER,
        senderName: customers[3].name,
        originalLanguage: "ar",
        originalText: "مرحباً، هل يمكنكم إرسال تقرير فحص التوربين الغازي فور انتهاء الوردية الليلية؟",
        translatedLanguage: "en",
        translatedText: "Hello, can you send the gas turbine inspection report immediately after the night shift ends?",
        createdAt: daysAgo(1),
      },
      {
        orgId: org.id,
        jobId: jobs[0].id,
        customerId: customers[4].id,
        senderType: MessageSender.CUSTOMER,
        senderName: customers[4].name,
        originalLanguage: "zh",
        originalText: "您好，新加坡裕廊数据中心的2号冷水机组轴承更换预计几点可以恢复满负荷运行？",
        translatedLanguage: "en",
        translatedText: "Hello, what time is Chiller #02 at the Singapore Jurong Data Center expected to return to full-load operation after the bearing replacement?",
        createdAt: daysAgo(0),
      },
    ],
  });

  // 8. Sample AI-Generated Documents
  await prisma.document.createMany({
    data: [
      {
        orgId: org.id,
        jobId: jobs[1].id,
        type: DocumentType.SERVICE_CONTRACT,
        title: "Master Service Agreement — RheinWerk ISO-9001 Certification",
        contentMarkdown: "# Master Service Agreement\n\n**Client:** RheinWerk Manufacturing GmbH (Frankfurt, DE)\n**Job Code:** VLA-1042\n**Scope:** Annual ISO-9001 crane load testing, hydraulic diagnostics, and predictive telemetry enrollment.\n\n## Commercial Terms\n- Contract Value: **€42,000 EUR**\n- SLA Response Window: **4 Hours**\n- Warranty: **12 Months on Parts & Labor**",
        status: DocumentStatus.SIGNED,
        signedBy: "Heinrich Vogel",
        signedAt: daysAgo(4),
      },
      {
        orgId: org.id,
        jobId: jobs[0].id,
        type: DocumentType.SAFETY_CHECKLIST,
        title: "High-Voltage & Chiller Lockout/Tagout Safety Checklist",
        contentMarkdown: "# LOTO Safety Checklist — Jurong Data Center\n\n- [x] Main 480V breaker isolated and locked\n- [x] Refrigerant pressure verified at 0 PSI\n- [x] Vibration sensor array calibrated\n- [x] PPE & thermal imaging camera verified on site",
        status: DocumentStatus.SENT,
      },
    ],
  });

  // 9. Multi-Currency Invoices + Line Items + Transaction Ledger (Stripe Connect Fee Split)
  const createInvoiceWithLedger = async (params: {
    invoiceNumber: string;
    jobId: string;
    customerId: string;
    status: InvoiceStatus;
    currency: string;
    items: { description: string; quantity: number; unitPriceCents: number }[];
    paidAt?: Date;
    paymentMethod?: string;
  }) => {
    const customerObj = customers.find((c) => c.id === params.customerId);
    const subtotalCents = params.items.reduce((acc, i) => acc + Math.round(i.quantity * i.unitPriceCents), 0);
    const taxCalc = computeRegionalInvoiceTax({
      subtotalCents,
      country: customerObj?.country || "United States",
      customerTaxId: customerObj?.taxId,
    });
    const taxCents = taxCalc.taxCents;
    const totalCents = subtotalCents + taxCents;
    const platformFeeCents = Math.round((totalCents * org.platformFeeBps) / 10000);

    const inv = await prisma.invoice.create({
      data: {
        orgId: org.id,
        invoiceNumber: params.invoiceNumber,
        jobId: params.jobId,
        customerId: params.customerId,
        status: params.status,
        currency: params.currency,
        subtotalCents,
        taxCents,
        taxRateBps: taxCalc.taxRateBps,
        taxLabel: taxCalc.taxLabel,
        taxIdUsed: customerObj?.taxId || null,
        reverseCharge: taxCalc.reverseCharge,
        complianceNotes: taxCalc.complianceNotes,
        totalCents,
        platformFeeCents,
        dueDate: daysFromNow(15),
        paidAt: params.paidAt,
        stripePaymentIntentId: params.paidAt ? `pi_demo_${params.invoiceNumber.toLowerCase()}` : null,
        lineItems: {
          create: params.items.map((item) => ({
            orgId: org.id,
            description: item.description,
            quantity: item.quantity,
            unitPriceCents: item.unitPriceCents,
            totalCents: Math.round(item.quantity * item.unitPriceCents),
          })),
        },
      },
    });

    if (params.status === InvoiceStatus.PAID) {
      const stripeFeeCents = Math.round(totalCents * 0.029) + 30;
      const netMerchantCents = totalCents - stripeFeeCents - platformFeeCents;
      await prisma.transactionLedger.create({
        data: {
          orgId: org.id,
          invoiceId: inv.id,
          grossAmountCents: totalCents,
          stripeFeeCents,
          applicationFeeCents: platformFeeCents,
          netMerchantCents,
          currency: params.currency,
          paymentMethod: params.paymentMethod || "card",
          stripeEventId: `evt_seed_${params.invoiceNumber}`,
          createdAt: params.paidAt || now,
        },
      });
    }
    return inv;
  };

  await createInvoiceWithLedger({
    invoiceNumber: "INV-2026-0842",
    jobId: jobs[4].id,
    customerId: customers[0].id,
    status: InvoiceStatus.PAID,
    currency: "USD",
    paidAt: daysAgo(4),
    paymentMethod: "card",
    items: [
      { description: "IoT Predictive Telemetry Gateways (Volvo FH16)", quantity: 6, unitPriceCents: 320000 },
      { description: "Field Engineering & Brake Retrofit Labor", quantity: 122, unitPriceCents: 10000 },
    ],
  });

  await createInvoiceWithLedger({
    invoiceNumber: "INV-2026-0843",
    jobId: jobs[5].id,
    customerId: customers[1].id,
    status: InvoiceStatus.PAID,
    currency: "EUR",
    paidAt: daysAgo(7),
    paymentMethod: "sepa_debit",
    items: [
      { description: "EU Cold-Chain Fleet Safety & Emissions Audit", quantity: 1, unitPriceCents: 1460000 },
      { description: "Quarterly Predictive Diagnostics Retainer", quantity: 1, unitPriceCents: 1000000 },
    ],
  });

  await createInvoiceWithLedger({
    invoiceNumber: "INV-2026-0844",
    jobId: jobs[3].id,
    customerId: customers[5].id,
    status: InvoiceStatus.SENT,
    currency: "USD",
    items: [
      { description: "CAT 3516B 4-Hour Full Load-Bank Certification", quantity: 1, unitPriceCents: 1280000 },
      { description: "Fuel Injector Kit & Synthetic Oil Overhaul", quantity: 1, unitPriceCents: 700000 },
    ],
  });

  await createInvoiceWithLedger({
    invoiceNumber: "INV-2026-0845",
    jobId: jobs[0].id,
    customerId: customers[4].id,
    status: InvoiceStatus.SENT,
    currency: "SGD",
    items: [
      { description: "Emergency 24h SLA Compressor Bearing Replacement", quantity: 1, unitPriceCents: 1950000 },
      { description: "SKF Precision Bearing Kit & Alignment Calibration", quantity: 1, unitPriceCents: 900000 },
    ],
  });

  await createInvoiceWithLedger({
    invoiceNumber: "INV-2026-0846",
    jobId: jobs[2].id,
    customerId: customers[3].id,
    status: InvoiceStatus.PAID,
    currency: "AED",
    paidAt: daysAgo(2),
    paymentMethod: "apple_pay",
    items: [
      { description: "Siemens SGT-400 Hot-Section Borescope Diagnostics", quantity: 1, unitPriceCents: 4400000 },
      { description: "High-Dust Ambient Filtration Retrofit", quantity: 1, unitPriceCents: 2000000 },
    ],
  });

  console.log("Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
