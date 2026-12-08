// src/components/bank/BankImagePreviewCard.tsx
import { ImageOff } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useObjectUrl } from "@/hooks/useObjectUrl";

function ImagePreviewBox({
  title,
  src,
  note,
}: {
  title: string;
  src: string | null;
  note?: string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {title}
      </p>
      <div className="flex h-40 items-center justify-center overflow-hidden rounded-lg border bg-muted/30">
        {src ? (
          <img
            src={src}
            alt={title}
            className="max-h-full max-w-full object-contain"
          />
        ) : (
          <div className="flex flex-col items-center gap-1 text-xs text-muted-foreground">
            <ImageOff className="h-5 w-5" />
            Not uploaded
          </div>
        )}
      </div>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

const NEW_IMAGE_NOTE =
  "New image selected — it is saved when you click the save button.";

interface BankImagePreviewCardProps {
  /** Files picked in the form (not saved yet). */
  signatureFile: File | null;
  stampFile: File | null;
  /** Images already saved for this bank (edit mode). */
  savedSignatureUrl: string | null;
  savedStampUrl: string | null;
}

/** Previews the picked image, or the one already saved for this bank. */
export function BankImagePreviewCard({
  signatureFile,
  stampFile,
  savedSignatureUrl,
  savedStampUrl,
}: BankImagePreviewCardProps) {
  const signaturePreview = useObjectUrl(signatureFile);
  const stampPreview = useObjectUrl(stampFile);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Signature &amp; Stamp</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5 sm:grid-cols-2">
        <ImagePreviewBox
          title="Signature"
          src={signaturePreview ?? savedSignatureUrl}
          note={signaturePreview ? NEW_IMAGE_NOTE : undefined}
        />
        <ImagePreviewBox
          title="Stamp"
          src={stampPreview ?? savedStampUrl}
          note={stampPreview ? NEW_IMAGE_NOTE : undefined}
        />
      </CardContent>
    </Card>
  );
}