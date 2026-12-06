// src/components/ui/collapsible.tsx
//
// NEW — standard shadcn/ui wrapper around @radix-ui/react-collapsible.
// The package was already an installed dependency; this thin wrapper
// file just didn't exist yet. Used by AdminSidebar.tsx to turn the
// "InHouse" nav item into an expandable group with two sub-links.
import * as CollapsiblePrimitive from "@radix-ui/react-collapsible";

const Collapsible = CollapsiblePrimitive.Root;

const CollapsibleTrigger = CollapsiblePrimitive.CollapsibleTrigger;

const CollapsibleContent = CollapsiblePrimitive.CollapsibleContent;

export { Collapsible, CollapsibleTrigger, CollapsibleContent };