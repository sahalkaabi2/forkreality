// FORKREALITY — Built-in Demo Scenarios
// The AI generates agents, branches, and sub-branches for each.

import { SimulationScenario } from '@/types';

export interface DemoScenario {
  id: string;
  title: string;
  tagline: string;
  emoji: string;
  scenario: SimulationScenario;
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'investment',
    title: 'Should I make this investment?',
    tagline: 'You have $50K in cash and a conviction you can\'t shake.',
    emoji: '$',
    scenario: {
      decision_description: `I have $50,000 sitting in cash — my entire liquid savings beyond a 3-month emergency fund. For the past 6 months I've been watching a specific crypto project (a Layer 2 scaling solution) that I genuinely believe is undervalued. I've done deep research — read the whitepaper, followed the dev activity on GitHub, joined the Discord, analyzed the tokenomics. The project is at $0.40/token now and was at $1.80 at its peak. My thesis is that the next major network upgrade in 3 months will be a catalyst.

But the timing feels uncertain. The macro environment is shaky. I've already been wrong once — I bought a small position at $0.90 six months ago and watched it drop to $0.35 before recovering to $0.40. My partner Jamie knows about this and has agreed to "let me make the call" but their tone made it clear they'd prefer I put it in an index fund. They didn't say no, but they didn't say yes either. Meanwhile my friend Dev is already deep in — he put in $30K at $0.50 and keeps sending me charts and alpha in our group chat. He's not pressuring me exactly, but his enthusiasm is constant and it's hard to separate his conviction from my own.

The question isn't just financial. It's about what kind of risk-taker I am, what I'm willing to feel if I'm wrong, and whether I can live with watching this play out from the sidelines if I don't act.`,

      context: `I'm 31, software engineer, $180K salary. Total net worth ~$220K including 401k. The $50K is real money to me — not life-ruining but significant. No kids yet but we're talking about it in the next 2 years. Jamie works in education, makes $65K. Our combined monthly expenses are about $5,500. I have no debt except the mortgage. I've made some good trades before (2x on ETH in 2020) and some bad ones (lost $8K on a meme coin). I consider myself rational but I know I'm emotionally invested in this particular project because I've spent so much time researching it. My friend Dev is a smart guy but he's also more risk-tolerant than me — he's single, no mortgage, higher income.`,

      time_horizon: '1 year',
      granularity: 'monthly',
    },
  },
  {
    id: 'startup',
    title: 'Should I quit my job for my startup?',
    tagline: 'Your side project makes $3K/month. Your job pays $180K. Your co-founder is losing patience.',
    emoji: '→',
    scenario: {
      decision_description: `I've been running a SaaS startup on the side for 14 months while keeping my full-time engineering job. The startup — a developer tooling product — is generating $3,000/month in revenue, growing about 8% month-over-month. We have 47 paying customers, a 4% monthly churn rate, and genuine product-market fit signals: users email us feature requests, our NPS is 62, and two customers have asked about annual contracts.

My co-founder Raj quit his job 5 months ago to go full-time. He's doing everything — support, sales, marketing, and some frontend work. I handle the backend, infrastructure, and product decisions, mostly evenings and weekends. The arrangement worked at first but the imbalance is becoming a real problem. Last week Raj told me "I need to know if you're in or not. I can't keep doing this alone while you have a safety net." He wasn't angry, but he was serious. He's burning through his savings — he has maybe 6 months of runway left personally.

My job pays $180K at a solid company. Good team, good manager. Not exciting, but stable. I have $85K in savings. My girlfriend Mira and I just moved into a new apartment with a 14-month lease. She's supportive but worried — she saw what happened when her brother's startup failed and it took him 2 years to recover financially.

I believe in the product. I think with full-time attention we could 3x revenue in 6 months. But I also know that 14 months of moonlighting has given me a distorted view — I've never had to do the hard parts full-time. The sales calls, the support tickets at 3am, the weeks where nothing grows. Right now I get to do the fun parts and Raj does the rest.`,

      context: `I'm 28, living in Austin. Rent is $2,200/month. Mira is a UX designer making $95K. We split expenses roughly 60/40 because I earn more. No debt. No kids. My parents don't understand startups — they're both teachers and think I should "be grateful for a good job." I haven't told them about the startup revenue yet. Raj and I have a 50/50 equity split with a 4-year vest. Neither of us has vested past the 1-year cliff yet. If I quit and we raise money, our current revenue and growth rate would probably get us a $500K-$1M pre-seed. If I don't quit soon, I think Raj might look for a different co-founder, and I'd lose everything we've built.`,

      time_horizon: '1 year',
      granularity: 'biweekly',
    },
  },
  {
    id: 'cofounder',
    title: 'Should I leave my co-founder?',
    tagline: 'Three years of building together, and the equity dispute just made it personal.',
    emoji: '÷',
    scenario: {
      decision_description: `I'm a CTO and co-founder of a 3-year-old startup. My co-founder Alex (CEO) and I built the product from nothing, but we've become increasingly misaligned. There was a recent equity dispute — Alex proposed restructuring my equity down from 40% to 25% citing "strategic leadership contribution differences." I haven't responded yet. The tension has been building for months: Alex makes major decisions without consulting me, has started taking meetings with investors alone, and last week told our lead engineer Sarah that "the technical roadmap needs to be more responsive to business needs" — meaning my architecture decisions are too slow. I'm proud of what we built but I feel like I'm being slowly pushed out of my own company. I need to decide what to do before this spirals further.`,

      context: `Series A startup, $2.1M raised, 12 employees, B2B SaaS in the compliance space. Revenue growing 15% MoM but we haven't hit profitability. The product is technically strong — my architecture choices are why enterprise clients trust us. But Alex wants to move faster, ship more features, take shortcuts I disagree with. Our seed investor Marcus checks in monthly and doesn't know the full picture. Our biggest customer Diana's contract renews in 4 months. If she leaves, our metrics crater right when we'd want to raise Series A. My mentor Priya has seen founder breakups before and has been gently suggesting I think carefully. I have not told her the full extent of what's happening.`,

      time_horizon: '18 months',
      granularity: 'monthly',
    },
  },
];

// Default demo for backward compat
export const DEMO_SCENARIO = DEMO_SCENARIOS[0].scenario;
