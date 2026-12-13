'use client';

import { useState } from 'react';
import EducationalBackground from './components/EducationalBackground';
import LoginScreen from './components/LoginScreen';
import PdfExplainerStudio from './components/PdfExplainerStudio';

export default function AnalogyMotionStudio({
  embedded = false,
  learnerName: initialLearnerName = 'Demo Student',
  initialLanguage,
  initialTopicPrompt = '',
  topicSignal = 0,
  xp,
  streakDays,
  onAddXp,
}) {
  const isEmbedded = embedded === true || embedded === 'true';
  const [showProfileScreen, setShowProfileScreen] = useState(false);
  const [learnerName, setLearnerName] = useState(initialLearnerName);

  const activeName = isEmbedded ? initialLearnerName : learnerName;

  if (!isEmbedded && showProfileScreen) {
    return (
      <LoginScreen
        initialName={activeName}
        onContinue={(name) => {
          setLearnerName(name);
          setShowProfileScreen(false);
        }}
      />
    );
  }

  if (isEmbedded) {
    return (
      <PdfExplainerStudio
        embedded={true}
        learnerName={activeName}
        initialLanguage={initialLanguage}
        initialTopicPrompt={initialTopicPrompt}
        topicSignal={topicSignal}
        xp={xp}
        streakDays={streakDays}
        onAddXp={onAddXp}
      />
    );
  }

  return (
    <div className="relative min-h-screen">
      <EducationalBackground />
      <PdfExplainerStudio
        embedded={false}
        learnerName={activeName}
        initialLanguage={initialLanguage}
        initialTopicPrompt={initialTopicPrompt}
        topicSignal={topicSignal}
        xp={xp}
        streakDays={streakDays}
        onAddXp={onAddXp}
        onOpenProfile={() => setShowProfileScreen(true)}
      />
    </div>
  );
}
