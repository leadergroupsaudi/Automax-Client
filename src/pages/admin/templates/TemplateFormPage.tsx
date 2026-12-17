import { useEffect, useMemo, useRef, useState } from "react";

import { ArrowLeft, Copy, Plus, Save } from "lucide-react";

import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Button, Card, Input, Select, Textarea } from "@/components/ui";

import { notificationTemplateApi } from "@/api/admin";

import { RichTextEditor } from "@/components/RichTextEditor";
import {
  ACTION_OPTIONS,
  CHANNEL_OPTIONS,
  MODULE_OPTIONS,
} from "@/constants/template";
import { toast } from "sonner";
import { useSettings } from "@/contexts/SettingsContext";

const getErrorMessage = (error: unknown, fallback: string) => {
  const apiError = error as {
    response?: { data?: { error?: string; message?: string } };
    message?: string;
  };

  return (
    apiError.response?.data?.error ||
    apiError.response?.data?.message ||
    apiError.message ||
    fallback
  );
};

const uniqueVariables = (variables: string[]) => Array.from(new Set(variables));

// Matches {{name}} in a message body.
// Same pattern as the backend (no spaces inside the braces), so the form lists what is really substituted.
const PLACEHOLDER_REGEX = /\{\{\.?([A-Za-z0-9_]+)\}\}/g;

// The backend stores default values as a JSON text, e.g. {"validity_minutes":"1"}.
// Only text values are kept: a number or true/false is turned into text, and null or anything else is
// dropped, so a value that was not saved as text (for example edited directly in the database) cannot break the form.
const parseDefaults = (raw?: string): Record<string, string> => {
  try {
    const parsed = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const defaults: Record<string, string> = {};
    for (const [name, value] of Object.entries(parsed)) {
      if (typeof value === "string") {
        defaults[name] = value;
      } else if (typeof value === "number" || typeof value === "boolean") {
        defaults[name] = String(value);
      }
    }
    return defaults;
  } catch {
    return {};
  }
};

export default function TemplateFormPage() {
  const navigate = useNavigate();

  const queryClient = useQueryClient();

  const { settings } = useSettings();
  const SMS_MAX_LENGTH = settings?.sms_max_length ?? 160;

  const { t } = useTranslation();

  const { id } = useParams();

  const isEdit = Boolean(id);

  const { data } = useQuery({
    queryKey: ["notification-template", id],

    queryFn: () => notificationTemplateApi.getById(id!),

    enabled: !!id,
  });

  const template = data?.data;

  const { data: varsData, isLoading: isVarsLoading } = useQuery({
    queryKey: ["notification-templates", "available-variables"],
    queryFn: notificationTemplateApi.getAvailableVariables,
  });

  const availableVars: any = varsData?.data ?? {};
  const variableSyntax = varsData?.data?.syntax ?? "{{variable}}";

  const [formData, setFormData] = useState({
    name: "",
    code: "",
    provider_template_id: "",
    channel: "email",
    module_type: "incident",
    action_type: "escalation",
    subject_en: "",
    body_en: "",
    subject_ar: "",
    body_ar: "",
    language: "en",
    is_active: true,
    variable_defaults: {} as Record<string, string>,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  // "Add new variable" row: name and optional default value.
  const [newVar, setNewVar] = useState({ name: "", value: "" });
  // The box around the message editor, and the last cursor position inside the email (rich text) editor,
  // so a new variable can be inserted where the cursor was.
  const bodyBoxRef = useRef<HTMLDivElement>(null);
  const lastEditorRange = useRef<Range | null>(null);
  const cursorPlaced = useRef(false); // true once the user has clicked into the message
  useEffect(() => {
    const rememberCursor = () => {
      const selection = window.getSelection();
      if (
        selection &&
        selection.rangeCount > 0 &&
        bodyBoxRef.current?.contains(selection.anchorNode)
      ) {
        lastEditorRange.current = selection.getRangeAt(0).cloneRange();
      }
    };
    document.addEventListener("selectionchange", rememberCursor);
    return () =>
      document.removeEventListener("selectionchange", rememberCursor);
  }, []);

  const channelOptions = CHANNEL_OPTIONS.map((option) => ({
    ...option,
    label: t(`notificationTemplates.channels.${option.value}`),
  }));

  const moduleOptions = MODULE_OPTIONS.map((option) => ({
    ...option,
    label: t(`notificationTemplates.modules.${option.value}`),
  }));

  const actionOptions = ACTION_OPTIONS.map((option) => ({
    ...option,
    label: t(`notificationTemplates.actions.${option.value}`),
  }));

  const languageOptions = [
    {
      label: t("notificationTemplates.form.languageOptions.english"),
      value: "en",
    },
    {
      label: t("notificationTemplates.form.languageOptions.arabic"),
      value: "ar",
    },
  ];

  const subjectPlaceholder =
    formData.language === "ar"
      ? t("notificationTemplates.form.placeholders.subjectArabic")
      : t("notificationTemplates.form.placeholders.subjectEnglish");

  const bodyPlaceholder =
    formData.channel === "sms"
      ? formData.language === "ar"
        ? t("notificationTemplates.form.placeholders.bodySmsArabic")
        : t("notificationTemplates.form.placeholders.bodySmsEnglish")
      : formData.language === "ar"
        ? t("notificationTemplates.form.placeholders.bodyArabic")
        : t("notificationTemplates.form.placeholders.bodyEnglish");

  const actionVariables = useMemo(() => {
    return uniqueVariables([...(availableVars[formData.action_type] ?? [])]);
  }, [availableVars, formData.action_type]);

  useEffect(() => {
    if (!template) return;

    setFormData({
      name: template.name || "",

      code: template.code || "",

      provider_template_id: template.provider_template_id || "",

      channel: template.channel || "email",

      module_type: template.module_type || "incident",

      action_type: template.action_type || "escalation",

      subject_en: template.subject_en || "",

      body_en: template.body_en || "",

      subject_ar: template.subject_ar || "",

      body_ar: template.body_ar || "",

      language: template.subject_ar || template.body_ar ? "ar" : "en",

      is_active: template.is_active ?? true,

      variable_defaults: parseDefaults(template.variable_defaults),
    });
  }, [template]);

  const smsCharCount = [
    ...(formData.language === "ar" ? formData.body_ar : formData.body_en),
  ].length;

  const validate = () => {
    const e: Record<string, string> = {};
    const code = formData.code.trim();

    if (!formData.name.trim())
      e.name = t("notificationTemplates.form.validation.nameRequired");
    if (!code) e.code = t("notificationTemplates.form.validation.codeRequired");
    else if (!/^[A-Z0-9_]+$/.test(code))
      e.code = t("notificationTemplates.form.validation.codeFormat");
    if (!formData.body_en.trim() && !formData.body_ar.trim())
      e.body_en = t("notificationTemplates.form.validation.bodyRequired");

    if (formData.channel === "sms" && SMS_MAX_LENGTH > 0) {
      if ([...formData.body_en].length > SMS_MAX_LENGTH)
        e.body_en = t("notificationTemplates.form.validation.smsBodyTooLong", {
          max: SMS_MAX_LENGTH,
        });
      if ([...formData.body_ar].length > SMS_MAX_LENGTH)
        e.body_ar = t("notificationTemplates.form.validation.smsBodyTooLong", {
          max: SMS_MAX_LENGTH,
        });
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // Default values: one box per {{variable}} found in the message (subject or body, either language).
  const messageVariables = uniqueVariables(
    [
      ...`${formData.subject_en} ${formData.body_en} ${formData.subject_ar} ${formData.body_ar}`.matchAll(
        PLACEHOLDER_REGEX,
      ),
    ].map((m) => m[1]),
  );
  // Variables the system already fills for this action type (no mapping needed).
  const systemVariableNames = new Set(
    actionVariables.map((v) => v.toLowerCase()),
  );
  // The saved value of a variable. Own properties only, so a placeholder named like an object method
  // ({{constructor}}, {{toString}}) cannot pick up an inherited function and crash the form.
  const defaultOf = (name: string): string =>
    Object.prototype.hasOwnProperty.call(formData.variable_defaults, name)
      ? formData.variable_defaults[name]
      : "";
  // Save only the defaults of variables that are still in the message and are not empty.
  const usedDefaults = Object.fromEntries(
    messageVariables
      .filter((name) => defaultOf(name).trim())
      .map((name) => [name, defaultOf(name).trim()]),
  );
  const setDefault = (name: string, value: string) =>
    setFormData((prev) => ({
      ...prev,
      variable_defaults: { ...prev.variable_defaults, [name]: value },
    }));

  // Adds {{name}} to the message of the active language and remembers its default value.
  const addVariable = () => {
    const name = newVar.name.trim();
    if (!/^[A-Za-z0-9_]+$/.test(name)) {
      toast.error(
        t(
          "notificationTemplates.form.invalidVariableName",
          "Use only letters, numbers and underscores in the variable name.",
        ),
      );
      return;
    }
    // A variable can be added as many times as needed. For an SMS, a repeat also adds an extra value to the
    // list sent to Amana, so the admin is warned (the add is not blocked): the Amana template must match.
    if (formData.channel === "sms") {
      const activeBody =
        formData.language === "ar" ? formData.body_ar : formData.body_en;
      const alreadyInMessage = [...activeBody.matchAll(PLACEHOLDER_REGEX)].some(
        (m) => m[1].toLowerCase() === name.toLowerCase(),
      );
      if (alreadyInMessage) {
        toast.warning(
          t(
            "notificationTemplates.form.variableRepeatedInSms",
            "This variable is already in the SMS. It was added again; Amana receives one value for each variable in the list, so make sure the Amana template has the same variables.",
          ),
        );
      }
    }
    insertAtCursor(`{{${name}}}`);
    if (newVar.value.trim()) {
      setFormData((prev) => ({
        ...prev,
        variable_defaults: {
          ...prev.variable_defaults,
          [name]: newVar.value.trim(),
        },
      }));
    }
    setNewVar({ name: "", value: "" });
  };

  // Puts the text where the cursor is in the message. If the cursor was never placed, it goes at the end.
  const insertAtCursor = (token: string) => {
    const bodyKey = formData.language === "ar" ? "body_ar" : "body_en";
    const current = formData[bodyKey];
    const box = bodyBoxRef.current;

    // SMS: a plain text box. It remembers its cursor even after it loses focus.
    const textarea = box?.querySelector("textarea");
    if (textarea) {
      const at = cursorPlaced.current
        ? (textarea.selectionStart ?? current.length)
        : current.length;
      setField(bodyKey, current.slice(0, at) + token + current.slice(at));
      return;
    }

    // Email: the rich text editor. Put the cursor back where it was and type the text there.
    const editor = box?.querySelector<HTMLElement>("[contenteditable]");
    const range = lastEditorRange.current;
    if (editor && range && editor.contains(range.commonAncestorContainer)) {
      editor.focus();
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      document.execCommand("insertText", false, token); // the editor picks this up like normal typing
      return;
    }

    // No cursor yet: add at the end, with a space before it unless the message is empty or ends with one.
    setField(
      bodyKey,
      `${current}${/(^|\s)$/.test(current) ? "" : " "}${token}`,
    );
  };

  const handleSubmit = () => {
    if (!validate()) {
      toast.error(t("notificationTemplates.validationFailed"));
      return;
    }
    mutation.mutate(buildPayload());
  };

  const buildPayload = () => ({
    name: formData.name,
    code: formData.code,
    provider_template_id: formData.provider_template_id,
    channel: formData.channel,
    module_type: formData.module_type,
    action_type: formData.action_type,
    subject_en: formData.subject_en,
    body_en: formData.body_en,
    subject_ar: formData.subject_ar,
    body_ar: formData.body_ar,
    variable_defaults: JSON.stringify(usedDefaults),
    is_active: formData.is_active,
  });

  const mutation = useMutation({
    mutationFn: (payload: any) =>
      isEdit
        ? notificationTemplateApi.update(id!, payload)
        : notificationTemplateApi.create(payload),

    onSuccess: () => {
      toast.success(
        isEdit
          ? t("notificationTemplates.updateSuccess")
          : t("notificationTemplates.createSuccess"),
      );

      queryClient.invalidateQueries({
        queryKey: ["notification-templates"],
      });
      if (id) {
        queryClient.invalidateQueries({
          queryKey: ["notification-template", id],
        });
      }

      navigate(-1);
    },
    onError: (error) => {
      toast.error(
        getErrorMessage(
          error,
          isEdit
            ? t("notificationTemplates.updateFailed")
            : t("notificationTemplates.createFailed"),
        ),
      );
    },
  });

  const setField = (key: string, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const formatVariable = (variable: string) => {
    if (variable.includes("{") || variable.includes("}")) return variable;
    return variableSyntax.includes("variable")
      ? variableSyntax.replace("variable", variable)
      : `{{${variable}}}`;
  };

  const copyVariable = async (variable: string) => {
    const token = formatVariable(variable);

    try {
      await navigator.clipboard.writeText(token);
      toast.success(t("notificationTemplates.form.variablesCopied"));
    } catch {
      toast.error(t("notificationTemplates.form.variablesCopyFailed"));
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-4 h-4" />
          </Button>

          <div>
            <h1 className="text-2xl font-bold">
              {isEdit
                ? t("notificationTemplates.editTitle")
                : t("notificationTemplates.createTitle")}
            </h1>

            <p className="text-sm text-muted-foreground">
              {t("notificationTemplates.subtitle")}
            </p>
          </div>
        </div>
      </div>

      <Card className="p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <Input
            label={t("notificationTemplates.form.name")}
            placeholder={t("notificationTemplates.form.placeholders.name")}
            value={formData.name}
            onChange={(e) => setField("name", e.target.value)}
            required
            error={errors.name}
          />

          <Input
            label={t("notificationTemplates.form.code")}
            placeholder={t("notificationTemplates.form.placeholders.code")}
            disabled={isEdit}
            value={formData.code}
            onChange={(e) => setField("code", e.target.value)}
            required
            error={errors.code}
          />

          <Input
            label={t("notificationTemplates.form.providerTemplateId")}
            placeholder={t(
              "notificationTemplates.form.placeholders.providerTemplateId",
            )}
            value={formData.provider_template_id}
            onChange={(e) => setField("provider_template_id", e.target.value)}
            error={errors.provider_template_id}
          />

          <Select
            label={t("notificationTemplates.form.channel")}
            value={formData.channel}
            onChange={(e) => setField("channel", e.target.value)}
            options={channelOptions}
            required
          />

          <Select
            label={t("notificationTemplates.form.module")}
            value={formData.module_type}
            onChange={(e) => setField("module_type", e.target.value)}
            options={moduleOptions}
            required
          />

          <Select
            label={t("notificationTemplates.form.action")}
            value={formData.action_type}
            onChange={(e) => setField("action_type", e.target.value)}
            options={actionOptions}
            required
          />

          <Select
            label={t("notificationTemplates.form.status")}
            value={formData.is_active?.toString()}
            onChange={(e) => setField("is_active", e.target.value === "true")}
            options={[
              {
                label: t("notificationTemplates.status.active"),
                value: "true",
              },
              {
                label: t("notificationTemplates.status.inactive"),
                value: "false",
              },
            ]}
            required
          />
        </div>
      </Card>

      <Card className="p-6 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">
              {t("notificationTemplates.form.templateSection")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("notificationTemplates.form.templateSectionDescription")}
            </p>
          </div>

          <div className="w-full sm:w-64">
            <Select
              label={t("notificationTemplates.form.language")}
              value={formData.language}
              onChange={(e) => setField("language", e.target.value)}
              options={languageOptions}
            />
          </div>
        </div>

        <div className="rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.25)] p-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold">
                {t("notificationTemplates.form.availableVariables")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("notificationTemplates.form.availableVariablesDescription")}
              </p>
            </div>
            <code className="mt-2 inline-flex w-fit rounded-md bg-[hsl(var(--background))] px-2 py-1 text-xs text-muted-foreground sm:mt-0">
              {variableSyntax}
            </code>
          </div>

          <div className="mt-4 space-y-4">
            {isVarsLoading ? (
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                {Array.from({ length: 8 }).map((_, index) => (
                  <div
                    key={index}
                    className="h-8 rounded-md bg-[hsl(var(--muted))] animate-pulse"
                  />
                ))}
              </div>
            ) : actionVariables.length ? (
              <div className="flex flex-wrap gap-2">
                {actionVariables.map((variable) => {
                  const token = formatVariable(variable);

                  return (
                    <button
                      key={variable}
                      type="button"
                      onClick={() => copyVariable(variable)}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-2.5 py-1.5 text-xs font-mono text-[hsl(var(--foreground))] transition-colors hover:border-primary hover:text-primary"
                      title={t("notificationTemplates.form.copyVariable")}
                    >
                      <span className="truncate">{token}</span>
                      <Copy className="h-3 w-3 flex-shrink-0" />
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("notificationTemplates.form.noAvailableVariables")}
              </p>
            )}
          </div>
        </div>

        {formData.channel === "email" ? (
          <Input
            dir={formData.language === "ar" ? "rtl" : undefined}
            label={t("notificationTemplates.form.subject")}
            placeholder={subjectPlaceholder}
            value={
              formData.language === "ar"
                ? formData.subject_ar
                : formData.subject_en
            }
            onChange={(e) =>
              setField(
                formData.language === "ar" ? "subject_ar" : "subject_en",
                e.target.value,
              )
            }
          />
        ) : null}

        <div
          ref={bodyBoxRef}
          onFocus={() => {
            cursorPlaced.current = true;
          }}
          dir={formData.language === "ar" ? "rtl" : undefined}
        >
          {formData.channel === "email" ? (
            <div className="mb-3">
              <label className="text-sm font-medium">
                {t("notificationTemplates.form.body")}
                <span className="text-[hsl(var(--destructive))] ml-1">*</span>
              </label>
              <RichTextEditor
                placeholder={bodyPlaceholder}
                value={
                  formData.language === "ar"
                    ? formData.body_ar
                    : formData.body_en
                }
                onChange={(value: string) =>
                  setField(
                    formData.language === "ar" ? "body_ar" : "body_en",
                    value,
                  )
                }
                className="flex-1 min-h-72"
              />
              {errors.body_en && (
                <p className="mt-2 text-sm text-[hsl(var(--destructive))]">
                  {errors.body_en}
                </p>
              )}
            </div>
          ) : (
            <div>
              <Textarea
                dir={formData.language === "ar" ? "rtl" : undefined}
                label={t("notificationTemplates.form.body")}
                placeholder={bodyPlaceholder}
                value={
                  formData.language === "ar"
                    ? formData.body_ar
                    : formData.body_en
                }
                onChange={(e) =>
                  setField(
                    formData.language === "ar" ? "body_ar" : "body_en",
                    e.target.value,
                  )
                }
                className="min-h-72"
                required
                error={
                  errors[formData.language === "ar" ? "body_ar" : "body_en"]
                }
              />
              {SMS_MAX_LENGTH > 0 && (
                <div className="flex justify-end mt-1">
                  <span
                    className={`text-xs font-mono ${
                      smsCharCount > SMS_MAX_LENGTH
                        ? "text-red-500 font-semibold"
                        : smsCharCount > SMS_MAX_LENGTH * 0.9
                          ? "text-amber-500"
                          : "text-muted-foreground"
                    }`}
                  >
                    {smsCharCount}/{SMS_MAX_LENGTH}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-4 space-y-2">
          <p className="text-sm font-medium">
            {t(
              "notificationTemplates.form.defaultValues",
              "Variables in this message",
            )}
          </p>
          <p className="text-xs text-muted-foreground">
            {t(
              "notificationTemplates.form.defaultValuesHint",
              "New variables are found automatically. Map each one to a system value or give it a fixed value. A value sent by the system always wins.",
            )}
          </p>
          {/* Variables the system already fills are in "Available variables"; list only the rest here. */}
          {messageVariables
            .filter((name) => !systemVariableNames.has(name.toLowerCase()))
            .map((name) => {
              const value = defaultOf(name);
              // "{{incident_number}}" means: take the value of that system variable.
              const mappedTo =
                /^\{\{\s*\.?(\w+)\s*\}\}$/.exec(value)?.[1] ?? "";
              const status = mappedTo
                ? t(
                    "notificationTemplates.form.statusMapped",
                    "Mapped to {{name}}",
                    {
                      name: formatVariable(mappedTo),
                    },
                  )
                : value
                  ? t("notificationTemplates.form.statusFixed", "Fixed value")
                  : t(
                      "notificationTemplates.form.statusMissing",
                      "No value yet: map it to a system value or enter a fixed value",
                    );
              const hasValue = !!value;
              return (
                <div key={name} className="rounded-md border p-2 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <code>{formatVariable(name)}</code>
                    <span
                      className={`text-xs ${hasValue ? "text-muted-foreground" : "text-amber-600"}`}
                    >
                      {status}
                    </span>
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    <Select
                      label={t(
                        "notificationTemplates.form.mapToSystem",
                        "Map to system value",
                      )}
                      value={mappedTo}
                      onChange={(e) =>
                        setDefault(
                          name,
                          e.target.value ? `{{${e.target.value}}}` : "",
                        )
                      }
                      options={[
                        {
                          label: t(
                            "notificationTemplates.form.fixedValueOption",
                            "None (use a fixed value)",
                          ),
                          value: "",
                        },
                        // keep the current mapping selectable even if the action type changed
                        ...uniqueVariables([
                          ...actionVariables,
                          ...(mappedTo ? [mappedTo] : []),
                        ]).map((v) => ({
                          label: formatVariable(v),
                          value: v,
                        })),
                      ]}
                    />
                    <Input
                      label={t(
                        "notificationTemplates.form.fixedValue",
                        "Fixed value",
                      )}
                      value={mappedTo ? "" : value}
                      disabled={!!mappedTo}
                      onChange={(e) => setDefault(name, e.target.value)}
                    />
                  </div>
                </div>
              );
            })}

          <div className="flex items-end gap-2 pt-2">
            <Input
              label={t(
                "notificationTemplates.form.newVariableName",
                "New variable name",
              )}
              // placeholder="validity_minutes"
              value={newVar.name}
              onChange={(e) =>
                setNewVar((prev) => ({ ...prev, name: e.target.value }))
              }
            />
            <Input
              label={t(
                "notificationTemplates.form.newVariableValue",
                "Default value (optional)",
              )}
              // placeholder="1"
              value={newVar.value}
              onChange={(e) =>
                setNewVar((prev) => ({ ...prev, value: e.target.value }))
              }
            />
            <Button
              type="button"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={addVariable}
            >
              {t("notificationTemplates.form.addVariable", "Add")}
            </Button>
          </div>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button
          leftIcon={<Save className="w-4 h-4" />}
          isLoading={mutation.isPending}
          onClick={handleSubmit}
        >
          {isEdit
            ? t("notificationTemplates.form.saveAction")
            : t("notificationTemplates.form.createAction")}
        </Button>
      </div>
    </div>
  );
}
