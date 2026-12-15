import { useEffect, useState } from "react";
import { type ApiError, apiRequest } from "../../shared/api/client.js";

type Account = { id: string; name: string };
type Category = { id: string; name: string };
type Transaction = {
  id: string;
  accountId: string;
  categoryId: string | null;
  type: "income" | "expense";
  amountMinor: number;
  occurredAt: string;
};
type Props = { userId: string; revision: number; onChanged: () => void };

export function Transactions({ userId, revision, onChanged }: Props) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [type, setType] = useState<"income" | "expense">("expense");
  const [amountMinor, setAmountMinor] = useState("");
  const [occurredAt, setOccurredAt] = useState("");
  const [filterAccountId, setFilterAccountId] = useState("");
  const [filterCategoryId, setFilterCategoryId] = useState("");
  const [filterMonth, setFilterMonth] = useState("");
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");
  const [error, setError] = useState("");

  function historyPath() {
    const params = new URLSearchParams();
    if (filterAccountId) params.set("accountId", filterAccountId);
    if (filterCategoryId) params.set("categoryId", filterCategoryId);
    if (filterMonth) {
      params.set("month", filterMonth);
    } else {
      if (filterFrom) params.set("from", new Date(filterFrom).toISOString());
      if (filterTo) params.set("to", new Date(filterTo).toISOString());
    }
    const query = params.toString();
    return query ? `/transactions?${query}` : "/transactions";
  }

  async function reload() {
    const [nextAccounts, nextCategories, nextTransactions] = await Promise.all([
      apiRequest<Account[]>("/accounts", userId),
      apiRequest<Category[]>("/categories", userId),
      apiRequest<Transaction[]>(historyPath(), userId),
    ]);
    setAccounts(nextAccounts);
    setCategories(nextCategories);
    setTransactions(nextTransactions);
  }

  useEffect(() => {
    void revision;
    if (!userId) return;
    const params = new URLSearchParams();
    if (filterAccountId) params.set("accountId", filterAccountId);
    if (filterCategoryId) params.set("categoryId", filterCategoryId);
    if (filterMonth) {
      params.set("month", filterMonth);
    } else {
      if (filterFrom) params.set("from", new Date(filterFrom).toISOString());
      if (filterTo) params.set("to", new Date(filterTo).toISOString());
    }
    const query = params.toString();
    Promise.all([
      apiRequest<Account[]>("/accounts", userId),
      apiRequest<Category[]>("/categories", userId),
      apiRequest<Transaction[]>(
        query ? `/transactions?${query}` : "/transactions",
        userId,
      ),
    ])
      .then(([nextAccounts, nextCategories, nextTransactions]) => {
        setAccounts(nextAccounts);
        setCategories(nextCategories);
        setTransactions(nextTransactions);
      })
      .catch((item: ApiError) => setError(item.message));
  }, [
    userId,
    revision,
    filterAccountId,
    filterCategoryId,
    filterMonth,
    filterFrom,
    filterTo,
  ]);

  async function createTransaction(
    event: React.SyntheticEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setError("");
    const body: {
      accountId: string;
      type: "income" | "expense";
      amountMinor: number;
      categoryId?: string;
      occurredAt?: string;
    } = {
      accountId,
      type,
      amountMinor: Number(amountMinor),
    };
    if (type === "expense") body.categoryId = categoryId;
    if (occurredAt) body.occurredAt = new Date(occurredAt).toISOString();

    try {
      await apiRequest("/transactions", userId, {
        method: "POST",
        headers: { "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify(body),
      });
      setAmountMinor("");
      setOccurredAt("");
      await reload();
      onChanged();
    } catch (item) {
      setError((item as ApiError).message);
    }
  }

  return (
    <section className="card">
      <h2>Транзакції</h2>
      <div className="form-stack form-divider">
        <label className="field">
          <span>Рахунок для фільтра</span>
          <select
            value={filterAccountId}
            onChange={(event) => setFilterAccountId(event.target.value)}
          >
            <option value="">Усі рахунки</option>
            {accounts.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Категорія для фільтра</span>
          <select
            value={filterCategoryId}
            onChange={(event) => setFilterCategoryId(event.target.value)}
          >
            <option value="">Усі категорії</option>
            {categories.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Місяць</span>
          <input
            type="month"
            value={filterMonth}
            onChange={(event) => {
              setFilterMonth(event.target.value);
              if (event.target.value) {
                setFilterFrom("");
                setFilterTo("");
              }
            }}
          />
        </label>
        <label className="field">
          <span>Дата від</span>
          <input
            type="datetime-local"
            value={filterFrom}
            onChange={(event) => {
              setFilterFrom(event.target.value);
              if (event.target.value) setFilterMonth("");
            }}
          />
        </label>
        <label className="field">
          <span>Дата до (виключно)</span>
          <input
            type="datetime-local"
            value={filterTo}
            onChange={(event) => {
              setFilterTo(event.target.value);
              if (event.target.value) setFilterMonth("");
            }}
          />
        </label>
      </div>
      <form className="form-stack form-divider" onSubmit={createTransaction}>
        <label className="field">
          <span>Рахунок</span>
          <select
            value={accountId}
            onChange={(event) => setAccountId(event.target.value)}
            required
          >
            <option value="">Оберіть рахунок</option>
            {accounts.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Тип</span>
          <select
            value={type}
            onChange={(event) =>
              setType(event.target.value as "income" | "expense")
            }
          >
            <option value="income">Дохід</option>
            <option value="expense">Витрата</option>
          </select>
        </label>
        {type === "expense" && (
          <label className="field">
            <span>Категорія</span>
            <select
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              required
            >
              <option value="">Оберіть категорію</option>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          <span>Сума, minor units</span>
          <input
            type="number"
            min="1"
            value={amountMinor}
            onChange={(event) => setAmountMinor(event.target.value)}
            required
          />
        </label>
        <label className="field">
          <span>Дата і час</span>
          <input
            type="datetime-local"
            value={occurredAt}
            onChange={(event) => setOccurredAt(event.target.value)}
          />
        </label>
        <button className="button" type="submit">
          Зберегти
        </button>
      </form>

      {error && (
        <div className="error-block" role="alert">
          {error}
        </div>
      )}
      <div className="entity-list">
        {transactions.map((item) => (
          <div className="entity-row" key={item.id}>
            <strong>{item.type === "income" ? "Дохід" : "Витрата"}</strong>
            <span>
              {item.amountMinor} minor ·{" "}
              {new Date(item.occurredAt).toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
