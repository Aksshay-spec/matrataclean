// src/components/member/MemberCreateForm.tsx
//
// The "Add" screen for in-house accounts. The same form serves two users:
//   - "admin": adds an Agent or a Sub-Agent (role chosen in the form)
//   - "agent": adds a Sub-Agent under themselves (no role field)
// The pages themselves (InHouseCreateMember.tsx and agent/SubAgentCreation.tsx)
// just pick the variant.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm, type SubmitHandler } from "react-hook-form";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MemberFormFields } from "@/components/member/MemberFormFields";
import { getApiErrorMessage } from "@/lib/apiError";
import {
  CONTACT_EXISTS_MESSAGE,
  CONTACT_REQUIRED_MESSAGE,
  DEFAULT_MEMBER_FORM_VALUES,
  hasContact,
  toCreateMemberInput,
  type MemberFormValues,
} from "@/lib/memberForm";
import { agentSubAgentService } from "@/services/agent/AgentSubAgentService";
import { inHouseMemberService } from "@/services/inHouseMemberService";

const VARIANT_CONFIG = {
  admin: {
    api: inHouseMemberService,
    title: "Add New In-House Member",
    entity: "member",
    saveLabel: "Save Member",
    listPath: "/inhouse-members",
    backLabel: "Back to In-House Members",
  },
  agent: {
    api: agentSubAgentService,
    title: "Add New Sub-Agent",
    entity: "sub-agent",
    saveLabel: "Save Sub-Agent",
    listPath: "/agent/sub-agents",
    backLabel: "Back to Sub-Agents",
  },
} as const;

export function MemberCreateForm({ variant }: { variant: "admin" | "agent" }) {
  const config = VARIANT_CONFIG[variant];
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);

  const form = useForm<MemberFormValues>({
    mode: "onBlur",
    defaultValues: DEFAULT_MEMBER_FORM_VALUES,
  });

  const onSubmit: SubmitHandler<MemberFormValues> = async (values) => {
    if (!hasContact(values)) {
      form.setError("email", {
        type: "manual",
        message: CONTACT_REQUIRED_MESSAGE,
      });
      return;
    }

    const input = toCreateMemberInput(values, {
      includeRole: variant === "admin",
    });

    setSaving(true);
    try {
      // Pre-flight duplicate check, so the user sees the problem on the field.
      const exists = await config.api.checkContactExists({
        email: input.email,
        phoneNumber: input.phoneNumber,
      });
      if (exists) {
        form.setError("email", {
          type: "manual",
          message: CONTACT_EXISTS_MESSAGE,
        });
        return;
      }

      await config.api.create(input);

      const label =
        variant === "agent" || values.role === "SUB_AGENT" ? "Sub-Agent" : "Agent";
      toast.success(`${label} added successfully`);
      navigate(config.listPath);
    } catch (error) {
      toast.error(getApiErrorMessage(error, `Failed to save ${config.entity}`));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to={config.listPath}>
            <ArrowLeft className="mr-1 h-4 w-4" /> {config.backLabel}
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{config.title}</CardTitle>
        </CardHeader>

        <CardContent>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="grid gap-5 sm:grid-cols-2"
            noValidate
          >
            <MemberFormFields
              form={form}
              variant={variant}
              entity={config.entity}
            />

            <div className="flex justify-end sm:col-span-2">
              <Button
                className="bg-primary text-black hover:text-white"
                type="submit"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" /> {config.saveLabel}
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}