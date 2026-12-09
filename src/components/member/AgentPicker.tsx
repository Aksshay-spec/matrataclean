// src/components/member/AgentPicker.tsx
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AssignableAgent } from "@/types/assignSubAgent";

interface AgentPickerProps {
  agents: AssignableAgent[];
  value: string | undefined;
  onChange: (agentId: string) => void;
}

/** Dropdown of Agents, each with how many Sub-Agents they already have. */
export function AgentPicker({ agents, value, onChange }: AgentPickerProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-8 w-[220px]">
        <SelectValue placeholder="Choose an agent…" />
      </SelectTrigger>
      <SelectContent>
        {agents.length === 0 ? (
          <div className="px-2 py-1.5 text-xs text-muted-foreground">
            No agents found. Create one first.
          </div>
        ) : (
          agents.map((agent) => (
            <SelectItem key={agent.id} value={agent.id}>
              {agent.name} · {agent.assignedSubAgentCount} sub-agent
              {agent.assignedSubAgentCount === 1 ? "" : "s"}
              {agent.isActive ? "" : " (inactive)"}
            </SelectItem>
          ))
        )}
      </SelectContent>
    </Select>
  );
}