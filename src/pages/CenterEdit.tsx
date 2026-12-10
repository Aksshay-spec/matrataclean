// src/pages/CenterEdit.tsx
// Admin → edit a center. The form itself is shared with the add screen:
// see components/center/CenterForm.tsx.
import { Loader2 } from "lucide-react";
import { useParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { CenterForm } from "@/components/center/CenterForm";
import { useCenter } from "@/hooks/useCenter";

export default function CenterEdit() {
  const { id } = useParams<{ id: string }>();
  const { center, loading } = useCenter(id);

  if (loading || !center) {
    return (
      <div className="mx-auto max-w-4xl">
        <Card>
          <CardContent className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading center details…
          </CardContent>
        </Card>
      </div>
    );
  }

  return <CenterForm key={center.id} mode="edit" center={center} />;
}