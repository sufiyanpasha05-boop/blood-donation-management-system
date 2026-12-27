
import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";


const initial = {
  name: "",
  age: "",
  gender: "",
  blood_group: "",
  phone: "",
  email: "",
  address: "",
  latitude: "",
  longitude: "",
  last_donation_date: ""
};

const groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const allowedExtensions = ["pdf", "jpg", "jpeg", "png"];

export default function DonorRegister() {
  const [form, setForm] = useState(initial);

  const [bloodGroupDocument, setBloodGroupDocument] = useState(null);
  const [identityDocument, setIdentityDocument] = useState(null);
  const [documentType, setDocumentType] = useState("");

  const [locationMode, setLocationMode] = useState("current");
  const [locating, setLocating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const formRef = useRef(null);

  const showFieldErrors = (errors) => {
    setFieldErrors(errors);

    const firstInvalidField = Object.keys(errors)[0];

    if (firstInvalidField) {
      setTimeout(() => {
        const element = formRef.current?.querySelector(
          `[name="${firstInvalidField}"]`
        );

        element?.scrollIntoView({
          behavior: "smooth",
          block: "center"
        });

        element?.focus();
      }, 100);
    }
  };

  const fieldClass = (name, baseClass = "form-control") =>
    `${baseClass} ${fieldErrors[name] ? "is-invalid" : ""}`;

  const clearFieldError = (name) => {
    setFieldErrors((prev) => {
      const updated = { ...prev };
      delete updated[name];
      return updated;
    });
  };
  
  const change = (event) => {
    const { name, value } = event.target;

    setForm((prev) => ({
      ...prev,
      [name]: value
    }));

    clearFieldError(name);
  };

  const validateFile = (file, label) => {
    if (!file) {
      return `Please upload your ${label}.`;
    }

    const extension = file.name.split(".").pop()?.toLowerCase();

    if (!allowedExtensions.includes(extension)) {
      return `${label} must be a PDF, JPG or PNG file.`;
    }

    return "";
  };

  const locate = () => {
    setError("");

    setFieldErrors((prev) => {
      const updated = { ...prev };
      delete updated.latitude;
      delete updated.longitude;
      return updated;
    });

    if (!navigator.geolocation) {
      return setError(
        "Geolocation is not supported. Enter coordinates manually."
      );
    }

    setLocating(true);

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setForm((prev) => ({
          ...prev,
          latitude: String(coords.latitude),
          longitude: String(coords.longitude)
        }));
        setLocating(false);
      },
      () => {
        showFieldErrors({
          latitude: "Unable to detect location. Allow permission or enter coordinates manually."
        });
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  };

  const submit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");
    setFieldErrors({});

    const validationErrors = {};

    // Name validation
    if (!form.name.trim()) {
      validationErrors.name = "Name is required.";
    } else if (
      !/^[A-Za-z][A-Za-z .'-]{1,99}$/.test(form.name.trim())
    ) {
      validationErrors.name = "Enter a valid name (2–100 characters).";
    }

    // Age validation
    if (!form.age || Number(form.age) < 18 || Number(form.age) > 65) {
      validationErrors.age = "Age must be between 18 and 65.";
    }

    // Blood group validation
    if (!form.blood_group) {
      validationErrors.blood_group = "Please select a blood group.";
    }

    // Phone validation
    if (!/^(?:\+91[\s-]?)?[6-9]\d{9}$/.test(form.phone.trim())) {
      validationErrors.phone = "Enter a valid 10-digit Indian mobile number.";
    }

    // Email validation
    if (!form.email.trim()) {
      validationErrors.email = "Email address is required.";
    } else if (
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())
    ) {
      validationErrors.email = "Enter a valid email address.";
    }

    // Address validation
    if (
      form.address.trim().length < 5 ||
      form.address.trim().length > 300
    ) {
      validationErrors.address = "Address must contain 5–300 characters.";
    }

    // Location validation
    const lat = Number(form.latitude);
    const lon = Number(form.longitude);

    if (
      !form.latitude.trim() ||
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90
    ) {
      validationErrors.latitude = "Enter a valid latitude (-90 to 90).";
    }

    if (
      !form.longitude.trim() ||
      !Number.isFinite(lon) ||
      lon < -180 ||
      lon > 180
    ) {
      validationErrors.longitude = "Enter a valid longitude (-180 to 180).";
    }

    // Identity document type
    if (!documentType) {
      validationErrors.document_type = "Please select your identity document type.";
    }

    // Blood group document
    const bloodError = validateFile(
      bloodGroupDocument,
      "Blood Group Document"
    );

    if (bloodError) {
      validationErrors.blood_group_document = bloodError;
    }

    // Identity document
    const identityError = validateFile(
      identityDocument,
      "Identity Document"
    );

    if (identityError) {
      validationErrors.identity_document = identityError;
    }

    // Last donation date
    if (
      form.last_donation_date &&
      form.last_donation_date > new Date().toISOString().slice(0, 10)
    ) {
      validationErrors.last_donation_date =
        "Last donation date cannot be in the future.";
    }

    // Display errors and scroll to the first invalid field
    if (Object.keys(validationErrors).length > 0) {
      showFieldErrors(validationErrors);
      return;
    }

    // Prepare registration data
    const payload = new FormData();

    Object.entries(form).forEach(([key, value]) => {
      payload.append(key, value);
    });

    payload.append("document_type", documentType);
    payload.append("blood_group_document", bloodGroupDocument);
    payload.append("identity_document", identityDocument);

    setLoading(true);

    try {
      const baseURL = api.defaults.baseURL.replace(/\/$/, "");

      const response = await fetch(`${baseURL}/donors/register`, {
        method: "POST",
        body: payload
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Registration failed");
      }

      setSuccess(
        `${result.message || "Registration submitted"}. Both documents are pending verification.`
      );

      setForm(initial);
      setBloodGroupDocument(null);
      setIdentityDocument(null);
      setDocumentType("");
      setLocationMode("current");
      setFieldErrors({});

      formRef.current?.reset();

    } catch (err) {
      setError(
        err.message || "Unable to submit registration. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-vh-100 py-5" style={{ background: "#f5f7fa" }}>
      <div className="container" style={{ maxWidth: 800 }}>
        <div className="card border-0 shadow-sm rounded-4">
          <div className="card-body p-4 p-md-5">

            <div className="text-center mb-4">
              <Link to="/">
                <img
                  src="/raktasahay-logo.png"
                  alt="RaktaSahay"
                  width="68"
                />
              </Link>

              <h2 className="fw-bold mt-2" style={{ color: "#c8102e" }}>
                Become a Blood Donor
              </h2>

              <p className="text-secondary">
                Register without an account. Your information will be reviewed
                before activation.
              </p>
            </div>

            {error && (
              <div className="alert alert-danger" role="alert">
                {error}
              </div>
            )}

            {success && (
              <div className="alert alert-success" role="status">
                {success}
              </div>
            )}

            <form ref={formRef} onSubmit={submit} noValidate>
              <div className="row g-3">

                <div className="col-md-6">
                  <label className="form-label fw-semibold">
                    Full Name *
                  </label>
                  <input
                    className={fieldClass("name")}
                    name="name"
                    value={form.name}
                    onChange={change}
                    required
                  />

                  {fieldErrors.name && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.name}
                    </div>
                  )}
                </div>

                <div className="col-md-3">
                  <label className="form-label fw-semibold">Age *</label>
                  <input
                    type="number"
                    min="18"
                    max="65"
                    className={fieldClass("age")}
                    name="age"
                    value={form.age}
                    onChange={change}
                    required
                  />
                  {fieldErrors.age && (
                    <div className="invalid-feedback d-block">{fieldErrors.age}</div>
                  )}
                </div>

                <div className="col-md-3">
                  <label className="form-label fw-semibold">Gender</label>
                  <select
                    className={fieldClass("gender", "form-select")}
                    name="gender"
                    value={form.gender}
                    onChange={change}
                  >
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                  {fieldErrors.gender && (
                    <div className="invalid-feedback d-block">{fieldErrors.gender}</div>
                  )}
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold">Blood Group *</label>
                  <select
                    className={fieldClass("blood_group", "form-select")}
                    name="blood_group"
                    value={form.blood_group}
                    onChange={change}
                    required
                  >
                    <option value="">Select blood group</option>
                    {groups.map((group) => (
                      <option key={group} value={group}>
                        {group}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.blood_group && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.blood_group}
                    </div>
                  )}
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold">Phone *</label>
                  <input
                    type="tel"
                    className={fieldClass("phone")}
                    name="phone"
                    value={form.phone}
                    onChange={change}
                    placeholder="Enter 10-digit mobile number"
                    required
                  />
                  {fieldErrors.phone && (
                    <div className="invalid-feedback d-block">{fieldErrors.phone}</div>
                  )}
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold">Email *</label>
                  <input
                    type="email"
                    className={fieldClass("email")}
                    name="email"
                    value={form.email}
                    onChange={change}
                    placeholder="example@gmail.com"
                    required
                  />
                  {fieldErrors.email && (
                    <div className="invalid-feedback d-block">{fieldErrors.email}</div>
                  )}
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold">
                    Last Donation Date (optional)
                  </label>
                  <input
                    type="date"
                    className={fieldClass("last_donation_date")}
                    name="last_donation_date"
                    value={form.last_donation_date}
                    max={new Date().toISOString().slice(0, 10)}
                    onChange={change}
                  />
                  {fieldErrors.last_donation_date && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.last_donation_date}
                    </div>
                  )}
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold">
                    Residential Address *
                  </label>
                  <textarea
                    className={fieldClass("address")}
                    name="address"
                    rows="2"
                    value={form.address}
                    onChange={change}
                    required
                  />
                  {fieldErrors.address && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.address}
                    </div>
                  )}
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold d-block">
                    Your Location *
                  </label>

                  <div className="d-flex gap-4 mb-3">
                    <label>
                      <input
                        type="radio"
                        checked={locationMode === "current"}
                        onChange={() => setLocationMode("current")}
                      />{" "}
                      Current location
                    </label>

                    <label>
                      <input
                        type="radio"
                        checked={locationMode === "manual"}
                        onChange={() => setLocationMode("manual")}
                      />{" "}
                      Enter manually
                    </label>
                  </div>

                  {locationMode === "current" && (
                    <button
                      type="button"
                      className="btn btn-outline-primary mb-3"
                      onClick={locate}
                      disabled={locating}
                    >
                      {locating ? "Detecting location..." : "Use My Current Location"}
                    </button>
                  )}

                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Latitude *</label>
                      <input
                        type="number"
                        step="any"
                        min="-90"
                        max="90"
                        className={fieldClass("latitude")}
                        name="latitude"
                        value={form.latitude}
                        onChange={change}
                        readOnly={locationMode === "current"}
                        required
                      />
                      {fieldErrors.latitude && (
                        <div className="invalid-feedback d-block">
                          {fieldErrors.latitude}
                        </div>
                      )}
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Longitude *</label>
                      <input
                        type="number"
                        step="any"
                        min="-180"
                        max="180"
                        className={fieldClass("longitude")}
                        name="longitude"
                        value={form.longitude}
                        onChange={change}
                        readOnly={locationMode === "current"}
                        required
                      />
                      {fieldErrors.longitude && (
                        <div className="invalid-feedback d-block">
                          {fieldErrors.longitude}
                        </div>
                      )}
                    </div>
                  </div>

                  <small className="text-secondary">
                    Your location is used to find nearby donation opportunities.
                    You can enter coordinates from a map.
                  </small>
                </div>

                <div className="col-12">
                  <hr />
                  <h5 className="fw-bold">Document Verification</h5>
                  <p className="text-secondary small">
                    Both documents are required. Each will be reviewed
                    separately by the administrator.
                  </p>
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold">
                    1. Blood Group Verification Document *
                  </label>

                  <input
                    type="file"
                    name="blood_group_document"
                    className={fieldClass("blood_group_document")}
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setBloodGroupDocument(file);
                      clearFieldError("blood_group_document");

                      if (file) {
                        const error = validateFile(file, "Blood Group Document");

                        if (error) {
                          showFieldErrors({ blood_group_document: error });
                          e.target.value = "";
                          setBloodGroupDocument(null);
                        }
                      }
                    }}
                    required
                  />

                  {fieldErrors.blood_group_document && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.blood_group_document}
                    </div>
                  )}

                  <small className="text-secondary">
                    Upload a blood group certificate or laboratory blood test report
                    (PDF, JPG or PNG).
                  </small>
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold">
                    2. Identity Document Type *
                  </label>
                  <select
                    name="document_type"
                    className={fieldClass("document_type", "form-select")}
                    value={documentType}
                    onChange={(e) => {
                      setDocumentType(e.target.value);
                      clearFieldError("document_type");
                    }}
                    required
                  >
                    <option value="">Select identity document</option>
                    <option value="Aadhaar">Aadhaar Card</option>
                    <option value="Driving Licence">Driving Licence</option>
                    <option value="PAN Card">PAN Card</option>
                  </select>
                  {fieldErrors.document_type && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.document_type}
                    </div>
                  )}
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold">
                    Identity Verification Document *
                  </label>

                  <input
                    type="file"
                    name="identity_document"
                    className={fieldClass("identity_document")}
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setIdentityDocument(file);
                      clearFieldError("identity_document");

                      if (file) {
                        const error = validateFile(file, "Identity Document");
                        if (error) {
                          showFieldErrors({ identity_document: error });
                          e.target.value = "";
                          setIdentityDocument(null);
                        }
                      }
                    }}
                    required
                  />

                  {fieldErrors.identity_document && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.identity_document}
                    </div>
                  )}

                  <small className="text-secondary">
                    Upload the selected identity document (PDF, JPG or PNG).
                    For Aadhaar, use a masked Aadhaar copy where possible.
                  </small>
                </div>

              </div>

              <p className="text-secondary small mt-3 mb-0">
                By submitting, you consent to your information and uploaded
                documents being used for donor verification and blood
                donation coordination. Registration does not establish
                medical eligibility to donate.
              </p>

              <button
                type="submit"
                className="btn btn-danger w-100 py-3 mt-3 fw-semibold"
                disabled={loading || locating}
              >
                {loading ? "Submitting..." : "Submit Donor Registration"}
              </button>
            </form>

            <p className="text-center mt-4 mb-0">
              <Link to="/">Back to Home</Link>
              {" · "}
              <Link to="/register">
                Hospital / Blood Bank Registration
              </Link>
            </p>

          </div>
        </div>
      </div>
    </div>
  );
}
