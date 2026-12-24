import { baseServerUrl } from './setup';
import { getToken } from '../utils/util';

/*
======================

======================
*/


let dataFetch = async (url, dataName) => {

    let token = getToken("access");

    try {
        let response = await fetch(url, {
            method: "GET",
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        });

        let res = await response;

        if (!res.ok) {
            const errorBody = await response.json();
            console.error(`Error posting data: ${dataName}`, errorBody);

            let errorMessage = '';

            if (typeof errorBody === 'string') {
                errorMessage = errorBody;
            } else if (Array.isArray(errorBody)) {
                errorMessage = errorBody.join(' - ');
            } else if (typeof errorBody === 'object') {
                errorMessage = Object.entries(errorBody)
                    .map(([field, msg]) => `${field}: ${msg}`)
                    .join(' - ');
            } else {
                errorMessage = 'An unknown error occurred.';
            }

            return {
                message: `Could not fetch data: ${errorMessage}`,
                error: `Could not fetch data: ${errorMessage}`
            };
        }

        return res.json();

    } catch (error) {
        console.error(`Error getting ${dataName}:`, error);
        let returnVal = {
            "message": "Error getting data",
            "error": "Error getting data"
        };

        return returnVal;
    }
}

let dataPost = async (url, data, dataName, method) => {

    let token = getToken("access");

    let headers = { 'Authorization': `Bearer ${token}` };

    // Only set Content-Type if NOT FormData
    if (!(data instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
    }

    try {
        let response = await fetch(url, {
            method: method,
            headers: headers,
            // if headers Content-Type' is 'application/json then stringify the body
            body: (data instanceof FormData) ? data : JSON.stringify(data)
        });

        let res = await response;

        if (!res.ok) {
            const errorBody = await response.json();
            console.error(`Error posting data: ${dataName}`, errorBody);

            let errorMessage = '';

            if (typeof errorBody === 'string') {
                errorMessage = errorBody;
            } else if (Array.isArray(errorBody)) {
                errorMessage = errorBody.join(' - ');
            } else if (typeof errorBody === 'object') {
                errorMessage = Object.entries(errorBody)
                    .map(([field, msg]) => `${field}: ${msg}`)
                    .join(' - ');
            } else {
                errorMessage = 'An unknown error occurred.';
            }

            return {
                message: `Could not post data: ${errorMessage}`,
                error: `Could not post data: ${errorMessage}`
            };
        }

        return res.json();

    } catch (error) {
        console.error(`Error posting:  ${dataName}:`, error);
        let returnVal = {
            "message": "Error posting data",
            "error": "Error posting data"
        };

        return returnVal;
    }
}

let dataDeleteById = async (url, dataName) => {

    let token = getToken("access");

    try {
        let response = await fetch(url, {
            method: "DELETE",
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        });

        let res = await response;

        if (!res.ok) {
            const errorBody = await response.json();
            console.error(`Error posting data: ${dataName}`, errorBody);

            let errorMessage = '';

            if (typeof errorBody === 'string') {
                errorMessage = errorBody;
            } else if (Array.isArray(errorBody)) {
                errorMessage = errorBody.join(' - ');
            } else if (typeof errorBody === 'object') {
                errorMessage = Object.entries(errorBody)
                    .map(([field, msg]) => `${field}: ${msg}`)
                    .join(' - ');
            } else {
                errorMessage = 'An unknown error occurred.';
            }

            return {
                message: `Could not delete data: ${errorMessage}`,
                error: `Could not delete data: ${errorMessage}`
            };
        }

        return res.json();

    } catch (error) {
        console.error(`Error getting ${dataName}:`, error);
        let returnVal = {
            "message": "Error getting data",
            "error": "Error getting data"
        };

        return returnVal;
    }
}

function setCacheWithExpiry(key, data, ttl = 5 * 24 * 60 * 60 * 1000) { // Default: 5 days
    const item = {
        data,
        expiry: Date.now() + ttl
    };
    localStorage.setItem(key, JSON.stringify(item));
}

function getFromCache(key) {
    const itemStr = localStorage.getItem(key);
    if (!itemStr) return null;

    try {
        const item = JSON.parse(itemStr);
        if (Date.now() > item.expiry) {
            localStorage.removeItem(key); // Expired
            return null;
        }
        return item.data;
    } catch (e) {
        console.error(`Error parsing cached item for ${key}`);
        localStorage.removeItem(key);
        return null;
    }
}

export const fetchPaymentMethods = async () => {
    const cacheKey = `payment-methods`;
    const cachedData = getFromCache(cacheKey);

    if (
        cachedData &&
        Array.isArray(cachedData) &&
        cachedData.length > 0 &&
        !cachedData.some(item => item.message)
    ) {
        console.log(`Cache hit for ${cacheKey}`);
        return cachedData;
    }

    const jsonData = await dataFetch(`${baseServerUrl}/reference-data-service/api/v1/payment-method-mode/get-payment-method-modes`, "payment methods");
    setCacheWithExpiry(cacheKey, jsonData); // Save to localStorage
    console.log(`Payment methods fetched from server and cached.` + JSON.stringify(jsonData));
    return jsonData;
}

export const fetchInsuranceCopanies = async () => {

    const cacheKey = `insutance-companies`;
    const cachedData = getFromCache(cacheKey);

    if (
        cachedData
        &&
        (Array.isArray(cachedData)
            && (cachedData.length != 0)
        )
    ) {
        console.log(`Cache hit for ${cacheKey}`);
        return cachedData;
    }

    const jsonData = await dataFetch(`${baseServerUrl}/reference-data-service/api/v1/insurance-company/get-insurance-companies`, "insurance companies");
    setCacheWithExpiry(cacheKey, jsonData); // Save to localStorage

    if (Array.isArray(jsonData) && jsonData.length != 0) {
        setCacheWithExpiry(cacheKey, jsonData); // Save to localStorage
    }

    return jsonData
}

export const fetchDocumentTypes = async () => {

    const cacheKey = `document-types`;
    const cachedData = getFromCache(cacheKey);

    if (
        cachedData
        &&
        (Array.isArray(cachedData)
            && (cachedData.length != 0)
        )
    ) {
        console.log(`Cache hit for ${cacheKey}`);
        return cachedData;
    }

    const jsonData = await dataFetch(`${baseServerUrl}/reference-data-service/api/v1/document-type/get-document-types`, "document types");
    setCacheWithExpiry(cacheKey, jsonData); // Save to localStorage

    if (Array.isArray(jsonData) && jsonData.length != 0) {
        setCacheWithExpiry(cacheKey, jsonData); // Save to localStorage
    }

    return jsonData

}

export const fetchPolicies = async () => {
    
    const cacheKey = `policies`;
    const cachedData = getFromCache(cacheKey);

    if (
        cachedData
        &&
        (Array.isArray(cachedData)
            && (cachedData.length != 0)
        )
    ) {
        console.log(`Cache hit for ${cacheKey}`);
        return cachedData;
    }

    const jsonData = await dataFetch(`${baseServerUrl}/reference-data-service/api/v1/policy/get-policies`, "policies");
    setCacheWithExpiry(cacheKey, jsonData); // Save to localStorage

    if (Array.isArray(jsonData) && jsonData.length != 0) {
        setCacheWithExpiry(cacheKey, jsonData); // Save to localStorage
    }

    return jsonData

}

export const fetchAdministrativeAreas = async () => {
    const cacheKey = `administrative-areas`;
    const cachedData = getFromCache(cacheKey);
    if (
        cachedData
        &&
        (Array.isArray(cachedData)
            && (cachedData.length != 0)
        )
    ) {
        console.log(`Cache hit for ${cacheKey}`);
        return cachedData;
    }
    console.log(`Cache miss for ${cacheKey}`);
    const jsonData = await dataFetch(`${baseServerUrl}/reference-data-service/api/v1/administrative-area/get-administrative-areas`, "administrative areas");

    if (Array.isArray(jsonData) && jsonData.length != 0) {
        setCacheWithExpiry(cacheKey, jsonData); // Save to localStorage
    }

    return jsonData
}

export const saveProposalAndContact = async (data) => {
    return await dataPost(`${baseServerUrl}/api/v1/client-service/proposal-user/save`, data, "proposal & contact save", "POST");
}

export const fetchProposalData = async (page, size) => {
    return await dataFetch(`${baseServerUrl}/proposal-service/api/v1/proposal/get-proposals?page=${page}&size=${size}`, "proposal list");
}

export const daleteProposal = async (id) => {
    return await dataDeleteById(`${baseServerUrl}/proposal-service/api/v1/proposal/delete?id=${id}`, "proposal delete");
}

export const deleteProposalFile = async (id) => {
    return await dataDeleteById(`${baseServerUrl}/proposal-service/api/v1/proposal-document/delete-file?id=${id}`, "proposal file delete");
}

export const getProposal = async (id) => {
    return await dataFetch(`${baseServerUrl}/proposal-service/api/v1/proposal/get?id=${id}`, "proposal get");
}

export const getProposalByContact = async (id) => {
    return await dataFetch(`${baseServerUrl}/proposal-service/api/v1/proposal/get-by-contact?id=${id}`, "proposal get by contact");
}

export const updateProposal = async (id, data) => {
    return await dataPost(`${baseServerUrl}/proposal-service/api/v1/proposal/update?id=${id}`, data, "proposal update", "PUT");
}

export const getContactList = async (page, size) => {
    return await dataFetch(`${baseServerUrl}/contact-service/api/v1/contact/get-contacts?page=${page}&size=${size}`, "contact list get");
}

export const getContactById = async (id) => {
    return await dataFetch(`${baseServerUrl}/contact-service/api/v1/contact/get?id=${id}`, "contact get");
}

const createContactFormData = (data, files) => {
    const formData = new FormData();
    formData.append("data", new Blob([JSON.stringify(data)], { type: "application/json" }));
    files.forEach((file) => formData.append("files", file));
    return formData;
}

export const saveContact = async (data, files = []) => {
    return await dataPost(`${baseServerUrl}/contact-service/api/v1/contact/create`, createContactFormData(data, files), "Contact save", "POST");
}

export const updateContact = async (data, id, files = []) => {
    return await dataPost(`${baseServerUrl}/contact-service/api/v1/contact/update?id=${id}`, createContactFormData(data, files), "Contact update", "PUT");
}

export const deleteContactById = async (id) => {
    return await dataDeleteById(`${baseServerUrl}/contact-service/api/v1/contact/delete?id=${id}`, "Contact delete");
}

export const deleteContactFile = async (contactId, fileField) => {
    return await dataDeleteById(
        `${baseServerUrl}/contact-service/api/v1/contact/${contactId}/documents/${encodeURIComponent(fileField)}`,
        `contact file delete (${fileField})`
    );
}

export const saveContactGroup = async (data) => {
    return await dataPost(`${baseServerUrl}/contact-service/api/v1/contact-group/create`, data, "Contact group save", "POST");
}

export const getContactGroupList = async (page, size) => {
    return await dataFetch(`${baseServerUrl}/contact-service/api/v1/contact-group/get-list?page=${page}&size=${size}`, "contact group list");
}

export const getContactGroupContactIds = async (groupId) => {
    return await dataFetch(`${baseServerUrl}/contact-service/api/v1/contact-group/get-contact-ids?id=${groupId}`, "contact group contacts");
}

export const getContactsByIds = async (contactIds) => {
    const ids = Array.isArray(contactIds) ? contactIds.join(",") : contactIds;
    return await dataFetch(`${baseServerUrl}/contact-service/api/v1/contact/get-contacts-by-ids?contactIds=${encodeURIComponent(ids)}`, "contacts by ids");
}

export const updateContactGroup = async (data, id) => {
    return await dataPost(`${baseServerUrl}/contact-service/api/v1/contact-group/update?id=${id}`, data, "Contact group update", "PUT");
}

export const deleteContactGroupById = async (id) => {
    return await dataDeleteById(`${baseServerUrl}/contact-service/api/v1/contact-group/delete?id=${id}`, "Contact group delete");
}

const eventCalendarUrl = `${baseServerUrl}/user-service/api/v1/event-calendar`;

export const getEventCalendarCountries = async () => {
    return await dataFetch(`${eventCalendarUrl}/countries`, "event calendar countries");
}

export const getBusinessCalendars = async () => {
    return await dataFetch(`${eventCalendarUrl}/calendars`, "business calendars");
}

export const createBusinessCalendar = async (data) => {
    return await dataPost(`${eventCalendarUrl}/calendars`, data, "calendar create", "POST");
}

export const updateBusinessCalendar = async (id, data) => {
    return await dataPost(`${eventCalendarUrl}/calendars/${id}`, data, "calendar update", "PUT");
}

export const deleteBusinessCalendar = async (id) => {
    return await dataDeleteById(`${eventCalendarUrl}/calendars/${id}`, "calendar delete");
}

export const getCalendarEvents = async (from, to, calendarId) => {
    const params = new URLSearchParams({ from, to });
    if (calendarId) params.set("calendarId", calendarId);
    return await dataFetch(`${eventCalendarUrl}/events?${params.toString()}`, "calendar events");
}

export const createCalendarEvent = async (data) => {
    return await dataPost(`${eventCalendarUrl}/events`, data, "calendar event create", "POST");
}

export const updateCalendarEvent = async (id, data) => {
    return await dataPost(`${eventCalendarUrl}/events/${id}`, data, "calendar event update", "PUT");
}

export const deleteCalendarEvent = async (id) => {
    return await dataDeleteById(`${eventCalendarUrl}/events/${id}`, "calendar event delete");
}

const smsSettingsUrl = `${baseServerUrl}/user-service/api/v1/sms-settings`;

export const getSmsSettings = async () => {
    return await dataFetch(smsSettingsUrl, "SMS settings");
}

export const createSmsSettings = async (data) => {
    return await dataPost(smsSettingsUrl, data, "SMS settings create", "POST");
}

export const updateSmsSettings = async (id, data) => {
    return await dataPost(`${smsSettingsUrl}/${id}`, data, "SMS settings update", "PUT");
}

export const deleteSmsSettings = async (id) => {
    return await dataDeleteById(`${smsSettingsUrl}/${id}`, "SMS settings delete");
}

const smsUrl = `${baseServerUrl}/user-service/api/v1/sms`;

const notificationsUrl = `${baseServerUrl}/user-service/api/v1/notifications`;

export const getNotifications = async () => {
    return await dataFetch(notificationsUrl, "Notifications");
}

export const markNotificationsRead = async (keys) => {
    return await dataPost(`${notificationsUrl}/read`, { keys }, "Mark notifications read", "POST");
}

export const getSmsTemplates = async () => {
    return await dataFetch(`${smsUrl}/templates`, "SMS templates");
}

export const createSmsTemplate = async (data) => {
    return await dataPost(`${smsUrl}/templates`, data, "SMS template create", "POST");
}

export const updateSmsTemplate = async (id, data) => {
    return await dataPost(`${smsUrl}/templates/${id}`, data, "SMS template update", "PUT");
}

export const deleteSmsTemplate = async (id) => {
    return await dataDeleteById(`${smsUrl}/templates/${id}`, "SMS template delete");
}

export const getSmsCampaigns = async () => {
    return await dataFetch(`${smsUrl}/campaigns`, "SMS campaigns");
}

export const sendSmsCampaign = async (data) => {
    return await dataPost(`${smsUrl}/campaigns/send`, data, "SMS campaign send", "POST");
}

export const scheduleSmsCampaign = async (data) => {
    return await dataPost(`${smsUrl}/campaigns/scheduled`, data, "SMS campaign schedule", "POST");
}

export const runSmsScheduler = async () => {
    return await dataPost(`${smsUrl}/scheduler/run`, {}, "SMS scheduler run", "POST");
}

export const cancelSmsCampaign = async (id) => {
    return await dataDeleteById(`${smsUrl}/campaigns/${id}`, "SMS campaign cancel");
}

export const getSmsBalance = async () => {
    return await dataFetch(`${smsUrl}/balance`, "SMS balance");
}

const generalSettingsUrl = `${baseServerUrl}/user-service/api/v1/general-settings`;

export const getGeneralSettings = async (section) => {
    return await dataFetch(`${generalSettingsUrl}/${section}`, `${section} settings`);
}

export const createGeneralSettings = async (section, data) => {
    return await dataPost(`${generalSettingsUrl}/${section}`, data, `${section} settings create`, "POST");
}

export const updateGeneralSettings = async (section, id, data) => {
    return await dataPost(`${generalSettingsUrl}/${section}/${id}`, data, `${section} settings update`, "PUT");
}

export const deleteGeneralSettings = async (section, id) => {
    return await dataDeleteById(`${generalSettingsUrl}/${section}/${id}`, `${section} settings delete`);
}

export const fetchSearchedContacts = async (keyword) => {
    return await dataPost(`${baseServerUrl}/contact-service/api/v1/contact/search?keyword=${keyword}`, [], "contact search", "POST");
};

export const saveProposalData = async (data) => {
    return await dataPost(`${baseServerUrl}/proposal-service/api/v1/proposal/create`, data, "proposal save", "POST");
}

export const fetchSearchedProposals = async (keyword) => {
    return await dataPost(`${baseServerUrl}/proposal-service/api/v1/proposal/search?keyword=${keyword}`, [], "proposal search", "POST");
};

export const savePolicyData = async (data) => {
    return await dataPost(`${baseServerUrl}/policy-service/api/v1/policy/create`, data, "policy save", "POST");
}

export const fetchPolicyData = async (page, size) => {
    return await dataFetch(`${baseServerUrl}/policy-service/api/v1/policy/get-policies?page=${page}&size=${size}`, "policy list");
}

export const fetchActivePolicyContactIds = async () => {
    return await dataFetch(`${baseServerUrl}/policy-service/api/v1/policy/active-contact-ids`, "active policy contact ids");
}

export const getPolicyByContact = async (id) => {
    return await dataFetch(`${baseServerUrl}/policy-service/api/v1/policy/get-by-contact?id=${id}`, "policy get by contact");
}

export const getPolicy = async (id) => {
    return await dataFetch(`${baseServerUrl}/policy-service/api/v1/policy/get?id=${id}`, "policy get");
}

export const updatePolicyData = async (id, data) => {
    return await dataPost(`${baseServerUrl}/policy-service/api/v1/policy/update?id=${id}`, data, "policy update", "PUT");
}

//delete policy
export const deletePolicyById = async (id) => {
    return await dataDeleteById(`${baseServerUrl}/policy-service/api/v1/policy/delete?id=${id}`, "policy delete");
}

export const fetchSearchedPolicies = async (keyword) => {
    return await dataFetch(`${baseServerUrl}/policy-service/api/v1/policy/search?keyword=${keyword}`, [], "policy search");
};

export const deletePolicyFile = async (id) => {
    return await dataDeleteById(`${baseServerUrl}/policy-service/api/v1/policy-document/delete-file?id=${id}`, "policy file delete");
}

export const saveClaimData = async (data) => {
    return await dataPost(`${baseServerUrl}/claim-service/api/v1/claim/create`, data, "claim save", "POST");
}

export const fetchClaimData = async (page, size) => {
    return await dataFetch(`${baseServerUrl}/claim-service/api/v1/claim/get-claims?page=${page}&size=${size}`, "claim list");
}

export const getClaimByContact = async (id) => {
    return await dataFetch(`${baseServerUrl}/claim-service/api/v1/claim/get-by-contact?id=${id}`, "claim get by contact");
}

//getClaim

export const getClaim = async (id) => {
    return await dataFetch(`${baseServerUrl}/claim-service/api/v1/claim/get?id=${id}`, "claim get");
}

//updateClaimData

export const updateClaimData = async (data, id) => {
    return await dataPost(`${baseServerUrl}/claim-service/api/v1/claim/update?id=${id}`, data, "claim update", "PUT");
}

export const deleteClaimById = async (id) => {
    return await dataDeleteById(`${baseServerUrl}/claim-service/api/v1/claim/delete?id=${id}`, "claim delete");
}

export const deleteClaimFile = async (id) => {
    return await dataDeleteById(`${baseServerUrl}/claim-service/api/v1/claim-document/delete-file?id=${id}`, "claim file delete");
}

export const fetchSearchedPayments = async (keyword) => {
    return await dataFetch(`${baseServerUrl}/payment-service/api/v1/payment/search?keyword=${keyword}`, [], "payment search");
};

export const fetchPaymentData = async (page, size) => {
    return await dataFetch(`${baseServerUrl}/payment-service/api/v1/payment/get-payments?page=${page}&size=${size}`, "payment list");
}

export const savePaymentData = async (data) => {
    return await dataPost(`${baseServerUrl}/payment-service/api/v1/payment/create`, data, "payment save", "POST");
}

export const updatePaymentData = async (data, id) => {
    return await dataPost(`${baseServerUrl}/payment-service/api/v1/payment/update?id=${id}`, data, "payment update", "PUT");
}

export const deletePaymentById = async (id) => {
    return await dataDeleteById(`${baseServerUrl}/payment-service/api/v1/payment/delete?id=${id}`, "payment delete");
}