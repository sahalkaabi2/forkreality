// FORKREALITY — Built-in Demo Scenario

import { DecisionInput } from '@/types';

export interface DemoScenario {
  id: string;
  title: string;
  tagline: string;
  scenario: DecisionInput;
}

export const DEMO_SCENARIO: DemoScenario = {
  id: 'stay-or-start',
  title: 'Stay at my job or start my own startup?',
  tagline: 'The decision that changes everything — stability vs. the unknown.',
  scenario: {
    decision: `I have to decide whether to continue in my current Director role or leave to start my own startup. The job is stable, well-paying, and I'm good at it — but I feel like I'm building someone else's vision instead of my own. The startup idea is real and I've been thinking about it for months. I have domain expertise, I see a gap in the market, and I believe I can build something meaningful. But leaving means giving up a guaranteed income, benefits, and a title I worked years to earn — for something that might not work.`,

    context: `I'm currently a Director at a company. I've been developing an AI-powered internal platform called aiOS. I have experience building products and leading teams. The startup would be in a space I know well. I don't have co-founders lined up yet but I have a network of talented people I could potentially recruit. My financial situation is stable but not unlimited — I'd need to be strategic about runway. The market timing feels right but windows don't stay open forever.`,

    steps: 4,
  },
};
