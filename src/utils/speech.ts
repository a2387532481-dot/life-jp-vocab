import * as Speech from 'expo-speech';

export async function speakJapanese(text: string): Promise<void> {
  await Speech.stop();
  Speech.speak(text, { language: 'ja-JP' });
}
