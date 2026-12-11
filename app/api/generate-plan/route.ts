import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { ProjectInput, ProjectPlan } from "@/types/plan";
import { allowPlanGeneration, privateJsonHeaders, requireAppCaller } from "@/lib/api-auth";
import { resolvePlanModel } from "@/lib/plan-models";

const PHASE_COLORS = ["#6366f1", "#8b5cf6", "#ec4899", "#f97316", "#10b981", "#3b82f6"];

function buildPrompt(input: ProjectInput): string {
  return `You are an expert engineering manager and solutions architect. 
A new project has arrived. Analyze it and return a detailed, structured project plan.

PROJECT DETAILS:
- Name: ${input.name}
- Description: ${input.description}
- Domain: ${input.domain}
- Complexity: ${input.complexity}
- Duration: ${input.durationMonths} months
${input.budget ? `- Budget: ${input.budget}` : ""}
${input.teamSizePreference ? `- Team size preference: ${input.teamSizePreference}` : ""}
${input.constraints ? `- Constraints: ${input.constraints}` : ""}
${input.existingTech ? `- Existing tech/stack to consider: ${input.existingTech}` : ""}

Return ONLY a valid JSON object (no markdown, no explanation) with this EXACT structure:
{
  "summary": "2-3 sentence executive summary of the project approach",
  "totalTeamSize": <number>,
  "estimatedCost": "rough cost range as string e.g. $200k-$400k",
  "riskLevel": "low|medium|high",
  "keyRisks": ["risk1", "risk2", "risk3"],
  "teamRoles": [
    {
      "title": "Role Title",
      "count": <number>,
      "level": "junior|mid|senior|lead",
      "skills": ["skill1", "skill2", "skill3"],
      "responsibilities": ["resp1", "resp2"],
      "critical": true|false
    }
  ],
  "techStack": [
    {
      "name": "Technology Name",
      "category": "frontend|backend|database|devops|cloud|testing|tools|ai-ml",
      "reason": "Why this tech is recommended",
      "alternatives": ["alt1", "alt2"],
      "priority": "must-have|recommended|optional"
    }
  ],
  "phases": [
    {
      "name": "Phase Name",
      "durationWeeks": <number>,
      "order": <number starting at 1>,
      "deliverables": ["deliverable1", "deliverable2"],
      "teamInvolved": ["Role Title1", "Role Title2"]
    }
  ],
  "skills": [
    {
      "skill": "Skill Name",
      "category": "technical|soft|domain",
      "level": "basic|intermediate|advanced|expert",
      "rolesNeeding": ["Role Title1"]
    }
  ],
  "recommendations": ["recommendation1", "recommendation2", "recommendation3"]
}

Guidelines:
- teamRoles: 4-8 roles appropriate for the complexity
- techStack: 8-15 items covering all categories needed
- phases: 3-6 phases that make sense for the timeline
- skills: 8-12 key skills
- Be specific to the domain and project description
- For semiconductor / embedded / SoC / firmware / DV projects: prefer roles like Firmware Engineer, RTL Designer, DV/UVM Engineer, RF Systems Engineer, Modem/L1 Engineer, Hardware Validation, Systems Architect; tech such as C/C++, SystemVerilog, UVM, RTOS, MIPI RFFE, MATLAB RF, 3GPP/Wi‑Fi test gear
- For smartphone cellular RF, Wi‑Fi connectivity, and System LSI modem projects: emphasize RF calibration, coexistence, protocol conformance, MAC/PHY, and silicon bring-up
- For ML/AI projects include data roles and ML tools
- For enterprise, include more governance and security roles`;
}

function clip(value: unknown, max: number) {
  return String(value ?? "").slice(0, max);
}

export async function POST(req: NextRequest) {
  const identity = await requireAppCaller(req);
  if (identity instanceof NextResponse) return identity;

  const quota = allowPlanGeneration(identity.sub, 8);
  if (!quota.ok) {
    return NextResponse.json(
      { error: "Plan generation rate limit reached. Try again later." },
      {
        status: 429,
        headers: {
          ...privateJsonHeaders,
          "Retry-After": String(quota.retryAfterSec),
        },
      }
    );
  }

  try {
    const body = await req.json();
    const input: ProjectInput = {
      ...body,
      name: clip(body?.name, 120),
      description: clip(body?.description, 4000),
      budget: clip(body?.budget, 80),
      teamSizePreference: clip(body?.teamSizePreference, 80),
      constraints: clip(body?.constraints, 1500),
      existingTech: clip(body?.existingTech, 1000),
      durationMonths: Math.min(36, Math.max(1, Number(body?.durationMonths) || 6)),
    };

    if (!input.name || !input.description) {
      return NextResponse.json({ error: "Project name and description are required" }, { status: 400 });
    }

    const model = resolvePlanModel(body?.model);
    const apiKey = process.env.OPENAI_API_KEY;

    // If no API key, return a mock plan for demo
    if (!apiKey) {
      const mock = getMockPlan(input);
      return NextResponse.json(
        { ...mock, modelUsed: model, sampleData: true },
        { headers: privateJsonHeaders }
      );
    }

    const openai = new OpenAI({ apiKey });

    const completion = await openai.chat.completions.create({
      model,
      messages: [
        {
          role: "system",
          content: "You are an expert engineering manager. Always respond with valid JSON only.",
        },
        {
          role: "user",
          content: buildPrompt(input),
        },
      ],
      temperature: 0.7,
      max_tokens: 4000,
    });

    const rawContent = completion.choices[0].message.content ?? "{}";

    let parsed;
    try {
      parsed = JSON.parse(rawContent);
    } catch {
      const match = rawContent.match(/\{[\s\S]*\}/);
      if (match) {
        parsed = JSON.parse(match[0]);
      } else {
        throw new Error("Failed to parse LLM response as JSON");
      }
    }

    const plan: ProjectPlan = {
      id: crypto.randomUUID(),
      projectName: input.name,
      createdAt: new Date().toISOString(),
      ...parsed,
      teamRoles: (parsed.teamRoles || []).map((r: any, i: number) => ({
        ...r,
        id: `role-${i}-${crypto.randomUUID().slice(0, 8)}`,
      })),
      techStack: (parsed.techStack || []).map((t: any, i: number) => ({
        ...t,
        id: `tech-${i}-${crypto.randomUUID().slice(0, 8)}`,
      })),
      phases: (parsed.phases || []).map((p: any, i: number) => ({
        ...p,
        id: `phase-${i}-${crypto.randomUUID().slice(0, 8)}`,
        color: PHASE_COLORS[i % PHASE_COLORS.length],
      })),
      skills: (parsed.skills || []).map((s: any, i: number) => ({
        ...s,
        id: `skill-${i}-${crypto.randomUUID().slice(0, 8)}`,
      })),
    };

    return NextResponse.json(
      { ...plan, modelUsed: model },
      { headers: privateJsonHeaders }
    );
  } catch (err: any) {
    console.error("Generate plan error:", err?.message || "unknown");
    return NextResponse.json(
      { error: "Failed to generate plan. Try again or switch models." },
      { status: 500, headers: privateJsonHeaders }
    );
  }
}

function getMockPlan(input: ProjectInput): ProjectPlan {
  const id = crypto.randomUUID();
  const isEmbedded = input.domain === "embedded" || /soc|firmware|uvm|rtl|asic|fpga|mcu|semiconductor|silicon|5g|nr|wifi|wi-?fi|rffe|modem|cellular|rf\b|lsi/i.test(
    `${input.name} ${input.description} ${input.existingTech ?? ""}`
  );
  const isData = input.domain === "data" || input.domain === "ml-ai";

  if (isEmbedded) {
    return {
      id,
      projectName: input.name,
      summary: `This ${input.complexity}-complexity semiconductor/embedded program spans ${input.durationMonths} months from architecture through silicon or firmware bring-up. The plan balances RTL/firmware execution, design verification, lab validation, and functional-safety checkpoints with gated milestones.`,
      totalTeamSize: 10,
      estimatedCost:
        input.complexity === "enterprise" ? "$800k-$2M" : input.complexity === "high" ? "$350k-$800k" : "$150k-$350k",
      riskLevel: input.complexity === "low" ? "low" : input.complexity === "high" || input.complexity === "enterprise" ? "high" : "medium",
      keyRisks: [
        "Late interface or timing changes impacting firmware and DV schedules",
        "Lab / HIL equipment availability for bring-up windows",
        "Safety or compliance evidence lagging feature completion",
      ],
      teamRoles: [
        { id: "r1", title: "Systems Architect", count: 1, level: "lead", skills: ["SoC Architecture", "Requirements", "Trade studies"], responsibilities: ["System partitioning", "Interface specs"], critical: true },
        { id: "r2", title: "Firmware Engineer", count: 3, level: "mid", skills: ["C/C++", "RTOS", "Device drivers"], responsibilities: ["MCU/firmware bring-up", "Peripheral drivers"], critical: true },
        { id: "r3", title: "RTL Designer", count: 2, level: "senior", skills: ["SystemVerilog", "AXI/APB", "Timing closure"], responsibilities: ["IP/block RTL", "Synthesis handoff"], critical: true },
        { id: "r4", title: "DV Engineer", count: 2, level: "mid", skills: ["UVM", "Coverage", "Formal"], responsibilities: ["Testbench & regressions", "Coverage closure"], critical: true },
        { id: "r5", title: "RF Systems Engineer", count: 1, level: "senior", skills: ["RF calibration", "3GPP/Wi‑Fi test", "Coexistence"], responsibilities: ["RF char & conformance", "Lab correlation"], critical: true },
        { id: "r6", title: "Program Manager", count: 1, level: "senior", skills: ["Stage-gate", "Risk tracking", "Stakeholder mgmt"], responsibilities: ["Schedule & milestones", "Cross-team sync"], critical: true },
      ],
      techStack: [
        { id: "t1", name: "C / C++ firmware", category: "tools", reason: "RFIC/modem and RFFE control firmware", alternatives: ["Rust (embedded)"], priority: "must-have" },
        { id: "t2", name: "SystemVerilog", category: "tools", reason: "RTL for System LSI / connectivity IP", alternatives: ["VHDL"], priority: "must-have" },
        { id: "t3", name: "UVM", category: "testing", reason: "Constrained-random DV for modem/RF digital control", alternatives: ["Custom C++ TB"], priority: "must-have" },
        { id: "t4", name: "MATLAB RF Toolbox", category: "ai-ml", reason: "Link-level and RF chain modeling", alternatives: ["Python SciPy"], priority: "recommended" },
        { id: "t5", name: "MIPI RFFE", category: "tools", reason: "Smartphone RF front-end control bus", alternatives: ["SPI GPIO bit-bang"], priority: "must-have" },
        { id: "t6", name: "VCS / Xcelium", category: "testing", reason: "RTL simulation and regression throughput", alternatives: ["Questa"], priority: "must-have" },
        { id: "t7", name: "Verdi / waveform debug", category: "tools", reason: "Debug of DV and silicon failures", alternatives: ["DVE"], priority: "recommended" },
        { id: "t8", name: "CMW / callbox + spectrum analyzer", category: "testing", reason: "Cellular RF conformance and signaling tests", alternatives: ["Anritsu MT8000"], priority: "must-have" },
        { id: "t9", name: "Wi‑Fi chamber / sniffer", category: "testing", reason: "Connectivity interoperability and RF char", alternatives: ["Octobox"], priority: "recommended" },
        { id: "t10", name: "Jenkins / farm CI", category: "devops", reason: "Nightly DV regressions and coverage dashboards", alternatives: ["GitLab CI"], priority: "must-have" },
        { id: "t11", name: "JTAG / Lauterbach", category: "tools", reason: "On-target firmware debug during bring-up", alternatives: ["OpenOCD"], priority: "recommended" },
        { id: "t12", name: "Android HAL / host drivers", category: "tools", reason: "AP-side integration for modem/Wi‑Fi stacks", alternatives: ["Linux upstream drivers"], priority: "optional" },
      ],
      phases: [
        { id: "p1", name: "Architecture & Specs", durationWeeks: 3, order: 1, deliverables: ["System architecture", "Interface ICD", "Verification plan"], teamInvolved: ["Systems Architect", "Program Manager"], color: "#6366f1" },
        { id: "p2", name: "RTL / Firmware Kickoff", durationWeeks: 4, order: 2, deliverables: ["Block RTL skeleton", "BSP bring-up", "TB scaffolding"], teamInvolved: ["RTL Designer", "Firmware Engineer", "DV Engineer"], color: "#8b5cf6" },
        { id: "p3", name: "Feature Implementation", durationWeeks: Math.max(6, Math.round(input.durationMonths * 1.5)), order: 3, deliverables: ["Feature RTL/FW", "Unit sequences", "Coverage ramps"], teamInvolved: ["RTL Designer", "Firmware Engineer", "DV Engineer"], color: "#ec4899" },
        { id: "p4", name: "Integration & HIL", durationWeeks: 4, order: 4, deliverables: ["System regressions", "HIL scenarios", "Bug scrub"], teamInvolved: ["Hardware Validation", "Firmware Engineer", "DV Engineer"], color: "#f97316" },
        { id: "p5", name: "Release / Tapeout Gate", durationWeeks: 3, order: 5, deliverables: ["Sign-off checklist", "Release notes", "Lab handoff"], teamInvolved: ["All Team"], color: "#10b981" },
      ],
      skills: [
        { id: "s1", skill: "Embedded C/C++ firmware", category: "technical", level: "advanced", rolesNeeding: ["Firmware Engineer"] },
        { id: "s2", skill: "MIPI RFFE / RF control", category: "technical", level: "advanced", rolesNeeding: ["Firmware Engineer", "RF Systems Engineer"] },
        { id: "s3", skill: "SystemVerilog RTL", category: "technical", level: "advanced", rolesNeeding: ["RTL Designer"] },
        { id: "s4", skill: "UVM / coverage", category: "technical", level: "advanced", rolesNeeding: ["DV Engineer"] },
        { id: "s5", skill: "Cellular / Wi‑Fi systems", category: "domain", level: "expert", rolesNeeding: ["Systems Architect", "RF Systems Engineer"] },
        { id: "s6", skill: "RF lab & conformance", category: "technical", level: "advanced", rolesNeeding: ["RF Systems Engineer"] },
        { id: "s7", skill: "Modem L1 / PHY awareness", category: "domain", level: "intermediate", rolesNeeding: ["Systems Architect", "DV Engineer"] },
        { id: "s8", skill: "Cross-team communication", category: "soft", level: "advanced", rolesNeeding: ["Program Manager", "Systems Architect"] },
        { id: "s9", skill: "Python automation", category: "technical", level: "intermediate", rolesNeeding: ["DV Engineer", "Firmware Engineer"] },
        { id: "s10", skill: "Coexistence & power", category: "domain", level: "intermediate", rolesNeeding: ["RF Systems Engineer", "RTL Designer"] },
      ],
      recommendations: [
        "Freeze RF/digital ICDs early and track band/feature changes in a weekly systems forum",
        "Stand up nightly UVM regressions with coverage dashboards before tapeout pressure peaks",
        "Book callbox/chamber time ahead of RF bring-up and coexistence milestones",
        "Pair firmware, DV, and RF owners on each major path (TX/RX, RFFE, MAC) to catch issues early",
      ],
      createdAt: new Date().toISOString(),
    };
  }

  if (isData) {
    return {
      id,
      projectName: input.name,
      summary: `This ${input.complexity} ${input.domain} initiative will run for ${input.durationMonths} months, focusing on reliable data pipelines, analytics UX for engineers, and model-assisted insights with clear ownership of data quality.`,
      totalTeamSize: 7,
      estimatedCost: input.complexity === "enterprise" ? "$400k-$900k" : "$150k-$400k",
      riskLevel: "medium",
      keyRisks: [
        "Inconsistent fab/tool data schemas across sources",
        "Model drift without monitoring",
        "Stakeholder adoption if dashboards lag shop-floor needs",
      ],
      teamRoles: [
        { id: "r1", title: "Data Architect", count: 1, level: "lead", skills: ["Data modeling", "Pipelines", "Governance"], responsibilities: ["Platform design", "Source contracts"], critical: true },
        { id: "r2", title: "Data Engineer", count: 2, level: "mid", skills: ["Spark", "SQL", "ETL"], responsibilities: ["Ingestion jobs", "Warehouse models"], critical: true },
        { id: "r3", title: "ML Engineer", count: 1, level: "senior", skills: ["Python", "Feature stores", "Model ops"], responsibilities: ["Defect models", "Evaluation"], critical: false },
        { id: "r4", title: "Full-Stack Engineer", count: 2, level: "mid", skills: ["React", "APIs", "TypeScript"], responsibilities: ["Dashboards", "Services"], critical: true },
        { id: "r5", title: "Product Manager", count: 1, level: "senior", skills: ["Roadmapping", "Fab stakeholder mgmt"], responsibilities: ["Prioritization", "UAT"], critical: true },
      ],
      techStack: [
        { id: "t1", name: "Python", category: "backend", reason: "Data and ML tooling language of record", alternatives: ["Scala"], priority: "must-have" },
        { id: "t2", name: "Spark", category: "backend", reason: "Large wafer/parametric batch processing", alternatives: ["Flink"], priority: "must-have" },
        { id: "t3", name: "PostgreSQL", category: "database", reason: "Serving layer for curated metrics", alternatives: ["Snowflake"], priority: "must-have" },
        { id: "t4", name: "React", category: "frontend", reason: "Interactive yield and excursion dashboards", alternatives: ["Vue"], priority: "must-have" },
        { id: "t5", name: "AWS", category: "cloud", reason: "Storage, compute, and orchestration", alternatives: ["Azure"], priority: "recommended" },
        { id: "t6", name: "dbt / Airflow", category: "devops", reason: "Transform scheduling and lineage", alternatives: ["Dagster"], priority: "recommended" },
      ],
      phases: [
        { id: "p1", name: "Data Discovery", durationWeeks: 3, order: 1, deliverables: ["Source inventory", "Quality baseline"], teamInvolved: ["Data Architect", "Product Manager"], color: "#6366f1" },
        { id: "p2", name: "Pipeline MVP", durationWeeks: 5, order: 2, deliverables: ["Ingestion", "Core marts"], teamInvolved: ["Data Engineer"], color: "#8b5cf6" },
        { id: "p3", name: "Analytics UI", durationWeeks: Math.round(input.durationMonths * 1.5), order: 3, deliverables: ["Dashboards", "Alerting"], teamInvolved: ["Full-Stack Engineer", "ML Engineer"], color: "#ec4899" },
        { id: "p4", name: "Pilot & Harden", durationWeeks: 3, order: 4, deliverables: ["UAT", "Runbooks"], teamInvolved: ["All Team"], color: "#10b981" },
      ],
      skills: [
        { id: "s1", skill: "SQL / warehousing", category: "technical", level: "advanced", rolesNeeding: ["Data Engineer"] },
        { id: "s2", skill: "Spark / ETL", category: "technical", level: "advanced", rolesNeeding: ["Data Engineer"] },
        { id: "s3", skill: "React dashboards", category: "technical", level: "intermediate", rolesNeeding: ["Full-Stack Engineer"] },
        { id: "s4", skill: "Semiconductor yield domain", category: "domain", level: "intermediate", rolesNeeding: ["Product Manager", "Data Architect"] },
        { id: "s5", skill: "ML ops basics", category: "technical", level: "intermediate", rolesNeeding: ["ML Engineer"] },
      ],
      recommendations: [
        "Define wafer/lot grain keys with process engineering before building marts",
        "Ship one high-value excursion dashboard early to win fab user trust",
        "Add data contracts on MES/probe feeds to reduce silent schema breaks",
      ],
      createdAt: new Date().toISOString(),
    };
  }

  return {
    id,
    projectName: input.name,
    summary: `This ${input.complexity}-complexity ${input.domain} project will be delivered over ${input.durationMonths} months using a modern, scalable architecture with iterative delivery.`,
    totalTeamSize: 8,
    estimatedCost: input.complexity === "enterprise" ? "$500k-$1M" : input.complexity === "high" ? "$200k-$500k" : "$80k-$200k",
    riskLevel: input.complexity === "low" ? "low" : input.complexity === "high" || input.complexity === "enterprise" ? "high" : "medium",
    keyRisks: [
      "Scope creep due to evolving requirements",
      "Integration complexity with third-party services",
      "Team onboarding and knowledge transfer delays",
    ],
    teamRoles: [
      { id: "r1", title: "Tech Lead", count: 1, level: "lead", skills: ["Architecture", "Code Review", "Mentoring"], responsibilities: ["Technical direction", "Architecture decisions"], critical: true },
      { id: "r2", title: "Full-Stack Engineer", count: 3, level: "mid", skills: ["React", "Node.js", "TypeScript"], responsibilities: ["Feature development", "API integration"], critical: true },
      { id: "r3", title: "DevOps Engineer", count: 1, level: "senior", skills: ["CI/CD", "Docker", "Kubernetes"], responsibilities: ["Infrastructure setup", "Deployment pipelines"], critical: true },
      { id: "r4", title: "QA Engineer", count: 1, level: "mid", skills: ["Test Automation", "Selenium", "Jest"], responsibilities: ["Test planning", "Quality assurance"], critical: false },
      { id: "r5", title: "UI/UX Designer", count: 1, level: "senior", skills: ["Figma", "User Research", "Prototyping"], responsibilities: ["UI design", "User testing"], critical: false },
      { id: "r6", title: "Product Manager", count: 1, level: "senior", skills: ["Agile", "Stakeholder Management", "Roadmapping"], responsibilities: ["Product vision", "Sprint planning"], critical: true },
    ],
    techStack: [
      { id: "t1", name: "React", category: "frontend", reason: "Industry-standard UI library with large ecosystem", alternatives: ["Vue.js", "Angular"], priority: "must-have" },
      { id: "t2", name: "Next.js", category: "frontend", reason: "Full-stack React framework with SSR/SSG support", alternatives: ["Remix"], priority: "must-have" },
      { id: "t3", name: "TypeScript", category: "tools", reason: "Type safety reduces bugs and improves DX", alternatives: ["JavaScript"], priority: "must-have" },
      { id: "t4", name: "Node.js", category: "backend", reason: "JavaScript runtime for unified codebase", alternatives: ["Python/FastAPI", "Go"], priority: "must-have" },
      { id: "t5", name: "PostgreSQL", category: "database", reason: "Reliable relational DB with excellent JSON support", alternatives: ["MySQL", "MongoDB"], priority: "must-have" },
      { id: "t6", name: "Docker", category: "devops", reason: "Containerization for consistent environments", alternatives: [], priority: "must-have" },
      { id: "t7", name: "AWS", category: "cloud", reason: "Comprehensive cloud platform", alternatives: ["GCP", "Azure"], priority: "must-have" },
      { id: "t8", name: "GitHub Actions", category: "devops", reason: "CI/CD pipeline automation", alternatives: ["Jenkins", "CircleCI"], priority: "recommended" },
    ],
    phases: [
      { id: "p1", name: "Discovery & Planning", durationWeeks: 2, order: 1, deliverables: ["Technical spec", "Architecture doc", "Sprint backlog"], teamInvolved: ["Tech Lead", "Product Manager"], color: "#6366f1" },
      { id: "p2", name: "Infrastructure Setup", durationWeeks: 2, order: 2, deliverables: ["CI/CD pipeline", "Dev/staging environments", "Monitoring setup"], teamInvolved: ["DevOps Engineer", "Tech Lead"], color: "#8b5cf6" },
      { id: "p3", name: "Core Development", durationWeeks: Math.round(input.durationMonths * 2), order: 3, deliverables: ["Core features", "API endpoints", "Database schema"], teamInvolved: ["Full-Stack Engineer", "Tech Lead"], color: "#ec4899" },
      { id: "p4", name: "Integration & Testing", durationWeeks: 3, order: 4, deliverables: ["Integration tests", "Performance testing", "Security audit"], teamInvolved: ["QA Engineer", "Full-Stack Engineer"], color: "#f97316" },
      { id: "p5", name: "Launch & Handover", durationWeeks: 2, order: 5, deliverables: ["Production deployment", "Documentation", "Team training"], teamInvolved: ["All Team"], color: "#10b981" },
    ],
    skills: [
      { id: "s1", skill: "React / Next.js", category: "technical", level: "advanced", rolesNeeding: ["Full-Stack Engineer", "Tech Lead"] },
      { id: "s2", skill: "TypeScript", category: "technical", level: "advanced", rolesNeeding: ["Full-Stack Engineer", "Tech Lead"] },
      { id: "s3", skill: "REST API Design", category: "technical", level: "intermediate", rolesNeeding: ["Full-Stack Engineer", "Tech Lead"] },
      { id: "s4", skill: "Docker / Kubernetes", category: "technical", level: "advanced", rolesNeeding: ["DevOps Engineer"] },
      { id: "s5", skill: "Agile / Scrum", category: "soft", level: "intermediate", rolesNeeding: ["Product Manager", "Tech Lead"] },
    ],
    recommendations: [
      "Start with a technical spike in week 1 to validate key architectural decisions",
      "Establish coding standards and PR review guidelines before development begins",
      "Schedule weekly stakeholder demos to gather early feedback and prevent scope drift",
    ],
    createdAt: new Date().toISOString(),
  };
}
