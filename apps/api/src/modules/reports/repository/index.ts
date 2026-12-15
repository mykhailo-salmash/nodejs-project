import { getContext } from "../../../shared/context/index.js";
import { store } from "../../../shared/db/in-memory.js";

export function getBudgetReport(month: string) {
  const { userId } = getContext();
  const categories = [...store.categories.values()].filter(
    (category) => category.userId === userId,
  );
  return categories.map((category) => {
    const budgets = [...store.budgets.values()]
      .filter(
        (budget) =>
          budget.userId === userId &&
          budget.categoryId === category.id &&
          budget.month <= month,
      )
      .sort((a, b) => b.month.localeCompare(a.month));
    const limit = budgets[0]?.limitMinor ?? null;
    const spentMinor = [...store.transactions.values()].reduce(
      (sum, transaction) => {
        if (
          transaction.userId === userId &&
          transaction.type === "expense" &&
          transaction.categoryId === category.id &&
          transaction.occurredAt.slice(0, 7) === month
        )
          return sum + transaction.amountMinor;
        return sum;
      },
      0,
    );
    return {
      categoryId: category.id,
      categoryName: category.name,
      limitMinor: limit,
      spentMinor,
      remainingMinor: limit === null ? null : limit - spentMinor,
    };
  });
}
