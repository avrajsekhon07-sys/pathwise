# 🧭 Pathwise

**Every path, before you take it.**

**Live demo: https://pathwise-puce.vercel.app**

Pathwise helps Indian students after Class 10 and 12 choose a career with the full picture: how many years it takes,
what it costs, which entrance exams stand in the way, what it pays, and what the Plan B is if an exam doesn't work out.

## What it does
- **2-minute quiz:** stream, 12 interest cards (the RIASEC career-interest model), budget, study length, government vs
  private, location, and how you feel about tough exams.
- **Explainable matches:** every recommendation shows its score breakdown (interest, budget, exams, time, job type, location).
- **The whole road:** for each of 46 careers, the cheapest or fastest route from your stream, drawn as a metro line.
- **Plan B:** "If NEET doesn't work out" lists the closest careers still open to you.
- **Compare:** any two careers side by side; the better value in each row is highlighted.
- **Share:** results become a link you can send to parents.
- **🌌 Career Galaxy:** all 46 careers on one star-map; similar careers sit together, colours are career families found by k-means.
- **📈 Salary growth:** years 0–10 for every career, with the range shown as a band.
- **✨ Describe yourself (AI):** write about yourself in Hindi, Punjabi or English; AI turns it into a profile and Pathwise's own recommender ranks careers.
- **💬 Ask Pathwise (AI):** a chat that answers only from Pathwise's checked dataset (retrieval-augmented generation).

## How it works (the technical part)
| Concept | Where | What it does |
|---|---|---|
| Weighted directed graph | `js/graph.js` | Streams → courses/exams → careers, 46 careers and 65 steps |
| Dijkstra's shortest path | `shortestPath()` | Cheapest (₹) or fastest (years) route to any career |
| Breadth-first search | `reachableCareers()` | Plan B (search again with an exam blocked) and "keeps doors open" |
| Vector similarity | `js/recommend.js` | Student and careers as 6-D RIASEC vectors, compared with centred cosine similarity |
| Hybrid, explainable recommender | `scoreCareer()` | Interest similarity + constraint fits from the graph, with a per-factor breakdown |
| TF-IDF + feature engineering | `js/ml.js`, `js/galaxy.js` | Each career → 121 numbers: interests, word weights from its description, money and time |
| PCA (power iteration) | `pca()` | Projects 121 dimensions onto a 2-D map for the Career Galaxy |
| k-means++ + silhouette score | `kmeans()`, `silhouette()` | Finds career families; the number of families is chosen by silhouette score |
| Growth model | `js/salary.js` | Fits a yearly growth rate to two sourced points (start, ~5 years), projects to year 10 with slowing growth |
| LLM structured output | `api/ask.js` | Claude turns free text (any language) into the quiz profile via a JSON schema; ranking stays in our code |
| Retrieval-augmented generation | `api/ask.js` | Retrieves the most relevant career fact sheets, and Claude answers only from them |

## Run locally
No build step and no dependencies.

```bash
python3 -m http.server 5174
```

Then open http://localhost:5174.

## Tests
```bash
npm install
npm test
```
The AI tests use a fake API client, so they run without a key and cost nothing.

## AI features (optional)
The site works fully without AI. To switch on "Describe yourself" and "Ask Pathwise", see [docs/AI-SETUP.md](docs/AI-SETUP.md).

## Data
`js/data.js` holds every career, course and exam. Costs and salaries are **ranges** compiled from public sources
(official exam bodies, NIRF institute reports, government pay scales and salary aggregators), listed on each career
page. Figures are indicative; always confirm fees and eligibility on the official website.

## Roadmap
- ~~Phase 2: Career Galaxy, salary-growth curves, AI "describe yourself", Ask Pathwise chat~~ ✅
- **Phase 3:** a recommender that learns from 👍/👎 feedback, anonymous usage insights, and a real-user launch.

## Deploy
Import the GitHub repo in Vercel (framework preset "Other", no build command). The pages are static; `api/ask.js` runs as a serverless function. Every push deploys.
