<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./public/logo.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./public/logo-light.svg" />
  <img alt="ForkReality" src="./public/logo.svg" width="500" />
</picture>

<br/>
<br/>

**AI-powered decision trees that map every possible future before you choose.**

<br/>

[![GitHub Stars](https://img.shields.io/github/stars/salimalkaabi/forkreality?style=flat-square&color=DAA520)](https://github.com/salimalkaabi/forkreality/stargazers)
[![GitHub Forks](https://img.shields.io/github/forks/salimalkaabi/forkreality?style=flat-square)](https://github.com/salimalkaabi/forkreality/network)
[![License](https://img.shields.io/badge/License-Source%20Available-orange?style=flat-square)](./LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)

[Live Demo](#-live-demo) · [Quick Start](#-quick-start) · [How It Works](#-how-it-works) · [Contributing](CONTRIBUTING.md)

</div>

---

## The Problem

You're facing a major decision — career change, investment, relocation, product pivot. You can think through 2-3 outcomes in your head. But each of those branches into more outcomes, and those branch again. The full decision space is invisible to you.

**ForkReality makes it visible.**

It takes your decision, uses an LLM to expand it into a probabilistic binary tree of possible futures, and then identifies the exact leverage points where a small action now creates the biggest shift in outcomes later.

<br/>

<div align="center">

<!-- ⚠️  REPLACE THIS with a real screenshot or GIF of the tree view  -->
<!-- Record with: Cmd+Shift+5 (macOS) or use https://gifcap.dev            -->
<!-- Ideal: a GIF showing the tree expanding in real time (~10-15 seconds)  -->

| ![Screenshot Placeholder](https://placehold.co/800x450/0b0b14/d4a843?text=Tree+View+Screenshot&font=source-sans-pro) |
|:--:|
| *The decision tree expanding in real time — each node is a possible future, color-coded by probability* |

</div>

<br/>

## ✨ Features

<table>
<tr>
<td width="50%">

### 🌳 Probabilistic Decision Trees
Every fork splits into 2 branches with conserved probabilities. See the full space of possible outcomes, not just the obvious ones.

### ⚡ Real-Time Generation
Watch the tree build live via SSE streaming. Each node expands as the AI reasons through your decision — not a loading spinner, a thinking process.

### 🎯 Leverage Analysis
Identifies which decision points have the highest downstream impact. Scored 1-10 with actionable upstream steps you can take *now*.

</td>
<td width="50%">

### 🔮 Most Probable Path
Highlights your default trajectory — what happens if you change nothing. See the baseline before you decide where to intervene.

### 🔬 Post-Completion Exploration
Done analyzing? Click any leaf node to drill deeper. Expand specific branches that interest you without regenerating the whole tree.

### 🤖 Multi-Provider AI
Works with **Anthropic**, **OpenAI**, **Google Gemini**, **DeepSeek**, **Qwen**, or any OpenAI-compatible API. Bring your own model.

</td>
</tr>
</table>

## 🎮 Live Demo

> **Try it without any API key** — ForkReality includes a built-in demo scenario.

<!-- ⚠️  REPLACE with your Vercel/deployment URL  -->
<!-- 🔗 **[Try the Live Demo →](https://forkreality.vercel.app)** -->

Run locally in under 60 seconds:

```bash
git clone https://github.com/salimalkaabi/forkreality.git
cd forkreality && npm install && npm run dev
```

Click **"Try Demo"** on the setup screen — no API key needed.

## 🚀 Quick Start

### 1. Clone & install

```bash
git clone https://github.com/salimalkaabi/forkreality.git
cd forkreality
npm install
```

### 2. Configure your AI provider

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
AI_PROVIDER=anthropic
AI_MODEL=claude-sonnet-4-20250514
AI_API_KEY=your-api-key-here
```

<details>
<summary><b>All supported providers</b></summary>

<br/>

| Provider | `AI_PROVIDER` | Example `AI_MODEL` | Notes |
|----------|---------------|---------------------|-------|
| Anthropic | `anthropic` | `claude-sonnet-4-20250514` | Default provider |
| OpenAI | `openai` | `gpt-4o` | |
| Google | `google` | `gemini-2.0-flash` | |
| DeepSeek | `deepseek` | `deepseek-chat` | OpenAI-compatible |
| Qwen | `qwen` | `qwen-plus` | OpenAI-compatible |
| Custom | `custom` | `your-model` | Set `AI_BASE_URL` too |

Any OpenAI-compatible API works — local models via Ollama, Together, Groq, etc.

</details>

### 3. Run

```bash
npm run dev
```

Open **[localhost:3000](http://localhost:3000)** → describe your decision → watch reality fork.

## 🔄 How It Works

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────────┐
│  YOUR DECISION   │────▶│  TREE EXPANSION   │────▶│  LEVERAGE ANALYSIS   │
│                 │     │                  │     │                     │
│ "Should I quit  │     │ Level-by-level   │     │ Which fork points   │
│  my job to start │     │ binary branching  │     │ have the highest    │
│  a company?"    │     │ with probability  │     │ downstream impact?  │
│                 │     │ conservation     │     │                     │
│ + your context  │     │ (real-time SSE)  │     │ + actionable steps  │
└─────────────────┘     └──────────────────┘     └─────────────────────┘
```

1. **You describe a fork in the road** — the decision, plus any context (finances, timeline, constraints)
2. **Choose depth** — 2 to 5 levels (3 to 63 nodes)
3. **AI expands the tree level by level** — each leaf gets 2 children with calibrated probabilities, streamed in real time
4. **Leverage analysis** — a final LLM pass identifies high-impact nodes, upstream actions (prioritized as critical/high/medium), hidden dynamics, and critical unknowns
5. **Explore further** — click any endpoint to expand that branch deeper

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 + React 19 |
| Language | TypeScript 5 |
| Database | SQLite (better-sqlite3) |
| Styling | Tailwind CSS 4 |
| Animations | Framer Motion |
| AI | Anthropic SDK · OpenAI SDK · Google GenAI SDK |

## 🤝 Contributing

Contributions welcome — and **you don't need to write code**. See [CONTRIBUTING.md](CONTRIBUTING.md) for details.

We especially want new ways to look at the future:

- **New tree types** — multi-branch, temporal, adversarial (best vs worst case)
- **New visualizations** — timelines, sankey diagrams, radial trees, probability heatmaps
- **New analysis modes** — regret minimization, scenario comparison, Monte Carlo overlays
- **Domain lenses** — career, finance, health, startups, relationships
- **Ideas & frameworks** — open an issue tagged `idea`, no code needed

## 📄 License

Source-available under a [custom non-commercial license](LICENSE).

**Free** for personal and educational use. Commercial or organizational use requires written permission — reach out at sahalkaabi@gmail.com.

---

<div align="center">

**If this helped you think through a decision, consider giving it a ⭐**

<br/>

<a href="https://star-history.com/#salimalkaabi/forkreality&Date">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=salimalkaabi/forkreality&type=Date&theme=dark" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=salimalkaabi/forkreality&type=Date" />
   <img alt="Star History" src="https://api.star-history.com/svg?repos=salimalkaabi/forkreality&type=Date" width="600" />
 </picture>
</a>

</div>
