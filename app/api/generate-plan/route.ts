import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { ProjectInput, ProjectPlan } from "@/types/plan";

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
- For ML/AI projects include data roles and ML tools
- For enterprise, include more governance and security roles`;
}

function clip(value: unknown, max: number) {
  return String(value ?? "").slice(0, max);
}

export async function POST(req: NextRequest) {
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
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

    const apiKey = process.env.OPENAI_API_KEY;

    // If no API key, return a mock plan for demo
    if (!apiKey) {
      return NextResponse.json(getMockPlan(input));
    }

    const openai = new OpenAI({ apiKey });

    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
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
      // Try to extract JSON from the response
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

    return NextResponse.json(plan);
  } catch (err: any) {
    console.error("Generate plan error:", err);
    return NextResponse.json({ error: err.message || "Failed to generate plan" }, { status: 500 });
  }
}

function getMockPlan(input: ProjectInput): ProjectPlan {
  const id = crypto.randomUUID();
  return {
    id,
    projectName: input.name,
    summary: `This ${input.complexity}-complexity ${input.domain} project will be delivered over ${input.durationMonths} months using a modern, scalable architecture. The team will follow agile methodology with 2-week sprints, ensuring iterative delivery and continuous feedback loops.`,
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
      { id: "t6", name: "Redis", category: "database", reason: "In-memory cache for performance", alternatives: ["Memcached"], priority: "recommended" },
      { id: "t7", name: "Docker", category: "devops", reason: "Containerization for consistent environments", alternatives: [], priority: "must-have" },
      { id: "t8", name: "Kubernetes", category: "devops", reason: "Container orchestration for scaling", alternatives: ["AWS ECS"], priority: "recommended" },
      { id: "t9", name: "AWS", category: "cloud", reason: "Comprehensive cloud platform", alternatives: ["GCP", "Azure"], priority: "must-have" },
      { id: "t10", name: "Tailwind CSS", category: "frontend", reason: "Utility-first CSS for rapid UI development", alternatives: ["styled-components"], priority: "recommended" },
      { id: "t11", name: "Jest + RTL", category: "testing", reason: "Standard testing stack for React apps", alternatives: ["Vitest"], priority: "must-have" },
      { id: "t12", name: "GitHub Actions", category: "devops", reason: "CI/CD pipeline automation", alternatives: ["Jenkins", "CircleCI"], priority: "recommended" },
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
      { id: "s4", skill: "SQL / PostgreSQL", category: "technical", level: "intermediate", rolesNeeding: ["Full-Stack Engineer"] },
      { id: "s5", skill: "Docker / Kubernetes", category: "technical", level: "advanced", rolesNeeding: ["DevOps Engineer"] },
      { id: "s6", skill: "CI/CD Pipelines", category: "technical", level: "intermediate", rolesNeeding: ["DevOps Engineer"] },
      { id: "s7", skill: "Agile / Scrum", category: "soft", level: "intermediate", rolesNeeding: ["Product Manager", "Tech Lead"] },
      { id: "s8", skill: "Communication", category: "soft", level: "advanced", rolesNeeding: ["Product Manager", "Tech Lead"] },
      { id: "s9", skill: "Figma / Design Tools", category: "technical", level: "advanced", rolesNeeding: ["UI/UX Designer"] },
      { id: "s10", skill: "Test Automation", category: "technical", level: "intermediate", rolesNeeding: ["QA Engineer"] },
    ],
    recommendations: [
      "Start with a technical spike in week 1 to validate key architectural decisions",
      "Establish coding standards and PR review guidelines before development begins",
      "Implement feature flags to enable safe, incremental production releases",
      "Schedule weekly stakeholder demos to gather early feedback and prevent scope drift",
    ],
    createdAt: new Date().toISOString(),
  };
}
