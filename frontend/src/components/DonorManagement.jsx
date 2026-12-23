
import { useState } from "react";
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
  const [formKey, setFormKey] = useState(0);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleRegister = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!identityDocument || !bloodGroupDocument) {
      setError(
        "Please upload both identity and blood group documents."
      );
      return;
    }

    if (!form.document_type) {
      setError("Please select an identity document type.");
      return;
    }

    setSubmitting(true);

    try {
      const formData = new FormData();

      Object.entries(form).forEach(([key, value]) => {
        if (value !== "") {
          formData.append(key, value);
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
        <div className="alert alert-danger">
          {error}
        </div>
      )}

      {success && (
        <div className="alert alert-success">
          {success}
        </div>
      )}

      <div className="card border-0 shadow-sm">
        <div className="card-body p-4">
          <h5 className="fw-semibold mb-4">
            Register New Donor
          </h5>

          <form key={formKey} onSubmit={handleRegister}>
            <div className="row g-3">

              <div className="col-md-6">
                <label className="form-label">Full Name</label>
                <input
                  className="form-control"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="col-md-3">
                <label className="form-label">Age</label>
                <input
                  type="number"
                  className="form-control"
                  name="age"
                  min="18"
                  max="65"
                  value={form.age}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="col-md-3">
                <label className="form-label">Gender</label>
                <select
                  className="form-select"
                  name="gender"
                  value={form.gender}
                  onChange={handleChange}
                >
                  <option value="">Select</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="col-md-4">
                <label className="form-label">Blood Group</label>
                <select
                  className="form-select"
                  name="blood_group"
                  value={form.blood_group}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select blood group</option>
                  {bloodGroups.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-md-4">
                <label className="form-label">Phone</label>
                <input
                  className="form-control"
                  name="phone"
                  type="tel"
                  value={form.phone}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="col-md-4">
                <label className="form-label">
                  Email (Optional)
                </label>
                <input
                  className="form-control"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                />
              </div>

              <div className="col-12">
                <label className="form-label">Address</label>
                <textarea
                  className="form-control"
                  name="address"
                  rows="2"
                  value={form.address}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">Latitude</label>
                <input
                  className="form-control"
                  name="latitude"
                  type="number"
                  step="any"
                  min="-90"
                  max="90"
                  value={form.latitude}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">Longitude</label>
                <input
                  className="form-control"
                  name="longitude"
                  type="number"
                  step="any"
                  min="-180"
                  max="180"
                  value={form.longitude}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">
                  Last Donation Date (Optional)
                </label>
                <input
                  className="form-control"
                  name="last_donation_date"
                  type="date"
                  max={new Date().toISOString().split("T")[0]}
                  value={form.last_donation_date}
                  onChange={handleChange}
                />
              </div>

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
                  className="form-select"
                  name="document_type"
                  value={form.document_type}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select document type</option>
                  <option value="Aadhaar">Aadhaar Card</option>
                  <option value="Driving Licence">
                    Driving Licence
                  </option>
                  <option value="PAN Card">PAN Card</option>
                </select>
              </div>

              <div className="col-md-6">
                <label className="form-label">
                  Upload Identity Document
                </label>
                <input
                  className="form-control"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) =>
                    setIdentityDocument(e.target.files[0] || null)
                  }
                  required
                />
                <small className="text-secondary">
                  PDF, JPG or PNG. Maximum 5 MB.
                </small>
              </div>

              <div className="col-12">
                <hr />
                <h6 className="fw-semibold">
                  Blood Group Document
                </h6>
              </div>

              <div className="col-md-6">
                <label className="form-label">
                  Document Type
                </label>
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
                  className="form-control"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) =>
                    setBloodGroupDocument(e.target.files[0] || null)
                  }
                  required
                />
                <small className="text-secondary">
                  PDF, JPG or PNG. Maximum 5 MB.
                </small>
              </div>

            </div>

            <div className="mt-4">
              <button
                type="submit"
                className="btn btn-danger"
                disabled={submitting}
              >
                {submitting
                  ? "Registering..."
                  : "Register Donor"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
