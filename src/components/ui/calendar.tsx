"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker } from "react-day-picker"

import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"

export type CalendarProps = React.ComponentProps<typeof DayPicker>

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: CalendarProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-3", className)}
      classNames={{
        months: "relative flex flex-col sm:flex-row gap-4",
        month: "w-full space-y-3",
        month_caption: "flex h-9 items-center justify-center relative",
        caption_label: "text-sm font-semibold text-ink",
        nav: "pointer-events-none absolute inset-x-0 top-0 z-10 flex h-9 items-center justify-between",
        button_previous: cn(
          buttonVariants({ variant: "ghost" }),
          "pointer-events-auto size-9 rounded-full p-0 text-ink-soft hover:bg-surface-2 hover:text-ink"
        ),
        button_next: cn(
          buttonVariants({ variant: "ghost" }),
          "pointer-events-auto size-9 rounded-full p-0 text-ink-soft hover:bg-surface-2 hover:text-ink"
        ),
        month_grid: "w-full border-collapse",
        weekdays: "grid grid-cols-7",
        weekday: "py-1 text-center text-xs font-medium text-ink-faint",
        weeks: "mt-1 space-y-1",
        week: "grid grid-cols-7",
        day: "relative p-0 text-center text-sm focus-within:relative focus-within:z-20",
        day_button:
          "flex h-10 w-full items-center justify-center rounded-full text-sm font-normal tabular-nums text-ink transition-colors hover:bg-surface-2",
        selected:
          "[&>button]:bg-hue-strong [&>button]:font-semibold [&>button]:text-on-hue [&>button]:hover:bg-hue-strong",
        range_start:
          "rounded-l-full bg-tint [&>button]:bg-hue-strong [&>button]:font-semibold [&>button]:text-on-hue [&>button]:hover:bg-hue-strong",
        range_end:
          "rounded-r-full bg-tint [&>button]:bg-hue-strong [&>button]:font-semibold [&>button]:text-on-hue [&>button]:hover:bg-hue-strong",
        range_middle:
          "bg-tint [&>button]:rounded-none [&>button]:!bg-transparent [&>button]:!font-medium [&>button]:!text-tint-ink",
        today: "[&>button]:ring-1 [&>button]:ring-hue [&>button]:font-semibold",
        outside: "text-ink-faint opacity-45",
        disabled: "pointer-events-none text-ink-faint opacity-35",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: ({ className, orientation, ...props }) => {
          if (orientation === "left") {
            return <ChevronLeft className={cn("h-4 w-4", className)} {...props} />
          }
          return <ChevronRight className={cn("h-4 w-4", className)} {...props} />
        },
      }}
      {...props}
    />
  )
}
Calendar.displayName = "Calendar"

export { Calendar }
