'use client'

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    createBusinessCalendar,
    createCalendarEvent,
    deleteBusinessCalendar,
    deleteCalendarEvent,
    getBusinessCalendars,
    getCalendarEvents,
    getEventCalendarCountries,
    updateBusinessCalendar,
    updateCalendarEvent
} from "../../../../lib/service/model";

const createEmptyEventForm = (calendarId = "", initialDate = "") => ({
    calendarId: calendarId ? String(calendarId) : "",
    title: "",
    description: "",
    category: "PROMOTION",
    startDate: initialDate,
    startTime: "09:00",
    endDate: initialDate,
    endTime: "10:00",
    allDay: false,
    repeatFrequency: "NONE",
    repeatInterval: 1,
    repeatDays: [],
    repeatEnd: "NEVER",
    repeatEndDate: initialDate,
    repeatCount: 10
});

const weekdays = [
    { code: "SU", label: "Sun" },
    { code: "MO", label: "Mon" },
    { code: "TU", label: "Tue" },
    { code: "WE", label: "Wed" },
    { code: "TH", label: "Thu" },
    { code: "FR", label: "Fri" },
    { code: "SA", label: "Sat" }
];

const getRecurrenceValues = (rule, startAt) => {
    if (!rule) {
        return {
            repeatFrequency: "NONE",
            repeatInterval: 1,
            repeatDays: [],
            repeatEnd: "NEVER",
            repeatEndDate: startAt.slice(0, 10),
            repeatCount: 10
        };
    }

    const parts = Object.fromEntries(
        rule.replace(/^RRULE:/i, "").split(";").map((part) => {
            const [key, ...valueParts] = part.split("=");
            return [key.toUpperCase(), valueParts.join("=")];
        })
    );
    const supportedFrequencies = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"];
    const supportedParts = ["FREQ", "INTERVAL", "BYDAY", "COUNT", "UNTIL"];
    const hasUnsupportedParts = Object.keys(parts).some((key) => !supportedParts.includes(key));
    const hasUnsupportedWeekdays = parts.BYDAY && (
        parts.FREQ !== "WEEKLY" || parts.BYDAY.split(",").some((day) => !weekdays.some(({ code }) => code === day))
    );
    const frequency = supportedFrequencies.includes(parts.FREQ) && !hasUnsupportedParts && !hasUnsupportedWeekdays
        ? parts.FREQ
        : "CUSTOM";
    const untilDate = parts.UNTIL?.match(/^(\d{4})(\d{2})(\d{2})/)?.slice(1).join("-");
    return {
        repeatFrequency: frequency,
        repeatInterval: Math.max(1, Number(parts.INTERVAL) || 1),
        repeatDays: parts.BYDAY
            ? parts.BYDAY.split(",").map((day) => day.replace(/^[-+]?\d+/, ""))
            : [],
        repeatEnd: parts.COUNT ? "AFTER" : parts.UNTIL ? "ON" : "NEVER",
        repeatEndDate: untilDate || startAt.slice(0, 10),
        repeatCount: Math.max(1, Number(parts.COUNT) || 10)
    };
};

const buildRecurrenceRule = (form) => {
    if (form.repeatFrequency === "NONE") {
        return null;
    }
    if (form.repeatFrequency === "CUSTOM") {
        return form.originalRecurrenceRule || null;
    }

    const parts = [`FREQ=${form.repeatFrequency}`];
    if (Number(form.repeatInterval) > 1) {
        parts.push(`INTERVAL=${Number(form.repeatInterval)}`);
    }
    if (form.repeatFrequency === "WEEKLY" && form.repeatDays.length > 0) {
        parts.push(`BYDAY=${form.repeatDays.join(",")}`);
    }
    if (form.repeatEnd === "AFTER") {
        parts.push(`COUNT=${Number(form.repeatCount)}`);
    } else if (form.repeatEnd === "ON") {
        parts.push(`UNTIL=${form.repeatEndDate.replaceAll("-", "")}T235959`);
    }
    return parts.join(";");
};

const getRecurrenceLabel = (event) => {
    const values = getRecurrenceValues(event.recurrenceRule, event.seriesStartAt);
    if (values.repeatFrequency === "CUSTOM") {
        return "Recurring series";
    }

    const units = {
        DAILY: ["day", "days"],
        WEEKLY: ["week", "weeks"],
        MONTHLY: ["month", "months"],
        YEARLY: ["year", "years"]
    };
    const [singular, plural] = units[values.repeatFrequency] || ["", ""];
    let label = `Every ${values.repeatInterval === 1 ? singular : `${values.repeatInterval} ${plural}`}`;
    if (values.repeatFrequency === "WEEKLY" && values.repeatDays.length > 0) {
        label += ` on ${values.repeatDays.map((code) =>
            weekdays.find((day) => day.code === code)?.label || code
        ).join(", ")}`;
    }
    if (values.repeatEnd === "AFTER") {
        label += `, ${values.repeatCount} times`;
    } else if (values.repeatEnd === "ON") {
        label += `, until ${values.repeatEndDate}`;
    }
    return label;
};

const getDateString = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

const getLocalDateTime = (date, time) => `${date}T${time}:00`;

const getErrorMessage = (result, fallback) => result?.message || fallback;

export default function EventCalendarSetting() {
    const [countries, setCountries] = useState([]);
    const [calendars, setCalendars] = useState([]);
    const [events, setEvents] = useState([]);
    const [displayMonth, setDisplayMonth] = useState(() => {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    });
    const [calendarFilter, setCalendarFilter] = useState("");
    const [eventSearch, setEventSearch] = useState("");
    const [eventPage, setEventPage] = useState(1);
    const [selectedCalendarDay, setSelectedCalendarDay] = useState(null);
    const [pendingDeleteEvent, setPendingDeleteEvent] = useState(null);
    const [deletingEvent, setDeletingEvent] = useState(false);
    const [calendarForm, setCalendarForm] = useState({
        countryCode: "",
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        defaultCalendar: true,
        publicHolidaysEnabled: true
    });
    const [editingCalendar, setEditingCalendar] = useState(null);
    const [eventForm, setEventForm] = useState(() => createEmptyEventForm());
    const [editingEvent, setEditingEvent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [statusMessage, setStatusMessage] = useState("");

    const loadCalendars = useCallback(async () => {
        const [countryResult, calendarResult] = await Promise.all([
            getEventCalendarCountries(),
            getBusinessCalendars()
        ]);
        if (countryResult?.message || calendarResult?.message) {
            setErrorMessage(countryResult?.message || calendarResult?.message);
            return false;
        }
        setCountries(countryResult);
        setCalendars(calendarResult);
        setErrorMessage("");
        return true;
    }, []);

    const loadEvents = useCallback(async () => {
        const firstOfMonth = new Date(displayMonth.getFullYear(), displayMonth.getMonth(), 1);
        const gridStart = new Date(firstOfMonth);
        gridStart.setDate(firstOfMonth.getDate() - firstOfMonth.getDay());
        const gridEnd = new Date(gridStart);
        gridEnd.setDate(gridStart.getDate() + 41);
        const result = await getCalendarEvents(
            getDateString(gridStart),
            getDateString(gridEnd),
            calendarFilter || undefined
        );
        if (result?.message) {
            setErrorMessage(result.message);
            setEvents([]);
            return;
        }
        setEvents(result);
        setErrorMessage("");
    }, [calendarFilter, displayMonth]);

    useEffect(() => {
        const initialize = async () => {
            setLoading(true);
            await loadCalendars();
            setLoading(false);
        };
        initialize();
    }, [loadCalendars]);

    useEffect(() => {
        loadEvents();
    }, [loadEvents]);

    const monthTitle = useMemo(
        () => new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(displayMonth),
        [displayMonth]
    );

    const calendarWeeks = useMemo(() => {
        const firstOfMonth = new Date(displayMonth.getFullYear(), displayMonth.getMonth(), 1);
        const gridStart = new Date(firstOfMonth);
        gridStart.setDate(firstOfMonth.getDate() - firstOfMonth.getDay());
        return Array.from({ length: 6 }, (_, weekIndex) =>
            Array.from({ length: 7 }, (_, dayIndex) => {
                const date = new Date(gridStart);
                date.setDate(gridStart.getDate() + weekIndex * 7 + dayIndex);
                const dateString = getDateString(date);
                return {
                    date,
                    dateString,
                    inMonth: date.getMonth() === displayMonth.getMonth(),
                    events: events.filter((calendarEvent) =>
                        calendarEvent.startAt.slice(0, 10) <= dateString
                        && calendarEvent.endAt.slice(0, 10) >= dateString
                    )
                };
            })
        );
    }, [displayMonth, events]);

    const visibleMonthEvents = useMemo(() => {
        const firstDay = getDateString(new Date(displayMonth.getFullYear(), displayMonth.getMonth(), 1));
        const lastDay = getDateString(new Date(displayMonth.getFullYear(), displayMonth.getMonth() + 1, 0));
        const monthEvents = events.filter((calendarEvent) =>
            calendarEvent.startAt.slice(0, 10) <= lastDay
            && calendarEvent.endAt.slice(0, 10) >= firstDay
        );
        const uniqueEvents = new Map();
        monthEvents.forEach((calendarEvent) => {
            if (!uniqueEvents.has(calendarEvent.id)) {
                uniqueEvents.set(calendarEvent.id, calendarEvent);
            }
        });
        return [...uniqueEvents.values()];
    }, [displayMonth, events]);

    const filteredMonthEvents = useMemo(() => {
        const query = eventSearch.trim().toLocaleLowerCase();
        if (!query) {
            return visibleMonthEvents;
        }
        return visibleMonthEvents.filter((calendarEvent) => {
            const searchableText = [
                calendarEvent.title,
                calendarEvent.description,
                calendarEvent.countryName,
                calendarEvent.category.replaceAll("_", " "),
                calendarEvent.recurrenceRule ? getRecurrenceLabel(calendarEvent) : "",
                calendarEvent.startAt
            ].filter(Boolean).join(" ").toLocaleLowerCase();
            return searchableText.includes(query);
        });
    }, [eventSearch, visibleMonthEvents]);

    const eventPageSize = 10;
    const eventPageCount = Math.max(1, Math.ceil(filteredMonthEvents.length / eventPageSize));
    const currentEventPage = Math.min(eventPage, eventPageCount);
    const paginatedEvents = filteredMonthEvents.slice(
        (currentEventPage - 1) * eventPageSize,
        currentEventPage * eventPageSize
    );
    const selectedDayEvents = selectedCalendarDay
        ? events.filter((calendarEvent) =>
            calendarEvent.startAt.slice(0, 10) <= selectedCalendarDay
            && calendarEvent.endAt.slice(0, 10) >= selectedCalendarDay
        )
        : [];

    useEffect(() => {
        setEventPage(1);
    }, [calendarFilter, displayMonth, eventSearch]);

    useEffect(() => {
        if (!selectedCalendarDay && !pendingDeleteEvent) {
            return undefined;
        }
        const handleKeyDown = (event) => {
            if (event.key === "Escape" && !deletingEvent) {
                setSelectedCalendarDay(null);
                setPendingDeleteEvent(null);
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [deletingEvent, pendingDeleteEvent, selectedCalendarDay]);

    const resetCalendarForm = () => {
        setCalendarForm({
            countryCode: "",
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
            defaultCalendar: true,
            publicHolidaysEnabled: true
        });
        setEditingCalendar(null);
    };

    const resetEventForm = () => {
        const defaultCalendar = calendars.find((calendar) => calendar.defaultCalendar) || calendars[0];
        setEventForm(createEmptyEventForm(defaultCalendar?.id, getDateString(new Date())));
        setEditingEvent(null);
    };

    const submitCalendar = async (event) => {
        event.preventDefault();
        setSaving(true);
        setErrorMessage("");
        setStatusMessage("");
        const result = editingCalendar
            ? await updateBusinessCalendar(editingCalendar.id, calendarForm)
            : await createBusinessCalendar(calendarForm);
        setSaving(false);
        if (result?.message) {
            setErrorMessage(getErrorMessage(result, "Could not save calendar."));
            return;
        }
        setStatusMessage(editingCalendar ? "Calendar updated." : "Calendar added.");
        resetCalendarForm();
        await loadCalendars();
        await loadEvents();
    };

    const editCalendar = (calendar) => {
        setEditingCalendar(calendar);
        setCalendarForm({
            countryCode: calendar.countryCode,
            timeZone: calendar.timeZone,
            defaultCalendar: calendar.defaultCalendar,
            publicHolidaysEnabled: calendar.publicHolidaysEnabled
        });
    };

    const removeCalendar = async (calendar) => {
        if (!window.confirm(`Delete the ${calendar.countryName} calendar and its custom events?`)) {
            return;
        }
        const result = await deleteBusinessCalendar(calendar.id);
        if (result?.message?.startsWith("Could not")) {
            setErrorMessage(result.message);
            return;
        }
        if (String(calendarFilter) === String(calendar.id)) {
            setCalendarFilter("");
        }
        setStatusMessage(`${calendar.countryName} calendar deleted.`);
        await loadCalendars();
        await loadEvents();
    };

    const submitEvent = async (event) => {
        event.preventDefault();
        setSaving(true);
        setErrorMessage("");
        setStatusMessage("");
        const payload = {
            calendarId: Number(eventForm.calendarId),
            title: eventForm.title,
            description: eventForm.description,
            category: eventForm.category,
            startAt: getLocalDateTime(
                eventForm.startDate,
                eventForm.allDay ? "00:00" : eventForm.startTime
            ),
            endAt: getLocalDateTime(
                eventForm.endDate || eventForm.startDate,
                eventForm.allDay ? "23:59" : eventForm.endTime
            ),
            allDay: eventForm.allDay,
            recurrenceRule: buildRecurrenceRule(eventForm)
        };
        const result = editingEvent
            ? await updateCalendarEvent(editingEvent.id, payload)
            : await createCalendarEvent(payload);
        setSaving(false);
        if (result?.message) {
            setErrorMessage(getErrorMessage(result, "Could not save event."));
            return;
        }
        setStatusMessage(editingEvent ? "Event updated." : "Event created.");
        resetEventForm();
        await loadEvents();
    };

    const editEvent = (calendarEvent) => {
        setEditingEvent(calendarEvent);
        const recurrenceValues = getRecurrenceValues(calendarEvent.recurrenceRule, calendarEvent.seriesStartAt);
        setEventForm({
            calendarId: String(calendarEvent.calendarId),
            title: calendarEvent.title,
            description: calendarEvent.description || "",
            category: calendarEvent.category,
            startDate: calendarEvent.seriesStartAt.slice(0, 10),
            startTime: calendarEvent.seriesStartAt.slice(11, 16),
            endDate: calendarEvent.seriesEndAt.slice(0, 10),
            endTime: calendarEvent.seriesEndAt.slice(11, 16),
            allDay: calendarEvent.allDay,
            ...recurrenceValues,
            originalRecurrenceRule: recurrenceValues.repeatFrequency === "CUSTOM"
                ? calendarEvent.recurrenceRule
                : undefined
        });
    };

    const removeEvent = (calendarEvent) => {
        setErrorMessage("");
        setPendingDeleteEvent(calendarEvent);
    };

    const confirmDeleteEvent = async () => {
        if (!pendingDeleteEvent) {
            return;
        }
        setDeletingEvent(true);
        const result = await deleteCalendarEvent(pendingDeleteEvent.id);
        setDeletingEvent(false);
        if (result?.message?.startsWith("Could not")) {
            setErrorMessage(result.message);
            return;
        }
        setPendingDeleteEvent(null);
        setStatusMessage(pendingDeleteEvent.recurrenceRule ? "Event series deleted." : "Event deleted.");
        await loadEvents();
    };

    const eventCalendar = calendars.find((calendar) => String(calendar.id) === eventForm.calendarId);

    return (
        <div className="row mt-3">
            {errorMessage && <div className="alert alert-danger" role="alert">{errorMessage}</div>}
            {statusMessage && <div className="alert alert-success" role="status">{statusMessage}</div>}
            {loading ? (
                <div className="col-12"><p>Loading country calendars…</p></div>
            ) : (
                <>
                    <div className="col-xl-4">
                        <div className="card">
                            <div className="card-body">
                                <h6 className="tc-card-header">{editingCalendar ? "Edit country calendar" : "Add country calendar"}</h6>
                                <hr />
                                <form onSubmit={submitCalendar}>
                                    <div className="mb-3">
                                        <label className="form-label" htmlFor="calendar-country">Country</label>
                                        <select
                                            id="calendar-country"
                                            className="form-select"
                                            value={calendarForm.countryCode}
                                            onChange={(event) => setCalendarForm((form) => ({
                                                ...form,
                                                countryCode: event.target.value
                                            }))}
                                            required
                                            disabled={Boolean(editingCalendar)}
                                        >
                                            <option value="">Select a country…</option>
                                            {countries
                                                .filter((country) => !calendars.some((calendar) =>
                                                    calendar.countryCode === country.code
                                                    && calendar.id !== editingCalendar?.id))
                                                .map((country) => (
                                                    <option key={country.code} value={country.code}>
                                                        {country.name} ({country.code})
                                                    </option>
                                                ))}
                                        </select>
                                    </div>
                                    <div className="mb-3">
                                        <label className="form-label" htmlFor="calendar-timezone">Time zone (IANA)</label>
                                        <input
                                            id="calendar-timezone"
                                            className="form-control"
                                            value={calendarForm.timeZone}
                                            onChange={(event) => setCalendarForm((form) => ({
                                                ...form,
                                                timeZone: event.target.value
                                            }))}
                                            placeholder="Africa/Nairobi"
                                            required
                                            maxLength={64}
                                        />
                                    </div>
                                    <div className="form-check mb-2">
                                        <input
                                            id="calendar-default"
                                            className="form-check-input"
                                            type="checkbox"
                                            checked={calendarForm.defaultCalendar}
                                            onChange={(event) => setCalendarForm((form) => ({
                                                ...form,
                                                defaultCalendar: event.target.checked
                                            }))}
                                        />
                                        <label className="form-check-label" htmlFor="calendar-default">
                                            Include in default calendar view
                                        </label>
                                    </div>
                                    <div className="form-check mb-3">
                                        <input
                                            id="calendar-holidays"
                                            className="form-check-input"
                                            type="checkbox"
                                            checked={calendarForm.publicHolidaysEnabled}
                                            onChange={(event) => setCalendarForm((form) => ({
                                                ...form,
                                                publicHolidaysEnabled: event.target.checked
                                            }))}
                                        />
                                        <label className="form-check-label" htmlFor="calendar-holidays">
                                            Show built-in public holidays
                                        </label>
                                    </div>
                                    <div className="d-flex gap-2">
                                        <button className="btn btn-primary" type="submit" disabled={saving}>
                                            {editingCalendar ? "Save calendar" : "Add calendar"}
                                        </button>
                                        {editingCalendar && (
                                            <button className="btn btn-secondary" type="button" onClick={resetCalendarForm}>
                                                Cancel
                                            </button>
                                        )}
                                    </div>
                                </form>
                            </div>
                        </div>

                        <div className="card">
                            <div className="card-body">
                                <h6 className="tc-card-header">Country calendars</h6>
                                <hr />
                                {calendars.length === 0 ? (
                                    <p className="text-muted mb-0">Add a country calendar to view its public holidays and create events.</p>
                                ) : (
                                    <div className="list-group">
                                        {calendars.map((calendar) => (
                                            <div className="list-group-item" key={calendar.id}>
                                                <div className="d-flex justify-content-between align-items-start gap-2">
                                                    <div>
                                                        <strong>{calendar.countryName}</strong>
                                                        <div className="small text-muted">{calendar.timeZone}</div>
                                                        <div className="mt-1">
                                                            {calendar.defaultCalendar && <span className="badge bg-primary me-1">Default</span>}
                                                            {calendar.publicHolidaysEnabled && <span className="badge bg-info text-dark">Public holidays</span>}
                                                        </div>
                                                    </div>
                                                    <div className="d-flex gap-1">
                                                        <button
                                                            className="btn btn-sm btn-outline-primary"
                                                            type="button"
                                                            onClick={() => editCalendar(calendar)}
                                                            aria-label={`Edit ${calendar.countryName} calendar`}
                                                        >
                                                            <i className="bi bi-pencil-square"></i>
                                                        </button>
                                                        <button
                                                            className="btn btn-sm btn-outline-danger"
                                                            type="button"
                                                            onClick={() => removeCalendar(calendar)}
                                                            aria-label={`Delete ${calendar.countryName} calendar`}
                                                        >
                                                            <i className="bi bi-trash3-fill"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="col-xl-8">
                        <div className="card">
                            <div className="card-body">
                                <h6 className="tc-card-header">{editingEvent ? "Edit event" : "Create event"}</h6>
                                <hr />
                                {calendars.length === 0 ? (
                                    <p className="text-muted mb-0">Add a country calendar before creating events.</p>
                                ) : (
                                    <form onSubmit={submitEvent}>
                                        <div className="row g-3">
                                            <div className="col-md-6">
                                                <label className="form-label" htmlFor="event-calendar">Country calendar</label>
                                                <select
                                                    id="event-calendar"
                                                    className="form-select"
                                                    value={eventForm.calendarId}
                                                    onChange={(event) => setEventForm((form) => ({
                                                        ...form,
                                                        calendarId: event.target.value
                                                    }))}
                                                    required
                                                >
                                                    <option value="">Select a calendar…</option>
                                                    {calendars.map((calendar) => (
                                                        <option key={calendar.id} value={calendar.id}>
                                                            {calendar.countryName}
                                                        </option>
                                                    ))}
                                                </select>
                                                {eventCalendar && (
                                                    <div className="form-text">Event times use {eventCalendar.timeZone}.</div>
                                                )}
                                            </div>
                                            <div className="col-md-6">
                                                <label className="form-label" htmlFor="event-category">Event type</label>
                                                <select
                                                    id="event-category"
                                                    className="form-select"
                                                    value={eventForm.category}
                                                    onChange={(event) => setEventForm((form) => ({
                                                        ...form,
                                                        category: event.target.value
                                                    }))}
                                                >
                                                    <option value="PROMOTION">Promotion</option>
                                                    <option value="MEETING">Meeting</option>
                                                    <option value="REMINDER">Reminder</option>
                                                    <option value="OTHER">Other</option>
                                                </select>
                                            </div>
                                            <div className="col-12">
                                                <label className="form-label" htmlFor="event-title">Event name</label>
                                                <input
                                                    id="event-title"
                                                    className="form-control"
                                                    value={eventForm.title}
                                                    onChange={(event) => setEventForm((form) => ({
                                                        ...form,
                                                        title: event.target.value
                                                    }))}
                                                    maxLength={160}
                                                    required
                                                />
                                            </div>
                                            <div className="col-12">
                                                <label className="form-label" htmlFor="event-description">Description</label>
                                                <textarea
                                                    id="event-description"
                                                    className="form-control"
                                                    rows="2"
                                                    value={eventForm.description}
                                                    onChange={(event) => setEventForm((form) => ({
                                                        ...form,
                                                        description: event.target.value
                                                    }))}
                                                    maxLength={4000}
                                                />
                                            </div>
                                            <div className="col-12">
                                                <label className="form-label" htmlFor="event-repeat-frequency">Repeat</label>
                                                <select
                                                    id="event-repeat-frequency"
                                                    className="form-select"
                                                    value={eventForm.repeatFrequency}
                                                    disabled={eventForm.repeatFrequency === "CUSTOM"}
                                                    onChange={(event) => {
                                                        const repeatFrequency = event.target.value;
                                                        setEventForm((form) => ({
                                                            ...form,
                                                            repeatFrequency,
                                                            repeatDays: repeatFrequency === "WEEKLY" && form.repeatDays.length === 0
                                                                ? [weekdays[form.startDate
                                                                    ? new Date(`${form.startDate}T00:00:00`).getDay()
                                                                    : new Date().getDay()].code]
                                                                : form.repeatDays
                                                        }));
                                                    }}
                                                >
                                                    <option value="NONE">Does not repeat</option>
                                                    <option value="DAILY">Every day</option>
                                                    <option value="WEEKLY">Every week</option>
                                                    <option value="MONTHLY">Every month</option>
                                                    <option value="YEARLY">Every year</option>
                                                    {eventForm.repeatFrequency === "CUSTOM" && (
                                                        <option value="CUSTOM">Other schedule (kept as is)</option>
                                                    )}
                                                </select>
                                                {eventForm.repeatFrequency === "CUSTOM" && (
                                                    <div className="form-text">
                                                        This event uses a schedule that can’t be changed with these options. Its dates and times are kept as is.
                                                    </div>
                                                )}
                                                {eventForm.repeatFrequency !== "NONE" && eventForm.repeatFrequency !== "CUSTOM" && (
                                                    <div className="form-text">
                                                        Changes apply to the whole series. Each event uses the start time set below.
                                                    </div>
                                                )}
                                            </div>
                                            {eventForm.repeatFrequency !== "NONE" && (
                                                <>
                                                    {eventForm.repeatFrequency !== "CUSTOM" && (
                                                        <div className="col-md-6">
                                                            <label className="form-label" htmlFor="event-repeat-interval">
                                                                Repeat every
                                                            </label>
                                                            <div className="input-group">
                                                                <input
                                                                    id="event-repeat-interval"
                                                                    className="form-control"
                                                                    type="number"
                                                                    min="1"
                                                                    max="999"
                                                                    required
                                                                    value={eventForm.repeatInterval}
                                                                    onChange={(event) => setEventForm((form) => ({
                                                                        ...form,
                                                                        repeatInterval: event.target.value
                                                                    }))}
                                                                />
                                                                <span className="input-group-text">
                                                                    {eventForm.repeatFrequency === "DAILY" ? "day(s)"
                                                                        : eventForm.repeatFrequency === "WEEKLY" ? "week(s)"
                                                                            : eventForm.repeatFrequency === "MONTHLY" ? "month(s)"
                                                                                : "year(s)"}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    )}
                                                    {eventForm.repeatFrequency === "WEEKLY" && (
                                                        <fieldset className="col-12">
                                                            <legend className="form-label fs-6">Repeat on</legend>
                                                            <div className="d-flex flex-wrap gap-3">
                                                                {weekdays.map((weekday) => (
                                                                    <label className="form-check" key={weekday.code}>
                                                                        <input
                                                                            className="form-check-input"
                                                                            type="checkbox"
                                                                            checked={eventForm.repeatDays.includes(weekday.code)}
                                                                            onChange={(event) => setEventForm((form) => ({
                                                                                ...form,
                                                                                repeatDays: event.target.checked
                                                                                    ? [...form.repeatDays, weekday.code]
                                                                                    : form.repeatDays.length > 1
                                                                                        ? form.repeatDays.filter((day) => day !== weekday.code)
                                                                                        : form.repeatDays
                                                                            }))}
                                                                        />
                                                                        <span className="form-check-label">{weekday.label}</span>
                                                                    </label>
                                                                ))}
                                                            </div>
                                                        </fieldset>
                                                    )}
                                                    {eventForm.repeatFrequency !== "CUSTOM" && (
                                                        <>
                                                            <div className="col-md-6">
                                                                <label className="form-label" htmlFor="event-repeat-end">Ends</label>
                                                                <select
                                                                    id="event-repeat-end"
                                                                    className="form-select"
                                                                    value={eventForm.repeatEnd}
                                                                    onChange={(event) => setEventForm((form) => ({
                                                                        ...form,
                                                                        repeatEnd: event.target.value
                                                                    }))}
                                                                >
                                                                    <option value="NEVER">Never</option>
                                                                    <option value="ON">On a date</option>
                                                                    <option value="AFTER">After a number of events</option>
                                                                </select>
                                                            </div>
                                                            {eventForm.repeatEnd === "ON" && (
                                                                <div className="col-md-6">
                                                                    <label className="form-label" htmlFor="event-repeat-end-date">End date</label>
                                                                    <input
                                                                        id="event-repeat-end-date"
                                                                        className="form-control"
                                                                        type="date"
                                                                        min={eventForm.startDate}
                                                                        value={eventForm.repeatEndDate}
                                                                        onChange={(event) => setEventForm((form) => ({
                                                                            ...form,
                                                                            repeatEndDate: event.target.value
                                                                        }))}
                                                                        required
                                                                    />
                                                                </div>
                                                            )}
                                                            {eventForm.repeatEnd === "AFTER" && (
                                                                <div className="col-md-6">
                                                                    <label className="form-label" htmlFor="event-repeat-count">
                                                                        Number of events
                                                                    </label>
                                                                    <input
                                                                        id="event-repeat-count"
                                                                        className="form-control"
                                                                        type="number"
                                                                        min="1"
                                                                        max="999"
                                                                        value={eventForm.repeatCount}
                                                                        onChange={(event) => setEventForm((form) => ({
                                                                            ...form,
                                                                            repeatCount: event.target.value
                                                                        }))}
                                                                        required
                                                                    />
                                                                </div>
                                                            )}
                                                        </>
                                                    )}
                                                </>
                                            )}
                                            <div className="col-md-6">
                                                <label className="form-label" htmlFor="event-start-date">Start date</label>
                                                <input
                                                    id="event-start-date"
                                                    className="form-control"
                                                    type="date"
                                                    disabled={eventForm.repeatFrequency === "CUSTOM"}
                                                    value={eventForm.startDate}
                                                    onChange={(event) => setEventForm((form) => ({
                                                        ...form,
                                                        startDate: event.target.value,
                                                        endDate: form.endDate || event.target.value
                                                    }))}
                                                    required
                                                />
                                            </div>
                                            {!eventForm.allDay && (
                                                <div className="col-md-6">
                                                    <label className="form-label" htmlFor="event-start-time">
                                                        {eventForm.category === "PROMOTION" ? "Start / send time" : "Start time"}
                                                    </label>
                                                    <input
                                                        id="event-start-time"
                                                        className="form-control"
                                                        type="time"
                                                        disabled={eventForm.repeatFrequency === "CUSTOM"}
                                                        value={eventForm.startTime}
                                                        onChange={(event) => setEventForm((form) => ({
                                                            ...form,
                                                            startTime: event.target.value
                                                        }))}
                                                        required
                                                    />
                                                    {eventForm.category === "PROMOTION" && (
                                                        <div className="form-text">
                                                            For a recurring promotion, this is when it is scheduled each time (for example, 5:00 PM).
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                            <div className="col-md-6">
                                                <label className="form-label" htmlFor="event-end-date">End date</label>
                                                <input
                                                    id="event-end-date"
                                                    className="form-control"
                                                    type="date"
                                                    disabled={eventForm.repeatFrequency === "CUSTOM"}
                                                    value={eventForm.endDate}
                                                    onChange={(event) => setEventForm((form) => ({
                                                        ...form,
                                                        endDate: event.target.value
                                                    }))}
                                                    required
                                                />
                                            </div>
                                            {!eventForm.allDay && (
                                                <div className="col-md-6">
                                                    <label className="form-label" htmlFor="event-end-time">End time</label>
                                                    <input
                                                        id="event-end-time"
                                                        className="form-control"
                                                        type="time"
                                                        disabled={eventForm.repeatFrequency === "CUSTOM"}
                                                        value={eventForm.endTime}
                                                        onChange={(event) => setEventForm((form) => ({
                                                            ...form,
                                                            endTime: event.target.value
                                                        }))}
                                                        required
                                                    />
                                                </div>
                                            )}
                                            <div className="col-12 form-check ms-2">
                                                <input
                                                    id="event-all-day"
                                                    className="form-check-input"
                                                    type="checkbox"
                                                    disabled={eventForm.repeatFrequency === "CUSTOM"}
                                                    checked={eventForm.allDay}
                                                    onChange={(event) => setEventForm((form) => ({
                                                        ...form,
                                                        allDay: event.target.checked
                                                    }))}
                                                />
                                                <label className="form-check-label" htmlFor="event-all-day">All-day event</label>
                                            </div>
                                            <div className="col-12 d-flex gap-2">
                                                <button className="btn btn-primary" type="submit" disabled={saving}>
                                                    {editingEvent ? "Save event" : "Add event"}
                                                </button>
                                                {editingEvent && (
                                                    <button className="btn btn-secondary" type="button" onClick={resetEventForm}>
                                                        Cancel
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </form>
                                )}
                            </div>
                        </div>

                        <div className="card">
                            <div className="card-body">
                                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                                    <h6 className="tc-card-header mb-0">Calendar events</h6>
                                    <div className="d-flex align-items-center gap-2">
                                        <button
                                            className="btn btn-sm btn-outline-secondary"
                                            type="button"
                                            onClick={() => setDisplayMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}
                                            aria-label="Previous month"
                                        >
                                            <i className="bi bi-chevron-left"></i>
                                        </button>
                                        <strong>{monthTitle}</strong>
                                        <button
                                            className="btn btn-sm btn-outline-secondary"
                                            type="button"
                                            onClick={() => setDisplayMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))}
                                            aria-label="Next month"
                                        >
                                            <i className="bi bi-chevron-right"></i>
                                        </button>
                                    </div>
                                </div>
                                <div className="row mt-3 mb-3">
                                    <div className="col-md-6">
                                        <label className="form-label" htmlFor="event-calendar-filter">Show</label>
                                        <select
                                            id="event-calendar-filter"
                                            className="form-select"
                                            value={calendarFilter}
                                            onChange={(event) => setCalendarFilter(event.target.value)}
                                        >
                                            <option value="">Default country calendars</option>
                                            {calendars.map((calendar) => (
                                                <option key={calendar.id} value={calendar.id}>
                                                    {calendar.countryName}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                <div className="mb-4" style={{ maxWidth: "720px" }}>
                                    <div className="row row-cols-7 g-1 mb-1 text-center small fw-semibold">
                                        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((weekday) => (
                                            <div className="col" key={weekday}>{weekday}</div>
                                        ))}
                                    </div>
                                    {calendarWeeks.map((week, weekIndex) => (
                                        <div className="row row-cols-7 g-1 mb-1" key={weekIndex}>
                                            {week.map((day) => (
                                                <div className="col" key={day.dateString}>
                                                    <button
                                                        type="button"
                                                        className={`border rounded p-1 h-100 w-100 text-start ${day.inMonth ? "bg-white" : "bg-light text-muted"}`}
                                                        style={{ minHeight: "64px" }}
                                                        onClick={() => setSelectedCalendarDay(day.dateString)}
                                                        aria-label={`Show events for ${day.date.toLocaleDateString()}`}
                                                    >
                                                        <span className="small d-block text-end">{day.date.getDate()}</span>
                                                        {day.events.slice(0, 2).map((calendarEvent) => (
                                                            <span
                                                                className={`d-block small text-truncate rounded px-1 mt-1 ${
                                                                    calendarEvent.category === "PUBLIC_HOLIDAY"
                                                                        ? "bg-info-subtle"
                                                                        : calendarEvent.category === "PROMOTION"
                                                                            ? "bg-warning-subtle"
                                                                            : "bg-primary-subtle"
                                                                }`}
                                                                key={`${calendarEvent.id}-${calendarEvent.startAt}`}
                                                                title={`${calendarEvent.countryName}: ${calendarEvent.title}`}
                                                            >
                                                                {calendarEvent.title}
                                                            </span>
                                                        ))}
                                                        {day.events.length > 2 && (
                                                            <span className="small d-block text-muted">+{day.events.length - 2} more</span>
                                                        )}
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    ))}
                                </div>
                                <div className="row align-items-end g-2 mb-3">
                                    <div className="col-md-6">
                                        <label className="form-label" htmlFor="event-search">Search events</label>
                                        <input
                                            id="event-search"
                                            type="search"
                                            className="form-control"
                                            placeholder="Search by name, country, type, or description"
                                            value={eventSearch}
                                            onChange={(event) => setEventSearch(event.target.value)}
                                        />
                                    </div>
                                    <div className="col-md-6 text-md-end small text-muted">
                                        {filteredMonthEvents.length} {filteredMonthEvents.length === 1 ? "event" : "events"}
                                    </div>
                                </div>
                                {filteredMonthEvents.length === 0 ? (
                                    <p className="text-muted mb-0">
                                        {visibleMonthEvents.length === 0
                                            ? "No events for this month and calendar selection."
                                            : "No events match your search."}
                                    </p>
                                ) : (
                                    <>
                                        <div className="table-responsive">
                                            <table className="table table-striped table-bordered align-middle">
                                                <thead>
                                                    <tr>
                                                        <th scope="col">Date and time</th>
                                                        <th scope="col">Country</th>
                                                        <th scope="col">Event</th>
                                                        <th scope="col">Type</th>
                                                        <th scope="col">Actions</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {paginatedEvents.map((calendarEvent) => (
                                                        <tr key={calendarEvent.id}>
                                                            <td>
                                                                {calendarEvent.allDay
                                                                    ? calendarEvent.startAt.slice(0, 10)
                                                                    : `${calendarEvent.startAt.replace("T", " ").slice(0, 16)} (${calendarEvent.timeZone})`}
                                                                {calendarEvent.endAt.slice(0, 10) !== calendarEvent.startAt.slice(0, 10)
                                                                    && ` – ${calendarEvent.endAt.replace("T", " ").slice(0, 16)}`}
                                                            </td>
                                                            <td>{calendarEvent.countryName}</td>
                                                            <td>
                                                                <strong>{calendarEvent.title}</strong>
                                                                {calendarEvent.description && <div className="small text-muted">{calendarEvent.description}</div>}
                                                                {calendarEvent.builtIn && <span className="badge bg-info text-dark mt-1">Public holiday</span>}
                                                                {calendarEvent.recurrenceRule && (
                                                                    <div className="small text-muted mt-1">
                                                                        {getRecurrenceLabel(calendarEvent)}
                                                                    </div>
                                                                )}
                                                            </td>
                                                            <td>{calendarEvent.category.replaceAll("_", " ")}</td>
                                                            <td>
                                                                {!calendarEvent.builtIn && (
                                                                    <div className="d-flex gap-1">
                                                                        <button
                                                                            className="btn btn-sm btn-outline-primary"
                                                                            type="button"
                                                                            onClick={() => editEvent(calendarEvent)}
                                                                            aria-label={`Edit ${calendarEvent.recurrenceRule ? "series" : "event"} ${calendarEvent.title}`}
                                                                        >
                                                                            {calendarEvent.recurrenceRule ? "Edit series" : <i className="bi bi-pencil-square"></i>}
                                                                        </button>
                                                                        <button
                                                                            className="btn btn-sm btn-outline-danger"
                                                                            type="button"
                                                                            onClick={() => removeEvent(calendarEvent)}
                                                                            aria-label={`Delete ${calendarEvent.recurrenceRule ? "series" : "event"} ${calendarEvent.title}`}
                                                                        >
                                                                            {calendarEvent.recurrenceRule ? "Delete series" : <i className="bi bi-trash3-fill"></i>}
                                                                        </button>
                                                                    </div>
                                                                )}
                                                                {calendarEvent.builtIn && <span className="text-muted">Built-in</span>}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                                            <span className="small text-muted">
                                                Showing {(currentEventPage - 1) * eventPageSize + 1}–
                                                {Math.min(currentEventPage * eventPageSize, filteredMonthEvents.length)} of {filteredMonthEvents.length}
                                            </span>
                                            <nav aria-label="Event list pages">
                                                <ul className="pagination pagination-sm mb-0">
                                                    <li className={`page-item ${currentEventPage === 1 ? "disabled" : ""}`}>
                                                        <button
                                                            className="page-link"
                                                            type="button"
                                                            disabled={currentEventPage === 1}
                                                            onClick={() => setEventPage((page) => Math.max(1, page - 1))}
                                                        >
                                                            Previous
                                                        </button>
                                                    </li>
                                                    {Array.from({ length: eventPageCount }, (_, index) => index + 1).map((page) => (
                                                        <li className={`page-item ${page === currentEventPage ? "active" : ""}`} key={page}>
                                                            <button
                                                                className="page-link"
                                                                type="button"
                                                                aria-current={page === currentEventPage ? "page" : undefined}
                                                                onClick={() => setEventPage(page)}
                                                            >
                                                                {page}
                                                            </button>
                                                        </li>
                                                    ))}
                                                    <li className={`page-item ${currentEventPage === eventPageCount ? "disabled" : ""}`}>
                                                        <button
                                                            className="page-link"
                                                            type="button"
                                                            disabled={currentEventPage === eventPageCount}
                                                            onClick={() => setEventPage((page) => Math.min(eventPageCount, page + 1))}
                                                        >
                                                            Next
                                                        </button>
                                                    </li>
                                                </ul>
                                            </nav>
                                        </div>
                                    </>
                                )}
                                {selectedCalendarDay && (
                                    <>
                                        <div
                                            className="modal fade show d-block"
                                            role="dialog"
                                            tabIndex="-1"
                                            aria-modal="true"
                                            aria-labelledby="calendar-day-modal-title"
                                            onClick={(event) => {
                                                if (event.target === event.currentTarget) {
                                                    setSelectedCalendarDay(null);
                                                }
                                            }}
                                        >
                                            <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable">
                                                <div className="modal-content">
                                                    <div className="modal-header">
                                                        <h2 className="modal-title fs-5" id="calendar-day-modal-title">
                                                            {new Date(`${selectedCalendarDay}T00:00:00`).toLocaleDateString(undefined, {
                                                                weekday: "long",
                                                                year: "numeric",
                                                                month: "long",
                                                                day: "numeric"
                                                            })}
                                                        </h2>
                                                        <button
                                                            type="button"
                                                            className="btn-close"
                                                            aria-label="Close"
                                                            onClick={() => setSelectedCalendarDay(null)}
                                                        />
                                                    </div>
                                                    <div className="modal-body">
                                                        {selectedDayEvents.length === 0 ? (
                                                            <p className="text-muted mb-0">No events scheduled for this day.</p>
                                                        ) : (
                                                            <ul className="list-group">
                                                                {selectedDayEvents.map((calendarEvent) => (
                                                                    <li className="list-group-item" key={`${calendarEvent.id}-${calendarEvent.startAt}`}>
                                                                        <div className="d-flex justify-content-between align-items-start gap-2">
                                                                            <strong>{calendarEvent.title}</strong>
                                                                            <span className="badge bg-secondary">
                                                                                {calendarEvent.allDay
                                                                                    ? "All day"
                                                                                    : calendarEvent.startAt.slice(11, 16)}
                                                                            </span>
                                                                        </div>
                                                                        <div className="small text-muted">
                                                                            {calendarEvent.countryName} · {calendarEvent.category.replaceAll("_", " ")}
                                                                            {!calendarEvent.allDay && ` · ${calendarEvent.timeZone}`}
                                                                        </div>
                                                                        {calendarEvent.description && (
                                                                            <div className="small mt-1">{calendarEvent.description}</div>
                                                                        )}
                                                                        {calendarEvent.recurrenceRule && (
                                                                            <div className="small text-muted mt-1">
                                                                                {getRecurrenceLabel(calendarEvent)}
                                                                            </div>
                                                                        )}
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        )}
                                                    </div>
                                                    <div className="modal-footer">
                                                        <button
                                                            type="button"
                                                            className="btn btn-secondary"
                                                            onClick={() => setSelectedCalendarDay(null)}
                                                        >
                                                            Close
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="modal-backdrop fade show" />
                                    </>
                                )}
                                {pendingDeleteEvent && (
                                    <>
                                        <div
                                            className="modal fade show d-block"
                                            role="dialog"
                                            tabIndex="-1"
                                            aria-modal="true"
                                            aria-labelledby="delete-calendar-event-title"
                                            onClick={(event) => {
                                                if (event.target === event.currentTarget && !deletingEvent) {
                                                    setPendingDeleteEvent(null);
                                                }
                                            }}
                                        >
                                            <div className="modal-dialog modal-dialog-centered">
                                                <div className="modal-content">
                                                    <div className="modal-header">
                                                        <h2 className="modal-title fs-5" id="delete-calendar-event-title">
                                                            {pendingDeleteEvent.recurrenceRule ? "Delete event series" : "Delete event"}
                                                        </h2>
                                                        <button
                                                            type="button"
                                                            className="btn-close"
                                                            aria-label="Close"
                                                            disabled={deletingEvent}
                                                            onClick={() => setPendingDeleteEvent(null)}
                                                        />
                                                    </div>
                                                    <div className="modal-body">
                                                        {errorMessage && <div className="alert alert-danger" role="alert">{errorMessage}</div>}
                                                        <p className="mb-0">
                                                            {pendingDeleteEvent.recurrenceRule
                                                                ? `Delete "${pendingDeleteEvent.title}" and all its scheduled occurrences?`
                                                                : `Delete "${pendingDeleteEvent.title}"?`}
                                                        </p>
                                                    </div>
                                                    <div className="modal-footer">
                                                        <button
                                                            type="button"
                                                            className="btn btn-secondary"
                                                            disabled={deletingEvent}
                                                            onClick={() => setPendingDeleteEvent(null)}
                                                        >
                                                            Cancel
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn btn-danger"
                                                            disabled={deletingEvent}
                                                            onClick={confirmDeleteEvent}
                                                        >
                                                            {deletingEvent ? "Deleting…" : "Delete"}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="modal-backdrop fade show" />
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
