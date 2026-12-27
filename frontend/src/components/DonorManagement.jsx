
import { useState, useRef } from "react";
import { registerOrganizationDonor } from "../services/donorService";

const initialForm = {
  name: "",
  age: "",
  gender: "",
  blood_group: "",
  phone: "",
  email: "",
  address: "",
  latitude: "",
  longitude: "",
  last_donation_date: "",
  document_type: "",
};

const bloodGroups = [
  "O+", "O-", "A+", "A-",
  "B+", "B-", "AB+", "AB-",
];

export default function DonorManagement() {
  const [form, setForm] = useState(initialForm);

  const [identityDocument, setIdentityDocument] = useState(null);
  const [bloodGroupDocument, setBloodGroupDocument] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formKey, setFormKey] = useState(0);

  const formRef = useRef(null);

  // Get today's date using local time
  const today = new Date();
  const todayString = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  // Display errors and focus first invalid field
  const showFieldErrors = (errors) => {
    setFieldErrors(errors);

    const firstField = Object.keys(errors)[0];

    if (!firstField) return;

    setTimeout(() => {
      const element = formRef.current?.querySelector(
        `[name="${firstField}"]`
      );

      element?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });

      element?.focus();
    }, 100);
  };

  // Apply invalid Bootstrap styling
  const fieldClass = (name, base = "form-control") =>
    `${base} ${fieldErrors[name] ? "is-invalid" : ""}`;

  // Clear individual field error
  const clearFieldError = (name) => {
    setFieldErrors((previous) => {
      const updated = { ...previous };
      delete updated[name];
      return updated;
    });
  };

  // Validate uploaded documents
  const validateDocument = (file, label) => {
    if (!file) {
      return `${label} is required.`;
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

    if (file.type && !allowedTypes.includes(file.type)) {
      return "Invalid document format.";
    }

    return "";
  };

  // Update form fields
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    clearFieldError(name);
    setError("");
  };

  // Validate all donor fields
  const validateForm = () => {
    const errors = {};

    const name = form.name.trim();
    const phone = form.phone.trim();
    const email = form.email.trim();
    const address = form.address.trim();

    // Full name
    if (!name) {
      errors.name = "Donor name is required.";
    } else if (name.length < 2 || name.length > 100) {
      errors.name = "Name must contain 2 to 100 characters.";
    } else if (!/^[A-Za-z][A-Za-z .'-]*$/.test(name)) {
      errors.name = "Please enter a valid donor name.";
    }

    // Age
    if (!form.age.trim()) {
      errors.age = "Age is required.";
    } else {
      const age = Number(form.age);

      if (!Number.isInteger(age) || age < 18 || age > 65) {
        errors.age = "Donor age must be between 18 and 65.";
      }
    }

    // Gender (optional)
    if (
      form.gender &&
      !["Male", "Female", "Other"].includes(form.gender)
    ) {
      errors.gender = "Please select a valid gender.";
    }

    // Blood group
    if (!form.blood_group) {
      errors.blood_group = "Please select a blood group.";
    } else if (!bloodGroups.includes(form.blood_group)) {
      errors.blood_group = "Please select a valid blood group.";
    }

    // Phone
    if (!phone) {
      errors.phone = "Phone number is required.";
    } else if (!/^(?:\+91[\s-]?)?[6-9]\d{9}$/.test(phone)) {
      errors.phone = "Enter a valid 10-digit Indian mobile number.";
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

    // Address
    if (!address) {
      errors.address = "Address is required.";
    } else if (address.length < 5 || address.length > 300) {
      errors.address = "Address must contain 5 to 300 characters.";
    }

    // Latitude
    if (!form.latitude.trim()) {
      errors.latitude = "Latitude is required.";
    } else {
      const latitude = Number(form.latitude);

      if (
        !Number.isFinite(latitude) ||
        latitude < -90 ||
        latitude > 90
      ) {
        errors.latitude = "Latitude must be between -90 and 90.";
      }
    }

    // Longitude
    if (!form.longitude.trim()) {
      errors.longitude = "Longitude is required.";
    } else {
      const longitude = Number(form.longitude);

      if (
        !Number.isFinite(longitude) ||
        longitude < -180 ||
        longitude > 180
      ) {
        errors.longitude = "Longitude must be between -180 and 180.";
      }
    }

    // Last donation date (optional)
    if (form.last_donation_date) {
      if (form.last_donation_date > todayString) {
        errors.last_donation_date =
          "Last donation date cannot be in the future.";
      }
    }

    // Identity document type
    const allowedDocumentTypes = [
      "Aadhaar",
      "Driving Licence",
      "PAN Card",
    ];

    if (!form.document_type) {
      errors.document_type = "Please select an identity document type.";
    } else if (!allowedDocumentTypes.includes(form.document_type)) {
      errors.document_type = "Please select a valid document type.";
    }

    // Identity document
    const identityError = validateDocument(
      identityDocument,
      "Identity document"
    );

    if (identityError) {
      errors.identityDocument = identityError;
    }

    // Blood group document
    const bloodGroupError = validateDocument(
      bloodGroupDocument,
      "Blood group certificate"
    );

    if (bloodGroupError) {
      errors.bloodGroupDocument = bloodGroupError;
    }

    return errors;
  };

  // Handle identity document selection
  const handleIdentityDocument = (e) => {
    const file = e.target.files?.[0] || null;

    setIdentityDocument(file);
    setError("");

    const message = validateDocument(file, "Identity document");

    if (message) {
      setFieldErrors((previous) => ({
        ...previous,
        identityDocument: message,
      }));
    } else {
      clearFieldError("identityDocument");
    }
  };

  // Handle blood group document selection
  const handleBloodGroupDocument = (e) => {
    const file = e.target.files?.[0] || null;

    setBloodGroupDocument(file);
    setError("");

    const message = validateDocument(
      file,
      "Blood group certificate"
    );

    if (message) {
      setFieldErrors((previous) => ({
        ...previous,
        bloodGroupDocument: message,
      }));
    } else {
      clearFieldError("bloodGroupDocument");
    }
  };

  // Submit donor registration
  const handleRegister = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    const errors = validateForm();

    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors);
      return;
    }

    setSubmitting(true);

    try {
      const formData = new FormData();

      Object.entries(form).forEach(([key, value]) => {
        if (value !== "") {
          formData.append(key, value.trim());
        }
      });

      formData.append("identity_document", identityDocument);
      formData.append("blood_group_document", bloodGroupDocument);

      const result = await registerOrganizationDonor(formData);

      setSuccess(
        `Donor #${result.donor_id} registered successfully. Both documents are awaiting admin verification.`
      );

      setForm(initialForm);
      setIdentityDocument(null);
      setBloodGroupDocument(null);
      setFieldErrors({});
      setFormKey((previous) => previous + 1);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Failed to register donor."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <h3 className="fw-bold mb-2">Donor Management</h3>

      <p className="text-secondary mb-4">
        Register new donors onsite. All submitted documents
        will be reviewed by the administrator.
      </p>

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

      <div className="card border-0 shadow-sm">
        <div className="card-body p-4">
          <h5 className="fw-semibold mb-4">
            Register New Donor
          </h5>

          <form
            key={formKey}
            ref={formRef}
            onSubmit={handleRegister}
            noValidate
          >
            <div className="row g-3">

              {/* Full Name */}
              <div className="col-md-6">
                <label className="form-label">Full Name</label>
                <input
                  className={fieldClass("name")}
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  maxLength={100}
                />
                {fieldErrors.name && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.name}
                  </div>
                )}
              </div>

              {/* Age */}
              <div className="col-md-3">
                <label className="form-label">Age</label>
                <input
                  type="number"
                  className={fieldClass("age")}
                  name="age"
                  min="18"
                  max="65"
                  step="1"
                  value={form.age}
                  onChange={handleChange}
                />
                {fieldErrors.age && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.age}
                  </div>
                )}
              </div>

              {/* Gender */}
              <div className="col-md-3">
                <label className="form-label">Gender</label>
                <select
                  className={fieldClass("gender", "form-select")}
                  name="gender"
                  value={form.gender}
                  onChange={handleChange}
                >
                  <option value="">Select</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
                {fieldErrors.gender && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.gender}
                  </div>
                )}
              </div>

              {/* Blood Group */}
              <div className="col-md-4">
                <label className="form-label">Blood Group</label>
                <select
                  className={fieldClass("blood_group", "form-select")}
                  name="blood_group"
                  value={form.blood_group}
                  onChange={handleChange}
                >
                  <option value="">Select blood group</option>
                  {bloodGroups.map((group) => (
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

              {/* Phone */}
              <div className="col-md-4">
                <label className="form-label">Phone</label>
                <input
                  className={fieldClass("phone")}
                  name="phone"
                  type="tel"
                  value={form.phone}
                  onChange={handleChange}
                  maxLength={15}
                  placeholder="10-digit mobile number"
                />
                {fieldErrors.phone && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.phone}
                  </div>
                )}
              </div>

              {/* Email */}
              <div className="col-md-4">
                <label className="form-label">Email</label>
                <input
                  className={fieldClass("email")}
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  maxLength={254}
                  placeholder="donor@example.com"
                />
                {fieldErrors.email && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.email}
                  </div>
                )}
              </div>

              {/* Address */}
              <div className="col-12">
                <label className="form-label">Address</label>
                <textarea
                  className={fieldClass("address")}
                  name="address"
                  rows="2"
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

              {/* Latitude */}
              <div className="col-md-6">
                <label className="form-label">Latitude</label>
                <input
                  className={fieldClass("latitude")}
                  name="latitude"
                  type="number"
                  step="any"
                  min="-90"
                  max="90"
                  value={form.latitude}
                  onChange={handleChange}
                />
                {fieldErrors.latitude && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.latitude}
                  </div>
                )}
              </div>

              {/* Longitude */}
              <div className="col-md-6">
                <label className="form-label">Longitude</label>
                <input
                  className={fieldClass("longitude")}
                  name="longitude"
                  type="number"
                  step="any"
                  min="-180"
                  max="180"
                  value={form.longitude}
                  onChange={handleChange}
                />
                {fieldErrors.longitude && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.longitude}
                  </div>
                )}
              </div>

              {/* Last Donation Date */}
              <div className="col-md-6">
                <label className="form-label">
                  Last Donation Date (Optional)
                </label>
                <input
                  className={fieldClass("last_donation_date")}
                  name="last_donation_date"
                  type="date"
                  max={todayString}
                  value={form.last_donation_date}
                  onChange={handleChange}
                />
                {fieldErrors.last_donation_date && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.last_donation_date}
                  </div>
                )}
              </div>

              {/* Identity Document */}
              <div className="col-12">
                <hr />
                <h6 className="fw-semibold">
                  Identity Document
                </h6>
              </div>

              <div className="col-md-6">
                <label className="form-label">
                  Identity Document Type
                </label>
                <select
                  className={fieldClass("document_type", "form-select")}
                  name="document_type"
                  value={form.document_type}
                  onChange={handleChange}
                >
                  <option value="">Select document type</option>
                  <option value="Aadhaar">Aadhaar Card</option>
                  <option value="Driving Licence">
                    Driving Licence
                  </option>
                  <option value="PAN Card">PAN Card</option>
                </select>
                {fieldErrors.document_type && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.document_type}
                  </div>
                )}
              </div>

              <div className="col-md-6">
                <label className="form-label">
                  Upload Identity Document
                </label>
                <input
                  className={fieldClass("identityDocument")}
                  name="identityDocument"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleIdentityDocument}
                />
                {fieldErrors.identityDocument && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.identityDocument}
                  </div>
                )}
                <small className="text-secondary">
                  PDF, JPG or PNG. Maximum 5 MB.
                </small>
              </div>

              {/* Blood Group Document */}
              <div className="col-12">
                <hr />
                <h6 className="fw-semibold">
                  Blood Group Document
                </h6>
              </div>

              <div className="col-md-6">
                <label className="form-label">Document Type</label>
                <input
                  className="form-control"
                  value="Blood Group Certificate"
                  disabled
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">
                  Upload Blood Group Certificate
                </label>
                <input
                  className={fieldClass("bloodGroupDocument")}
                  name="bloodGroupDocument"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleBloodGroupDocument}
                />
                {fieldErrors.bloodGroupDocument && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.bloodGroupDocument}
                  </div>
                )}
                <small className="text-secondary">
                  PDF, JPG or PNG. Maximum 5 MB.
                </small>
              </div>

            </div>

            {/* Submit */}
            <div className="mt-4">
              <button
                type="submit"
                className="btn btn-danger"
                disabled={submitting}
              >
                {submitting ? "Registering..." : "Register Donor"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
