import { useState } from "react";
import "./styles.css";
import { Accounts } from "./features/accounts/Accounts.js";
import { Categories } from "./features/categories/Categories.js";
import { Reports } from "./features/reports/Reports.js";
import { Transactions } from "./features/transactions/Transactions.js";

export default function App() {
  const [userId, setUserId] = useState(
    () => localStorage.getItem("budget-user") ?? "demo-user",
  );
  const [revision, setRevision] = useState(0);

  function changeUser(value: string) {
    setUserId(value);
    localStorage.setItem("budget-user", value);
    setRevision((current) => current + 1);
  }

  function refreshData() {
    setRevision((current) => current + 1);
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <h1>Budget Tracker</h1>
        <label className="field field--header">
          <span>Користувач</span>
          <input
            value={userId}
            onChange={(event) => changeUser(event.target.value)}
          />
        </label>
      </header>

      {userId && (
        <div className="dashboard-grid">
          <Accounts
            userId={userId}
            revision={revision}
            onChanged={refreshData}
          />
          <Categories
            userId={userId}
            revision={revision}
            onChanged={refreshData}
          />
          <Transactions
            userId={userId}
            revision={revision}
            onChanged={refreshData}
          />
          <Reports userId={userId} revision={revision} />
        </div>
      )}
    </main>
  );
}
