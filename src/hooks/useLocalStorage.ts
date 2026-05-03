"use client";

import { useEffect, useState } from "react";

export function useLocalStorage(key: string, initialValue: string) {
  const [value, setValue] = useState(initialValue);
  useEffect(() => {
    const saved = localStorage.getItem(key);
    if (saved) setValue(saved);
  }, [key]);
  useEffect(() => {
    localStorage.setItem(key, value);
  }, [key, value]);
  return [value, setValue] as const;
}

