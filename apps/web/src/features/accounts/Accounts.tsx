import { useEffect, useState } from "react";
import { type ApiError, apiRequest } from "../../shared/api/client.js";

type Account = {
  id: string;
  name: string;
  balanceMinor: number;
  createdAt: string;
};
type Props = { userId: string; revision: number; onChanged: () => void };

export function Accounts({ userId, revision, onChanged }: Props) {
  const [name, setName] = useState("");
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    void revision;
    if (!userId) return;
    apiRequest<Account[]>("/accounts", userId)
      .then(setAccounts)
      .catch((item: ApiError) => setError(item.message));
  }, [userId, revision]);

  async function createAccount(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await apiRequest("/accounts", userId, {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setName("");
      setAccounts(await apiRequest<Account[]>("/accounts", userId));
      onChanged();
    } catch (item) {
      setError((item as ApiError).message);
    }
  }

  return (
    <section className="card">
      <h2>Рахунки</h2>
      <form className="form-stack" onSubmit={createAccount}>
        <label className="field">
          <span>Назва рахунку</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </label>
        <button className="button" type="submit">
          Створити
        </button>
      </form>
      {error && (
        <div className="error-block" role="alert">
          {error}
        </div>
      )}
      <div className="entity-list">
        {accounts.map((account) => (
          <div className="entity-row" key={account.id}>
            <strong>{account.name}</strong>
            <span>{account.balanceMinor} minor</span>
          </div>
        ))}
      </div>
    </section>
  );
}
