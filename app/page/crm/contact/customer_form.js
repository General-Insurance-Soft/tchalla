import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Select from 'react-select'
import {
    deleteContactFile,
    fetchAdministrativeAreas,
    getContactGroupList
} from "../../../lib/service/model";
import { handleFileRename } from "../../../lib/utils/util";

export default function CustomerForm({
    action, setShowEditForm,
    isUserPage,
    firstName, setFirstName,
    secondName, setSecondName,
    thirdName, setThirdName,
    phoneNumber, setPhoneNumber,
    dateOfBirth, setDateOfBirth,
    email, setEmail,
    gender, setGender,
    address, setAddress,
    countryCode, setCountryCode,
    administrativeArea, setAdministrativeArea,
    customerGroup, setCustomerGroup,
    kraPin, setKraPin,
    identificationCardId, setIdentificationCardId,
    saveContactData, currentSelectedContact,
    setAltAction, setAltActionName,
    selectedFiles, setSelectedFiles,
    passportIdFileInputKey, kraIdFileInputKey
}) {

    let [administrativeAreas, setAdministrativeAreas] = useState([]);
    let [contactGroupOptions, setContactGroupOptions] = useState([]);
    let [deletedDocuments, setDeletedDocuments] = useState([]);
    let [documentMessage, setDocumentMessage] = useState("");
    let [filePreviews, setFilePreviews] = useState([]);
    const filePreviewsRef = useRef([]);

    useEffect(() => {
        setDeletedDocuments([]);
        setDocumentMessage("");
    }, [action, currentSelectedContact?.id]);

    const contactDocuments = [
        { field: "id_card", label: "Passport/ID", download_url: currentSelectedContact?.id_card },
        { field: "kra_number", label: "KRA PIN", download_url: currentSelectedContact?.kra_number }
    ]
        .filter((document) => document.download_url && !deletedDocuments.includes(document.field))
        .map((document) => {
            const path = document.download_url.split("?")[0];
            const encodedName = path.substring(path.lastIndexOf("/") + 1);
            let documentName = encodedName || document.label;
            try {
                documentName = decodeURIComponent(documentName);
            } catch {
                // Keep the encoded name if it is not valid URI encoding.
            }
            return { ...document, document_name: documentName };
        });

    useEffect(() => {
        filePreviewsRef.current = filePreviews;
    }, [filePreviews]);

    useEffect(() => () => {
        filePreviewsRef.current.forEach((preview) => URL.revokeObjectURL(preview.url));
    }, []);

    useEffect(() => {
        if (selectedFiles?.length === 0 && filePreviews.length > 0) {
            filePreviews.forEach((preview) => URL.revokeObjectURL(preview.url));
            setFilePreviews([]);
        }
    }, [selectedFiles, filePreviews]);

    const queueDocument = (event, fileKind) => {
        const originalFile = event.target.files?.[0];
        event.target.value = "";
        if (!originalFile) return;

        const newFile = handleFileRename(originalFile, fileKind);
        const isKraFile = fileKind === "KRA-Pin";
        const replacedPreview = filePreviews.find((preview) => preview.fileKind === fileKind);
        if (replacedPreview) {
            URL.revokeObjectURL(replacedPreview.url);
        }
        const newPreview = {
            url: URL.createObjectURL(originalFile),
            type: originalFile.type,
            name: originalFile.name,
            fileKind,
            fileName: newFile.name
        };
        setSelectedFiles((currentFiles) => [
            ...(currentFiles || []).filter((file) => file.name.toLowerCase().includes("kra-pin") !== isKraFile),
            newFile
        ]);
        setFilePreviews((currentPreviews) => [
            ...currentPreviews.filter((preview) => preview.fileKind !== fileKind),
            newPreview
        ]);
    };

    const removeQueuedDocument = (event, preview) => {
        event.preventDefault();
        URL.revokeObjectURL(preview.url);
        setSelectedFiles((currentFiles) => (currentFiles || []).filter((file) => file.name !== preview.fileName));
        setFilePreviews((currentPreviews) => currentPreviews.filter((item) => item.fileName !== preview.fileName));
    };

    const openContactFile = (event, fileUrl) => {
        event.preventDefault();
        window.open(fileUrl, "_blank", "noopener,noreferrer");
    };

    const removeSavedContactFile = async (contactField) => {
        const result = await deleteContactFile(currentSelectedContact.id, contactField);
        if (result?.message === "Contact document deleted successfully") {
            setDeletedDocuments((deletedFields) => [...deletedFields, contactField]);
            setDocumentMessage("Document deleted successfully.");
        } else {
            setDocumentMessage(result?.message || "Could not delete the document.");
        }
    };

    useEffect(() => {
        const fetchAdministrativeAreasData = async () => {
            let res = await fetchAdministrativeAreas();
            if ('error' in res) {
                return;
            }
            setAdministrativeAreas(res);
        };
        fetchAdministrativeAreasData();

    }, []);

    useEffect(() => {
        if (action === 'add') {
            setFirstName('');
            setSecondName('');
            setThirdName('');
            setPhoneNumber('');
            setDateOfBirth('');
            setEmail('');
            setGender('');
            setAddress('');
            setCountryCode('');
            setAdministrativeArea('');
            setCustomerGroup([]);
            setKraPin('');
            setIdentificationCardId('');


        } else {
            // Fetch the data for the user and populate the state variables
        }
    }, [action]);

    useEffect(() => {
        fetchContactGroupData();
    }, []);

    const fetchContactGroupData = async () => {
        let res = await getContactGroupList(0, 100);
        if ('error' in res) {
            return;
        }

        if (res || Object.keys(res).length != 0) {
            let contactGroupOpt = [];
            res.data.forEach((contactGroup) => {
                contactGroupOpt.push({ value: contactGroup.id, label: contactGroup.name });
            });
            setContactGroupOptions(contactGroupOpt);
        };
    }

    const custerGroupChange = (value, eventt) => {
        console.log("Value is: ", value);
        console.log("Event is: ", eventt);
    }

    return (
        <>
            {
                isUserPage ?
                    <div className="d-flex justify-content-between align-items-center mb-3">
                        <div>

                        </div>

                        <div>
                            <button className="btn btn-primary me-2" onClick={

                                (e) => {
                                    if (action === 'edit') {
                                        console.log("Update======================");
                                        console.log(currentSelectedContact["id"]);
                                        saveContactData(e, "update", currentSelectedContact["id"])
                                        setAltAction(null);
                                        setAltActionName("update");
                                    } else {
                                        saveContactData(e, "save", null);
                                    }
                                }

                            }>{
                                    action === 'edit' ? 'Update' : 'Save'
                                }</button>
                            {
                                action === 'edit' ?
                                    <button className="btn btn-secondary" onClick={() => setShowEditForm(false)}>Close</button> : ''
                            }

                        </div>
                    </div> : ''
            }

            <div className="row g-3">
                <div className="col-md-4">
                    <label className="form-label" htmlFor="contact-first-name">First Name</label>
                    <input type="text"
                        id="contact-first-name"
                        value={firstName || ""}
                        onChange={(event) => setFirstName(event.target.value)}
                        className="form-control"
                        placeholder="First Name" />

                </div>
                <div className="col-md-4">
                    <label className="form-label" htmlFor="contact-second-name">Second Name</label>
                    <input type="text"
                        id="contact-second-name"
                        value={secondName}
                        onChange={(event) => setSecondName(event.target.value)}
                        className="form-control"
                        placeholder="Second Name" />
                </div>
                <div className="col-md-4">
                    <label className="form-label" htmlFor="contact-third-name">Third Name</label>
                    <input type="text"
                        id="contact-third-name"
                        value={thirdName || ""}
                        onChange={(event) => setThirdName(event.target.value)}
                        className="form-control" placeholder="Third Name" />

                </div>
                <div className="col-md-4">
                    <label className="form-label" htmlFor="contact-identification-card-id">ID/Passport No.</label>
                    <input
                        id="contact-identification-card-id"
                        value={identificationCardId || ""}
                        onChange={(event) => setIdentificationCardId(event.target.value)}
                        type="text" className="form-control" placeholder="ID/Passport No." />
                </div>
                <div className="col-md-4">
                    <label className="form-label" htmlFor="contact-phone-number">Phone Number</label>
                    <input
                        id="contact-phone-number"
                        value={phoneNumber || ""}
                        onChange={(event) => setPhoneNumber(event.target.value)}
                        type="text" className="form-control" placeholder="Phone Number" />
                </div>
                <div className="col-md-4">
                    <label className="form-label" htmlFor="contact-date-of-birth">Date of birth</label>
                    <input
                        id="contact-date-of-birth"
                        type="date"
                        value={dateOfBirth || ""}
                        onChange={(event) => setDateOfBirth(event.target.value)}
                        className="form-control"
                    />
                </div>
                <div className="col-md-4">
                    <label className="form-label" htmlFor="contact-email">Email</label>
                    <input type="email"
                        id="contact-email"
                        value={email || ""}
                        onChange={(event) => setEmail(event.target.value)}
                        className="form-control" placeholder="Email" />

                </div>
                <div className="col-md-4">
                    <label className="form-label" htmlFor="inputState">Gender</label>
                    <select id="inputState"
                        value={gender}
                        onChange={(event) => setGender(event.target.value)}
                        className="form-select">
                        <option key={0} value={0} defaultValue>Gender...</option>
                        <option value={"MALE"} key={1}>Male</option>
                        <option value={"FEMALE"} key={2}>Female</option>
                        <option value={"OTHER"} key={3}>Other</option>
                    </select>
                </div>
                <div className="col-md-4">
                    <label className="form-label" htmlFor="contact-address">Address</label>
                    <input type="text"
                        id="contact-address"
                        value={address || ""}
                        onChange={(event) => setAddress(event.target.value)}
                        className="form-control" placeholder="Address" />
                </div>
                <div className="col-md-4">
                    <label className="form-label" htmlFor="inputState">Country</label>
                    <select value={countryCode}
                        onChange={(event) => setCountryCode(event.target.value)}
                        id="inputState" className="form-select"
                    >
                        <option key={-1} defaultValue>Country...</option>
                        {
                            administrativeAreas && administrativeAreas.length > 0 && administrativeAreas.map((area, index) => {
                                if (area.level === 1) {
                                    return <option value={area.id} key={index}>{area.name}</option>;
                                }
                            }
                            )
                        }
                    </select>
                </div>
                <div className="col-md-4">
                    <label className="form-label" htmlFor="inputState">County</label>
                    <select id="inputState"
                        value={administrativeArea}
                        onChange={(event) => setAdministrativeArea(event.target.value)}
                        className="form-select"
                    >
                        <option key={1} defaultValue>County...</option>
                        {
                            administrativeAreas && administrativeAreas.length > 0 && administrativeAreas.map((area, index) => {
                                if (area.level === 2) {
                                    return <option value={area.id} key={index}>{area.name}</option>;
                                }
                            }
                            )}
                    </select>
                </div>
                <div className="col-md-4">
                    <label className="form-label" htmlFor="customer-group">Customer Group</label>
                    <Select
                        id="customer-group"
                        isMulti
                        // defaultValue={[options[0], options[1]]}
                        value={customerGroup}
                        // onChange={(val, evt) => custerGroupChange(val, evt)}
                        onChange={(val, evt) => setCustomerGroup(val, evt)}
                        options={contactGroupOptions}
                        closeMenuOnScroll={true}
                        placeholder="Select customer group"
                    />
                </div>

                <div className="col-sm-12">
                    <div className="row">
                        <div className="col-md-4">
                            <label htmlFor="passport-id-file">Select passport/ID image:</label>
                            <input
                                key={passportIdFileInputKey}
                                type="file"
                                name="img"
                                id="passport-id-file"
                                accept="image/*,application/pdf"
                                className="form-control"
                                onChange={(event) => queueDocument(event, "Passport-ID")}
                            />
                        </div>

                        <div className="col-md-4">
                            <label htmlFor="kra-pin-file">Select KRA pin:</label>

                            <input
                                key={kraIdFileInputKey}
                                type="file"
                                name="img"
                                id="kra-pin-file"
                                accept="image/*,application/pdf"
                                className="form-control"
                                onChange={(event) => queueDocument(event, "KRA-Pin")}
                            />

                        </div>
                    </div>
                    {
                        isUserPage ?
                            <>
                                <h6 className="tc-card-header mt-3">Scanned file copies</h6>
                                <hr />
                            </> : ""
                    }

                    {filePreviews.length > 0 && (
                        <div className="row">
                            {filePreviews.map((preview) => (
                                <div className="col-sm-6" key={preview.fileName}>
                                    <div className="card">
                                        <div className="card-body">
                                            <h6 className="card-subtitle mb-2 text-muted">
                                                {preview.fileKind}: {preview.name}
                                            </h6>
                                            {preview.type.startsWith("image/") ? (
                                                <Image
                                                    src={preview.url}
                                                    alt="image preview"
                                                    width={800}
                                                    height={480}
                                                    unoptimized
                                                    style={{ width: "100%", height: "300px", marginTop: 10, objectFit: "contain" }}
                                                />
                                            ) : (
                                                <iframe
                                                    src={`${preview.url}#toolbar=0&navpanes=0&scrollbar=0`}
                                                    title="pdf preview"
                                                    width="100%"
                                                    height="300px"
                                                />
                                            )}
                                            <hr />
                                            <div className="d-flex justify-content-center gap-2">
                                                <button
                                                    type="button"
                                                    className="btn btn-secondary"
                                                    onClick={(event) => removeQueuedDocument(event, preview)}
                                                    aria-label={`Remove ${preview.fileKind} preview`}
                                                >
                                                    <i className="bi bi-trash3-fill"></i>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                    {action === "edit" && (
                        <div className="row">
                            {documentMessage && <p role="status">{documentMessage}</p>}
                            {contactDocuments.length === 0 && !documentMessage
                                ? <p>No passport/ID or KRA pin documents uploaded.</p>
                                : contactDocuments.map((document) => {
                                    const isPdf = document.document_name.toLowerCase().endsWith(".pdf");
                                    return (
                                        <div className="col-sm-6" key={document.field}>
                                            <div className="card">
                                                <div className="card-body">
                                                    <h6 className="card-subtitle mb-2 text-muted">
                                                        {document.document_name}
                                                    </h6>
                                                    <Image
                                                        src={isPdf ? "/img/file_thum.webp" : "/img/img_thumbnail.svg"}
                                                        width={200}
                                                        height={300}
                                                        className="card-img-top"
                                                        alt={isPdf ? "pdf preview" : "image preview"}
                                                    />
                                                    <hr />
                                                    <div className="d-flex justify-content-center gap-2">
                                                        <button
                                                            type="button"
                                                            className="btn btn-primary me-2"
                                                            onClick={(event) => openContactFile(event, document.download_url)}
                                                            aria-label={`Open ${document.label}`}
                                                        >
                                                            <i className="bi bi-download"></i>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn btn-secondary"
                                                            onClick={() => removeSavedContactFile(document.field)}
                                                            aria-label={`Delete ${document.label}`}
                                                        >
                                                            <i className="bi bi-trash3-fill"></i>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
