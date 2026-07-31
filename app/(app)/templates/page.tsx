import type { Metadata } from "next";

import { PageHeader } from "@/components/shell/page-header";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Templates" };

/**
 * The twelve experiment templates spec.md 6.9 requires the generator to support.
 * Listing them here documents the catalogue and gives the Experiment Designer a
 * single place to read method definitions from in Milestone 5.
 */
const TEMPLATES = [
  {
    method: "Customer interview",
    tests: "Whether the problem exists as you describe it",
    evidence: "Interview statement — weak on its own",
  },
  {
    method: "Problem interview",
    tests: "How the problem is handled today and what it costs",
    evidence: "Interview statement",
  },
  {
    method: "Concierge test",
    tests: "Whether the outcome is valuable when delivered manually",
    evidence: "Repeated usage",
  },
  {
    method: "Payment test",
    tests: "Whether anyone will actually hand over money",
    evidence: "Payment — the strongest signal available",
  },
  {
    method: "Deposit test",
    tests: "Commitment ahead of a product existing",
    evidence: "Deposit",
  },
  {
    method: "Landing-page test",
    tests: "Whether the positioning earns attention",
    evidence: "Qualified signup",
  },
  {
    method: "Fake-door test",
    tests: "Demand for a specific capability",
    evidence: "Demo request",
  },
  {
    method: "Prototype usability test",
    tests: "Whether people can complete the core task",
    evidence: "Observed behaviour",
  },
  {
    method: "Manual service pilot",
    tests: "Whether the workflow survives contact with real work",
    evidence: "Signed pilot",
  },
  {
    method: "Outbound response test",
    tests: "Whether you can reach the buyer at all",
    evidence: "Demo request",
  },
  {
    method: "Pricing test",
    tests: "Where willingness to pay actually sits",
    evidence: "Payment",
  },
  {
    method: "Retention test",
    tests: "Whether anyone comes back without being prompted",
    evidence: "Repeated usage",
  },
] as const;

export default function TemplatesPage() {
  return (
    <>
      <PageHeader
        title="Templates"
        description="Experiment methods the system can generate from, ordered by how strong the evidence they produce tends to be."
      />

      <Card>
        <CardHeader>
          <CardTitle>Experiment methods</CardTitle>
          <p className="text-[0.875rem] text-ink-muted">
            Real behaviour outranks stated interest. A payment test beats ten
            enthusiastic interviews.
          </p>
        </CardHeader>
        <CardBody className="px-0 pb-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] border-collapse text-left">
              <caption className="sr-only">
                Supported experiment templates and the evidence each produces.
              </caption>
              <thead>
                <tr className="border-y border-border-subtle text-[0.8125rem] text-ink-faint">
                  <th scope="col" className="px-5 py-2.5 font-medium">
                    Method
                  </th>
                  <th scope="col" className="px-5 py-2.5 font-medium">
                    What it tests
                  </th>
                  <th scope="col" className="px-5 py-2.5 font-medium">
                    Evidence produced
                  </th>
                </tr>
              </thead>
              <tbody>
                {TEMPLATES.map((template) => (
                  <tr
                    key={template.method}
                    className="border-b border-border-subtle last:border-b-0"
                  >
                    <th scope="row" className="px-5 py-3 font-medium text-ink">
                      {template.method}
                    </th>
                    <td className="px-5 py-3 text-[0.9375rem] text-ink-muted">
                      {template.tests}
                    </td>
                    <td className="px-5 py-3 text-[0.9375rem] text-ink-muted">
                      {template.evidence}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardBody>
      </Card>
    </>
  );
}
