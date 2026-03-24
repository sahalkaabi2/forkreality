// FORKREALITY — Built-in Demo Scenario
// Pre-generated tree + analysis so the demo loads instantly without API calls.

import { DecisionInput, TreeNode, TreeAnalysis } from '@/types';
import demoData from './demo-data.json';

export interface DemoScenario {
  id: string;
  title: string;
  tagline: string;
  scenario: DecisionInput;
  tree: TreeNode;
  analysis: TreeAnalysis;
}

export const DEMO_SCENARIO: DemoScenario = {
  id: 'shipping-crisis',
  title: 'What if global shipping drops to 50%?',
  tagline: 'Sea routes carry 80-90% of world trade. What happens when half that capacity vanishes overnight?',
  scenario: {
    decision: `What will happen to the world economy if global sea shipping capacity drops to 50%? Major shipping routes are disrupted and the world must now operate with half its maritime freight capacity. This affects everything: energy, food, manufacturing, trade balances, and geopolitics.`,
    context: `Global maritime shipping carries roughly 80-90% of world trade by volume. Key chokepoints include the Strait of Hormuz (oil), Suez Canal (Europe-Asia trade), Strait of Malacca (Asian trade), and Panama Canal (Americas). A 50% reduction would mean severe bottlenecks, skyrocketing freight costs, and forced prioritization of what gets shipped. Countries dependent on imports (energy, food, raw materials) would be hit hardest. Some regions are more self-sufficient than others. This scenario affects every sector: energy, agriculture, manufacturing, technology, finance, and geopolitics.`,
    steps: 4,
  },
  tree: demoData.tree as TreeNode,
  analysis: demoData.analysis as TreeAnalysis,
};
