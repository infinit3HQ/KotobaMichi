"use client";

import { useLocale } from "@/components/organisms/locale-provider";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/atoms/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/atoms/form";
import { Input } from "@/components/atoms/input";
import { SectionCard } from "@/components/molecules/section-card";
import { api } from "@/lib/api";

const changePwSchema = (ui: (message: string) => string) => z
  .object({
    currentPassword: z.string().min(6, ui("Use at least six characters.")),
    newPassword: z.string().min(6, ui("Use at least six characters.")),
    confirmNewPassword: z.string().min(6, ui("Use at least six characters.")),
  })
  .refine((v) => v.newPassword === v.confirmNewPassword, {
    path: ["confirmNewPassword"],
    message: ui("Passwords do not match"),
  });

type ChangePwVals = z.infer<ReturnType<typeof changePwSchema>>;

const FIELDS: { name: keyof ChangePwVals; label: string; autoComplete: string }[] = [
  { name: "currentPassword", label: "Current password", autoComplete: "current-password" },
  { name: "newPassword", label: "New password", autoComplete: "new-password" },
  { name: "confirmNewPassword", label: "Confirm new password", autoComplete: "new-password" },
];

export function ChangePasswordCard() {
  const { ui } = useLocale();
  const form = useForm<ChangePwVals>({
    resolver: zodResolver(changePwSchema(ui)),
    defaultValues: { currentPassword: "", newPassword: "", confirmNewPassword: "" },
  });

  const onSubmit = async (values: ChangePwVals) => {
    try {
      await api.post("/auth/change-password", {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      toast.success(ui("Password changed"));
      form.reset();
    } catch {
      toast.error(ui("Failed to change password"));
    }
  };

  return (
    <SectionCard title={ui("Change password")} description={ui("Use at least six characters.")}>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {FIELDS.map((item) => (
            <FormField
              key={item.name}
              control={form.control}
              name={item.name}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{ui(item.label)}</FormLabel>
                  <FormControl>
                    <Input type="password" autoComplete={item.autoComplete} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
          <Button type="submit" className="w-full sm:w-auto" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? ui("Saving…") : ui("Save password")}
          </Button>
        </form>
      </Form>
    </SectionCard>
  );
}
