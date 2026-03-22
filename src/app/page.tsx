'use client';

import { useState } from 'react';
import SetupScreen from '@/components/setup/SetupScreen';
import DemoContextScreen from '@/components/demo/DemoContextScreen';
import SimulationRunning from '@/components/simulation/SimulationRunning';
import TimelineNavigator from '@/components/timeline/TimelineNavigator';
import DecisionBriefScreen from '@/components/brief/DecisionBriefScreen';
import { SimulationScenario } from '@/types';

type Screen = 'setup' | 'demo-context' | 'running' | 'timeline' | 'brief';

export default function Home() {
  const [screen, setScreen] = useState<Screen>('setup');
  const [simulationId, setSimulationId] = useState<string | null>(null);

  const handleSimulationCreated = (id: string) => {
    setSimulationId(id);
    setScreen('running');
  };

  const handleDemoBegin = async (scenario: SimulationScenario) => {
    const res = await fetch('/api/simulations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scenario }),
    });
    const { id } = await res.json();
    setSimulationId(id);
    setScreen('running');
  };

  return (
    <main className="min-h-screen">
      {screen === 'setup' && (
        <SetupScreen
          onSimulationCreated={handleSimulationCreated}
          onDemoSelected={() => setScreen('demo-context')}
        />
      )}
      {screen === 'demo-context' && (
        <DemoContextScreen onBegin={handleDemoBegin} />
      )}
      {screen === 'running' && simulationId && (
        <SimulationRunning
          simulationId={simulationId}
          onReady={() => setScreen('timeline')}
        />
      )}
      {screen === 'timeline' && simulationId && (
        <TimelineNavigator
          simulationId={simulationId}
          onViewBrief={() => setScreen('brief')}
        />
      )}
      {screen === 'brief' && simulationId && (
        <DecisionBriefScreen
          simulationId={simulationId}
          onBack={() => setScreen('timeline')}
        />
      )}
    </main>
  );
}
