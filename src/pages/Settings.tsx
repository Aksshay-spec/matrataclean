import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/contexts/ThemeContext";

export default function Settings() {
  const { theme, toggleTheme } = useTheme();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Settings</h1>
      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between">
          <div className="text-sm">
            Current theme: <span className="font-medium capitalize">{theme}</span>
          </div>
          <Button onClick={toggleTheme} variant="outline">
            Switch to {theme === "dark" ? "Light" : "Dark"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
