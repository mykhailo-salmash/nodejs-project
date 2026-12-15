import { getContext } from "../context/index.js";

export type LogFields = Record<string, unknown>;

export function log(
  layer: "system" | "route" | "service" | "repository" | "error handler",
  message: string,
  fields: LogFields = {},
) {
  let businessProcessId = "system";
  try {
    businessProcessId = getContext().businessProcessId;
  } catch (error) {
    void error;
  }

  console.log(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      level: fields.errorCode ? "error" : "info",
      businessProcessId,
      layer,
      message,
      ...fields,
    }),
  );
}
