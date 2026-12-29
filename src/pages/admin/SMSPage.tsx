import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  MessageSquare,
  Send,
  Inbox,
  Trash,
  Plus,
  Search,
  X,
  Phone,
  Loader2,
} from "lucide-react";
import { smsApi } from "../../api/admin";
import type { SMS, SMSFilter } from "../../types";
import { Button } from "@/ui/button";
import { Select } from "@/components/form";
import { useAuthStore } from "@/stores/authStore";
import { ConfirmationModal } from "../../components/common/ConfirmationModal";
import CallablePhone from "../../components/common/CallablePhone";
import { useDebounce } from "@/hooks/useDebounce";
import { SEARCH_DEBOUNCE_MS, searchTermFor } from "@/constants/search";
import { useCalendarDate } from "@/hooks/useCalendarDate";

const linkifyText = (text: string) => {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  return text.split(urlRegex).map((part, i) => {
    if (part.match(urlRegex)) {
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline"
        >
          {part}
        </a>
      );
    }
    return part;
  });
};

export const SMSPage: React.FC = () => {
  const { t } = useTranslation();
  const { showDate } = useCalendarDate();
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [currentFolder, setCurrentFolder] = useState<
    "inbox" | "sent" | "trash"
  >("inbox");
  const [selectedSMS, setSelectedSMS] = useState<SMS | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    isOpen: boolean;
    id: string | null;
    isPermanent: boolean;
  }>({
    isOpen: false,
    id: null,
    isPermanent: false,
  });

  // Compose State
  const [countryCode, setCountryCode] = useState("+91");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [errors, setErrors] = useState<{ to?: string; body?: string }>({});

  // Full number sent to API
  const composeTo = countryCode + phoneNumber.replace(/^0+/, "");

  const debouncedSearchTerm = useDebounce(searchTerm, SEARCH_DEBOUNCE_MS);
  const searchFilter = searchTermFor(debouncedSearchTerm);

  // Fetch SMS
  const { data: smsData, isLoading } = useQuery({
    queryKey: ["sms", currentFolder, searchFilter],
    queryFn: () => {
      const filter: SMSFilter = {
        page: 1,
        limit: 50,
        search: searchFilter,
        channel: "sms",
      };

      if (currentFolder === "inbox") {
        filter.direction = "inbound";
        filter.received_by = user?.id;
        filter.category = "inbox"; // exclude trashed messages
      } else if (currentFolder === "sent") {
        filter.direction = "outbound";
        filter.category = "sent"; // exclude trashed messages
      } else {
        filter.category = currentFolder;
      }
      return smsApi.list(filter);
    },
  });

  const smsList = smsData?.data || [];

  // Send SMS Mutation
  const sendSMSMutation = useMutation({
    mutationFn: (data: { to: string; body: string }) => smsApi.send(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sms"] });
      setIsComposeOpen(false);
      setCountryCode("+91");
      setPhoneNumber("");
      setComposeBody("");
    },
  });

  const handleSendSMS = (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: { to?: string; body?: string } = {};
    if (!phoneNumber.trim()) {
      newErrors.to = "Phone number is required";
    } else if (!/^\d{4,15}$/.test(phoneNumber.replace(/[\s\-()]/g, ""))) {
      newErrors.to =
        "Enter a valid phone number (digits only, no country code)";
    }
    if (!composeBody.trim()) {
      newErrors.body = "Message cannot be empty";
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    sendSMSMutation.mutate({ to: composeTo, body: composeBody });
  };

  // Delete SMS Mutation (move to trash)
  const deleteMutation = useMutation({
    mutationFn: (id: string) => smsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sms"] });
      setSelectedSMS(null);
    },
  });

  // Permanent Delete SMS Mutation
  const hardDeleteMutation = useMutation({
    mutationFn: (id: string) => smsApi.hardDelete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sms"] });
      setSelectedSMS(null);
    },
  });

  const { data: smsCount } = useQuery({
    queryKey: ["sms", "count"],
    queryFn: () => smsApi.getCount("sms", user!.id),
    enabled: user?.id !== undefined,
    select: (response) => response.data.counts,
  });

  const deleteSMS = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const sms = smsList.find((s) => s.id === id);
    setDeleteConfirmation({
      isOpen: true,
      id,
      isPermanent: currentFolder === "trash" || sms?.category === "trash",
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

  const getDisplayName = (sms: SMS) => {
    if (sms.direction === "outbound") {
      // Sent: show recipient name
      const u = sms.received_by_user;
      if (u) return `${u.first_name} ${u.last_name}`.trim();
      return sms.recipients.find((r) => r.type === "to")?.email || "Unknown";
    }
    // Inbox: show sender phone
    return (
      sms.sent_by_user?.phone ||
      sms.recipients.find((r) => r.type === "to")?.email ||
      "Unknown"
    );
  };

  return (
    <div className="h-[calc(100vh-100px)] flex bg-card rounded-xl border border-border overflow-hidden shadow-sm">
      {/* Sidebar */}
      <div className="w-64 bg-card border-r border-border flex flex-col hidden md:flex">
        <div className="p-4">
          <Button
            size="xl"
            onClick={() => setIsComposeOpen(true)}
            className="w-full"
          >
            <Plus className="w-5 h-5" />
            <span>{t("sms.newSms")}</span>
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto py-2">
          <div className="px-3 space-y-1">
            <button
              onClick={() => {
                setCurrentFolder("inbox");
                setSelectedSMS(null);
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentFolder === "inbox" ? "bg-primary/10 text-primary" : "text-slate-600 hover:bg-slate-100"}`}
            >
              <div className="flex items-center gap-3">
                <Inbox className="w-4 h-4" />
                <span>{t("sms.inbox")}</span>
              </div>
              {smsCount?.inbox ? (
                <span className="ml-auto text-xs text-primary bg-gray-100 px-2 py-0.5 rounded">
                  {smsCount?.inbox}
                </span>
              ) : null}
            </button>
            <button
              onClick={() => {
                setCurrentFolder("sent");
                setSelectedSMS(null);
              }}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentFolder === "sent" ? "bg-primary/10 text-primary" : "text-slate-600 hover:bg-slate-100"}`}
            >
              <div className="flex items-center gap-3">
                <Send className="w-4 h-4" />
                <span>{t("sms.sent")}</span>
              </div>
              {smsCount?.sent ? (
                <span className="text-xs text-primary bg-gray-100 px-2 py-0.5 rounded">
                  {smsCount.sent}
                </span>
              ) : null}
            </button>
            <button
              onClick={() => {
                setCurrentFolder("trash");
                setSelectedSMS(null);
              }}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${currentFolder === "trash" ? "bg-primary/10 text-primary" : "text-slate-600 hover:bg-slate-100"}`}
            >
              <div className="flex items-center gap-3">
                <Trash className="w-4 h-4" />
                <span>{t("sms.trash")}</span>
              </div>
              {smsCount?.trash ? (
                <span className="text-xs text-primary bg-gray-100 px-2 py-0.5 rounded">
                  {smsCount.trash}
                </span>
              ) : null}
            </button>
          </div>
        </div>
      </div>

      {/* SMS List */}
      <div
        className={`${selectedSMS ? "hidden lg:flex" : "flex"} flex-col w-full lg:w-96 border-r border-border bg-card`}
      >
        <div className="p-4 border-b border-border">
          <div className="md:hidden mb-4 flex gap-2">
            <button
              onClick={() => setIsComposeOpen(true)}
              className="flex-1 bg-primary text-white py-2 rounded-lg text-sm font-medium"
            >
              {t("sms.newSms")}
            </button>
            <Select
              size="default"
              className="w-32 shrink-0"
              value={currentFolder}
              onChange={(v) => {
                setCurrentFolder(v as any);
                setSelectedSMS(null);
              }}
              options={[
                { value: "inbox", label: t("sms.inbox") },
                { value: "sent", label: t("sms.sent") },
                { value: "trash", label: t("sms.trash") },
              ]}
            />
          </div>

          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder={t("sms.searchMessages")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-card border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : smsList.length === 0 ? (
            <div className="p-8 text-center text-slate-500">
              <p>{t("sms.noMessagesFound")}</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {smsList.map((sms) => (
                <div
                  key={sms.id}
                  onClick={() => setSelectedSMS(sms)}
                  className={`p-4 cursor-pointer hover:bg-slate-50 transition-colors ${selectedSMS?.id === sms.id ? "bg-primary/10 hover:bg-primary/10" : ""} ${!sms.is_read ? "bg-slate-50" : ""}`}
                >
                  <div className="flex items-start justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-slate-400" />
                      <h3
                        className={`text-sm truncate pr-2 ${!sms.is_read ? "font-bold text-slate-900" : "font-medium text-slate-700"}`}
                      >
                        {getDisplayName(sms)}
                      </h3>
                    </div>
                    <span
                      className={`text-xs whitespace-pre ${!sms.is_read ? "text-primary font-medium" : "text-slate-400"}`}
                    >
                      {showDate(
                        new Date(sms.created_at).toLocaleDateString(undefined, {
                          calendar: "gregory",
                        }),
                        sms.created_at,
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate">{sms.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* SMS Detail */}
      <div
        className={`${!selectedSMS ? "hidden lg:flex" : "flex"} flex-1 flex-col bg-card overflow-hidden`}
      >
        {selectedSMS ? (
          <>
            <div className="p-6 border-b border-border flex items-start justify-between bg-white">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-4 mb-4">
                  <button
                    onClick={() => setSelectedSMS(null)}
                    className="lg:hidden p-2 -ml-2 hover:bg-slate-100 rounded-lg"
                  >
                    <X className="w-5 h-5 text-slate-500" />
                  </button>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-violet-100 flex items-center justify-center text-primary font-bold">
                      <Phone className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900">
                        {selectedSMS.direction !== "outbound" &&
                        selectedSMS.sent_by_user?.phone ? (
                          <CallablePhone
                            number={selectedSMS.sent_by_user.phone}
                            showIcon={false}
                            className="font-semibold"
                          />
                        ) : (
                          getDisplayName(selectedSMS)
                        )}
                      </div>
                      {selectedSMS.direction === "outbound" &&
                        selectedSMS.received_by_user && (
                          <div className="text-xs text-slate-500">
                            {
                              selectedSMS.recipients.find(
                                (r) => r.type === "to",
                              )?.email
                            }
                          </div>
                        )}
                      <div className="text-xs text-slate-400">
                        {showDate(
                          new Date(selectedSMS.created_at).toLocaleString(
                            undefined,
                            { calendar: "gregory" },
                          ),
                          selectedSMS.created_at,
                          true,
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="px-2 py-1 bg-slate-100 rounded text-xs font-medium text-slate-600 uppercase">
                    {selectedSMS.category || currentFolder}
                  </span>
                  <button
                    onClick={(e) => deleteSMS(e, selectedSMS.id)}
                    className="p-2 hover:bg-slate-100 rounded-lg text-slate-500"
                    title={t("common.delete")}
                  >
                    <Trash className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="text-slate-800 whitespace-pre-wrap break-words">
                {linkifyText(selectedSMS.body)}
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
              <MessageSquare className="w-8 h-8" />
            </div>
            <p className="text-lg font-medium text-slate-600">
              {t("sms.selectAMessageToRead")}
            </p>
          </div>
        )}
      </div>

      {/* Compose Modal */}
      {isComposeOpen && (
        <div className="fixed inset-0 bg-background/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card rounded-xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-card">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-linear-to-br from-primary to-accent flex items-center justify-center shrink-0">
                  <MessageSquare className="w-[18px] h-[18px] text-white " />
                </div>
                <div>
                  <h3 className="font-semibold text-lg leading-tight">
                    {t("sms.newSms")}
                  </h3>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {t("sms.composeAndSendATextMessage")}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsComposeOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSendSMS}
              className="flex-1 flex flex-col overflow-hidden"
              noValidate
            >
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium  mb-1 ">
                    {t("sms.toPhoneNumber")}
                  </label>
                  <div
                    className={`flex rounded-lg border overflow-hidden focus-within:ring-1 focus-within:ring-primary ${errors.to ? "border-red-500" : "border-border"}`}
                  >
                    <Select
                      size="default"
                      className="w-28 shrink-0 [&_[data-slot=select-trigger]]:h-full! [&_[data-slot=select-trigger]]:rounded-none! [&_[data-slot=select-trigger]]:border-y-0! [&_[data-slot=select-trigger]]:border-l-0!"
                      value={countryCode}
                      onChange={(v) => setCountryCode(v)}
                      options={[
                        { value: "+91", label: "🇮🇳 +91" },
                        { value: "+1", label: "🇺🇸 +1" },
                        { value: "+44", label: "🇬🇧 +44" },
                        { value: "+971", label: "🇦🇪 +971" },
                        { value: "+966", label: "🇸🇦 +966" },
                        { value: "+65", label: "🇸🇬 +65" },
                        { value: "+60", label: "🇲🇾 +60" },
                        { value: "+61", label: "🇦🇺 +61" },
                        { value: "+49", label: "🇩🇪 +49" },
                        { value: "+33", label: "🇫🇷 +33" },
                        { value: "+81", label: "🇯🇵 +81" },
                        { value: "+86", label: "🇨🇳 +86" },
                        { value: "+55", label: "🇧🇷 +55" },
                        { value: "+27", label: "🇿🇦 +27" },
                        { value: "+234", label: "🇳🇬 +234" },
                      ]}
                    />
                    <input
                      type="tel"
                      required
                      value={phoneNumber}
                      onChange={(e) => {
                        setPhoneNumber(e.target.value);
                        if (errors.to)
                          setErrors((prev) => ({ ...prev, to: "" }));
                      }}
                      className="flex-1 px-3 py-2 text-sm focus:outline-none bg-background"
                      placeholder="9876543210"
                    />
                  </div>
                  {errors.to && (
                    <p className="mt-1 text-xs text-red-500 font-medium">
                      {errors.to}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-slate-400">
                    {t("sms.willBeSentTo")}{" "}
                    <span className="font-mono">{composeTo || "—"}</span>
                  </p>
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-medium  mb-1">
                    {t("sms.message")}
                  </label>
                  <textarea
                    required
                    value={composeBody}
                    onChange={(e) => {
                      setComposeBody(e.target.value);
                      if (errors.body)
                        setErrors((prev) => ({ ...prev, body: "" }));
                    }}
                    className={`w-full h-40 px-3 py-2 border rounded-lg focus:ring-1 bg-background focus:ring-primary focus:border-transparent resize-none ${errors.body ? "border-red-500" : "border-border"}`}
                    placeholder={t("sms.writeYourMessageHere")}
                  />
                  {errors.body && (
                    <p className="mt-1 text-xs text-red-500 font-medium">
                      {errors.body}
                    </p>
                  )}
                </div>
              </div>

              <div className="px-6 py-4 border-t border-border flex justify-end gap-3 ">
                <Button
                  className="text-muted-foreground"
                  size="xl"
                  variant="ghost"
                  onClick={() => setIsComposeOpen(false)}
                >
                  {t("common.cancel")}
                </Button>
                <button
                  type="submit"
                  disabled={sendSMSMutation.isPending}
                  className="px-6 py-2 bg-linear-to-r from-primary to-accent hover:shadow-primary/20 hover:shadow-lg text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {sendSMSMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {t("sms.sending")}
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      {t("common.send")}
                    </>
                  )}
                </button>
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
          deleteConfirmation.isPermanent ? "Permanent Deletion" : "Delete SMS"
        }
        message={
          deleteConfirmation.isPermanent
            ? "Are you sure you want to delete this SMS permanently? This action cannot be undone."
            : "Are you sure you want to delete this SMS? It will be moved to the trash."
        }
        confirmText={
          deleteConfirmation.isPermanent ? "Delete Permanently" : "Delete"
        }
        isLoading={deleteMutation.isPending || hardDeleteMutation.isPending}
      />
    </div>
  );
};
