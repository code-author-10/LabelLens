# LabelLens

A sentiment annotation review tool for small labelled datasets. It compares two labels per text record and records the final reviewer decision.

![LabelLens interface](docs/preview.png)

## Review workflow

1. Add a text record, two annotator labels and the reported confidence.
2. Filter pending, low-confidence or disagreeing records.
3. Select the final sentiment label and optionally enter a review note.
4. Inspect the decision history.

The annotation classes are Positive, Neutral and Negative. Raw agreement is the fraction of matching labels. Cohen’s kappa is computed as (observed agreement − expected agreement) / (1 − expected agreement), using the two label distributions; it is unavailable when the denominator is zero.

Reviewing a task retains the original annotations. The final label and a separate audit event are saved in SQLite.

| Method | Endpoint |
| --- | --- |
| GET | /api/workspace |
| POST | /api/tasks |
| POST | /api/tasks/{id}/review |

Initial records are synthetic sentiment examples. They do not represent real customer feedback.

## Local development

Python 3.11+ and Node.js 20+ are required. Run the following commands from the project directory.

Start the API:

```sh
python -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload
```

On Windows PowerShell, activate with `.venv\Scripts\Activate.ps1`.

Start Vite in a second terminal:

```sh
cd frontend
npm ci
npm run dev
```

- Web interface: http://localhost:5173
- API documentation: http://localhost:8000/docs

To run both on port 8000, stop the Vite server, run `npm run build` inside `frontend/` and restart Uvicorn.

The default database is `backend/app.sqlite3`. It is created on first startup with sample records. Set the `APP_DB_PATH` environment variable to change the database location. To reset, stop the API and remove the database file.

## Tests

```sh
python -m unittest discover -s tests -v
```

## Scope

React, Vite, FastAPI and SQLite. The app is intended for local, single-user use. There is no login or user isolation; add appropriate access controls before deploying to a public server.
