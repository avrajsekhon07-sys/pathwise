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

## How it works (the technical part)
| Concept | Where | What it does |
|---|---|---|
| Weighted directed graph | `js/graph.js` | Streams → courses/exams → careers, 46 careers and 65 steps |
| Dijkstra's shortest path | `shortestPath()` | Cheapest (₹) or fastest (years) route to any career |
| Breadth-first search | `reachableCareers()` | Plan B (search again with an exam blocked) and "keeps doors open" |
| Vector similarity | `js/recommend.js` | Student and careers as 6-D RIASEC vectors, compared with centred cosine similarity |
| Hybrid, explainable recommender | `scoreCareer()` | Interest similarity + constraint fits from the graph, with a per-factor breakdown |

## Run locally
No build step and no dependencies.

```bash
python3 -m http.server 5174
```

Then open http://localhost:5174.

## Tests
```bash
node --test tests/*.test.js
```

## Data
`js/data.js` holds every career, course and exam. Costs and salaries are **ranges** compiled from public sources
(official exam bodies, NIRF institute reports, government pay scales and salary aggregators), listed on each career
page. Figures are indicative; always confirm fees and eligibility on the official website.

## Roadmap
- **Phase 2:** Career Galaxy (embeddings → 2-D map → k-means clusters), salary-growth curves, "describe yourself"
  matching in Hindi/Punjabi/English, and an AI chat grounded in this dataset.
- **Phase 3:** a recommender that learns from 👍/👎 feedback, anonymous usage insights, and a real-user launch.

## Deploy
It's a static site: import the GitHub repo in Vercel (framework preset "Other", no build command) and every push deploys.
