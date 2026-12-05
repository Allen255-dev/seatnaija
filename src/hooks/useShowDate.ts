"use client";
import { useEffect, useState } from "react";
import { formatShowDate } from "@/utils/dates";

export function useShowDate(offset: number): string {
  const [text, setText] = useState("");
  useEffect(() => {
    setText(formatShowDate(offset));
  }, [offset]);
  return text;
}
