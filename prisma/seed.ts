import "dotenv/config";

import { prisma } from "../lib/db/client";
import { registerUser } from "../lib/auth/register";
import { createProject } from "../lib/projects/service";

/**
 * Development seed. Creates one founder with one worked-through idea so the
 * dashboard, intake, and project pages have something realistic to render.
 *
 * The content is invented for local development. Per spec.md section 17,
 * fixtures never contain real customer data.
 */
const DEMO_EMAIL = "founder@example.test";
const DEMO_PASSWORD = "validate-before-building";

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed a production database.");
  }

  const existing = await prisma.user.findUnique({
    where: { email: DEMO_EMAIL },
    select: { id: true },
  });

  if (existing) {
    console.log(`Seed user ${DEMO_EMAIL} already exists. Nothing to do.`);
    return;
  }

  const registered = await registerUser({
    name: "Sam Founder",
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
  });

  if (!registered.ok) {
    throw new Error(`Could not create the seed user: ${registered.error}`);
  }

  const project = await createProject(registered.userId, {
    workspaceId: registered.workspaceId,
    name: "Prospect intelligence for web-design agencies",
    targetCustomer: "Web-design agencies with 2-10 staff",
    buyer: "Agency owner or principal",
    problem:
      "Owners spend three to five hours a week manually looking for local businesses worth pitching, and most of what they find is already well served.",
    proposedSolution:
      "Scans local business websites, scores them for common weaknesses, and generates a client-ready audit the agency can send as-is.",
    currentAlternative:
      "Google Maps searches, spreadsheets, and word-of-mouth referrals.",
    pricingHypothesis: "$99 per month",
    distributionHypothesis:
      "Cold outreach to agencies found through directories, plus partnerships with hosting resellers.",
    founderAdvantage:
      "Ran an agency for six years and still speak with about forty owners.",
    currentEvidenceSummary:
      "Three agency owners described this workflow unprompted. Nobody has paid for anything yet.",
  });

  console.log("Seeded:");
  console.log(`  user     ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`  project  ${project.name} (${project.status})`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
