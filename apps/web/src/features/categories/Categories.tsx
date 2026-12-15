import { useEffect, useState } from "react";
import { type ApiError, apiRequest } from "../../shared/api/client.js";

type Category = { id: string; name: string; createdAt: string };
type Props = { userId: string; revision: number; onChanged: () => void };

export function Categories({ userId, revision, onChanged }: Props) {
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [limitMinor, setLimitMinor] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState("");

  async function reload() {
    setCategories(await apiRequest<Category[]>("/categories", userId));
  }

  useEffect(() => {
    void revision;
    if (!userId) return;
    apiRequest<Category[]>("/categories", userId)
      .then(setCategories)
      .catch((item: ApiError) => setError(item.message));
  }, [userId, revision]);

  async function createCategory(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await apiRequest("/categories", userId, {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setName("");
      await reload();
      onChanged();
    } catch (item) {
      setError((item as ApiError).message);
    }
  }

  async function setBudget(event: React.SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      await apiRequest(`/categories/${categoryId}/budget`, userId, {
        method: "PUT",
        body: JSON.stringify({ limitMinor: Number(limitMinor) }),
      });
      onChanged();
    } catch (item) {
      setError((item as ApiError).message);
    }
  }

  return (
    <section className="card">
      <h2>Категорії та ліміти</h2>
      <form className="form-stack" onSubmit={createCategory}>
        <label className="field">
          <span>Назва категорії</span>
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

      <form className="form-stack form-divider" onSubmit={setBudget}>
        <label className="field">
          <span>Категорія</span>
          <select
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            required
          >
            <option value="">Оберіть категорію</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Ліміт, minor units</span>
          <input
            type="number"
            min="0"
            value={limitMinor}
            onChange={(event) => setLimitMinor(event.target.value)}
            required
          />
        </label>
        <button className="button button--outlined" type="submit">
          Встановити ліміт
        </button>
      </form>

      {error && (
        <div className="error-block" role="alert">
          {error}
        </div>
      )}
      <div className="entity-list">
        {categories.map((category) => (
          <div className="entity-row" key={category.id}>
            <strong>{category.name}</strong>
          </div>
        ))}
      </div>
    </section>
  );
}
