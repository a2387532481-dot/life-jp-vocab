import { useLocalSearchParams } from 'expo-router';

import { WordDetail } from '@/components/word-detail';

export default function WordScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <WordDetail key={id} id={id} />;
}
