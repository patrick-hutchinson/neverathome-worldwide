import { useContext, useEffect, useRef, useState } from "react";
import { upload } from "@vercel/blob/client";

import ApplicationSubmission, { declarations } from "@/components/ApplicationSubmission/ApplicationSubmission";
import { DeviceContext } from "@/context/DeviceContext";
import { applicationsClosedMessage, isApplicationSubmissionAccepted } from "@/lib/applicationDeadline";
import { applicationTextareaFields, applicationUploadFields } from "@/lib/applicationFormConfig";
import styles from "./ApplicationForm.module.scss";

const personalFields = [
  { name: "firstName", label: "First Name" },
  { name: "lastName", label: "Last Name" },
  { name: "email", label: "Email", type: "email", span: "full" },
  { name: "phoneNumber", label: "Phone Number", type: "tel", span: "full" },
  { name: "streetAddress", label: "Street Address" },
  { name: "postalCode", label: "Postal Code" },
  { name: "city", label: "City" },
  { name: "country", label: "Country" },
  { name: "website", label: "Website", type: "url", optional: true, hideOptionalNote: true },
  { name: "instagram", label: "Instagram", optional: true },
];

const months = [
  { value: "january", label: "January" },
  { value: "february", label: "February" },
  { value: "march", label: "March" },
  { value: "april", label: "April" },
  { value: "may", label: "May" },
  { value: "june", label: "June" },
  { value: "july", label: "July" },
  { value: "august", label: "August" },
  { value: "september", label: "September" },
  { value: "october", label: "October" },
  { value: "november", label: "November" },
  { value: "december", label: "December" },
];

const uploadFields = applicationUploadFields;
const textareaFields = applicationTextareaFields;
const hexColorPattern = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

function getTextColorPalette(textColors = []) {
  return (textColors || []).map((color) => color?.hexCode).filter((hexCode) => hexColorPattern.test(hexCode));
}

function getRandomTextColor(textColorPalette = []) {
  if (textColorPalette.length === 0) return null;

  return textColorPalette[Math.floor(Math.random() * textColorPalette.length)];
}

function toggleValue(values, value) {
  return values.includes(value) ? values.filter((currentValue) => currentValue !== value) : [...values, value];
}

function getNextColorMap(currentColorMap, value, textColorPalette) {
  if (currentColorMap[value]) return currentColorMap;

  const nextColor = getRandomTextColor(textColorPalette);
  if (!nextColor) return currentColorMap;

  return {
    ...currentColorMap,
    [value]: nextColor,
  };
}

function resizeTextarea(textarea) {
  textarea.style.height = "auto";
  textarea.style.height = `${textarea.scrollHeight}px`;
}

function sanitizeFileName(fileName = "file") {
  return fileName.replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "") || "file";
}

const DestinationScrollList = ({ children }) => {
  const listRef = useRef(null);
  const [edgeState, setEdgeState] = useState({ hasTopFeather: false, hasBottomFeather: false });

  useEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;

    const updateEdgeState = () => {
      const hasOverflow = list.scrollHeight > list.clientHeight + 1;
      const hasTopFeather = hasOverflow && list.scrollTop > 1;
      const hasBottomFeather = hasOverflow && list.scrollTop + list.clientHeight < list.scrollHeight - 1;

      setEdgeState({ hasTopFeather, hasBottomFeather });
    };

    updateEdgeState();
    list.addEventListener("scroll", updateEdgeState, { passive: true });
    window.addEventListener("resize", updateEdgeState);

    return () => {
      list.removeEventListener("scroll", updateEdgeState);
      window.removeEventListener("resize", updateEdgeState);
    };
  }, [children]);

  return (
    <div
      className={[
        styles.destinationListFrame,
        edgeState.hasTopFeather ? styles.destinationListFrameTop : "",
        edgeState.hasBottomFeather ? styles.destinationListFrameBottom : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className={styles.destinationList} data-lenis-prevent ref={listRef} typo="h3">
        {children}
      </div>
    </div>
  );
};

const ApplicationForm = ({ destinations = [], onDirtyChange, onImprintClick, page = {}, site = {} }) => {
  const { isMobile } = useContext(DeviceContext);
  const textColorPalette = getTextColorPalette(page.textColors);
  const formRef = useRef(null);
  const fileInputRefs = useRef({});
  const [preferredDestinations, setPreferredDestinations] = useState([]);
  const [alternativeDestinations, setAlternativeDestinations] = useState([]);
  const [selectedMonths, setSelectedMonths] = useState([]);
  const [selectedColorMap, setSelectedColorMap] = useState({});
  const [uploads, setUploads] = useState({});
  const [hasSubmitAttempted, setHasSubmitAttempted] = useState(false);
  const [requiredErrors, setRequiredErrors] = useState({});
  const [submissionStatus, setSubmissionStatus] = useState(null);
  const [successColor, setSuccessColor] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const submissionIdRef = useRef(null);
  const isSubmissionSuccessful = submissionStatus?.type === "success";

  const getRequiredErrors = (form) => {
    const formData = new FormData(form);
    const nextErrors = {};

    personalFields.forEach((field) => {
      if (field.optional) return;

      if (!String(formData.get(field.name) || "").trim()) {
        nextErrors[field.name] = true;
      }
    });

    textareaFields.forEach((field) => {
      const fieldValue = String(formData.get(field.name) || "");

      if (!fieldValue.trim()) {
        nextErrors[field.name] = true;
        return;
      }

      if (field.maxLength && fieldValue.length > field.maxLength) {
        nextErrors[field.name] = `Max ${field.maxLength} characters`;
      }
    });

    if (preferredDestinations.length === 0) {
      nextErrors.preferredDestinations = true;
    }

    if (selectedMonths.length === 0) {
      nextErrors.months = true;
    }

    uploadFields.forEach((field) => {
      if (!uploads[field.name]?.fileName) {
        nextErrors[field.name] = true;
        return;
      }

      if (uploads[field.name]?.status === "error") {
        nextErrors[field.name] = uploads[field.name].errorMessage || true;
      }
    });

    if (formData.getAll("declarations").length !== declarations.length) {
      nextErrors.declarations = true;
    }

    return nextErrors;
  };

  const updateRequiredErrors = () => {
    if (!hasSubmitAttempted || !formRef.current) return;

    setRequiredErrors(getRequiredErrors(formRef.current));
  };

  const handleFormChange = () => {
    onDirtyChange?.(true);
    setSubmissionStatus(null);
    setSuccessColor(null);
    updateRequiredErrors();
  };

  useEffect(() => {
    const intervals = [];

    Object.entries(uploads).forEach(([fieldName, upload]) => {
      if (!upload?.fileName || upload.status !== "loading") return;

      const interval = window.setInterval(() => {
        setUploads((currentUploads) => {
          const currentUpload = currentUploads[fieldName];
          if (!currentUpload || currentUpload.status !== "loading") return currentUploads;

          const nextProgress = Math.min(currentUpload.progress + 8, 100);

          return {
            ...currentUploads,
            [fieldName]: {
              ...currentUpload,
              progress: nextProgress,
              status: nextProgress >= 100 ? "complete" : "loading",
            },
          };
        });
      }, 80);

      intervals.push(interval);
    });

    return () => intervals.forEach(window.clearInterval);
  }, [uploads]);

  useEffect(() => {
    updateRequiredErrors();
  }, [alternativeDestinations, hasSubmitAttempted, preferredDestinations, selectedMonths, uploads]);

  useEffect(() => {
    if (!isSubmissionSuccessful) return;

    document.getElementById("application-form-scroller")?.scrollTo({ top: 0, behavior: "smooth" });
  }, [isSubmissionSuccessful]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    // Ignore repeated clicks while an upload is running or after a successful submission.
    if (isSubmittingRef.current || isSubmissionSuccessful) return;

    const form = event.currentTarget;
    const formData = new FormData(form);
    const nextErrors = getRequiredErrors(form);
    setHasSubmitAttempted(true);
    setRequiredErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) return;

    if (!isApplicationSubmissionAccepted()) {
      setSubmissionStatus({ type: "error", message: applicationsClosedMessage });
      return;
    }

    // One ID per form session: a retry after an error reuses it, so the server never stores a second copy.
    submissionIdRef.current ||= crypto.randomUUID();
    const submissionId = submissionIdRef.current;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setSubmissionStatus({ type: "loading", message: "Submitting" });

    try {
      const uploadedFiles = {};

      for (const [fieldIndex, field] of uploadFields.entries()) {
        const file = formData.get(field.name);

        if (!(file instanceof File) || file.size === 0) {
          throw new Error(`${field.label} is required.`);
        }

        setUploads((currentUploads) => ({
          ...currentUploads,
          [field.name]: {
            fileName: file.name,
            progress: 0,
            status: "loading",
          },
        }));

        setSubmissionStatus({
          type: "loading",
          message: `Uploading ${fieldIndex + 1}/${uploadFields.length}. Please keep this page open.`,
        });

        let blob;

        try {
          blob = await upload(`applications/${submissionId}/${field.name}-${sanitizeFileName(file.name)}`, file, {
            access: "private",
            clientPayload: JSON.stringify({ fieldName: field.name, submissionId }),
            handleUploadUrl: "/api/application-upload",
          });
        } catch (uploadError) {
          const isTypeError = /content ?type/i.test(uploadError?.message || "");
          const message = isTypeError ? field.typeErrorMessage || "Wrong file type" : "Upload failed";

          setUploads((currentUploads) => ({
            ...currentUploads,
            [field.name]: { errorMessage: message, fileName: file.name, progress: 0, status: "error" },
          }));

          throw new Error(`${field.label}: ${message}`);
        }

        uploadedFiles[field.name] = {
          contentType: file.type,
          downloadUrl: blob.downloadUrl || null,
          fileName: file.name,
          pathname: blob.pathname,
          size: file.size,
          url: blob.url,
        };

        setUploads((currentUploads) => ({
          ...currentUploads,
          [field.name]: {
            fileName: file.name,
            progress: 100,
            status: "complete",
          },
        }));
      }

      setSubmissionStatus({ type: "loading", message: "Saving application" });

      const submissionResponse = await fetch("/api/application-submissions", {
        body: JSON.stringify({
          alternativeDestinations,
          biography: formData.get("biography"),
          city: formData.get("city"),
          country: formData.get("country"),
          declarations: formData.getAll("declarations"),
          email: formData.get("email"),
          files: uploadedFiles,
          firstName: formData.get("firstName"),
          instagram: formData.get("instagram"),
          lastName: formData.get("lastName"),
          months: selectedMonths,
          phoneNumber: formData.get("phoneNumber"),
          postalCode: formData.get("postalCode"),
          preferredDestinations,
          projectProposal: formData.get("projectProposal"),
          streetAddress: formData.get("streetAddress"),
          submissionId,
          website: formData.get("website"),
        }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
      });

      const submissionResult = await submissionResponse.json().catch(() => ({}));

      if (!submissionResponse.ok) {
        if (submissionResult.errors) {
          setRequiredErrors(submissionResult.errors);
        }

        throw new Error(submissionResult.error || "Submission failed.");
      }

      setSuccessColor(getRandomTextColor(textColorPalette) || "var(--accent)");
      setSubmissionStatus({ type: "success", message: "Submission received" });
      onDirtyChange?.(false);
    } catch (error) {
      setSubmissionStatus({ type: "error", message: error.message || "Submission failed" });
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handlePreferredDestinationChange = (destinationId) => {
    setSelectedColorMap((currentColorMap) => getNextColorMap(currentColorMap, destinationId, textColorPalette));
    setPreferredDestinations((currentDestinations) => (currentDestinations.includes(destinationId) ? [] : [destinationId]));
    setAlternativeDestinations((currentDestinations) =>
      currentDestinations.filter((currentDestinationId) => currentDestinationId !== destinationId),
    );
  };

  const handleAlternativeDestinationChange = (destinationId) => {
    setSelectedColorMap((currentColorMap) => getNextColorMap(currentColorMap, destinationId, textColorPalette));
    setAlternativeDestinations((currentDestinations) =>
      currentDestinations.includes(destinationId) ? [] : [destinationId],
    );
  };

  const handleChoiceHover = (choiceId) => {
    setSelectedColorMap((currentColorMap) => getNextColorMap(currentColorMap, choiceId, textColorPalette));
  };

  const handleTextareaInput = (event) => {
    resizeTextarea(event.currentTarget);
  };

  const handleUploadChange = (fieldName, event) => {
    const file = event.currentTarget.files?.[0];
    if (!file) return;

    const field = uploadFields.find((uploadField) => uploadField.name === fieldName);

    if (field?.allowedContentTypes?.length && !field.allowedContentTypes.includes(file.type)) {
      event.currentTarget.value = "";
      setUploads((currentUploads) => ({
        ...currentUploads,
        [fieldName]: {
          errorMessage: field.typeErrorMessage || "Wrong file type",
          fileName: file.name,
          progress: 0,
          status: "error",
        },
      }));
      return;
    }

    if (field?.maxBytes && file.size > field.maxBytes) {
      event.currentTarget.value = "";
      setUploads((currentUploads) => ({
        ...currentUploads,
        [fieldName]: {
          errorMessage: "File is too large",
          fileName: file.name,
          progress: 0,
          status: "error",
        },
      }));
      return;
    }

    setUploads((currentUploads) => ({
      ...currentUploads,
      [fieldName]: {
        fileName: file.name,
        progress: 0,
        status: "loading",
      },
    }));
  };

  const handleUploadReset = (fieldName) => {
    if (fileInputRefs.current[fieldName]) {
      fileInputRefs.current[fieldName].value = "";
    }

    setUploads((currentUploads) => {
      const nextUploads = { ...currentUploads };
      delete nextUploads[fieldName];
      return nextUploads;
    });
  };

  if (isSubmissionSuccessful) {
    return (
      <section className={styles.successMessage} style={{ color: successColor || "var(--accent)" }} typo="h3 compensate">
        <p>Thank you for your application.</p>
        <p>
          Please note that you will NOT receive a confirmation mail. If there is anything missing about your application we
          will get in touch.
        </p>
        <p>
          You will receive an update about your application once the jury process is finished by the end of January 2027.
        </p>
      </section>
    );
  }

  return (
    <form
      className={styles.form}
      noValidate
      onChange={handleFormChange}
      onInput={handleFormChange}
      onSubmit={handleSubmit}
      ref={formRef}
      typo="h4"
    >
      <fieldset className={`${styles.fieldset} ${styles.personalInformation}`} typo="h4 compensate">
        <legend className={styles.legendRow} typo="h4">
          <span typo="h4">Personal Information</span>
        </legend>

        <div className={styles.personalGrid}>
          {personalFields.map((field) => (
            <label
              className={[styles.inputField, field.span === "full" ? styles.inputFieldFull : ""].filter(Boolean).join(" ")}
              key={field.name}
            >
              <span className={styles.visuallyHidden}>{field.label}</span>
              <input
                autoComplete={field.name}
                name={field.name}
                placeholder={
                  isMobile && field.optional && !field.hideOptionalNote ? `${field.label} (Optional)` : field.label
                }
                required={!field.optional}
                type={field.type || "text"}
              />
              {(field.optional && !field.hideOptionalNote) || requiredErrors[field.name] ? (
                <span
                  className={[styles.fieldNote, requiredErrors[field.name] ? styles.requiredNote : ""]
                    .filter(Boolean)
                    .join(" ")}
                  typo="h6"
                >
                  {requiredErrors[field.name] ? "Required" : "Optional"}
                </span>
              ) : null}
            </label>
          ))}
        </div>
      </fieldset>

      <div className={styles.destinationGrid}>
        <fieldset className={styles.fieldset} typo="h4 compensate">
          <legend className={styles.legendRow} typo="h4">
            <span>Preferred Destination</span>
            {requiredErrors.preferredDestinations ? (
              <span className={`${styles.legendNote} ${styles.requiredNote}`} typo="h6">
                Required
              </span>
            ) : null}
          </legend>
          <DestinationScrollList>
            {destinations.map((destination) => (
              <label
                className={styles.choice}
                key={destination._id}
                onFocus={() => handleChoiceHover(destination._id)}
                onMouseEnter={() => handleChoiceHover(destination._id)}
                style={{ "--form-choice-selected-color": selectedColorMap[destination._id] }}
              >
                <input
                  checked={preferredDestinations.includes(destination._id)}
                  name="preferredDestinations"
                  onChange={() => handlePreferredDestinationChange(destination._id)}
                  required
                  type="checkbox"
                  value={destination._id}
                />
                <span>{destination.name}</span>
              </label>
            ))}
          </DestinationScrollList>
        </fieldset>

        <fieldset className={styles.fieldset} typo="h4 compensate">
          <legend className={styles.legendRow} typo="h4">
            <span>Alternative Destination{isMobile ? " (Optional)" : ""}</span>
            <span className={styles.mobileHiddenNote} typo="h6" style={{ color: "var(--form-muted-color)" }}>
              Optional
            </span>
          </legend>
          <DestinationScrollList>
            {destinations.map((destination) => {
              const isDisabled = preferredDestinations.includes(destination._id);

              return (
                <label
                  className={[styles.choice, isDisabled ? styles.choiceDisabled : ""].filter(Boolean).join(" ")}
                  key={destination._id}
                  onFocus={() => handleChoiceHover(destination._id)}
                  onMouseEnter={() => handleChoiceHover(destination._id)}
                  style={{ "--form-choice-selected-color": selectedColorMap[destination._id] }}
                >
                  <input
                    checked={alternativeDestinations.includes(destination._id)}
                    disabled={isDisabled}
                    name="alternativeDestinations"
                    onChange={() => handleAlternativeDestinationChange(destination._id)}
                    type="checkbox"
                    value={destination._id}
                  />
                  <span>{destination.name}</span>
                </label>
              );
            })}
          </DestinationScrollList>
        </fieldset>

        <fieldset className={styles.fieldset} typo="h4 compensate">
          <legend className={styles.legendRow} typo="h4">
            <span>Preferred Month</span>
            <span
              className={[styles.legendNote, requiredErrors.months ? styles.requiredNote : ""].filter(Boolean).join(" ")}
              typo="h6"
            >
              {requiredErrors.months ? "Required" : ""}
            </span>
          </legend>
          <DestinationScrollList>
            {months.map((month) => (
              <label
                className={styles.choice}
                key={month.value}
                onFocus={() => handleChoiceHover(month.value)}
                onMouseEnter={() => handleChoiceHover(month.value)}
                style={{ "--form-choice-selected-color": selectedColorMap[month.value] }}
              >
                <input
                  checked={selectedMonths.includes(month.value)}
                  name="months"
                  onChange={() => {
                    setSelectedColorMap((currentColorMap) =>
                      getNextColorMap(currentColorMap, month.value, textColorPalette),
                    );
                    setSelectedMonths((currentMonths) => (currentMonths.includes(month.value) ? [] : [month.value]));
                  }}
                  required
                  type="checkbox"
                  value={month.value}
                />
                <span>{month.label}</span>
              </label>
            ))}
          </DestinationScrollList>
        </fieldset>
      </div>

      {textareaFields.map((field) => (
        <label className={styles.textareaField} key={field.name} typo="h4 compensate">
          <span className={styles.legendRow} typo="h4">
            <span>{field.label}</span>
            {requiredErrors[field.name] ? (
              <span className={`${styles.legendNote} ${styles.requiredNote}`} typo="h6">
                {typeof requiredErrors[field.name] === "string" ? requiredErrors[field.name] : "Required"}
              </span>
            ) : null}
          </span>
          <textarea
            maxLength={field.maxLength}
            name={field.name}
            onInput={handleTextareaInput}
            placeholder={field.placeholder}
            required
          />
        </label>
      ))}

      <fieldset className={styles.fieldset} typo="h4 compensate">
        <legend className={styles.legendRow} typo="h4">
          <span>Uploads</span>
          {uploadFields.some((field) => requiredErrors[field.name]) ? (
            <span className={`${styles.legendNote} ${styles.requiredNote}`} typo="h6">
              Required
            </span>
          ) : null}
        </legend>
        <div className={styles.uploads}>
          {uploadFields.map((field) => {
            const upload = uploads[field.name];
            const isUploading = upload?.status === "loading";
            const isComplete = upload?.status === "complete";
            const uploadError = upload?.status === "error" ? upload.errorMessage : requiredErrors[field.name];

            return (
              <div
                className={[
                  styles.uploadField,
                  upload ? styles.uploadFieldActive : "",
                  isComplete ? styles.uploadFieldComplete : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                key={field.name}
                onClick={() => fileInputRefs.current[field.name]?.click()}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  fileInputRefs.current[field.name]?.click();
                }}
                role="button"
                tabIndex={0}
              >
                <span className={styles.uploadTitle} typo="h4 compensate">
                  <span className={styles.uploadTitleText} style={{ "--upload-progress": `${upload?.progress || 0}%` }}>
                    {field.label}
                  </span>
                  {!upload ? <span className={`${styles.muted} ${styles.note}`}> {field.note}</span> : null}
                </span>
                {field.help && !upload ? (
                  <span className={styles.uploadHelp} typo="h6">
                    {field.help}
                  </span>
                ) : null}
                <span className={styles.uploadMeta} typo="h6">
                  {uploadError ? (
                    <span className={styles.requiredNote}>{typeof uploadError === "string" ? uploadError : "Required"}</span>
                  ) : null}
                  {isComplete ? <span className={styles.uploadFileName}>{upload.fileName}</span> : null}
                  {isUploading ? <span className={styles.uploadStatus}>Uploading</span> : null}
                  <button
                    className={styles.uploadAction}
                    onClick={(event) => {
                      event.stopPropagation();

                      if (isComplete) {
                        handleUploadReset(field.name);
                        return;
                      }

                      fileInputRefs.current[field.name]?.click();
                    }}
                    type="button"
                  >
                    {isComplete ? "Delete" : "Upload"}
                  </button>
                </span>
                <input
                  accept={field.accept}
                  className={styles.uploadInput}
                  name={field.name}
                  onChange={(event) => handleUploadChange(field.name, event)}
                  required
                  ref={(input) => {
                    fileInputRefs.current[field.name] = input;
                  }}
                  type="file"
                />
              </div>
            );
          })}
        </div>
      </fieldset>

      {submissionStatus ? (
        <div
          className={[
            styles.submissionStatus,
            submissionStatus.type === "error" ? styles.submissionStatusError : "",
            submissionStatus.type === "success" ? styles.submissionStatusSuccess : "",
          ]
            .filter(Boolean)
            .join(" ")}
          typo="h6"
        >
          {submissionStatus.message}
        </div>
      ) : null}

      <ApplicationSubmission
        hasRequiredError={requiredErrors.declarations}
        isSubmitting={isSubmitting}
        onImprintClick={onImprintClick}
        page={page}
        site={site}
        textColorPalette={textColorPalette}
      />
    </form>
  );
};

export default ApplicationForm;
