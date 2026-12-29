import React, { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Email, EmailFilter, EmailAttachment } from "../../types";
import { emailApi, smsApi } from "../../api/admin";
import { useTranslation } from "react-i18next";
import {
  Mail,
  Send,
  Inbox,
  Trash,
  Plus,
  Search,
  Star,
  Reply,
  Forward,
  Paperclip,
  X,
  Loader2,
  AlertCircle,
  Download,
  FileText,
  Save,
} from "lucide-react";
import { RichTextEditor } from "../../components/RichTextEditor";
import { useAuthStore } from "@/stores/authStore";
import { Button } from "@/ui/button";
import { Select } from "@/components/form";
import { EmailChipInput } from "@/components/ui/EmailChipInput";
import { ConfirmationModal } from "../../components/common/ConfirmationModal";
import DOMPurify from "dompurify";
import { useDebounce } from "@/hooks/useDebounce";
import { SEARCH_DEBOUNCE_MS, searchTermFor } from "@/constants/search";
import { useCalendarDate } from "@/hooks/useCalendarDate";

type Folder = "inbox" | "sent" | "drafts" | "trash";

export const EmailPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const { showDate } = useCalendarDate();
  const queryClient = useQueryClient();
  const [currentFolder, setCurrentFolder] = useState<Folder>("inbox");
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [isNewEmail, setIsNewEmail] = useState(true);
  const [page] = useState(1);
  const { user } = useAuthStore();

  // Compose State
  const [composeTo, setComposeTo] = useState<string[]>([]);
  const [composeCc, setComposeCc] = useState<string[]>([]);
  const [composeBcc, setComposeBcc] = useState<string[]>([]);
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);
  // Track if we're editing an existing draft
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [isCloningAttachments, setIsCloningAttachments] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    isOpen: boolean;
    id: string | null;
    isPermanent: boolean;
  }>({
    isOpen: false,
    id: null,
    isPermanent: false,
  });

  // Fetch Emails
  const debouncedSearchTerm = useDebounce(searchTerm, SEARCH_DEBOUNCE_MS);
  const searchFilter = searchTermFor(debouncedSearchTerm);

  const { data: emailData, isLoading } = useQuery({
    // Language in the key so the list refetches in the new language
    queryKey: ["emails", currentFolder, page, searchFilter, i18n.language],
    queryFn: () => {
      const filter: EmailFilter = {
        page,
        limit: 50,
        search: searchFilter,
        channel: "email",
        // For drafts, the same /notifications endpoint is used with category='draft'
        category: currentFolder === "drafts" ? "draft" : currentFolder,
      };

      if (currentFolder === "inbox") {
        filter.received_by = user?.id || "";
      }

      return emailApi.list(filter);
    },
  });

  const { data: emailCount } = useQuery({
    queryKey: ["emails", "count"],
    queryFn: () => smsApi.getCount("email", user!.id),
    enabled: user?.id !== undefined,
    select: (response) => response.data.counts,
  });

  const { mutate: getEmailById } = useMutation({
    mutationFn: (id: string) => emailApi.getById(id),
    onSuccess: (response) => {
      setSelectedEmail(response.data || null);
    },
    onError: (error) => {
      console.error(error);
    },
  });

  // The open email is loaded via a mutation, so reload it on language change
  useEffect(() => {
    if (selectedEmail?.id) getEmailById(selectedEmail.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i18n.language]);

  const { mutate: getAttachment } = useMutation({
    mutationFn: (id: string) => emailApi.attachmentById(id),

    onSuccess: (blob: any, id) => {
      const fileName =
        selectedEmail?.attachments?.find((att) => att.id === id)?.filename ||
        "attachment";

      const url = window.URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();

      window.URL.revokeObjectURL(url);
    },

    onError: (error) => {
      console.error("Attachment download failed:", error);
    },
  });

  const emails = emailData?.data || [];

  // Helpers
  const getSender = (email: Email) => {
    if (email.direction === "outbound") return t("communications.me", "Me");
    // Use sent_by_user from API response (inbound emails)
    if (email.sent_by_user) {
      const { first_name, last_name, email: userEmail } = email.sent_by_user;
      const fullName = [first_name, last_name].filter(Boolean).join(" ");
      return fullName || userEmail || t("common.unknown", "Unknown");
    }
    return email.sender || t("common.unknown", "Unknown");
  };

  const getRecipients = (email: Email, type: "to" | "cc" | "bcc") => {
    return (
      email.recipients
        ?.filter((r) => r.type === type)
        .map((r) => r.email)
        .join(", ") || ""
    );
  };

  // Reset compose form
  const resetCompose = () => {
    setComposeTo([]);
    setComposeCc([]);
    setComposeBcc([]);
    setComposeSubject("");
    setComposeBody("");
    setAttachments([]);
    setEditingDraftId(null);
  };

  const closeCompose = () => {
    setIsComposeOpen(false);
    resetCompose();
  };

  // Send Email Mutation
  const sendEmailMutation = useMutation({
    mutationFn: (data: {
      to: string;
      cc?: string;
      bcc?: string;
      subject: string;
      body: string;
      attachments?: File[];
    }) => emailApi.send(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["emails"] });
      closeCompose();
    },
    onError: (error) => {
      console.error("Failed to send email:", error);
    },
  });

  // Save Draft Mutation (new draft)
  const saveDraftMutation = useMutation({
    mutationFn: (data: {
      to?: string;
      cc?: string;
      bcc?: string;
      subject?: string;
      body?: string;
      attachments?: File[];
    }) => emailApi.saveDraft(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["emails"] });
      closeCompose();
    },
    onError: (error) => {
      console.error("Failed to save draft:", error);
    },
  });

  // Update Draft Mutation (existing draft)
  const updateDraftMutation = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: {
        to?: string;
        cc?: string;
        bcc?: string;
        subject?: string;
        body?: string;
        attachments?: File[];
      };
    }) => emailApi.updateDraft(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["emails"] });
      closeCompose();
    },
    onError: (error) => {
      console.error("Failed to update draft:", error);
    },
  });

  // Send Draft Mutation (send an existing draft)
  const sendDraftMutation = useMutation({
    mutationFn: (id: string) => emailApi.sendDraft(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["emails"] });
      closeCompose();
    },
    onError: (error) => {
      console.error("Failed to send draft:", error);
    },
  });

  const handleSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    sendEmailMutation.mutate({
      to: composeTo.join(","),
      cc: composeCc.length > 0 ? composeCc.join(",") : undefined,
      bcc: composeBcc.length > 0 ? composeBcc.join(",") : undefined,
      subject: composeSubject,
      body: composeBody,
      attachments: attachments,
    });
  };

  const handleSaveDraft = () => {
    const draftData = {
      to: composeTo.length > 0 ? composeTo.join(",") : undefined,
      cc: composeCc.length > 0 ? composeCc.join(",") : undefined,
      bcc: composeBcc.length > 0 ? composeBcc.join(",") : undefined,
      subject: composeSubject || undefined,
      body: composeBody || undefined,
      attachments: attachments.length > 0 ? attachments : undefined,
    };

    if (editingDraftId) {
      updateDraftMutation.mutate({ id: editingDraftId, data: draftData });
    } else {
      saveDraftMutation.mutate(draftData);
    }
  };

  const fetchAttachmentsAsFiles = async (
    emailAttachments: EmailAttachment[],
  ): Promise<File[]> => {
    try {
      const filePromises = emailAttachments.map(async (attachment) => {
        const blob = await emailApi.attachmentById(attachment.id!);
        return new File([blob as unknown as Blob], attachment.filename, {
          type: (blob as any).type || "application/octet-stream",
        });
      });
      return await Promise.all(filePromises);
    } catch (error) {
      console.error("Failed to fetch attachments as files:", error);
      return [];
    }
  };

  const splitEmails = (str: string): string[] =>
    str
      ? str
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

  // Open a draft for editing in the compose window
  const openDraftForEditing = async (email: Email) => {
    resetCompose();
    setEditingDraftId(email.id);
    setComposeTo(splitEmails(getRecipients(email, "to")));
    setComposeCc(splitEmails(getRecipients(email, "cc")));
    setComposeBcc(splitEmails(getRecipients(email, "bcc")));
    setComposeSubject(email.subject || "");
    setComposeBody(email.body || "");

    if (email.attachments && email.attachments.length > 0) {
      setIsCloningAttachments(true);
      const files = await fetchAttachmentsAsFiles(email.attachments);
      setAttachments(files);
      setIsCloningAttachments(false);
    }

    setIsComposeOpen(true);
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const stripHtml = (html: string) => {
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || "";
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    console.log("[Attachment] onChange fired", e.target.files);
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files);
      console.log(
        "[Attachment] Adding files:",
        newFiles.map((f) => f.name),
      );
      setAttachments((prev) => {
        const updated = [...prev, ...newFiles];
        console.log(
          "[Attachment] Updated attachments state:",
          updated.map((f) => f.name),
        );
        return updated;
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
    } else {
      console.log("[Attachment] No files selected or empty FileList");
    }
  };

  const starMutation = useMutation({
    mutationFn: ({ id, is_starred }: { id: string; is_starred: boolean }) =>
      emailApi.star(id, is_starred),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["emails"] });
    },
  });

  const toggleStar = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const email = emails.find((em: Email) => em.id === id);
    if (email) {
      starMutation.mutate({ id, is_starred: !email.is_starred });
    }
  };

  const handlePreviewAttachment = (file: File) => {
    const url = URL.createObjectURL(file);
    window.open(url, "_blank");
    // Note: In a production app, we might want to track these URLs and revoke them later.
  };

  const deleteMutation = useMutation({
    mutationFn: (id: string) => emailApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["emails"] });
      setSelectedEmail(null);
    },
  });

  const hardDeleteMutation = useMutation({
    mutationFn: (id: string) => emailApi.hardDelete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["emails"] });
      setSelectedEmail(null);
    },
  });

  const deleteEmail = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const email = emails.find((em: Email) => em.id === id);
    setDeleteConfirmation({
      isOpen: true,
      id,
      isPermanent: email?.category === "trash",
    });
  };

  const handleConfirmDelete = () => {
    if (deleteConfirmation.id) {
      if (deleteConfirmation.isPermanent) {
        hardDeleteMutation.mutate(deleteConfirmation.id);
      } else {
        deleteMutation.mutate(deleteConfirmation.id);
      }
    }
    setDeleteConfirmation({ isOpen: false, id: null, isPermanent: false });
  };

  const handleReply = async () => {
    if (!selectedEmail) return;
    // For outbound emails reply to original recipients; for inbound use the actual sender email
    const replyTo =
      selectedEmail.direction === "outbound"
        ? getRecipients(selectedEmail, "to")
        : selectedEmail.sent_by_user?.email || selectedEmail.sender || "";
    const sender = getSender(selectedEmail);
    resetCompose();
    setEditingDraftId(null);
    setComposeTo(splitEmails(replyTo));
    setComposeSubject(
      selectedEmail.subject.startsWith("Re: ")
        ? selectedEmail.subject
        : `Re: ${selectedEmail.subject}`,
    );
    setComposeBody(
      `<br/><br/>---<br/>On ${new Date(selectedEmail.created_at).toLocaleString()}, ${sender} wrote:<br/><blockquote style="border-left: 2px solid #ccc; padding-left: 10px; margin-left: 0;">${selectedEmail.body_html || selectedEmail.body}</blockquote>`,
    );

    if (selectedEmail.attachments && selectedEmail.attachments.length > 0) {
      setIsCloningAttachments(true);
      const files = await fetchAttachmentsAsFiles(selectedEmail.attachments);
      setAttachments(files);
      setIsCloningAttachments(false);
    }

    setIsComposeOpen(true);
    setIsNewEmail(false);
  };

  const handleForward = async () => {
    if (!selectedEmail) return;
    resetCompose();
    setEditingDraftId(null);
    // composeTo stays [] — user picks forward recipient
    setComposeSubject(
      selectedEmail.subject.startsWith("Fwd: ")
        ? selectedEmail.subject
        : `Fwd: ${selectedEmail.subject}`,
    );
    setComposeBody(
      `<br/><br/>---<br/>Forwarded message from ${getSender(selectedEmail)}:<br/><blockquote style="border-left: 2px solid #ccc; padding-left: 10px; margin-left: 0;">${selectedEmail.body_html || selectedEmail.body}</blockquote>`,
    );

    if (selectedEmail.attachments && selectedEmail.attachments.length > 0) {
      setIsCloningAttachments(true);
      const files = await fetchAttachmentsAsFiles(selectedEmail.attachments);
      setAttachments(files);
      setIsCloningAttachments(false);
    }

    setIsComposeOpen(true);
    setIsNewEmail(false);
  };

  const isSavingDraft =
    saveDraftMutation.isPending || updateDraftMutation.isPending;
  const isSendingDraft = sendDraftMutation.isPending;
  const isSending = sendEmailMutation.isPending || isSendingDraft;

  const folderConfig: {
    key: Folder;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }[] = [
    {
      key: "inbox",
      label: t("sms.inbox"),
      icon: <Inbox className="w-4 h-4" />,
      count: emailCount?.inbox,
    },
    {
      key: "sent",
      label: t("sms.sent"),
      icon: <Send className="w-4 h-4" />,
      count: emailCount?.sent,
    },
    {
      key: "drafts",
      label: t("email.drafts"),
      icon: <FileText className="w-4 h-4" />,
      count: emailCount?.drafts,
    },
    {
      key: "trash",
      label: t("sms.trash"),
      icon: <Trash className="w-4 h-4" />,
      count: emailCount?.trash,
    },
  ];

  const getFolderLabel = (folder?: string) => {
    switch (folder) {
      case "inbox":
        return t("email.inbox");
      case "sent":
        return t("email.sent");
      case "draft":
        return t("email.drafts");
      case "trash":
        return t("email.trash");
      default:
        return folder || "";
    }
  };

  return (
    <div className="h-[calc(100vh-100px)] flex bg-card rounded-xl border border-border overflow-hidden shadow-sm">
      {/* Sidebar */}
      <div className="w-64 bg-card border-r border-border flex flex-col hidden md:flex">
        <div className="p-4">
          <Button
            size="xl"
            onClick={() => {
              resetCompose();
              setIsComposeOpen(true);
              setIsNewEmail(true);
            }}
            className="w-full"
            icon={<Plus className="w-5 h-5" />}
          >
            <span>{t("email.compose")}</span>
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto py-2">
          <div className="px-3 space-y-1">
            {folderConfig.map(({ key, label, icon, count }) => (
              <button
                key={key}
                onClick={() => {
                  setCurrentFolder(key);
                  setSelectedEmail(null);
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentFolder === key ? "bg-primary/5 text-primary" : "text-slate-600 hover:bg-slate-100"}`}
              >
                <div className="flex items-center gap-3">
                  {icon}
                  <span>{label}</span>
                </div>
                {count ? (
                  <span className="ml-auto text-xs text-primary bg-gray-100 px-2 py-0.5 rounded">
                    {count}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Email List */}
      <div
        className={`${selectedEmail ? "hidden lg:flex" : "flex"} flex-col w-full lg:w-96 border-r border-border bg-card`}
      >
        <div className="p-4 border-b border-border">
          <div className="md:hidden mb-4 flex gap-2">
            <button
              onClick={() => {
                resetCompose();
                setIsComposeOpen(true);
              }}
              className="flex-1 bg-primary text-white py-2 rounded-lg text-sm font-medium"
            >
              {t("email.compose")}
            </button>
            <Select
              value={currentFolder}
              onChange={(v) => {
                setCurrentFolder(v as Folder);
                setSelectedEmail(null);
              }}
              size="default"
              className="w-32 shrink-0"
              options={[
                { value: "inbox", label: t("email.inbox") },
                { value: "sent", label: t("email.sent") },
                { value: "drafts", label: t("email.drafts") },
                { value: "trash", label: t("email.trash") },
              ]}
            />
          </div>

          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder={t("email.searchMail")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto bg-background">
          {isLoading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : emails.length === 0 ? (
            <div className="p-8 text-center text-slate-500">
              <p>{t("email.noEmailsFound")}</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 ">
              {emails.map((email: Email) => (
                <div
                  key={email.id}
                  onClick={() => {
                    if (currentFolder === "drafts") {
                      openDraftForEditing(email);
                    } else {
                      getEmailById(email.id);
                    }
                  }}
                  className={`p-4 cursor-pointer m-2 border border-border rounded-lg hover:bg-slate-50  transition-colors bg-card ${selectedEmail?.id === email.id ? "bg-white  hover:bg-violet-50" : ""} ${!email.is_read ? "bg-slate-50" : ""}`}
                >
                  <div className="flex items-start justify-between mb-1">
                    <h3
                      className={`text-sm truncate pr-2 ${!email.is_read ? "font-bold text-slate-900" : "font-medium text-slate-700"}`}
                    >
                      {currentFolder === "drafts"
                        ? getRecipients(email, "to") ||
                          t("communications.noRecipient", "No recipient")
                        : getSender(email)}
                    </h3>
                    <div className="flex items-center gap-2">
                      {email.status === "failed" && (
                        <span className="flex items-center gap-1 text-xs text-red-600 bg-red-50 px-2 py-0.5 rounded-full font-medium">
                          <AlertCircle className="w-3 h-3" />
                          {t("common.failed")}
                        </span>
                      )}
                      {(email.is_draft || currentFolder === "drafts") && (
                        <span className="flex items-center gap-1 text-xs text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full font-medium">
                          <FileText className="w-3 h-3" />
                          {t("goals.metricImport.statusDraft")}
                        </span>
                      )}
                      <span
                        className={`text-xs whitespace-pre ${!email.is_read ? "text-primary font-medium" : "text-slate-400"}`}
                      >
                        {showDate(
                          new Date(email.created_at).toLocaleDateString(
                            undefined,
                            { calendar: "gregory" },
                          ),
                          email.created_at,
                        )}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start justify-between mb-2">
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm mb-1 truncate ${!email.is_read ? "text-slate-900 font-medium" : "text-slate-600"}`}
                      >
                        {email.subject ||
                          t("communications.noSubject", "(No subject)")}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {stripHtml(email.body)}
                      </p>
                    </div>

                    {currentFolder === "drafts" && (
                      <button
                        onClick={(e) => deleteEmail(e, email.id)}
                        className="ml-2 p-1 hover:bg-red-50 rounded-full text-slate-300 hover:text-red-500 transition-colors"
                        title={t("email.deleteDraft")}
                      >
                        <Trash className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="bg-primary text-white px-2 py-0.5 rounded-md mt-2 text-xs uppercase font-medium">
                      {email.status === "sent"
                        ? t("common.sent")
                        : email.status === "failed"
                          ? t("common.failed")
                          : email.status}
                    </span>
                    {currentFolder !== "drafts" && (
                      <div className="ml-2 flex flex-col gap-2">
                        <button
                          onClick={(e) => toggleStar(e, email.id)}
                          className={`hover:bg-slate-200 p-1 rounded-full transition-colors ${email.is_starred ? "text-yellow-400" : "text-slate-300"}`}
                        >
                          <Star className="w-4 h-4 fill-current" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Email Detail / Reading Pane */}
      <div
        className={`${!selectedEmail ? "hidden lg:flex" : "flex"} flex-1 flex-col bg-card overflow-hidden`}
      >
        {selectedEmail ? (
          <>
            {/* Header */}
            <div className="p-6 border-b border-border flex items-start justify-between bg-background">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-4 mb-4">
                  <button
                    onClick={() => setSelectedEmail(null)}
                    className="lg:hidden p-2 -ml-2 hover:bg-slate-100 rounded-lg"
                  >
                    <X className="w-5 h-5 text-slate-500" />
                  </button>
                  <h2 className="text-xl font-bold  truncate">
                    {selectedEmail.subject}
                  </h2>
                  <div className="flex items-center gap-1">
                    <span className="px-2 py-1 bg-slate-100 rounded text-xs font-medium text-slate-600 uppercase">
                      {getFolderLabel(selectedEmail.category)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
                      {getSender(selectedEmail).charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold ">
                          {getSender(selectedEmail)}
                        </span>
                      </div>
                      <div className="text-xs text-slate-400">
                        {t("email.to")} {getRecipients(selectedEmail, "to")}
                      </div>
                      {getRecipients(selectedEmail, "cc") && (
                        <div className="text-xs text-slate-400">
                          {t("email.cc")} {getRecipients(selectedEmail, "cc")}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-slate-400">
                    <span className="text-xs">
                      {showDate(
                        new Date(selectedEmail.created_at).toLocaleString(
                          undefined,
                          { calendar: "gregory" },
                        ),
                        selectedEmail.created_at,
                        true,
                      )}
                    </span>
                    <div className="flex items-center border-l border-border pl-2 ml-2 gap-1">
                      <button
                        onClick={handleReply}
                        className="p-2 hover:bg-slate-100 rounded-lg text-slate-500"
                        title={t("email.reply")}
                      >
                        <Reply className="w-4 h-4" />
                      </button>
                      <button
                        onClick={handleForward}
                        className="p-2 hover:bg-slate-100 rounded-lg text-slate-500"
                        title={t("email.forward")}
                      >
                        <Forward className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => deleteEmail(e, selectedEmail.id)}
                        className="p-2 hover:bg-slate-100 rounded-lg text-slate-500"
                        title={t("common.delete")}
                      >
                        <Trash className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6">
              <div
                className="prose max-w-none wrap-break-word border border-border p-4 rounded-lg"
                dangerouslySetInnerHTML={{
                  __html: DOMPurify.sanitize(
                    selectedEmail.body_html || selectedEmail.body || "",
                  ),
                }}
              />

              {selectedEmail.attachments &&
                selectedEmail.attachments.length > 0 && (
                  <div className="mt-8 pt-6 border-t border-border">
                    <h4 className="text-sm font-medium text-slate-900 mb-3 flex items-center gap-2">
                      <Paperclip className="w-4 h-4" />
                      {t("email.attachments")}{" "}
                      {selectedEmail.attachments.length})
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {selectedEmail.attachments.map((attachment) => (
                        <div
                          key={attachment.id}
                          className="p-3 bg-slate-50 border border-border rounded-lg flex items-center gap-3"
                        >
                          <div className="p-2 bg-white rounded-lg border border-slate-100">
                            <Paperclip className="w-4 h-4 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-slate-700 truncate">
                              {attachment.filename}
                            </p>
                            <p className="text-xs text-slate-500">
                              {attachment.size
                                ? formatBytes(attachment.size)
                                : ""}
                            </p>
                          </div>
                          {attachment.url && (
                            <Download
                              className="w-4 h-4 cursor-pointer"
                              onClick={() => getAttachment(attachment.id || "")}
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
              <Mail className="w-8 h-8" />
            </div>
            <p className="text-lg font-medium text-slate-600">
              {t("email.selectAnEmailToRead")}
            </p>
          </div>
        )}
      </div>

      {/* Compose Modal */}
      {isComposeOpen && (
        <div className="fixed inset-0 bg-background/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Mail className="w-[18px] h-[18px] text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-[15px] leading-tight">
                    {editingDraftId
                      ? t("communications.editDraft", "Edit Draft")
                      : isNewEmail
                        ? t("communications.newMessage", "New Message")
                        : isCloningAttachments
                          ? t(
                              "communications.cloningAttachments",
                              "Cloning attachments...",
                            )
                          : composeSubject}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {editingDraftId
                      ? t(
                          "communications.updateAndSaveDraft",
                          "Update and save your draft",
                        )
                      : t(
                          "email.composeAndSendEmail",
                          "Compose and send an email",
                        )}
                  </p>
                </div>
              </div>
              <button
                onClick={closeCompose}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={handleSendEmail}
              className="flex-1 flex flex-col overflow-hidden"
              noValidate
            >
              <div className="p-6 space-y-4 flex-1 overflow-y-auto">
                <div>
                  <label className="block text-sm font-medium  mb-1">
                    {t("goals.analytics.filters.to", "To")}
                  </label>
                  <EmailChipInput
                    value={composeTo}
                    onChange={setComposeTo}
                    placeholder={t(
                      "email.recipientExampleComPressEnterOrComma",
                    )}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium  mb-1">
                    {t("email.ccOptional")}
                  </label>
                  <EmailChipInput
                    value={composeCc}
                    onChange={setComposeCc}
                    placeholder={t("email.ccExampleCom")}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium  mb-1">
                    {t("email.bccOptional")}
                  </label>
                  <EmailChipInput
                    value={composeBcc}
                    onChange={setComposeBcc}
                    placeholder={t("email.bccExampleCom")}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium  mb-1">
                    {t("email.subject")}
                  </label>
                  <input
                    type="text"
                    value={composeSubject}
                    onChange={(e) => setComposeSubject(e.target.value)}
                    className="w-full px-3 py-2 border bg-background border-b border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                    placeholder={t("email.subject")}
                  />
                </div>
                <div className="flex-1 flex flex-col">
                  <label className="block text-sm font-medium  mb-1">
                    {t("email.message")}
                  </label>
                  <RichTextEditor
                    value={composeBody}
                    onChange={setComposeBody}
                    placeholder={t("email.writeYourMessageHere")}
                    className="flex-1 min-h-[250px]"
                  />
                </div>
                <div>
                  {/* Hidden native file input — triggered programmatically */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      console.log(
                        "[Attachment] Attach button clicked, fileInputRef:",
                        fileInputRef.current,
                      );
                      fileInputRef.current?.click();
                    }}
                    className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-full border border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100 transition-colors"
                  >
                    <Paperclip className="w-4 h-4" />
                    {t("email.attachFiles")}
                  </button>
                  {attachments.length > 0 && (
                    <div className="mt-2 space-y-2">
                      {attachments.map((file, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-2 bg-primary/10 border border-primary rounded-lg text-sm"
                        >
                          <div className="flex items-center gap-2 truncate">
                            <Paperclip className="w-4 h-4 text-slate-400 shrink-0" />
                            <span className="truncate">{file.name}</span>
                            <span className="text-xs text-slate-400 shrink-0">
                              ({formatBytes(file.size)})
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handlePreviewAttachment(file)}
                              className="text-slate-400 hover:text-primary p-1"
                              title={t("reports.preview")}
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAttachments(
                                  attachments.filter((_, i) => i !== index),
                                );
                                if (fileInputRef.current)
                                  fileInputRef.current.value = "";
                              }}
                              className="text-slate-400 hover:text-red-500 p-1"
                              title={t("common.remove")}
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="px-6 py-4 border-t border-border  flex justify-between gap-3">
                {/* Save as Draft button */}
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={isSavingDraft}
                  className="px-4 py-2 text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg font-medium transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {isSavingDraft ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {editingDraftId
                    ? t("email.updateDraft", "Update Draft")
                    : t("email.saveAsDraft", "Save as Draft")}
                </button>

                <div className="flex gap-3">
                  <Button size="xl" variant={"ghost"} onClick={closeCompose}>
                    {t("common.cancel")}
                  </Button>
                  <button
                    type="submit"
                    disabled={
                      isSending || (composeTo.length === 0 && !editingDraftId)
                    }
                    className="px-6 py-2 bg-linear-to-r from-primary to-accent hover:shadow-md hover:shadow-primary/20 text-white rounded-lg font-medium transition-colors flex items-center gap-2 disabled:opacity-50"
                  >
                    {isSending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    {t("email.sendMessage")}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={deleteConfirmation.isOpen}
        onClose={() =>
          setDeleteConfirmation({ isOpen: false, id: null, isPermanent: false })
        }
        onConfirm={handleConfirmDelete}
        title={
          deleteConfirmation.isPermanent
            ? t("communications.permanentDeletion", "Permanent Deletion")
            : t("communications.deleteNotification", "Delete Notification")
        }
        message={
          deleteConfirmation.isPermanent
            ? t(
                "email.confirmPermanentDelete",
                "Are you sure you want to delete this email permanently? This action cannot be undone.",
              )
            : t(
                "email.confirmDelete",
                "Are you sure you want to delete this email? It will be moved to the trash.",
              )
        }
        confirmText={
          deleteConfirmation.isPermanent
            ? t("communications.deletePermanently", "Delete Permanently")
            : t("common.delete", "Delete")
        }
        isLoading={deleteMutation.isPending || hardDeleteMutation.isPending}
      />
    </div>
  );
};
