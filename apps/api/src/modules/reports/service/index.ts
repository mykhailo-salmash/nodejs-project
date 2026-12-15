import { validation } from "../../../shared/errors/index.js";
import { log } from "../../../shared/logger/index.js";
import { requireMonth } from "../../../shared/validation.js";
import { getBudgetReport } from "../repository/index.js";

export async function getBudgetReportService(query: Record<string, unknown>) {
  const extra = Object.keys(query).filter((field) => field !== "month");
  if (extra.length)
    throw validation("Extra query parameters are not allowed", {
      fields: extra,
    });
  if (query.month === undefined)
    throw validation("month is required", { field: "month" });
  const month = requireMonth(query.month);
  const report = await getBudgetReport(month);
  log("service", "budget report generated", {
    operation: "getBudgetReport",
    rowCount: report.length,
  });
  return report;
}
