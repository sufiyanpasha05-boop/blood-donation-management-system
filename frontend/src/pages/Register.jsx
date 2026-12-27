
import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

const initialForm = {
  role: "hospital",
  full_name: "",
  registration_no: "",
  email: "",
  phone: "",
  address: "",
  latitude: "",
  longitude: "",
  password: "",
  confirmPassword: "",
};

export default function Register() {
  const [form, setForm] = useState(initialForm);
  const [registrationDocument, setRegistrationDocument] = useState(null);
  const [locationMethod, setLocationMethod] = useState("current");
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationCaptured, setLocationCaptured] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const formRef = useRef(null);

  // Show validation errors and focus the first invalid field
  const showFieldErrors = (errors) => {
    setFieldErrors(errors);

    const firstField = Object.keys(errors)[0];

    if (!firstField) return;

    setTimeout(() => {
      let element;

      if (firstField === "latitude" || firstField === "longitude") {
        element =
          formRef.current?.querySelector(
            `[name="${firstField}"]`
          ) ||
          formRef.current?.querySelector(
            '[data-validation-field="location"] button'
          );
      } else {
        element = formRef.current?.querySelector(
          `[name="${firstField}"]`
        );
      }

      element?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });

      element?.focus();
    }, 100);
  };

  // Generate Bootstrap validation class
  const fieldClass = (name, base = "form-control") =>
    `${base} ${fieldErrors[name] ? "is-invalid" : ""}`;

  // Clear individual field error
  const clearFieldError = (name) => {
    setFieldErrors((prev) => {
      const updated = { ...prev };
      delete updated[name];
      return updated;
    });
  };

  // Validate registration document
  const validateDocument = (file) => {
    if (!file) {
      return "Please upload the registration document.";
    }

    const extension = file.name.split(".").pop()?.toLowerCase();

    const allowedExtensions = ["pdf", "jpg", "jpeg", "png"];

    if (!allowedExtensions.includes(extension)) {
      return "Only PDF, JPG and PNG files are allowed.";
    }

    if (file.size === 0) {
      return "Uploaded document cannot be empty.";
    }

    if (file.size > 5 * 1024 * 1024) {
      return "Document size must not exceed 5 MB.";
    }

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
    ];

    if (
      file.type &&
      !allowedTypes.includes(file.type)
    ) {
      return "Invalid document format.";
    }

    return "";
  };

  // Update form fields
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));

    clearFieldError(name);

    if (name === "latitude" || name === "longitude") {
      setLocationCaptured(false);
    }
  };

  // Switch location entry method
  const changeLocationMethod = (method) => {
    setLocationMethod(method);
    setLocationCaptured(false);
    setError("");

    clearFieldError("latitude");
    clearFieldError("longitude");

    setForm((prev) => ({
      ...prev,
      latitude: "",
      longitude: "",
    }));
  };

  // Automatically detect current location
  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError("Your browser does not support location detection.");
      return;
    }

    setError("");
    setLocationCaptured(false);
    setLocationLoading(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setForm((prev) => ({
          ...prev,
          latitude: String(position.coords.latitude),
          longitude: String(position.coords.longitude),
        }));

        clearFieldError("latitude");
        clearFieldError("longitude");

        setLocationCaptured(true);
        setLocationLoading(false);
      },
      (err) => {
        setLocationLoading(false);

        if (err.code === 1) {
          setError(
            "Location permission denied. Please allow location access or choose Enter Manually."
          );
        } else if (err.code === 2) {
          setError(
            "Location unavailable. Please try again or enter coordinates manually."
          );
        } else {
          setError(
            "Location detection timed out. Please try again."
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  };

  // Validate all registration fields
  const validateForm = () => {
    const errors = {};

    const name = form.full_name.trim();
    const registrationNo = form.registration_no.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();
    const address = form.address.trim();

    // Organization name
    if (!name) {
      errors.full_name = "Organization name is required.";
    } else if (name.length < 2 || name.length > 150) {
      errors.full_name =
        "Organization name must contain 2 to 150 characters.";
    } else if (
      !/^[A-Za-z0-9][A-Za-z0-9 &().,'/-]{1,149}$/.test(name)
    ) {
      errors.full_name = "Please enter a valid organization name.";
    }

    // Registration number
    if (!registrationNo) {
      errors.registration_no = "Registration number is required.";
    } else if (
      registrationNo.length < 3 ||
      registrationNo.length > 50
    ) {
      errors.registration_no =
        "Registration number must contain 3 to 50 characters.";
    } else if (
      !/^[A-Za-z0-9][A-Za-z0-9 /-]{2,49}$/.test(registrationNo)
    ) {
      errors.registration_no =
        "Please enter a valid registration number.";
    }

    // Registration document
    const documentError = validateDocument(registrationDocument);

    if (documentError) {
      errors.registration_document = documentError;
    }

    // Email
    if (!email) {
      errors.email = "Email address is required.";
    } else if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      errors.email = "Please enter a valid email address.";
    }

    // Indian phone number
    if (!phone) {
      errors.phone = "Phone number is required.";
    } else if (
      !/^(?:\+91[\s-]?)?[6-9]\d{9}$/.test(phone)
    ) {
      errors.phone =
        "Enter a valid 10-digit Indian mobile number.";
    }

    // Address
    if (!address) {
      errors.address = "Organization address is required.";
    } else if (address.length < 5 || address.length > 300) {
      errors.address =
        "Address must contain 5 to 300 characters.";
    }

    // Location
    if (!form.latitude.trim()) {
      errors.latitude = "Latitude is required.";
    }

    if (!form.longitude.trim()) {
      errors.longitude = "Longitude is required.";
    }

    if (form.latitude.trim() && form.longitude.trim()) {
      const latitude = Number(form.latitude);
      const longitude = Number(form.longitude);

      if (
        !Number.isFinite(latitude) ||
        latitude < -90 ||
        latitude > 90
      ) {
        errors.latitude = "Latitude must be between -90 and 90.";
      }

      if (
        !Number.isFinite(longitude) ||
        longitude < -180 ||
        longitude > 180
      ) {
        errors.longitude =
          "Longitude must be between -180 and 180.";
      }
    }

    // Password
    if (!form.password) {
      errors.password = "Password is required.";
    } else if (form.password.length < 12) {
      errors.password =
        "Password must contain at least 12 characters.";
    }

    // Confirm password
    if (!form.confirmPassword) {
      errors.confirmPassword =
        "Please confirm your password.";
    } else if (form.password !== form.confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }

    return errors;
  };

  // Submit registration
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    const errors = validateForm();

    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors);
      return;
    }

    const latitude = Number(form.latitude);
    const longitude = Number(form.longitude);

    const formData = new FormData();

    formData.append("role", form.role);
    formData.append("full_name", form.full_name.trim());
    formData.append("registration_no", form.registration_no.trim());
    formData.append("email", form.email.trim());
    formData.append("phone", form.phone.trim());
    formData.append("address", form.address.trim());
    formData.append("latitude", String(latitude));
    formData.append("longitude", String(longitude));
    formData.append("password", form.password);
    formData.append("registration_document", registrationDocument);

    setLoading(true);

    try {
      const response = await api.post("/auth/register", formData);

      setSuccess(
        response.data.message ||
          "Registration submitted successfully. Awaiting admin verification."
      );

      setForm({
        ...initialForm,
        role: form.role,
      });

      setRegistrationDocument(null);
      setLocationCaptured(false);
      setLocationMethod("current");
      setFieldErrors({});

      // Reset form and file input
      e.target.reset();

    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Registration failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-vh-100 py-5"
      style={{ backgroundColor: "#f5f7fa" }}
    >
      <div className="container" style={{ maxWidth: "780px" }}>
        <div className="card border-0 shadow-sm rounded-4">
          <div className="card-body p-4 p-md-5">

            {/* Header */}
            <div className="text-center mb-4">
              <img
                src="/raktasahay-logo.png"
                alt="RaktaSahay"
                width="65"
                className="mb-2"
              />

              <h3
                className="fw-bold mb-1"
                style={{ color: "#c8102e" }}
              >
                RaktaSahay
              </h3>

              <p className="text-secondary">
                Hospital & Blood Bank Registration
              </p>
            </div>

            {/* Error message */}
            {error && (
              <div className="alert alert-danger" role="alert">
                <i className="bi bi-exclamation-circle me-2"></i>
                {error}
              </div>
            )}

            {/* Success message */}
            {success && (
              <div className="alert alert-success" role="status">
                <i className="bi bi-check-circle me-2"></i>
                {success}
              </div>
            )}

            <form
              ref={formRef}
              onSubmit={handleSubmit}
              noValidate
            >

              {/* Organization type */}
              <div className="mb-3">
                <label className="form-label fw-semibold">
                  Organization Type
                </label>

                <select
                  className="form-select"
                  name="role"
                  value={form.role}
                  onChange={handleChange}
                >
                  <option value="hospital">Hospital</option>
                  <option value="blood_bank">Blood Bank</option>
                </select>
              </div>

              <div className="row g-3">

                {/* Organization name */}
                <div className="col-md-6">
                  <label className="form-label fw-semibold">
                    Organization Name
                  </label>

                  <input
                    type="text"
                    className={fieldClass("full_name")}
                    name="full_name"
                    placeholder="Enter organization name"
                    value={form.full_name}
                    onChange={handleChange}
                    maxLength={150}
                  />

                  {fieldErrors.full_name && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.full_name}
                    </div>
                  )}
                </div>

                {/* Registration number */}
                <div className="col-md-6">
                  <label className="form-label fw-semibold">
                    Registration Number
                  </label>

                  <input
                    type="text"
                    className={fieldClass("registration_no")}
                    name="registration_no"
                    placeholder="Enter registration number"
                    value={form.registration_no}
                    onChange={handleChange}
                    maxLength={50}
                  />

                  {fieldErrors.registration_no && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.registration_no}
                    </div>
                  )}
                </div>

                {/* Licensing document */}
                <div className="col-12">
                  <label className="form-label fw-semibold">
                    {form.role === "hospital"
                      ? "Hospital Registration Certificate"
                      : "Blood Bank Licence Document"}
                  </label>

                  <input
                    type="file"
                    className={fieldClass("registration_document")}
                    name="registration_document"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setRegistrationDocument(file);

                      const message = file
                        ? validateDocument(file)
                        : "Please upload the registration document.";

                      if (message) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          registration_document: message,
                        }));
                      } else {
                        clearFieldError("registration_document");
                      }
                    }}
                  />

                  {fieldErrors.registration_document && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.registration_document}
                    </div>
                  )}

                  <small className="text-secondary">
                    Upload PDF, JPG or PNG. Maximum file size: 5 MB.
                  </small>
                </div>

                {/* Email */}
                <div className="col-md-6">
                  <label className="form-label fw-semibold">
                    Email Address
                  </label>

                  <input
                    type="email"
                    className={fieldClass("email")}
                    name="email"
                    placeholder="organization@example.com"
                    value={form.email}
                    onChange={handleChange}
                    maxLength={254}
                  />

                  {fieldErrors.email && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.email}
                    </div>
                  )}
                </div>

                {/* Phone */}
                <div className="col-md-6">
                  <label className="form-label fw-semibold">
                    Phone Number
                  </label>

                  <input
                    type="tel"
                    className={fieldClass("phone")}
                    name="phone"
                    placeholder="Enter 10-digit mobile number"
                    value={form.phone}
                    onChange={handleChange}
                    maxLength={15}
                  />

                  {fieldErrors.phone && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.phone}
                    </div>
                  )}
                </div>

                {/* Address */}
                <div className="col-12">
                  <label className="form-label fw-semibold">
                    Organization Address
                  </label>

                  <textarea
                    className={fieldClass("address")}
                    name="address"
                    rows={3}
                    placeholder="Enter full hospital or blood bank address"
                    value={form.address}
                    onChange={handleChange}
                    maxLength={300}
                  />

                  {fieldErrors.address && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.address}
                    </div>
                  )}
                </div>

                {/* Location selection */}
                <div
                  className="col-12"
                  data-validation-field="location"
                >
                  <label className="form-label fw-semibold">
                    Organization Location
                  </label>

                  <div className="d-flex flex-wrap gap-4 mb-3">
                    <label className="form-check">
                      <input
                        type="radio"
                        className="form-check-input"
                        name="locationMethod"
                        checked={locationMethod === "current"}
                        onChange={() =>
                          changeLocationMethod("current")
                        }
                      />

                      <span className="form-check-label">
                        Current Location
                      </span>
                    </label>

                    <label className="form-check">
                      <input
                        type="radio"
                        className="form-check-input"
                        name="locationMethod"
                        checked={locationMethod === "manual"}
                        onChange={() =>
                          changeLocationMethod("manual")
                        }
                      />

                      <span className="form-check-label">
                        Enter Manually
                      </span>
                    </label>
                  </div>

                  {locationMethod === "current" ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-outline-primary w-100 py-2"
                        onClick={getCurrentLocation}
                        disabled={locationLoading}
                      >
                        <i className="bi bi-geo-alt me-2"></i>

                        {locationLoading
                          ? "Detecting Location..."
                          : "Use My Current Location"}
                      </button>

                      {locationCaptured && (
                        <div
                          className="alert alert-success mt-3 mb-0"
                          role="status"
                        >
                          <i className="bi bi-check-circle me-2"></i>
                          Location captured successfully.
                        </div>
                      )}

                      {(fieldErrors.latitude ||
                        fieldErrors.longitude) && (
                        <div className="text-danger small mt-2">
                          {fieldErrors.latitude ||
                            fieldErrors.longitude}
                          {fieldErrors.latitude &&
                            fieldErrors.longitude &&
                            fieldErrors.latitude !== fieldErrors.longitude
                            ? ` ${fieldErrors.longitude}`
                            : ""}
                        </div>
                      )}

                      <small className="text-secondary d-block mt-2">
                        Use this option when physically present
                        at your hospital or blood bank.
                      </small>
                    </>
                  ) : (
                    <div className="row g-3">
                      <div className="col-md-6">
                        <label className="form-label">
                          Latitude
                        </label>

                        <input
                          type="number"
                          step="any"
                          min="-90"
                          max="90"
                          className={fieldClass("latitude")}
                          name="latitude"
                          placeholder="Example: 12.9716"
                          value={form.latitude}
                          onChange={handleChange}
                        />

                        {fieldErrors.latitude && (
                          <div className="invalid-feedback d-block">
                            {fieldErrors.latitude}
                          </div>
                        )}
                      </div>

                      <div className="col-md-6">
                        <label className="form-label">
                          Longitude
                        </label>

                        <input
                          type="number"
                          step="any"
                          min="-180"
                          max="180"
                          className={fieldClass("longitude")}
                          name="longitude"
                          placeholder="Example: 77.5946"
                          value={form.longitude}
                          onChange={handleChange}
                        />

                        {fieldErrors.longitude && (
                          <div className="invalid-feedback d-block">
                            {fieldErrors.longitude}
                          </div>
                        )}
                      </div>

                      <div className="col-12">
                        <small className="text-secondary">
                          Find your organization's coordinates
                          using Google Maps. Right-click the
                          location on the map to copy its
                          latitude and longitude.
                        </small>
                      </div>
                    </div>
                  )}
                </div>

                {/* Password */}
                <div className="col-md-6">
                  <label className="form-label fw-semibold">
                    Password
                  </label>

                  <input
                    type="password"
                    className={fieldClass("password")}
                    name="password"
                    placeholder="Create password"
                    minLength={12}
                    value={form.password}
                    onChange={handleChange}
                    autoComplete="new-password"
                  />

                  {fieldErrors.password && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.password}
                    </div>
                  )}

                  <small className="text-secondary">
                    Minimum 12 characters
                  </small>
                </div>

                {/* Confirm password */}
                <div className="col-md-6">
                  <label className="form-label fw-semibold">
                    Confirm Password
                  </label>

                  <input
                    type="password"
                    className={fieldClass("confirmPassword")}
                    name="confirmPassword"
                    placeholder="Confirm password"
                    minLength={12}
                    value={form.confirmPassword}
                    onChange={handleChange}
                    autoComplete="new-password"
                  />

                  {fieldErrors.confirmPassword && (
                    <div className="invalid-feedback d-block">
                      {fieldErrors.confirmPassword}
                    </div>
                  )}
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                className="btn w-100 mt-4 py-3 text-white fw-semibold"
                style={{ backgroundColor: "#c8102e" }}
                disabled={loading || locationLoading}
              >
                {loading ? (
                  "Submitting Registration..."
                ) : (
                  <>
                    <i className="bi bi-person-plus me-2"></i>
                    Submit Registration
                  </>
                )}
              </button>
            </form>

            <p className="text-center text-secondary mt-4 mb-0">
              Already registered?{" "}
              <Link to="/login">Login here</Link>
            </p>

          </div>
        </div>
      </div>
    </div>
  );
}
