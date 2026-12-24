'use client'

import { useCallback, useEffect, useMemo, useState } from 'react';
import withAuth from "../../../lib/service/with_auth";
import {
    cancelSmsCampaign,
    createSmsTemplate,
    deleteSmsTemplate,
    getCalendarEvents,
    getContactGroupContactIds,
    getContactGroupList,
    getContactList,
    getContactsByIds,
    getSmsBalance,
    getSmsCampaigns,
    getSmsSettings,
    getSmsTemplates,
    runSmsScheduler,
    scheduleSmsCampaign,
    sendSmsCampaign,
    updateSmsTemplate
} from "../../../lib/service/model";

const PLACEHOLDERS = "[first_name], [middle_name], [last_name], [event_name], [event_date]";
const CONTACT_PAGE_SIZE = 50;

const formatDate = (value) => value ? new Date(value).toLocaleString() : "—";
const getApiError = (response) => response?.error || "";

const getBalanceCredits = (value) => {
    if (!value || typeof value !== "object") return null;
    for (const [key, nestedValue] of Object.entries(value)) {
        if (/^(sms)?(balance|credits?)$/i.test(key.replaceAll(/[_\s-]/g, ""))) {
            const credits = Number(nestedValue);
            if (Number.isFinite(credits)) return credits;
        }
    }
    for (const nestedValue of Object.values(value)) {
        const credits = getBalanceCredits(nestedValue);
        if (credits !== null) return credits;
    }
    return null;
};

const getBalanceMessage = (value) => {
    if (!value || typeof value !== "object") return "";
    for (const key of ["response-description", "responseDescription", "message", "description"]) {
        if (typeof value[key] === "string" && value[key].trim()) return value[key];
    }
    for (const nestedValue of Object.values(value)) {
        const message = getBalanceMessage(nestedValue);
        if (message) return message;
    }
    return "";
};

const getBalanceResponseCode = (value) => {
    if (!value || typeof value !== "object") return null;
    for (const key of ["response-code", "respose-code", "responseCode"]) {
        if (value[key] !== undefined) return Number(value[key]);
    }
    for (const nestedValue of Object.values(value)) {
        const code = getBalanceResponseCode(nestedValue);
        if (code !== null) return code;
    }
    return null;
};

const formatLocalDate = (date) => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
].join("-");

const statusClass = (status) => ({
    COMPLETED: "bg-success",
    PARTIAL: "bg-warning text-dark",
    FAILED: "bg-danger",
    SCHEDULED: "bg-primary",
    CANCELLED: "bg-secondary",
    SENDING: "bg-info text-dark"
}[status] || "bg-secondary");

const getContactName = (contact) => [
    contact.first_name,
    contact.second_name,
    contact.last_name
].filter(Boolean).join(" ");

const toRecipient = (contact) => ({
    contactId: contact.id,
    firstName: contact.first_name || "",
    middleName: contact.second_name || "",
    lastName: contact.last_name || "",
    mobile: contact.phone || ""
});

const Page = () => {
    const [activeTab, setActiveTab] = useState("bulk");
    const [campaigns, setCampaigns] = useState([]);
    const [templates, setTemplates] = useState([]);
    const [events, setEvents] = useState([]);
    const [smsSettings, setSmsSettings] = useState(null);
    const [contactGroups, setContactGroups] = useState([]);
    const [groupError, setGroupError] = useState("");
    const [pageError, setPageError] = useState("");
    const [notice, setNotice] = useState("");
    const [loading, setLoading] = useState(true);

    const [bulkRecipients, setBulkRecipients] = useState([]);
    const [scheduleRecipients, setScheduleRecipients] = useState([]);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [pickerTarget, setPickerTarget] = useState("bulk");
    const [pickerBusy, setPickerBusy] = useState(false);
    const [pickerError, setPickerError] = useState("");
    const [contacts, setContacts] = useState([]);
    const [contactSearch, setContactSearch] = useState("");
    const [contactPage, setContactPage] = useState(0);
    const [contactPageCount, setContactPageCount] = useState(0);
    const [bulkRecipientMode, setBulkRecipientMode] = useState("contacts");
    const [selectedContactGroupId, setSelectedContactGroupId] = useState("");
    const [scheduleRecipientMode, setScheduleRecipientMode] = useState("contacts");
    const [scheduleContactGroupId, setScheduleContactGroupId] = useState("");
    const [groupLoading, setGroupLoading] = useState(false);

    const [bulkName, setBulkName] = useState("");
    const [bulkMessage, setBulkMessage] = useState("");
    const [bulkTemplateId, setBulkTemplateId] = useState("");
    const [sending, setSending] = useState(false);

    const [scheduleName, setScheduleName] = useState("");
    const [scheduleMessage, setScheduleMessage] = useState("");
    const [scheduleTemplateId, setScheduleTemplateId] = useState("");
    const [scheduleAt, setScheduleAt] = useState("");
    const [timeZone, setTimeZone] = useState("Africa/Nairobi");
    const [repeatFrequency, setRepeatFrequency] = useState("ONCE");
    const [repeatInterval, setRepeatInterval] = useState("1");
    const [repeatNoEnd, setRepeatNoEnd] = useState(true);
    const [repeatUntil, setRepeatUntil] = useState("");
    const [calendarEventId, setCalendarEventId] = useState("");
    const [scheduleKind, setScheduleKind] = useState("custom");
    const [scheduling, setScheduling] = useState(false);

    const [templateId, setTemplateId] = useState(null);
    const [templateName, setTemplateName] = useState("");
    const [templateCategory, setTemplateCategory] = useState("General");
    const [templateMessage, setTemplateMessage] = useState("");
    const [savingTemplate, setSavingTemplate] = useState(false);

    const [balance, setBalance] = useState(null);
    const [balanceLoading, setBalanceLoading] = useState(false);
    const [expandedCampaignId, setExpandedCampaignId] = useState(null);
    const [refreshingCampaigns, setRefreshingCampaigns] = useState(false);
    const [lastCampaignSyncAt, setLastCampaignSyncAt] = useState(null);
    const [confirmation, setConfirmation] = useState(null);
    const [confirmationBusy, setConfirmationBusy] = useState(false);

    const loadData = useCallback(async () => {
        setLoading(true);
        setPageError("");
        const [campaignResult, templateResult, settingsResult, groupResult] = await Promise.all([
            getSmsCampaigns(),
            getSmsTemplates(),
            getSmsSettings(),
            getContactGroupList(0, 100)
        ]);
        if (getApiError(campaignResult) || getApiError(templateResult) || getApiError(settingsResult)) {
            setPageError(getApiError(campaignResult) || getApiError(templateResult) || getApiError(settingsResult));
        } else {
            setCampaigns(Array.isArray(campaignResult) ? campaignResult : []);
            setTemplates(Array.isArray(templateResult) ? templateResult : []);
            const settings = Array.isArray(settingsResult) ? settingsResult[0] : null;
            setSmsSettings(settings || null);
            if (settings?.timeZone) setTimeZone(settings.timeZone);
        }
        if (getApiError(groupResult)) {
            setGroupError(getApiError(groupResult));
        } else {
            setContactGroups(Array.isArray(groupResult?.data) ? groupResult.data : []);
            setGroupError("");
        }
        setLoading(false);
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const loadEvents = useCallback(async () => {
        const start = new Date();
        const end = new Date();
        end.setDate(end.getDate() + 300);
        const result = await getCalendarEvents(
            formatLocalDate(start),
            formatLocalDate(end)
        );
        if (getApiError(result)) {
            setPageError(getApiError(result));
            return;
        }
        const upcoming = (Array.isArray(result) ? result : [])
            .filter((event) => !event.builtIn && Number(event.id) > 0)
            .filter((event, index, list) => list.findIndex((candidate) => candidate.id === event.id) === index);
        setEvents(upcoming);
    }, []);

    const loadContactPage = async (page = 0) => {
        setPickerBusy(true);
        setPickerError("");
        const result = await getContactList(page, CONTACT_PAGE_SIZE);
        if (getApiError(result)) {
            setPickerError(getApiError(result));
            setContacts([]);
        } else {
            setContacts(Array.isArray(result?.contacts) ? result.contacts : []);
            setContactPage(result?.currentPage ?? page);
            setContactPageCount(result?.totalPages ?? 0);
        }
        setPickerBusy(false);
    };

    const openContactPicker = async (target = "bulk") => {
        setContactSearch("");
        setPickerTarget(target);
        setPickerOpen(true);
        await loadContactPage(0);
    };

    const refreshContactGroups = async () => {
        setGroupError("");
        const result = await getContactGroupList(0, 100);
        if (getApiError(result)) {
            setGroupError(getApiError(result));
            return;
        }
        setContactGroups(Array.isArray(result?.data) ? result.data : []);
    };

    const loadGroupContacts = async (groupId, target = "bulk") => {
        const setGroupId = target === "bulk" ? setSelectedContactGroupId : setScheduleContactGroupId;
        const setRecipients = target === "bulk" ? setBulkRecipients : setScheduleRecipients;
        setGroupId(groupId);
        setRecipients([]);
        setGroupError("");
        if (!groupId) return;

        setGroupLoading(true);
        const ids = await getContactGroupContactIds(groupId);
        if (getApiError(ids)) {
            setGroupError(getApiError(ids));
            setGroupLoading(false);
            return;
        }
        if (!Array.isArray(ids) || ids.length === 0) {
            setGroupError("This contact group has no members.");
            setGroupLoading(false);
            return;
        }
        if (ids.length > 500) {
            setGroupError("This group has more than 500 members. Choose a smaller group or select contacts individually.");
            setGroupLoading(false);
            return;
        }

        const chunks = [];
        for (let index = 0; index < ids.length; index += 100) {
            chunks.push(ids.slice(index, index + 100));
        }
        const contactResults = await Promise.all(chunks.map((chunk) => getContactsByIds(chunk)));
        const failedResult = contactResults.find((result) => getApiError(result));
        if (failedResult) {
            setGroupError(getApiError(failedResult));
            setGroupLoading(false);
            return;
        }
        const groupContacts = contactResults.flatMap((result) => result?.contacts || []);
        const validRecipients = groupContacts
            .filter((contact) => contact.phone)
            .map(toRecipient);
        setRecipients(validRecipients);
        if (validRecipients.length !== ids.length) {
            setGroupError(`${validRecipients.length} of ${ids.length} group members have a valid mobile number and can receive this SMS.`);
        }
        setGroupLoading(false);
    };

    const availableTimeZones = useMemo(() => {
        const knownZones = typeof Intl.supportedValuesOf === "function"
            ? Intl.supportedValuesOf("timeZone")
            : ["Africa/Nairobi", "Africa/Kampala", "Africa/Dar_es_Salaam", "UTC", "Europe/London"];
        return [...new Set([timeZone, "Africa/Nairobi", ...knownZones])].sort();
    }, [timeZone]);

    const filteredContacts = useMemo(() => {
        const query = contactSearch.trim().toLowerCase();
        if (!query) return contacts;
        return contacts.filter((contact) =>
            [getContactName(contact), contact.phone, contact.email]
                .some((value) => String(value || "").toLowerCase().includes(query))
        );
    }, [contacts, contactSearch]);

    const addOrRemoveRecipient = (contact) => {
        const recipient = toRecipient(contact);
        const updateRecipients = pickerTarget === "bulk" ? setBulkRecipients : setScheduleRecipients;
        updateRecipients((current) => current.some((item) => item.contactId === recipient.contactId)
            ? current.filter((item) => item.contactId !== recipient.contactId)
            : [...current, recipient]);
    };

    const selectTemplateFor = (id, setter) => {
        setter(id);
        const selected = templates.find((template) => String(template.id) === String(id));
        if (selected) {
            if (setter === setBulkTemplateId) setBulkMessage(selected.message);
            else setScheduleMessage(selected.message);
        }
    };

    const refreshCampaigns = async () => {
        setRefreshingCampaigns(true);
        const result = await getSmsCampaigns();
        if (getApiError(result)) {
            setPageError(getApiError(result));
        } else {
            setCampaigns(Array.isArray(result) ? result : []);
            setLastCampaignSyncAt(new Date());
        }
        setRefreshingCampaigns(false);
    };

    const refreshTemplates = async () => {
        const result = await getSmsTemplates();
        if (getApiError(result)) {
            setPageError(getApiError(result));
        } else {
            setTemplates(Array.isArray(result) ? result : []);
        }
    };

    const requestConfirmation = (details) => setConfirmation(details);

    const requestSchedulerRun = () => {
        requestConfirmation({
            title: "Run SMS scheduler?",
            message: "Check today's enabled birthday and policy expiry reminders and all due scheduled SMS. Sending windows and blocked days still apply. Sent, queued or uncertain messages will not be resent; confirmed rejections and messages known not to have been submitted may be retried.",
            confirmLabel: "Run scheduler",
            confirmVariant: "primary",
            onConfirm: async () => {
                setPageError("");
                setNotice("");
                const result = await runSmsScheduler();
                if (getApiError(result)) throw new Error(getApiError(result));
                setNotice(result?.message || "Scheduler run completed. Check campaign history for delivery results.");
                await refreshCampaigns();
            }
        });
    };

    const runConfirmation = async () => {
        if (!confirmation) return;
        setConfirmationBusy(true);
        try {
            await confirmation.onConfirm();
            setConfirmation(null);
        } catch (error) {
            setPageError(error?.message || "The requested action could not be completed.");
        } finally {
            setConfirmationBusy(false);
        }
    };

    const sendBulkNow = async () => {
        setSending(true);
        const result = await sendSmsCampaign({
            name: bulkName.trim(),
            message: bulkMessage.trim(),
            recipients: bulkRecipients.map(({ firstName, middleName, lastName, mobile }) => ({
                firstName, middleName, lastName, mobile
            }))
        });
        setSending(false);
        if (getApiError(result)) {
            setPageError(getApiError(result));
            return;
        }
        const firstFailure = result.recipients?.find((recipient) => recipient.error)?.error;
        setNotice(`Campaign ${result.status?.toLowerCase() || "processed"}: ${result.sentCount}/${result.recipientCount} accepted by the SMS provider.${firstFailure ? ` First issue: ${firstFailure}` : ""}`);
        setBulkName("");
        setBulkMessage("");
        setBulkTemplateId("");
        setBulkRecipients([]);
        setSelectedContactGroupId("");
        await refreshCampaigns();
    };

    const submitBulk = (event) => {
        event.preventDefault();
        setPageError("");
        setNotice("");
        if (!bulkName.trim() || !bulkMessage.trim() || bulkRecipients.length === 0) {
            setPageError("Enter a campaign name and message, then choose at least one contact.");
            return;
        }
        requestConfirmation({
            title: "Send bulk SMS?",
            message: `Send this message to ${bulkRecipients.length} selected contact${bulkRecipients.length === 1 ? "" : "s"} now? SMS credits will be used.`,
            confirmLabel: "Send SMS",
            confirmVariant: "primary",
            onConfirm: sendBulkNow
        });
    };

    const buildRecurrenceRule = () => {
        if (repeatFrequency === "ONCE") return null;
        const rule = `FREQ=${repeatFrequency};INTERVAL=${Math.max(1, Number(repeatInterval) || 1)}`;
        if (repeatNoEnd) return rule;
        if (!repeatUntil || !scheduleAt) return null;
        const date = repeatUntil.replaceAll("-", "");
        const time = scheduleAt.slice(11, 16).replace(":", "") + "00";
        return `${rule};UNTIL=${date}T${time}`;
    };

    const submitSchedule = async (event) => {
        event.preventDefault();
        setPageError("");
        setNotice("");
        if (!scheduleName.trim() || !scheduleMessage.trim() || scheduleRecipients.length === 0) {
            setPageError("Enter a schedule name and message, then choose at least one contact.");
            return;
        }
        if (scheduleKind === "custom" && !scheduleAt) {
            setPageError("Choose when the scheduled message should start.");
            return;
        }
        if (scheduleKind === "event" && !calendarEventId) {
            setPageError("Choose a calendar event to trigger this message.");
            return;
        }
        if (repeatFrequency !== "ONCE" && !repeatNoEnd && !repeatUntil) {
            setPageError("Choose an end date or select no end date for this repeating schedule.");
            return;
        }
        if (repeatFrequency !== "ONCE" && repeatUntil && scheduleAt
            && repeatUntil < scheduleAt.slice(0, 10)) {
            setPageError("The recurrence end date must be on or after the first send date.");
            return;
        }
        const recurrenceRule = scheduleKind === "event" ? null : buildRecurrenceRule();
        if (repeatFrequency !== "ONCE" && scheduleKind === "custom" && !recurrenceRule) {
            setPageError("A valid recurrence end date is required.");
            return;
        }
        setScheduling(true);
        const result = await scheduleSmsCampaign({
            name: scheduleName.trim(),
            message: scheduleMessage.trim(),
            recipients: scheduleRecipients.map(({ firstName, middleName, lastName, mobile }) => ({
                firstName, middleName, lastName, mobile
            })),
            scheduledAt: scheduleKind === "custom" ? scheduleAt : null,
            timeZone: scheduleKind === "custom" ? timeZone : null,
            recurrenceRule,
            calendarEventId: scheduleKind === "event" ? Number(calendarEventId) : null
        });
        setScheduling(false);
        if (getApiError(result)) {
            setPageError(getApiError(result));
            return;
        }
        setNotice("Scheduled SMS saved. It will follow the SMS delivery window and blocked-day rules in General System Settings.");
        setScheduleName("");
        setScheduleMessage("");
        setScheduleTemplateId("");
        setScheduleAt("");
        setRepeatFrequency("ONCE");
        setCalendarEventId("");
        setScheduleRecipients([]);
        setScheduleContactGroupId("");
        await refreshCampaigns();
    };

    const saveTemplate = async (event) => {
        event.preventDefault();
        setPageError("");
        setNotice("");
        setSavingTemplate(true);
        const data = {
            name: templateName.trim(),
            category: templateCategory,
            message: templateMessage.trim()
        };
        const duplicateName = templates.some((template) =>
            template.id !== templateId && template.name.trim().toLocaleLowerCase() === data.name.toLocaleLowerCase());
        if (duplicateName) {
            setSavingTemplate(false);
            setPageError("An SMS template with this name already exists.");
            return;
        }
        const result = templateId
            ? await updateSmsTemplate(templateId, data)
            : await createSmsTemplate(data);
        setSavingTemplate(false);
        if (getApiError(result)) {
            setPageError(getApiError(result));
            return;
        }
        setNotice(templateId ? "Template updated." : "Template created.");
        resetTemplateForm();
        await refreshTemplates();
    };

    const resetTemplateForm = () => {
        setTemplateId(null);
        setTemplateName("");
        setTemplateCategory("General");
        setTemplateMessage("");
    };

    const editTemplate = (template) => {
        setTemplateId(template.id);
        setTemplateName(template.name);
        setTemplateCategory(template.category);
        setTemplateMessage(template.message);
    };

    const removeTemplate = async (id) => {
        const result = await deleteSmsTemplate(id);
        if (getApiError(result)) setPageError(getApiError(result));
        else {
            setNotice("Template deleted.");
            if (templateId === id) resetTemplateForm();
            await refreshTemplates();
        }
    };

    const checkBalance = async () => {
        setBalanceLoading(true);
        setPageError("");
        const result = await getSmsBalance();
        setBalanceLoading(false);
        if (getApiError(result)) {
            setPageError(getApiError(result));
            setBalance(null);
        } else {
            setBalance(result);
        }
    };

    const cancelSchedule = async (id) => {
        const result = await cancelSmsCampaign(id);
        if (getApiError(result)) setPageError(getApiError(result));
        else {
            setNotice("Scheduled SMS cancelled.");
            await refreshCampaigns();
        }
    };

    const requestTemplateDelete = (template) => {
        requestConfirmation({
            title: "Delete SMS template?",
            message: `Delete "${template.name}"? This cannot be undone.`,
            confirmLabel: "Delete template",
            confirmVariant: "danger",
            onConfirm: () => removeTemplate(template.id)
        });
    };

    const requestScheduleCancel = (campaign) => {
        requestConfirmation({
            title: "Cancel scheduled SMS?",
            message: `Cancel "${campaign.name}"? Future sends in this schedule will stop.`,
            confirmLabel: "Cancel schedule",
            confirmVariant: "danger",
            onConfirm: () => cancelSchedule(campaign.id)
        });
    };

    const openScheduleTab = async () => {
        setActiveTab("schedule");
        await loadEvents();
    };

    const bulkCampaigns = campaigns.filter((campaign) =>
        campaign.type === "BULK" || campaign.type === "AUTOMATED"
    );
    const scheduledCampaigns = campaigns.filter((campaign) => campaign.type === "SCHEDULED");
    const defaultTimeZone = smsSettings?.timeZone || "Africa/Nairobi";
    const smsCanSend = !smsSettings || smsSettings.enabled;
    const pickerRecipients = pickerTarget === "bulk" ? bulkRecipients : scheduleRecipients;

    return (
        <>
            <div className="pagetitle">
                <h1>CRM</h1>
                <nav>
                    <ol className="breadcrumb">
                        <li className="breadcrumb-item"><a href="/">Home</a></li>
                        <li className="breadcrumb-item"><a href="/page/crm/contact">CRM</a></li>
                        <li className="breadcrumb-item active">SMS</li>
                    </ol>
                </nav>
            </div>

            {pageError && <div className="alert alert-danger" role="alert">{pageError}</div>}
            {notice && <div className="alert alert-info alert-dismissible" role="status">
                {notice}
                <button type="button" className="btn-close" aria-label="Close" onClick={() => setNotice("")}></button>
            </div>}
            {smsSettings && !smsSettings.enabled && <div className="alert alert-warning">
                SMS delivery is turned off for this organization.
            </div>}

            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <small className="text-muted">Run today&apos;s reminders and due scheduled SMS. Delivery rules still apply. Check campaign history for failures or messages stuck in Sending.</small>
                <button type="button" className="btn btn-outline-primary" onClick={requestSchedulerRun}
                    disabled={loading || confirmationBusy || !smsCanSend}>
                    Run SMS scheduler
                </button>
            </div>

            <div className="card">
                <div className="card-body">
                    <ul className="nav nav-tabs nav-tabs-bordered d-flex" role="tablist">
                        {[
                            ["bulk", "Bulk SMS"],
                            ["schedule", "Schedule SMS"],
                            ["templates", "SMS Templates"],
                            ["balance", "SMS Balance"]
                        ].map(([key, label]) => (
                            <li className="nav-item flex-fill" role="presentation" key={key}>
                                <button
                                    type="button"
                                    className={`nav-link w-100 ${activeTab === key ? "active" : ""}`}
                                    onClick={() => key === "schedule" ? openScheduleTab() : setActiveTab(key)}
                                >
                                    {label}
                                </button>
                            </li>
                        ))}
                    </ul>

                    <div className="pt-4">
                        {loading ? <div className="text-center p-4"><span className="spinner-border" role="status" /></div> : null}

                        {!loading && activeTab === "bulk" && <section>
                            <h5 className="card-title">Send a bulk SMS</h5>
                            <form onSubmit={submitBulk}>
                                <div className="row g-3">
                                    <div className="col-md-6">
                                        <label className="form-label" htmlFor="bulkName">Campaign name</label>
                                        <input id="bulkName" className="form-control" value={bulkName} maxLength={100}
                                            onChange={(event) => setBulkName(event.target.value)} required />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label" htmlFor="bulkTemplate">Use a template (optional)</label>
                                        <select id="bulkTemplate" className="form-select" value={bulkTemplateId}
                                            onChange={(event) => selectTemplateFor(event.target.value, setBulkTemplateId)}>
                                            <option value="">Write a message</option>
                                            {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                                        </select>
                                    </div>
                                    <div className="col-12">
                                        <label className="form-label" htmlFor="bulkMessage">Message</label>
                                        <textarea id="bulkMessage" className="form-control" rows={4} maxLength={1600}
                                            value={bulkMessage} onChange={(event) => setBulkMessage(event.target.value)} required />
                                        <small className="text-muted">Available placeholders: {PLACEHOLDERS}. {bulkMessage.length}/1600 characters.</small>
                                    </div>
                                    <div className="col-12">
                                        <label className="form-label d-block">Recipients</label>
                                        <div className="form-check form-check-inline">
                                            <input id="bulkContactMode" type="radio" name="bulkRecipientMode" className="form-check-input"
                                                disabled={groupLoading}
                                                checked={bulkRecipientMode === "contacts"}
                                                onChange={() => {
                                                    setBulkRecipientMode("contacts");
                                                    setSelectedContactGroupId("");
                                                    setBulkRecipients([]);
                                                }} />
                                            <label className="form-check-label" htmlFor="bulkContactMode">Select contacts</label>
                                        </div>
                                        <div className="form-check form-check-inline">
                                            <input id="bulkGroupMode" type="radio" name="bulkRecipientMode" className="form-check-input"
                                                disabled={groupLoading}
                                                checked={bulkRecipientMode === "group"}
                                                onChange={() => {
                                                    setBulkRecipientMode("group");
                                                    setSelectedContactGroupId("");
                                                    setBulkRecipients([]);
                                                }} />
                                            <label className="form-check-label" htmlFor="bulkGroupMode">Choose a contact group</label>
                                        </div>
                                    </div>
                                    {bulkRecipientMode === "contacts" ? (
                                        <div className="col-12">
                                            <div className="d-flex flex-wrap gap-2 align-items-center">
                                                <button type="button" className="btn btn-outline-primary" onClick={() => openContactPicker("bulk")}>
                                                    Choose contacts
                                                </button>
                                                <span>{bulkRecipients.length} contact{bulkRecipients.length === 1 ? "" : "s"} selected</span>
                                                {bulkRecipients.length > 0 && <button type="button" className="btn btn-link text-danger"
                                                    onClick={() => setBulkRecipients([])}>Clear selection</button>}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="col-md-8">
                                            <label className="form-label" htmlFor="bulkContactGroup">Contact group</label>
                                            <div className="input-group">
                                                <select id="bulkContactGroup" className="form-select" value={selectedContactGroupId}
                                                    onChange={(event) => loadGroupContacts(event.target.value)} disabled={groupLoading}>
                                                    <option value="">Choose a contact group</option>
                                                    {contactGroups.map((group) => <option key={group.id} value={group.id}>
                                                        {group.name} ({group.contactCount} members)
                                                    </option>)}
                                                </select>
                                                <button type="button" className="btn btn-outline-secondary" onClick={refreshContactGroups}
                                                    disabled={groupLoading} aria-label="Refresh contact groups">Refresh groups</button>
                                            </div>
                                            <div className="form-text">
                                                {groupLoading ? "Loading group members…" : `${bulkRecipients.length} eligible group member${bulkRecipients.length === 1 ? "" : "s"} selected`}
                                            </div>
                                            {groupError && <div className="form-text text-danger">{groupError}</div>}
                                        </div>
                                    )}
                                    <div className="col-12 text-end">
                                        <button className="btn btn-primary" type="submit"
                                            disabled={sending || groupLoading || !bulkRecipients.length || !smsCanSend}>
                                            {sending ? "Sending…" : `Send to ${bulkRecipients.length || 0} contacts`}
                                        </button>
                                    </div>
                                </div>
                            </form>

                            <hr className="my-4" />
                            <div className="d-flex justify-content-between align-items-center mt-4">
                                <h5 className="mb-0">Recent bulk and reminder campaigns</h5>
                                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={refreshCampaigns}
                                    disabled={refreshingCampaigns}>
                                    {refreshingCampaigns ? "Refreshing…" : "Refresh"}
                                </button>
                            </div>
                            {lastCampaignSyncAt && <small className="text-muted">Last refreshed {lastCampaignSyncAt.toLocaleTimeString()}</small>}
                            <CampaignTable campaigns={bulkCampaigns} expandedCampaignId={expandedCampaignId}
                                onToggle={(id) => setExpandedCampaignId(expandedCampaignId === id ? null : id)} />
                        </section>}

                        {!loading && activeTab === "schedule" && <section>
                            <h5 className="card-title">Create a scheduled SMS</h5>
                            <p className="text-muted">
                                Messages are sent by the user-service scheduler. Configured quiet hours and blocked weekdays are respected when available.
                            </p>
                            <form onSubmit={submitSchedule}>
                                <div className="row g-3">
                                    <div className="col-md-6">
                                        <label className="form-label" htmlFor="scheduleName">Schedule name</label>
                                        <input id="scheduleName" className="form-control" maxLength={100} value={scheduleName}
                                            onChange={(event) => setScheduleName(event.target.value)} required />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label" htmlFor="scheduleTemplate">Use a template (optional)</label>
                                        <select id="scheduleTemplate" className="form-select" value={scheduleTemplateId}
                                            onChange={(event) => selectTemplateFor(event.target.value, setScheduleTemplateId)}>
                                            <option value="">Write a message</option>
                                            {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                                        </select>
                                    </div>
                                    <div className="col-12">
                                        <label className="form-label" htmlFor="scheduleMessage">Message</label>
                                        <textarea id="scheduleMessage" className="form-control" rows={4} maxLength={1600}
                                            value={scheduleMessage} onChange={(event) => setScheduleMessage(event.target.value)} required />
                                        <small className="text-muted">Available placeholders: {PLACEHOLDERS}</small>
                                    </div>
                                    <div className="col-12">
                                        <label className="form-label d-block">Trigger</label>
                                        <div className="form-check form-check-inline">
                                            <input id="customSchedule" type="radio" className="form-check-input" checked={scheduleKind === "custom"}
                                                onChange={() => setScheduleKind("custom")} />
                                            <label className="form-check-label" htmlFor="customSchedule">Choose date and recurrence</label>
                                        </div>
                                        <div className="form-check form-check-inline">
                                            <input id="eventSchedule" type="radio" className="form-check-input" checked={scheduleKind === "event"}
                                                onChange={() => { setScheduleKind("event"); loadEvents(); }} />
                                            <label className="form-check-label" htmlFor="eventSchedule">Use a calendar event</label>
                                        </div>
                                    </div>
                                    {scheduleKind === "custom" ? <>
                                        <div className="col-md-4">
                                            <label className="form-label" htmlFor="scheduleAt">First send date and time</label>
                                            <input id="scheduleAt" type="datetime-local" className="form-control" value={scheduleAt}
                                                onChange={(event) => setScheduleAt(event.target.value)} required />
                                        </div>
                                        <div className="col-md-4">
                                            <label className="form-label" htmlFor="scheduleZone">Time zone</label>
                                            <select id="scheduleZone" className="form-select" value={timeZone}
                                                onChange={(event) => setTimeZone(event.target.value)}>
                                                {!availableTimeZones.includes(timeZone) && <option value={timeZone}>{timeZone}</option>}
                                                {availableTimeZones.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
                                            </select>
                                            <small className="text-muted">Default time zone: {defaultTimeZone}</small>
                                        </div>
                                        <div className="col-md-4">
                                            <label className="form-label" htmlFor="repeatFrequency">Repeat</label>
                                            <select id="repeatFrequency" className="form-select" value={repeatFrequency}
                                                onChange={(event) => setRepeatFrequency(event.target.value)}>
                                                <option value="ONCE">One time</option>
                                                <option value="DAILY">Every day</option>
                                                <option value="WEEKLY">Every week</option>
                                                <option value="MONTHLY">Every month</option>
                                            </select>
                                        </div>
                                        {repeatFrequency !== "ONCE" && <>
                                            <div className="col-md-4">
                                                <label className="form-label" htmlFor="repeatInterval">Repeat every</label>
                                                <div className="input-group">
                                                    <input id="repeatInterval" type="number" min="1" max="30" className="form-control"
                                                        value={repeatInterval} onChange={(event) => setRepeatInterval(event.target.value)} />
                                                    <span className="input-group-text">{repeatFrequency.toLowerCase()}</span>
                                                </div>
                                            </div>
                                            <div className="col-md-4">
                                                <label className="form-label d-block">End</label>
                                                <div className="form-check">
                                                    <input id="repeatNoEnd" type="checkbox" className="form-check-input" checked={repeatNoEnd}
                                                        onChange={(event) => setRepeatNoEnd(event.target.checked)} />
                                                    <label htmlFor="repeatNoEnd" className="form-check-label">No end date</label>
                                                </div>
                                            </div>
                                            {!repeatNoEnd && <div className="col-md-4">
                                                <label className="form-label" htmlFor="repeatUntil">Repeat until</label>
                                                <input id="repeatUntil" type="date" className="form-control" value={repeatUntil}
                                                    onChange={(event) => setRepeatUntil(event.target.value)} />
                                            </div>}
                                        </>}
                                    </> : <div className="col-md-8">
                                        <label className="form-label" htmlFor="calendarEvent">Calendar event</label>
                                        <select id="calendarEvent" className="form-select" value={calendarEventId}
                                            onChange={(event) => setCalendarEventId(event.target.value)} required>
                                            <option value="">Choose an upcoming event</option>
                                            {events.map((event) => <option key={`${event.id}-${event.startAt}`} value={event.id}>
                                                {event.title} — {formatDate(event.startAt)}
                                            </option>)}
                                        </select>
                                        <small className="text-muted">A recurring calendar event triggers this SMS once per event occurrence. Public holidays are not selected automatically.</small>
                                    </div>}
                                    <div className="col-12">
                                        <label className="form-label d-block">Recipients</label>
                                        <div className="form-check form-check-inline">
                                            <input id="scheduleContactMode" type="radio" name="scheduleRecipientMode" className="form-check-input"
                                                disabled={groupLoading} checked={scheduleRecipientMode === "contacts"}
                                                onChange={() => {
                                                    setScheduleRecipientMode("contacts");
                                                    setScheduleContactGroupId("");
                                                    setScheduleRecipients([]);
                                                    setGroupError("");
                                                }} />
                                            <label className="form-check-label" htmlFor="scheduleContactMode">Select contacts</label>
                                        </div>
                                        <div className="form-check form-check-inline">
                                            <input id="scheduleGroupMode" type="radio" name="scheduleRecipientMode" className="form-check-input"
                                                disabled={groupLoading} checked={scheduleRecipientMode === "group"}
                                                onChange={() => {
                                                    setScheduleRecipientMode("group");
                                                    setScheduleContactGroupId("");
                                                    setScheduleRecipients([]);
                                                    setGroupError("");
                                                }} />
                                            <label className="form-check-label" htmlFor="scheduleGroupMode">Choose a contact group</label>
                                        </div>
                                    </div>
                                    {scheduleRecipientMode === "contacts" ? (
                                        <div className="col-12">
                                            <button type="button" className="btn btn-outline-primary" onClick={() => openContactPicker("schedule")}>Choose contacts</button>
                                            <span className="ms-2">{scheduleRecipients.length} contact{scheduleRecipients.length === 1 ? "" : "s"} selected</span>
                                            {scheduleRecipients.length > 0 && <button type="button" className="btn btn-link text-danger"
                                                onClick={() => setScheduleRecipients([])}>Clear selection</button>}
                                        </div>
                                    ) : (
                                        <div className="col-md-8">
                                            <label className="form-label" htmlFor="scheduleContactGroup">Contact group</label>
                                            <div className="input-group">
                                                <select id="scheduleContactGroup" className="form-select" value={scheduleContactGroupId}
                                                    onChange={(event) => loadGroupContacts(event.target.value, "schedule")} disabled={groupLoading}>
                                                    <option value="">Choose a contact group</option>
                                                    {contactGroups.map((group) => <option key={group.id} value={group.id}>
                                                        {group.name} ({group.contactCount} members)
                                                    </option>)}
                                                </select>
                                                <button type="button" className="btn btn-outline-secondary" onClick={refreshContactGroups}
                                                    disabled={groupLoading} aria-label="Refresh contact groups">Refresh groups</button>
                                            </div>
                                            <div className="form-text">
                                                {groupLoading ? "Loading group members…" : `${scheduleRecipients.length} eligible group member${scheduleRecipients.length === 1 ? "" : "s"} selected`}
                                            </div>
                                            <div className="form-text">The group membership is saved when you schedule the campaign.</div>
                                            {groupError && <div className="form-text text-danger">{groupError}</div>}
                                        </div>
                                    )}
                                    <div className="col-12 text-end">
                                        <button type="submit" className="btn btn-primary"
                                            disabled={scheduling || groupLoading || !scheduleRecipients.length || !smsCanSend}>
                                            {scheduling ? "Saving…" : "Save schedule"}
                                        </button>
                                    </div>
                                </div>
                            </form>

                            <hr className="my-4" />
                            <div className="d-flex justify-content-between align-items-center mt-4">
                                <h5 className="mb-0">Scheduled SMS campaigns</h5>
                                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={refreshCampaigns}
                                    disabled={refreshingCampaigns}>
                                    {refreshingCampaigns ? "Refreshing…" : "Refresh"}
                                </button>
                            </div>
                            {lastCampaignSyncAt && <small className="text-muted">Last refreshed {lastCampaignSyncAt.toLocaleTimeString()}</small>}
                            <CampaignTable campaigns={scheduledCampaigns} expandedCampaignId={expandedCampaignId}
                                onToggle={(id) => setExpandedCampaignId(expandedCampaignId === id ? null : id)}
                                onCancel={requestScheduleCancel} />
                        </section>}

                        {!loading && activeTab === "templates" && <section>
                            <h5 className="card-title">{templateId ? "Edit SMS template" : "Create SMS template"}</h5>
                            <form onSubmit={saveTemplate} className="row g-3">
                                <div className="col-md-6">
                                    <label className="form-label" htmlFor="templateName">Template name</label>
                                    <input id="templateName" className="form-control" maxLength={100} value={templateName}
                                        onChange={(event) => setTemplateName(event.target.value)} required />
                                </div>
                                <div className="col-md-6">
                                    <label className="form-label" htmlFor="templateCategory">Category</label>
                                    <select id="templateCategory" className="form-select" value={templateCategory}
                                        onChange={(event) => setTemplateCategory(event.target.value)}>
                                        <option>General</option>
                                        <option>Promotion</option>
                                        <option>Event</option>
                                        <option>Birthday</option>
                                        <option>Policy renewal</option>
                                    </select>
                                </div>
                                <div className="col-12">
                                    <label className="form-label" htmlFor="templateMessage">Message</label>
                                    <textarea id="templateMessage" className="form-control" rows={4} maxLength={1600}
                                        value={templateMessage} onChange={(event) => setTemplateMessage(event.target.value)} required />
                                    <small className="text-muted">Placeholders: {PLACEHOLDERS}. For policy expiry reminders, [policy_number] is also available and [event_date] is the expiry date.</small>
                                </div>
                                <div className="col-12 text-end">
                                    {templateId && <button type="button" className="btn btn-secondary me-2" onClick={resetTemplateForm}>Cancel edit</button>}
                                    <button type="submit" className="btn btn-primary" disabled={savingTemplate}>
                                        {savingTemplate ? "Saving…" : templateId ? "Update template" : "Save template"}
                                    </button>
                                </div>
                            </form>
                            <hr className="my-4" />
                            <h5>Saved templates</h5>
                            <div className="table-responsive">
                                <table className="table table-striped align-middle">
                                    <thead><tr><th>Name</th><th>Category</th><th>Message</th><th>Updated</th><th>Actions</th></tr></thead>
                                    <tbody>
                                        {templates.map((template) => <tr key={template.id}>
                                            <td>{template.name}</td>
                                            <td>{template.category}</td>
                                            <td className="text-break">{template.message}</td>
                                            <td>{formatDate(template.updatedAt)}</td>
                                            <td className="text-nowrap">
                                                <button type="button" className="btn btn-sm btn-outline-primary me-2" onClick={() => editTemplate(template)}>Edit</button>
                                                <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => requestTemplateDelete(template)}>Delete</button>
                                            </td>
                                        </tr>)}
                                        {templates.length === 0 && <tr><td colSpan="5" className="text-center text-muted">No SMS templates saved.</td></tr>}
                                    </tbody>
                                </table>
                            </div>
                        </section>}

                        {!loading && activeTab === "balance" && <section>
                            <h5 className="card-title">SMS account balance</h5>
                            <p className="text-muted">See the available SMS credits on the configured provider account.</p>
                            <button type="button" className="btn btn-primary" onClick={checkBalance} disabled={balanceLoading}>
                                {balanceLoading ? <><span className="spinner-border spinner-border-sm me-2" role="status" />Checking balance…</> : "Refresh balance"}
                            </button>
                            {balance && (() => {
                                const credits = getBalanceCredits(balance);
                                const providerMessage = getBalanceMessage(balance);
                                const responseCode = getBalanceResponseCode(balance);
                                const isLow = credits !== null && smsSettings?.lowCreditAlertsEnabled
                                    && credits <= smsSettings.lowCreditThreshold;
                                const failed = responseCode !== null && responseCode !== 200;
                                return (
                                    <div className={`card mt-4 border-${failed ? "danger" : isLow ? "warning" : "success"}`}>
                                        <div className="card-body d-flex align-items-center gap-3">
                                            <div className={`rounded-circle bg-${failed ? "danger" : isLow ? "warning" : "success"} bg-opacity-10 p-3`}>
                                                <i className={`bi ${failed ? "bi-exclamation-triangle" : "bi-chat-dots"} fs-3 text-${failed ? "danger" : isLow ? "warning" : "success"}`} />
                                            </div>
                                            <div>
                                                <div className="text-muted small">Available SMS credits</div>
                                                {credits !== null
                                                    ? <div className="fs-2 fw-semibold">{credits.toLocaleString()}</div>
                                                    : <div className="fw-semibold">{failed ? "Balance check failed" : "Balance response received"}</div>}
                                                <div className={`small ${failed || isLow ? "text-warning-emphasis" : "text-muted"}`}>
                                                    {isLow
                                                        ? `Credits are at or below your configured threshold of ${smsSettings.lowCreditThreshold}.`
                                                        : providerMessage || (credits === null
                                                            ? "The provider did not include a readable credit count."
                                                            : "Your SMS account balance is up to date.")}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}
                        </section>}
                    </div>
                </div>
            </div>

            {pickerOpen && <div className="modal d-block" role="dialog" aria-modal="true" aria-labelledby="contactPickerTitle"
                style={{ backgroundColor: "rgba(0,0,0,.5)" }}>
                <div className="modal-dialog modal-dialog-centered modal-lg">
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 id="contactPickerTitle" className="modal-title">Choose CRM contacts</h5>
                            <button type="button" className="btn-close" onClick={() => setPickerOpen(false)} aria-label="Close" />
                        </div>
                        <div className="modal-body">
                            {pickerError && <div className="alert alert-danger">{pickerError}</div>}
                            <div className="d-flex gap-2 mb-3">
                                <input className="form-control" type="search" placeholder="Search this page by name, phone, or email"
                                    value={contactSearch} onChange={(event) => setContactSearch(event.target.value)} />
                                <button type="button" className="btn btn-outline-secondary" onClick={() => loadContactPage(contactPage)}>Refresh</button>
                            </div>
                            <div className="table-responsive" style={{ maxHeight: "50vh" }}>
                                <table className="table table-sm table-hover align-middle">
                                    <thead><tr><th aria-label="Select" /><th>Name</th><th>Phone</th><th>Email</th></tr></thead>
                                    <tbody>
                                        {filteredContacts.map((contact) => {
                                            const selected = pickerRecipients.some((recipient) => recipient.contactId === contact.id);
                                            return <tr key={contact.id}>
                                                <td><input type="checkbox" className="form-check-input" checked={selected} disabled={!contact.phone}
                                                    onChange={() => addOrRemoveRecipient(contact)} aria-label={`Select ${getContactName(contact)}`} /></td>
                                                <td>{getContactName(contact) || "Unnamed contact"}</td>
                                                <td>{contact.phone || "—"}</td>
                                                <td>{contact.email || "—"}</td>
                                            </tr>;
                                        })}
                                        {!pickerBusy && filteredContacts.length === 0 && <tr><td colSpan="4" className="text-center text-muted">No contacts on this page.</td></tr>}
                                    </tbody>
                                </table>
                            </div>
                            {pickerBusy && <div className="text-center py-2"><span className="spinner-border spinner-border-sm" role="status" /></div>}
                            <div className="d-flex justify-content-between align-items-center mt-2">
                                <button type="button" className="btn btn-outline-secondary btn-sm" disabled={contactPage <= 0 || pickerBusy}
                                    onClick={() => loadContactPage(contactPage - 1)}>Previous</button>
                                <span className="small text-muted">Page {contactPage + 1} of {Math.max(contactPageCount, 1)}</span>
                                <button type="button" className="btn btn-outline-secondary btn-sm"
                                    disabled={pickerBusy || contactPage + 1 >= contactPageCount}
                                    onClick={() => loadContactPage(contactPage + 1)}>Next</button>
                            </div>
                            <div className="small text-muted mt-2">{pickerRecipients.length} contacts selected across pages.</div>
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="btn btn-primary" onClick={() => setPickerOpen(false)}>Done</button>
                        </div>
                    </div>
                </div>
            </div>}

            {confirmation && <>
                <div className="modal fade show d-block" role="dialog" aria-modal="true" aria-labelledby="smsConfirmationTitle"
                    tabIndex="-1">
                    <div className="modal-dialog modal-dialog-centered">
                        <div className="modal-content">
                            <div className="modal-header">
                                <h5 id="smsConfirmationTitle" className="modal-title">{confirmation.title}</h5>
                                <button type="button" className="btn-close" aria-label="Close"
                                    disabled={confirmationBusy} onClick={() => setConfirmation(null)} />
                            </div>
                            <div className="modal-body">{confirmation.message}</div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-secondary" disabled={confirmationBusy}
                                    onClick={() => setConfirmation(null)}>Close</button>
                                <button type="button" className={`btn btn-${confirmation.confirmVariant}`}
                                    disabled={confirmationBusy || sending}
                                    onClick={runConfirmation}>
                                    {confirmationBusy || sending ? "Working…" : confirmation.confirmLabel}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="modal-backdrop fade show" />
            </>}
        </>
    );
};

const CampaignTable = ({ campaigns, expandedCampaignId, onToggle, onCancel }) => (
    <div className="table-responsive">
        <table className="table table-striped align-middle">
            <thead>
                <tr>
                    <th>Name</th>
                    <th>Message</th>
                    <th>{onCancel ? "Next send" : "Created"}</th>
                    <th>Recipients</th>
                    <th>Status</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                {campaigns.map((campaign) => <CampaignRows key={campaign.id} campaign={campaign}
                    expanded={expandedCampaignId === campaign.id} onToggle={onToggle} onCancel={onCancel} />)}
                {campaigns.length === 0 && <tr><td colSpan="6" className="text-center text-muted">No campaigns yet.</td></tr>}
            </tbody>
        </table>
    </div>
);

const CampaignRows = ({ campaign, expanded, onToggle, onCancel }) => <>
    <tr>
        <td>{campaign.name}{campaign.calendarEventTitle && <div className="small text-muted">Event: {campaign.calendarEventTitle}</div>}</td>
        <td style={{ maxWidth: 280 }} className="text-truncate" title={campaign.message}>{campaign.message}</td>
        <td>{formatDate(onCancel ? campaign.nextRunAt : campaign.createdAt)}</td>
        <td>{campaign.sentCount}/{campaign.recipientCount} accepted{campaign.failedCount > 0 ? ` · ${campaign.failedCount} failed` : ""}</td>
        <td><span className={`badge ${statusClass(campaign.status)}`}>{campaign.status}</span></td>
        <td className="text-nowrap">
            <button type="button" className="btn btn-sm btn-outline-primary me-2" onClick={() => onToggle(campaign.id)}>
                {expanded ? "Hide details" : "Details"}
            </button>
            {onCancel && campaign.status === "SCHEDULED" && <button type="button" className="btn btn-sm btn-outline-danger"
                onClick={() => onCancel(campaign)}>Cancel</button>}
        </td>
    </tr>
    {expanded && <tr>
        <td colSpan="6">
            {campaign.recurrenceRule && <div className="small text-muted mb-2">Repeats: {campaign.recurrenceRule.replaceAll(";", " · ")}</div>}
            <div className="table-responsive">
                <table className="table table-sm mb-0">
                    <thead><tr><th>Recipient</th><th>Mobile</th><th>Status</th><th>Message ID</th><th>Error</th></tr></thead>
                    <tbody>
                        {(campaign.recipients || []).map((recipient) => <tr key={recipient.id}>
                            <td>{recipient.name || "—"}</td>
                            <td>{recipient.mobile}</td>
                            <td>{recipient.status}</td>
                            <td>{recipient.providerMessageId || "—"}</td>
                            <td>{recipient.error || "—"}</td>
                        </tr>)}
                    </tbody>
                </table>
            </div>
        </td>
    </tr>}
</>;

export default withAuth(Page);
