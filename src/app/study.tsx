import { useLocalSearchParams } from 'expo-router';

import { StudySession } from '@/components/study-session';
import { SCENES } from '@/types';

export default function StudyScreen() {
  const { scene, extra, early } = useLocalSearchParams<{ scene?: string; extra?: string; early?: string }>();
  const selectedScene = SCENES.find((item) => item.tag === scene)?.tag;
  return <StudySession key={`${selectedScene ?? 'all'}:${extra}:${early}`} scene={selectedScene} extraNew={extra === 'true'} earlyReview={early === 'true'} />;
}
