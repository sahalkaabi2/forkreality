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

- Bug fixes
- New AI provider integrations
- UI/UX improvements
- Performance optimizations
- Documentation improvements

## License

By contributing, you agree that your contributions will be licensed under the same [source-available license](LICENSE) as the project.
