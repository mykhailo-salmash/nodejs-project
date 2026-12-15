import { randomUUID } from "node:crypto";
import { getContext } from "../../../shared/context/index.js";
import { type Category, store } from "../../../shared/db/in-memory.js";

export function listCategories(): Category[] {
  const { userId } = getContext();
  return [...store.categories.values()]
    .filter((category) => category.userId === userId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function findCategoryById(id: string): Category | undefined {
  const { userId } = getContext();
  const category = store.categories.get(id);
  return category?.userId === userId ? category : undefined;
}

export function findCategoryByName(name: string): Category | undefined {
  const { userId } = getContext();
  return [...store.categories.values()].find(
    (category) => category.userId === userId && category.name === name,
  );
}

export function createCategory(name: string): Category {
  const { userId } = getContext();
  const category: Category = {
    id: randomUUID(),
    userId,
    name,
    createdAt: new Date().toISOString(),
  };
  store.categories.set(category.id, category);
  return category;
}
