import {
  AppError,
  notFound,
  validation,
} from "../../../shared/errors/index.js";
import { log } from "../../../shared/logger/index.js";
import { requireName } from "../../../shared/validation.js";
import {
  createCategory,
  findCategoryById,
  findCategoryByName,
  listCategories,
} from "../repository/index.js";

export async function createCategoryService(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw validation("Request body must be a JSON object");
  const record = body as Record<string, unknown>;
  const extra = Object.keys(record).filter((key) => key !== "name");
  if (extra.length)
    throw validation("Extra fields are not allowed", { fields: extra });
  if (!("name" in record))
    throw validation("Name is required", { field: "name" });
  const name = requireName(record.name);
  if (await findCategoryByName(name))
    throw new AppError(
      "VALIDATION_ERROR",
      400,
      "Category name already exists",
      { field: "name" },
    );
  const category = await createCategory(name);
  log("service", "category created", {
    operation: "createCategory",
    rowCount: 1,
  });
  return category;
}

export async function listCategoriesService() {
  const categories = await listCategories();
  log("service", "categories listed", {
    operation: "listCategories",
    rowCount: categories.length,
  });
  return categories;
}

export async function requireCategory(categoryId: string) {
  const category = await findCategoryById(categoryId);
  if (!category) throw notFound("Category");
  return category;
}
