//src/components/admin/TopBar.tsx
import { useState } from "react";
import { Bell, Moon, Sun, User, Settings, LogOut, Landmark } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useTheme } from "@/contexts/ThemeContext";
import { useAuth } from "@/contexts/AuthContext";
import { useSelectedBank } from "@/contexts/SelectedBankContext";
import { useBankTheme } from "@/contexts/BankThemeContext";
import { MATRATA_ID } from "@/services/bankService";
import { toast } from "sonner";

export function TopBar() {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  // Theme colour chosen for the applied bank (null = default look).
  const { activeColor, headerStyle } = useBankTheme();
  const initials = (user?.name ?? "A").slice(0, 2).toUpperCase();

  // Bank switcher — only meaningful for the ADMIN account. `pendingBankId`
  // is just the dropdown's current choice; nothing changes in the app
  // until Apply is clicked, which sets the applied bank in context.
  const {
    banks,
    selectedBankId,
    selectedBankName,
    applyBank,
    refreshBanks,
  } = useSelectedBank();
  const isAdmin = user?.role === "ADMIN";
  const [pendingBankId, setPendingBankId] = useState<string | null>(null);
  const dropdownValue = pendingBankId ?? selectedBankId;
  const canApply = dropdownValue !== selectedBankId;

  const handleApply = () => {
    applyBank(dropdownValue);
    setPendingBankId(null);
    const name =
      dropdownValue === MATRATA_ID
        ? "Matrata"
        : (banks.find((b) => b.id === dropdownValue)?.name ?? "bank");
    toast.success(`Now viewing ${name}`);
    // The bank's data is shown on the dashboard.
    navigate("/dashboard");
  };

  return (
    <header
      className={`sticky top-0 z-30 flex h-14 w-full items-center gap-2 border-b bg-background/80 px-3 backdrop-blur sm:px-4${
        activeColor ? " themed-header" : ""
      }`}
      style={headerStyle}
    >
      <SidebarTrigger className="-ml-1" />
      <div className="ml-1 hidden text-sm font-medium text-muted-foreground sm:block">
        Welcome back, <span className="text-foreground">{user?.name ?? "Admin"}</span>
      </div>

      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        {isAdmin && (
          <div className="flex items-center gap-1.5">
            <Select
              value={dropdownValue}
              onValueChange={(v) => setPendingBankId(v)}
              onOpenChange={(open) => {
                // Pick up banks added/deleted since the app loaded.
                if (open) refreshBanks();
              }}
            >
              <SelectTrigger
                className="h-9 w-[130px] gap-1.5 text-sm sm:w-[200px]"
                aria-label="Select bank"
              >
                <Landmark className="h-4 w-4 shrink-0 text-muted-foreground" />
                <SelectValue placeholder="Select bank" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={MATRATA_ID}>Matrata</SelectItem>
                {banks.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                    {!b.isActive ? " (Inactive)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              className="h-9 bg-primary text-black hover:text-white"
              disabled={!canApply}
              onClick={handleApply}
              title={`Currently viewing ${selectedBankName}`}
            >
              Apply
            </Button>
          </div>
        )}

        <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="h-4 w-4" />
          <Badge className="absolute -right-1 -top-1 h-4 min-w-4 rounded-full bg-primary px-1 text-[10px] text-black">
            3
          </Badge>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="gap-2 px-2">
              <Avatar className="h-7 w-7">
                <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span className="hidden text-sm font-medium sm:inline">{user?.name ?? "Admin"}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="text-sm font-semibold">{user?.name ?? "Admin"}</div>
              <div className="text-xs font-normal text-muted-foreground">{user?.email}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate("/profile")}>
              <User className="mr-2 h-4 w-4" /> Profile
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/settings")}>
              <Settings className="mr-2 h-4 w-4" /> Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                // FIXED — this used to call `logout()` (fire-and-forget)
                // immediately followed by `navigate("/login")`. Since
                // logout() is async (it awaits the /auth/logout API call
                // before clearing state), that extra navigate() ran
                // BEFORE the user was actually cleared from AuthContext.
                // Login.tsx immediately bounced back to /dashboard
                // because it still saw a non-null `user`, and then — a
                // moment later, once logout()'s own internal
                // navigate("/login") ran after the API call resolved —
                // it redirected to /login again. That's the
                // login → dashboard → login flicker on every logout.
                // AuthContext's logout() already navigates to /login
                // itself once the user is actually cleared, so this
                // just calls it and lets that happen exactly once.
                logout();
              }}
            >
              <LogOut className="mr-2 h-4 w-4" /> Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}