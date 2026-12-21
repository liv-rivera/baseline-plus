"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { localToday } from "@/lib/localDate";

/** Picks the journal day. Without one in the address, it opens today in the browser's time zone. */
export function DayPicker({ date }: { date: string }) {
  const router = useRouter();
  useEffect(() => {
    if (!date) router.replace(`/home/journal?date=${localToday()}`);
  }, [date, router]);
  return (
    <form>
      <label>
        Date{" "}
        <input key={date} name="date" type="date" required defaultValue={date} />
      </label>{" "}
      <button>Open day</button>
    </form>
  );
}
