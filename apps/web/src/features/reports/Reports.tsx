import { useEffect, useState } from "react";
import { type ApiError, apiRequest } from "../../shared/api/client.js";

type Report = {
  categoryId: string;
  categoryName: string;
  limitMinor: number | null;
  spentMinor: number;
  remainingMinor: number | null;
};
type Props = { userId: string; revision: number };

export function Reports({ userId, revision }: Props) {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [report, setReport] = useState<Report[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    void revision;
    if (!userId || !month) return;
    apiRequest<Report[]>(
      `/reports/budgets?month=${encodeURIComponent(month)}`,
      userId,
    )
      .then(setReport)
      .catch((item: ApiError) => setError(item.message));
  }, [userId, month, revision]);

  return (
    <section className="card card--wide">
      <h2>Звіт за місяць</h2>
      <label className="field field--month">
        <span>Місяць звіту</span>
        <input
          type="month"
          value={month}
          onChange={(event) => setMonth(event.target.value)}
        />
      </label>
      {error && (
        <div className="error-block" role="alert">
          {error}
        </div>
      )}
      <div className="table-wrap">
        <table className="report-table">
          <thead>
            <tr>
              <th>Категорія</th>
              <th>Ліміт</th>
              <th>Витрачено</th>
              <th>Залишок</th>
            </tr>
          </thead>
          <tbody>
            {report.map((item) => (
              <tr key={item.categoryId}>
                <td>{item.categoryName}</td>
                <td>{item.limitMinor ?? "—"}</td>
                <td>{item.spentMinor}</td>
                <td>{item.remainingMinor ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
