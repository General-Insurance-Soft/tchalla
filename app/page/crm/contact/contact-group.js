import React, { useMemo, useState, useEffect } from 'react';

import {
    deleteContactGroupById,
    fetchActivePolicyContactIds,
    fetchAdministrativeAreas,
    fetchClaimData,
    getContactGroupContactIds,
    getContactGroupList,
    getContactList,
    saveContactGroup,
    updateContactGroup
} from '../../../lib/service/model';

const CONTACT_PAGE_SIZE = 100;
const GROUP_CONTACTS_PAGE_SIZE = 20;
const PAGE_FETCH_CONCURRENCY = 5;

const loadAllPages = async (fetchPage, resultKey) => {
    const firstPage = await fetchPage(0, CONTACT_PAGE_SIZE);
    if (firstPage?.error) throw new Error(firstPage.error);
    if (!Array.isArray(firstPage?.[resultKey])) throw new Error("The contact filter data could not be loaded.");

    const totalPages = Math.max(1, Number(firstPage?.totalPages) || 1);
    const pages = [firstPage];
    for (let firstPageNumber = 1; firstPageNumber < totalPages; firstPageNumber += PAGE_FETCH_CONCURRENCY) {
        const pageNumbers = Array.from(
            { length: Math.min(PAGE_FETCH_CONCURRENCY, totalPages - firstPageNumber) },
            (_, index) => firstPageNumber + index
        );
        pages.push(...await Promise.all(
            pageNumbers.map((pageNumber) => fetchPage(pageNumber, CONTACT_PAGE_SIZE))
        ));
    }
    const failedPage = pages.find((page) => page?.error);
    if (failedPage) throw new Error(failedPage.error);
    if (pages.some((page) => !Array.isArray(page?.[resultKey]))) {
        throw new Error("The contact filter data could not be loaded.");
    }

    return pages.flatMap((page) => page[resultKey]);
};

export default function ConctactGroup({ isContactsGroupTab, contactCaptureStatusModalRef, setMessageStatus, setAltAction, setAltActionName, setCurrentSelectedElement }) {

    const [isAddNewGroup, setIsAddNewGroup] = useState(false);
    const [groupName, setGroupName] = useState("");
    const [contactGroupData, setContactGroupData] = useState({});
    const [contactGrouplList, setContactGrouplList] = useState([]);
    const [isEditMode, setIsEditMode] = useState(false);
    const [currentSelectedContactGroup, setCurrentSelectedContactGroup] = useState({});
    const [availableContacts, setAvailableContacts] = useState([]);
    const [administrativeAreas, setAdministrativeAreas] = useState([]);
    const [selectedContactIds, setSelectedContactIds] = useState(new Set());
    const [groupFilters, setGroupFilters] = useState({
        country: "",
        county: "",
        gender: "",
        activePolicy: false,
        hasClaim: false
    });
    const [activePolicyContactIds, setActivePolicyContactIds] = useState(null);
    const [claimContactIds, setClaimContactIds] = useState(null);
    const [groupContactsLoading, setGroupContactsLoading] = useState(false);
    const [groupContactsLoaded, setGroupContactsLoaded] = useState(false);
    const [policyFilterLoading, setPolicyFilterLoading] = useState(false);
    const [claimFilterLoading, setClaimFilterLoading] = useState(false);
    const [failedFilterLoad, setFailedFilterLoad] = useState("");
    const [groupFormError, setGroupFormError] = useState("");
    const [contactSearch, setContactSearch] = useState("");
    const [groupContactPage, setGroupContactPage] = useState(0);
    const [savingGroup, setSavingGroup] = useState(false);

    const resetValues = () => {
        setGroupName("");
        setIsEditMode(false);
        setCurrentSelectedContactGroup({});
        setAvailableContacts([]);
        setAdministrativeAreas([]);
        setSelectedContactIds(new Set());
        setGroupFilters({ country: "", county: "", gender: "", activePolicy: false, hasClaim: false });
        setActivePolicyContactIds(null);
        setClaimContactIds(null);
        setFailedFilterLoad("");
        setGroupContactsLoaded(false);
        setGroupFormError("");
        setContactSearch("");
        setGroupContactPage(0);
    }

    const loadGroupContactOptions = async (groupId = null) => {
        setGroupContactsLoading(true);
        setGroupContactsLoaded(false);
        setGroupFormError("");
        setFailedFilterLoad("");
        try {
            const [contacts, areas, groupContactIds] = await Promise.all([
                loadAllPages(getContactList, "contacts"),
                fetchAdministrativeAreas(),
                groupId ? getContactGroupContactIds(groupId) : Promise.resolve([])
            ]);
            if (areas?.error) throw new Error(areas.error);
            if (!Array.isArray(areas)) throw new Error("Could not load country and county options.");
            if (!Array.isArray(groupContactIds)) {
                throw new Error(groupContactIds?.message || "Could not load the group's contacts.");
            }
            setAvailableContacts(contacts);
            setAdministrativeAreas(areas);
            setSelectedContactIds(new Set(groupContactIds.map(String)));
            setGroupContactsLoaded(true);
        } catch (error) {
            setGroupFormError(error?.message || "Could not load contacts for this group.");
        } finally {
            setGroupContactsLoading(false);
        }
    };

    const startCreateGroup = () => {
        resetValues();
        setIsAddNewGroup(true);
        loadGroupContactOptions();
    };

    const startEditGroup = (group) => {
        resetValues();
        setGroupName(group.name);
        setCurrentSelectedContactGroup(group);
        setIsEditMode(true);
        setIsAddNewGroup(true);
        loadGroupContactOptions(group.id);
    };

    const loadActivePolicyContactIds = async () => {
        setPolicyFilterLoading(true);
        setGroupFormError("");
        setFailedFilterLoad("");
        try {
            const activeContactIds = await fetchActivePolicyContactIds();
            if (activeContactIds?.error) throw new Error(activeContactIds.error);
            if (!Array.isArray(activeContactIds)) throw new Error("Could not load active policy contacts.");
            const activeIds = new Set(activeContactIds.map(String));
            setActivePolicyContactIds(activeIds);
            setGroupFilters((current) => ({ ...current, activePolicy: true }));
        } catch (error) {
            setGroupFormError(error?.message || "Could not load policy data for filtering.");
            setFailedFilterLoad("policy");
        } finally {
            setPolicyFilterLoading(false);
        }
    };

    const loadClaimContactIds = async () => {
        setClaimFilterLoading(true);
        setGroupFormError("");
        setFailedFilterLoad("");
        try {
            const claims = await loadAllPages(fetchClaimData, "claims");
            setClaimContactIds(new Set(claims
                .filter((claim) => claim.contact_id != null)
                .map((claim) => String(claim.contact_id))));
            setGroupFilters((current) => ({ ...current, hasClaim: true }));
        } catch (error) {
            setGroupFormError(error?.message || "Could not load claim data for filtering.");
            setFailedFilterLoad("claim");
        } finally {
            setClaimFilterLoading(false);
        }
    };

    const onActivePolicyFilterChange = (checked) => {
        if (!checked) {
            setGroupFilters((current) => ({ ...current, activePolicy: false }));
            setGroupFormError("");
            setFailedFilterLoad("");
        } else if (activePolicyContactIds) {
            setGroupFilters((current) => ({ ...current, activePolicy: true }));
        } else {
            loadActivePolicyContactIds();
        }
    };

    const onClaimFilterChange = (checked) => {
        if (!checked) {
            setGroupFilters((current) => ({ ...current, hasClaim: false }));
            setGroupFormError("");
            setFailedFilterLoad("");
        } else if (claimContactIds) {
            setGroupFilters((current) => ({ ...current, hasClaim: true }));
        } else {
            loadClaimContactIds();
        }
    };

    const retryFilterLoad = () => {
        if (failedFilterLoad === "policy") loadActivePolicyContactIds();
        else if (failedFilterLoad === "claim") loadClaimContactIds();
        else loadGroupContactOptions(isEditMode ? currentSelectedContactGroup.id : null);
    };

    const countries = useMemo(
        () => administrativeAreas.filter((area) => area.level === 1),
        [administrativeAreas]
    );
    const counties = useMemo(
        () => administrativeAreas.filter((area) =>
            area.level === 2 && (!groupFilters.country || String(area.parentId) === groupFilters.country)),
        [administrativeAreas, groupFilters.country]
    );
    const areaNameById = useMemo(
        () => new Map(administrativeAreas.map((area) => [String(area.id), area.name])),
        [administrativeAreas]
    );
    const matchingContacts = useMemo(() => {
        const search = contactSearch.trim().toLocaleLowerCase();
        return availableContacts.filter((contact) => {
            const address = contact.address || {};
            if (groupFilters.country && String(address.country_code) !== groupFilters.country) return false;
            if (groupFilters.county && String(address.administrative_area) !== groupFilters.county) return false;
            if (groupFilters.gender && contact.gender !== groupFilters.gender) return false;
            if (groupFilters.activePolicy && !activePolicyContactIds?.has(String(contact.id))) return false;
            if (groupFilters.hasClaim && !claimContactIds?.has(String(contact.id))) return false;
            if (!search) return true;
            return [
                contact.first_name,
                contact.second_name,
                contact.last_name,
                contact.phone,
                contact.email
            ].some((value) => String(value || "").toLocaleLowerCase().includes(search));
        });
    }, [availableContacts, contactSearch, groupFilters, activePolicyContactIds, claimContactIds]);
    const contactPageCount = Math.max(1, Math.ceil(matchingContacts.length / GROUP_CONTACTS_PAGE_SIZE));
    const visibleContacts = matchingContacts.slice(
        groupContactPage * GROUP_CONTACTS_PAGE_SIZE,
        (groupContactPage + 1) * GROUP_CONTACTS_PAGE_SIZE
    );

    const selectMatchingContacts = () => {
        setSelectedContactIds((current) => new Set([
            ...current,
            ...matchingContacts.map((contact) => String(contact.id))
        ]));
    };

    const clearMatchingContacts = () => {
        const matchingIds = new Set(matchingContacts.map((contact) => String(contact.id)));
        setSelectedContactIds((current) => new Set([...current].filter((id) => !matchingIds.has(id))));
    };

    const toggleContactSelection = (contactId) => {
        const id = String(contactId);
        setSelectedContactIds((current) => {
            const next = new Set(current);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    useEffect(() => {
        fetchContactGroupData(0, 10);
    }, []);


    useEffect(() => { }, [isAddNewGroup, isContactsGroupTab]);

    useEffect(() => {
        setGroupContactPage(0);
    }, [groupFilters, contactSearch]);


    useEffect(() => {

        if (!contactGroupData || Object.keys(contactGroupData).length === 0) {
            console.log("contactGroupData is empty");
            return
        }


        let updatedByMap = {};

        try {
            contactGroupData.updatedByUsers.forEach((val) => {
                updatedByMap[val.id] = val;

            });
        } catch (error) {
            console.log("Error in customerData.updatedBy =========>>>" + error);
        }

        let contactGrouplLst = [];

        if (Array.isArray(contactGroupData.data)) {

            contactGroupData.data.forEach((contactGroup) => {

                try {
                    contactGroup["updateByName"] = updatedByMap[contactGroup.updatedBy].first_name + " " + updatedByMap[contactGroup.updatedBy].third_name;
                } catch (error) {
                    contactGroup["updateByName"] = "";
                }

                contactGrouplLst.push(contactGroup);

            });
        }

        setContactGrouplList(contactGrouplLst);


    }, [contactGroupData]);


    const saveContactGroupData = async (event, action, id) => {

        event.preventDefault();
        if (!groupName.trim()) {
            setGroupFormError("Enter a contact group name.");
            return;
        }

        let data = {
            "name": groupName.trim(),
            "contact": [...selectedContactIds].map(Number),
        }

        let saveRes = null;
        setSavingGroup(true);

        try {
            if (action == "update") {
                saveRes = await updateContactGroup(data, id);
            } else {
                saveRes = await saveContactGroup(data);
            }
        } catch (error) {
            saveRes = { error: error?.message || "The contact group could not be saved." };
        } finally {
            setSavingGroup(false);
        }

        setMessageStatus(saveRes?.error || saveRes?.message
            || (action === "update" ? "Contact group updated successfully." : "Contact group created successfully."));

        if (contactCaptureStatusModalRef.current) {
            const modal = new window.bootstrap.Modal(contactCaptureStatusModalRef.current);
            modal.show();
        }

        if (saveRes?.error) return;
        resetValues();
        setIsAddNewGroup(false);
        fetchContactGroupData();
    };

    const deleteContactGroup = async (event, id) => {

        event.preventDefault();
        let res = await deleteContactGroupById(id);
        setMessageStatus(res.message);

        // Show the ProposalStatusModal
        if (contactCaptureStatusModalRef.current) {
            const modal = new window.bootstrap.Modal(contactCaptureStatusModalRef.current);
            modal.show();
        }
        fetchContactGroupData();
    }

    const fetchContactGroupData = async () => {
        let res = await getContactGroupList(0, 10);
        if ('error' in res) {
            return;
        }
        setContactGroupData(res);
    };


    return (
        <>

            <div className="d-flex justify-content-between align-items-center mt-2 mb-3">
                <div>
                    {
                        isAddNewGroup ?

                            <input
                                type="text" className="form-control" style={{ width: "350px" }} placeholder="Group name"
                                value={groupName || ""}
                                onChange={(event) => {
                                    setGroupName(event.target.value);
                                    setGroupFormError("");
                                }}
                                maxLength={100}
                                required
                            />

                            :
                            ""
                    }
                </div>

                <div>
                    {
                        isAddNewGroup ?
                            [
                                <React.Fragment key="group-buttons">

                                    <button className="btn btn-primary me-2" onClick={
                                        (event) => saveContactGroupData(event, isEditMode ? "update" : "save", isEditMode ? currentSelectedContactGroup["id"] : null)
                                    } disabled={savingGroup || !groupContactsLoaded || groupContactsLoading
                                        || policyFilterLoading || claimFilterLoading || Boolean(groupFormError)}>
                                        <i className="bi bi-floppy"></i>
                                        {
                                            savingGroup ? " Saving…" : isEditMode ? " Update" : " Save"
                                        }

                                    </button>

                                    <button onClick={() => {
                                        resetValues();
                                        setIsAddNewGroup(false);
                                    }} className="btn btn-secondary me-2"
                                        disabled={savingGroup || groupContactsLoading || policyFilterLoading || claimFilterLoading}>
                                        <i className="bi bi-x"></i> Close
                                    </button>
                                </React.Fragment>
                            ]
                            :
                            [<button
                                key="add-new-btn" className="btn btn-primary me-2"
                                onClick={startCreateGroup} >
                                <i className="bi bi-plus-lg"></i> Add new
                            </button>]
                    }

                </div>
            </div>

            {isAddNewGroup && <div className="card mb-4">
                <div className="card-body">
                    <h5 className="card-title">Choose group contacts</h5>
                    <p className="text-muted">
                        Filter the contact list, then select individuals or add all matching contacts.
                        Active policy means the policy dates include today.
                    </p>
                    {groupContactsLoading && <div className="d-flex align-items-center gap-2 mb-3">
                        <span className="spinner-border spinner-border-sm" role="status" />
                        <span>Loading contacts and location filters…</span>
                    </div>}
                    {groupFormError && <div className="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
                        <span>{groupFormError}</span>
                        {(failedFilterLoad || !groupContactsLoaded) && <button type="button" className="btn btn-sm btn-outline-danger ms-3"
                            onClick={retryFilterLoad}
                            disabled={groupContactsLoading || policyFilterLoading || claimFilterLoading}>Retry</button>}
                    </div>}

                    <div className="row g-3 mb-3">
                        <div className="col-md-3">
                            <label className="form-label" htmlFor="groupCountryFilter">Country</label>
                            <select id="groupCountryFilter" className="form-select" value={groupFilters.country}
                                onChange={(event) => setGroupFilters((current) => ({
                                    ...current,
                                    country: event.target.value,
                                    county: ""
                                }))}>
                                <option value="">All countries</option>
                                {countries.map((country) => <option key={country.id} value={country.id}>{country.name}</option>)}
                            </select>
                        </div>
                        <div className="col-md-3">
                            <label className="form-label" htmlFor="groupCountyFilter">County / region</label>
                            <select id="groupCountyFilter" className="form-select" value={groupFilters.county}
                                onChange={(event) => setGroupFilters((current) => ({ ...current, county: event.target.value }))}
                                disabled={!counties.length}>
                                <option value="">All counties / regions</option>
                                {counties.map((county) => <option key={county.id} value={county.id}>{county.name}</option>)}
                            </select>
                        </div>
                        <div className="col-md-3">
                            <label className="form-label" htmlFor="groupGenderFilter">Gender</label>
                            <select id="groupGenderFilter" className="form-select" value={groupFilters.gender}
                                onChange={(event) => setGroupFilters((current) => ({ ...current, gender: event.target.value }))}>
                                <option value="">All genders</option>
                                <option value="MALE">Male</option>
                                <option value="FEMALE">Female</option>
                                <option value="OTHER">Other</option>
                            </select>
                        </div>
                        <div className="col-md-3">
                            <label className="form-label" htmlFor="groupContactSearch">Search contacts</label>
                            <input id="groupContactSearch" className="form-control" type="search"
                                placeholder="Name, phone, or email" value={contactSearch}
                                onChange={(event) => setContactSearch(event.target.value)} />
                        </div>
                        <div className="col-md-6">
                            <div className="form-check">
                                <input id="groupActivePolicyFilter" className="form-check-input" type="checkbox"
                                    checked={groupFilters.activePolicy}
                                    disabled={policyFilterLoading || groupContactsLoading || !groupContactsLoaded}
                                    onChange={(event) => onActivePolicyFilterChange(event.target.checked)} />
                                <label className="form-check-label" htmlFor="groupActivePolicyFilter">
                                    Has an active policy
                                    {policyFilterLoading && <span className="spinner-border spinner-border-sm ms-2" role="status" />}
                                </label>
                            </div>
                        </div>
                        <div className="col-md-6">
                            <div className="form-check">
                                <input id="groupClaimFilter" className="form-check-input" type="checkbox"
                                    checked={groupFilters.hasClaim}
                                    disabled={claimFilterLoading || groupContactsLoading || !groupContactsLoaded}
                                    onChange={(event) => onClaimFilterChange(event.target.checked)} />
                                <label className="form-check-label" htmlFor="groupClaimFilter">
                                    Has at least one recorded claim
                                    {claimFilterLoading && <span className="spinner-border spinner-border-sm ms-2" role="status" />}
                                </label>
                            </div>
                        </div>
                    </div>

                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                        <div>
                            <span className="me-3">{matchingContacts.length} matching contacts</span>
                            <span className="text-muted">{selectedContactIds.size} selected for this group</span>
                        </div>
                        <div className="d-flex gap-2">
                            <button type="button" className="btn btn-sm btn-outline-primary"
                                onClick={selectMatchingContacts}
                                disabled={!matchingContacts.length || !groupContactsLoaded || policyFilterLoading || claimFilterLoading}>
                                Add all matching
                            </button>
                            <button type="button" className="btn btn-sm btn-outline-secondary"
                                onClick={clearMatchingContacts} disabled={!matchingContacts.length || !selectedContactIds.size}>
                                Remove matching
                            </button>
                            <button type="button" className="btn btn-sm btn-link text-danger"
                                onClick={() => setSelectedContactIds(new Set())} disabled={!selectedContactIds.size}>
                                Clear selection
                            </button>
                        </div>
                    </div>

                    <div className="table-responsive">
                        <table className="table table-sm table-hover align-middle">
                            <thead>
                                <tr><th>Select</th><th>Name</th><th>Phone</th><th>Gender</th><th>Country</th><th>County / region</th></tr>
                            </thead>
                            <tbody>
                                {visibleContacts.map((contact) => <tr key={contact.id}>
                                    <td>
                                        <input type="checkbox" className="form-check-input"
                                            checked={selectedContactIds.has(String(contact.id))}
                                            onChange={() => toggleContactSelection(contact.id)}
                                            disabled={policyFilterLoading || claimFilterLoading}
                                            aria-label={`Add ${[contact.first_name, contact.last_name].filter(Boolean).join(" ")} to group`} />
                                    </td>
                                    <td>{[contact.first_name, contact.second_name, contact.last_name].filter(Boolean).join(" ") || "Unnamed contact"}</td>
                                    <td>{contact.phone || "—"}</td>
                                    <td>{contact.gender || "—"}</td>
                                    <td>{areaNameById.get(String(contact.address?.country_code)) || "—"}</td>
                                    <td>{areaNameById.get(String(contact.address?.administrative_area)) || "—"}</td>
                                </tr>)}
                                {!groupContactsLoading && visibleContacts.length === 0 && <tr>
                                    <td colSpan="6" className="text-center text-muted">No contacts match these filters.</td>
                                </tr>}
                            </tbody>
                        </table>
                    </div>
                    <div className="d-flex justify-content-between align-items-center">
                        <button type="button" className="btn btn-sm btn-outline-secondary"
                            disabled={groupContactPage === 0}
                            onClick={() => setGroupContactPage((page) => page - 1)}>Previous</button>
                        <span className="small text-muted">Page {groupContactPage + 1} of {contactPageCount}</span>
                        <button type="button" className="btn btn-sm btn-outline-secondary"
                            disabled={groupContactPage + 1 >= contactPageCount}
                            onClick={() => setGroupContactPage((page) => page + 1)}>Next</button>
                    </div>
                </div>
            </div>}


            <div className="row">
                <h4 className="fw-bold">Group List</h4>
            </div>
            <table className="table table-striped table-bordered">
                <thead>
                    <tr>
                        <th scope="col">#</th>
                        <th scope="col">Name</th>
                        <th scope="col">Total members</th>
                        <th scope="col">Created date</th>
                        <th scope="col">Last Editor</th>
                        <th scope="col">Last Edited</th>
                        <th scope="col">Action</th>
                    </tr>
                </thead>
                <tbody>
                    {
                        contactGrouplList.map((row, index) => {
                            return (
                                <tr key={index}>
                                    <td>{index + 1}</td>
                                    <td>{row["name"]}</td>
                                    <td>{row["contactCount"]}</td>
                                    <td>{row["createdAt"]}</td>
                                    <td>{row["updateByName"]}</td>
                                    <td>{row["updatedAt"]}</td>
                                    <td>
                                        <button type="button" style={{ marginRight: "10px" }} className="btn btn-info"
                                            onClick={() => startEditGroup(row)}
                                        >
                                            <i className="bi bi-pencil-square"></i></button>
                                        <button type="button" className="btn btn-danger"

                                            onClick={
                                                () => {
                                                    setMessageStatus("Are you sure you want to delete this group");
                                                    if (contactCaptureStatusModalRef.current) {
                                                        setAltAction((e) => deleteContactGroup);
                                                        setAltActionName("delete");
                                                        setCurrentSelectedElement(row);
                                                        const modal = new window.bootstrap.Modal(contactCaptureStatusModalRef.current);
                                                        modal.show();

                                                    }
                                                }
                                            }

                                        ><i className="bi bi-trash3"></i></button>
                                    </td>

                                </tr>
                            );
                        })
                    }

                </tbody>
            </table>

        </>

    )
}