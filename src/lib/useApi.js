"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "./api";

export function useApi(path) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ key: null });
  const key = `${path}#${attempt}`;

  useEffect(() => {
    let ignore = false;
    apiFetch(path).then(
      (data) => {
        if (!ignore) setResult({ key, data });
      },
      (error) => {
        if (!ignore) setResult({ key, error });
      }
    );
    return () => {
      ignore = true;
    };
  }, [path, key]);

  return {
    data: result.data,
    error: result.error,
    loading: result.key !== key,
    reload: () => setAttempt((n) => n + 1),
    setData: (data) => setResult({ key, data }),
  };
}
