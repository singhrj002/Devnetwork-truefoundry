"use client";

const KEY = "unmapped.youth_id";

export const getYouthId = (): number | null => {
  if (typeof window === "undefined") return null;
  const v = window.localStorage.getItem(KEY);
  return v ? Number(v) : null;
};

export const setYouthId = (id: number) => {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, String(id));
};

export const clearYouthId = () => {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(KEY);
};
