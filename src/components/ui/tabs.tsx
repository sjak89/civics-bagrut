"use client";

import * as React from "react";
import { Tabs as TabsPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";

const Tabs = TabsPrimitive.Root;
const TabsContent = TabsPrimitive.Content;

/** The light behind the chosen tab slides to the next one. Until it is measured, the tab has its own. */
function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  const list = React.useRef<HTMLDivElement>(null);

  React.useLayoutEffect(() => {
    const element = list.current;
    if (!element) return;
    const measure = () => {
      const tab = element.querySelector<HTMLElement>('[role="tab"][data-state="active"]');
      if (!tab || tab.offsetWidth === 0) return void delete element.dataset.measured;
      element.style.setProperty("--tab-left", `${tab.offsetLeft}px`);
      element.style.setProperty("--tab-width", `${tab.offsetWidth}px`);
      element.dataset.measured = "";
    };
    measure();
    const choice = new MutationObserver(measure);
    choice.observe(element, { attributes: true, attributeFilter: ["data-state"], subtree: true });
    const size = new ResizeObserver(measure);
    size.observe(element);
    for (const tab of element.children) size.observe(tab);
    return () => {
      choice.disconnect();
      size.disconnect();
    };
  }, []);

  return (
    <TabsPrimitive.List
      ref={list}
      className={cn(
        "group/tabs relative scrollbar-none flex max-w-full gap-1 overflow-x-auto rounded-full bg-white/8 p-1 inset-ring inset-ring-white/8",
        "before:absolute before:inset-y-1 before:left-0 before:hidden before:w-(--tab-width) before:translate-x-(--tab-left) before:rounded-full before:bg-white/16 before:shadow-card before:transition-[translate,width] before:duration-400 before:ease-out-soft data-measured:before:block",
        className,
      )}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "relative h-11 flex-1 rounded-full px-4 text-sm font-medium whitespace-nowrap text-muted-foreground transition-[background-color,color,box-shadow] hover:text-foreground focus-visible:-outline-offset-2 data-[state=active]:bg-white/16 data-[state=active]:text-foreground data-[state=active]:shadow-card group-data-measured/tabs:data-[state=active]:bg-transparent group-data-measured/tabs:data-[state=active]:shadow-none",
        className,
      )}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent };
