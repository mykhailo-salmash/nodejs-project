import {
  AppError,
  notFound,
  validation,
} from "../../../shared/errors/index.js";
import { log } from "../../../shared/logger/index.js";
import { requireName } from "../../../shared/validation.js";
import {
  createAccount,
  findAccountByName,
  listAccounts,
} from "../repository/index.js";

export async function createAccountService(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw validation("Request body must be a JSON object");
  const record = body as Record<string, unknown>;
  const extra = Object.keys(record).filter((key) => key !== "name");
  if (extra.length)
    throw validation("Extra fields are not allowed", { fields: extra });
  if (!("name" in record))
    throw validation("Name is required", { field: "name" });
  const name = requireName(record.name);
  if (await findAccountByName(name))
    throw new AppError("VALIDATION_ERROR", 400, "Account name already exists", {
      field: "name",
    });
  const account = await createAccount(name);
  log("service", "account created", {
    operation: "createAccount",
    rowCount: 1,
  });
  return account;
}

export async function listAccountsService() {
  const accounts = await listAccounts();
  log("service", "accounts listed", {
    operation: "listAccounts",
    rowCount: accounts.length,
  });
  return accounts;
}

export async function requireAccountForTransaction(accountId: string) {
  const account = (await listAccounts()).find((item) => item.id === accountId);
  if (!account) throw notFound("Account");
  return account;
}
