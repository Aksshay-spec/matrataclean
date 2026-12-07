// src/components/auth/PasswordInput.tsx
import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type PasswordInputProps = Omit<ComponentProps<typeof Input>, "type"> & {
  /** Pass these two to control visibility from outside (e.g. to show/hide
   *  a "confirm password" field together with this one). */
  visible?: boolean;
  onVisibleChange?: (visible: boolean) => void;
};

/** Password field with a show / hide (eye) button. */
export function PasswordInput({
  visible,
  onVisibleChange,
  className,
  ...inputProps
}: PasswordInputProps) {
  const [internalVisible, setInternalVisible] = useState(false);
  const isVisible = visible ?? internalVisible;

  const toggle = () => {
    setInternalVisible(!isVisible);
    onVisibleChange?.(!isVisible);
  };

  return (
    <div className="relative">
      <Input
        {...inputProps}
        type={isVisible ? "text" : "password"}
        className={cn("pr-10", className)}
      />
      <button
        type="button"
        onClick={toggle}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
        aria-label={isVisible ? "Hide password" : "Show password"}
      >
        {isVisible ? (
          <EyeOff className="h-4 w-4" />
        ) : (
          <Eye className="h-4 w-4" />
        )}
      </button>
    </div>
  );
}