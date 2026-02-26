## Woundtech – Patient Visit Tracker

Small full‑stack app to track patient visits by clinicians.

- **Backend**: Node.js + Express + SQLite  
- **Frontend**: React + Vite + TypeScript + Tailwind

The app lets you:

- Create and list **clinicians** and **patients**
- Schedule, edit, and delete **visits**
- View visits on a **calendar** or **list**, with filters

---

### 1. Prerequisites

- **Node.js 18+**
- **npm**

No external database is required; SQLite is stored in `backend/data.sqlite`.

---

### 2. Start the backend

From the `woundtech` folder:

```bash
cd backend
npm install
npm run dev       
```

---

### 3. Start the frontend

In a second terminal, from `woundtech`:

```bash
cd frontend
npm install
npm run dev     
```

Open the shown URL in your browser.  
The frontend talks to the API at `http://localhost:4000/api`.

That’s all you need to run and review the project.

