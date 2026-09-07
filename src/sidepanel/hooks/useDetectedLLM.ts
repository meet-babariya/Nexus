import { useEffect, useState } from 'react';

export function useDetectedLLM() {
  const [detected, setDetected] = useState<string | null>(null);

  useEffect(() => {
    chrome.storage.local.get('detected_llm', (result) => {
      setDetected((result.detected_llm as string) ?? null);
    });

    const onStorageChange = (changes: { [key: string]: chrome.storage.StorageChange }) => {
      if (changes.detected_llm) {
        setDetected((changes.detected_llm.newValue as string) ?? null);
      }
    };

    const onMessage = (message: { type?: string; llm?: string }) => {
      if (message.type === 'LLM_DETECTED' && message.llm) {
        setDetected(message.llm);
      }
    };

    chrome.storage.onChanged.addListener(onStorageChange);
    chrome.runtime.onMessage.addListener(onMessage);

    return () => {
      chrome.storage.onChanged.removeListener(onStorageChange);
      chrome.runtime.onMessage.removeListener(onMessage);
    };
  }, []);

  return detected;
}
