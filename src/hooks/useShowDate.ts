"use client";

import { useSyncExternalStore } from "react";
import { formatShowDate } from "@/utils/dates";

const subscribe = () => () => {};

export function useShowDate(offset: number): string {
  return useSyncExternalStore(
    subscribe,
    () => formatShowDate(offset),
    () => ""
  );
}
