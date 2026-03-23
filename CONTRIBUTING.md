# Contributing to ForkReality

Thanks for your interest in contributing! Here's how to get started.

## Getting Set Up

1. Fork the repository
2. Clone your fork and install dependencies:
   ```bash
   git clone https://github.com/your-username/forkreality.git
   cd forkreality
   npm install
   cp .env.example .env.local
   ```
3. Add your API key to `.env.local`
4. Run `npm run dev` to start the dev server

## Making Changes

1. Create a branch from `main`:
   ```bash
   git checkout -b your-feature-name
   ```
2. Make your changes
3. Make sure the project builds:
   ```bash
   npm run build
   ```
4. Commit with a clear message describing what and why
5. Push and open a pull request

## Guidelines

- Keep PRs focused — one feature or fix per PR
- Follow the existing code style (TypeScript, Tailwind)
- Don't commit `.env.local` or any file containing API keys
- Test with at least one AI provider before submitting

## What to Work On

### New Lenses on the Future

The core idea of ForkReality is *seeing what comes next*. We welcome entirely new ways to look at the future — not just code fixes. If you have an idea for a new analysis mode, visualization, or decision framework, open an issue or PR:

- **New tree types** — weighted multi-branch (not just binary), temporal trees with time decay, adversarial trees (best case vs. worst case)
- **Alternative visualizations** — timeline view, sankey diagrams, probability heatmaps, radial/sunburst trees
- **New analysis modes** — regret minimization, expected value ranking, scenario comparison (side-by-side trees for different choices), Monte Carlo simulation overlays
- **Domain-specific lenses** — career decisions, financial modeling, relationship dynamics, startup strategy, health choices
- **Export & sharing** — PDF reports, shareable tree links, embeddable widgets

### Ideas Without Code

You don't need to write code to contribute. Open a [GitHub Issue](https://github.com/salimalkaabi/forkreality/issues) tagged `idea` to propose:

- A new way to visualize or interact with decision trees
- A decision framework or mental model that could be built into the analysis
- Real-world use cases that would require new features
- Prompting strategies that produce better or more calibrated predictions

### Code Contributions

- Bug fixes
- New AI provider integrations
- UI/UX improvements and mobile responsiveness
- Performance optimizations
- Documentation improvements

## License

By contributing, you agree that your contributions will be licensed under the same [source-available license](LICENSE) as the project.
