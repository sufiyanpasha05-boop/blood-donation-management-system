
import { useNavigate } from "react-router-dom";
import {
  getHospitalRequests,
  createEmergencyRequest,
  getHospitalNotifications,
  markNotificationRead,
  updateRequestStatus,
  getRequestDonors,
  updateDonationStatus,
} from "../services/hospitalService";
import { getSession } from "../services/auth";
import DonorManagement from "../components/DonorManagement";
import { useCallback, useEffect, useRef, useState } from "react";

const bloodGroups = [
  "O+", "O-", "A+", "A-",
  "B+", "B-", "AB+", "AB-"
];

const urgencyLevels = ["Normal", "Urgent", "Critical"];

export default function HospitalDashboard() {
  const navigate = useNavigate();

  const [activePage, setActivePage] = useState("overview");
  const [requests, setRequests] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const [bloodGroup, setBloodGroup] = useState("");
  const [urgency, setUrgency] = useState("Normal");
  const [description, setDescription] = useState("");
  // Patient details
  const [patientName, setPatientName] = useState("");
  const [patientAge, setPatientAge] = useState("");
  const [patientGender, setPatientGender] = useState("");
  const [department, setDepartment] = useState("");
  const [doctorName, setDoctorName] = useState("");
  const [requesterName, setRequesterName] = useState("");
  const [requesterDesignation, setRequesterDesignation] = useState("");
  const [requesterPhone, setRequesterPhone] = useState("");
  const [unitsRequired, setUnitsRequired] = useState("1");
  const [emergencyReason, setEmergencyReason] = useState("");

  // Doctor prescription
  const [prescription, setPrescription] = useState(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [matchedDonors, setMatchedDonors] = useState([]);
  const [loadingDonors, setLoadingDonors] = useState(false);
  const [updatingMatchId, setUpdatingMatchId] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const formRef = useRef(null);

  const loadDashboard = useCallback(async () => {
    try {
      setError("");

      const [requestData, notificationData] = await Promise.all([
        getHospitalRequests(),
        getHospitalNotifications(),
      ]);

      setRequests(requestData);
      setNotifications(notificationData);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load hospital dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const totalRequests = requests.length;

  const activeRequests = requests.filter(
    (item) => item.request_status === "Open"
  ).length;

  const fulfilledRequests = requests.filter(
    (item) => item.request_status === "Fulfilled"
  ).length;

  const totalMatchedDonors = requests.reduce(
    (total, item) => total + Number(item.total_matches || 0),
    0
  );

  const unreadNotifications = notifications.filter(
    (item) => !item.is_read
  ).length;

  const validateRequestForm = () => {
    const errors = {};

    const nameRegex = /^[A-Za-z\s.'-]{2,100}$/;
    const phoneRegex = /^(?:\+91[\s-]?)?[6-9]\d{9}$/;

    if (!bloodGroups.includes(bloodGroup)) {
      errors.bloodGroup = "Please select a valid blood group.";
    }

    if (!urgencyLevels.includes(urgency)) {
      errors.urgency = "Please select a valid urgency level.";
    }

    if (!nameRegex.test(patientName.trim())) {
      errors.patientName = "Enter a valid patient name (2–100 characters).";
    }

    if (
      patientAge === "" ||
      !Number.isInteger(Number(patientAge)) ||
      Number(patientAge) < 0 ||
      Number(patientAge) > 120
    ) {
      errors.patientAge = "Enter a valid age between 0 and 120.";
    }

    if (!["Male", "Female", "Other"].includes(patientGender)) {
      errors.patientGender = "Please select patient gender.";
    }

    if (!nameRegex.test(doctorName.trim())) {
      errors.doctorName = "Enter a valid doctor name.";
    }

    if (
      !Number.isInteger(Number(unitsRequired)) ||
      Number(unitsRequired) < 1
    ) {
      errors.unitsRequired = "Units must be a positive whole number.";
    }

    if (emergencyReason.trim().length < 10) {
      errors.emergencyReason = "Please provide at least 10 characters explaining the emergency.";
    }

    if (emergencyReason.trim().length > 1000) {
      errors.emergencyReason = "Emergency reason cannot exceed 1000 characters.";
    }

    if (requesterPhone.trim() && !phoneRegex.test(requesterPhone.trim())) {
      errors.requesterPhone = "Enter a valid Indian mobile number.";
    }

    if (prescription) {
      const extension = prescription.name.split(".").pop().toLowerCase();
      const allowedExtensions = ["pdf", "jpg", "jpeg", "png"];

      if (!allowedExtensions.includes(extension)) {
        errors.prescription = "Only PDF, JPG, JPEG and PNG files are allowed.";
      } else if (prescription.size > 5 * 1024 * 1024) {
        errors.prescription = "Prescription file must not exceed 5 MB.";
      } else if (prescription.size === 0) {
        errors.prescription = "The selected file is empty.";
      } else if (
        prescription.type &&
        !["application/pdf", "image/jpeg", "image/png"].includes(prescription.type)
      ) {
        errors.prescription = "Invalid prescription file type.";
      }
    } else {
      errors.prescription = "Doctor prescription is required.";
    }

    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      const firstField = Object.keys(errors)[0];
      const element = formRef.current?.querySelector(
        `[data-field="${firstField}"]`
      );

      element?.scrollIntoView({ behavior: "smooth", block: "center" });
      element?.focus();

      return false;
    }

    return true;
  };


    const handleCreateRequest = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    setFieldErrors({});

    if (!validateRequestForm()) {
      return;
    }

    setSubmitting(true);

    try {
        const formData = new FormData();

        formData.append("blood_group", bloodGroup);
        formData.append("urgency", urgency);
        formData.append("description", description);

        formData.append("patient_name", patientName);
        formData.append("patient_age", patientAge);
        formData.append("patient_gender", patientGender);
        formData.append("department", department);
        formData.append("doctor_name", doctorName);

        formData.append("requester_name", requesterName);
        formData.append("requester_designation", requesterDesignation);
        formData.append("requester_phone", requesterPhone);

        formData.append("units_required", unitsRequired);
        formData.append("emergency_reason", emergencyReason);
        formData.append("prescription", prescription);

        const result = await createEmergencyRequest(formData);

        // Request has successfully been created
        setSuccess(
        `Emergency request #${result.request_id} created successfully. ` +
        `${result.matched_donors} donor(s) matched.`
        );

        setFieldErrors({});
        setBloodGroup("");
        setUrgency("Normal");
        setDescription("");
        setPatientName("");
        setPatientAge("");
        setPatientGender("");
        setDepartment("");
        setDoctorName("");
        setRequesterName("");
        setRequesterDesignation("");
        setRequesterPhone("");
        setUnitsRequired("1");
        setEmergencyReason("");
        setPrescription(null);

        e.target.reset();
        setActivePage("requests");

        // Refresh dashboard separately
        try {
        await loadDashboard();
        } catch (refreshError) {
        console.error("Dashboard refresh error:", refreshError);
        }

    } catch (err) {
        console.error("Create request error:", err);

        setError(
        err.response?.data?.message ||
        err.message ||
        "Failed to create emergency request."
        );
    } finally {
        setSubmitting(false);
    }
    };


  const handleStatusUpdate = async (requestId, status) => {
    if (
      !window.confirm(
        `Are you sure you want to mark request #${requestId} as ${status}?`
      )
    ) {
      return;
    }

    setBusyId(requestId);
    setError("");
    setSuccess("");

    try {
      await updateRequestStatus(requestId, status);

      setSuccess(
        `Request #${requestId} updated to ${status}.`
      );

      await loadDashboard();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to update request status."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleNotificationRead = async (notificationId) => {
    setError("");

    try {
      await markNotificationRead(notificationId);
      await loadDashboard();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to update notification."
      );
    }
  };

  const getStatusBadge = (status) => {
    const colors = {
      Open: "bg-primary",
      Fulfilled: "bg-success",
      Cancelled: "bg-secondary",
    };

    return (
      <span className={`badge ${colors[status] || "bg-secondary"}`}>
        {status}
      </span>
    );
  };

  const getUrgencyBadge = (level) => {
    const colors = {
      Normal: "bg-success",
      Urgent: "bg-warning text-dark",
      Critical: "bg-danger",
    };

    return (
      <span className={`badge ${colors[level] || "bg-secondary"}`}>
        {level}
      </span>
    );
  };

  const formatDate = (value) => {
    if (!value) return "—";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleString();
  };

const handleViewDonors = async (request) => {
  const requestId = request.request_id;

  setSelectedRequest(request);
  setMatchedDonors([]);
  setLoadingDonors(true);
  setError("");

  try {
    const result = await getRequestDonors(requestId);
    setMatchedDonors(result.donors || []);
  } catch (err) {
    console.error("VIEW DONORS ERROR:", err);

    setError(
        err.response?.data?.message ||
        err.message ||
        "Failed to load matched donors."
    );
  } finally {
    setLoadingDonors(false);
  }
};

    const handleConfirmDonation = async (matchId) => {
    const confirmed = window.confirm(
        "Confirm that this donor has completed the blood donation at the hospital?"
    );

    if (!confirmed) return;

    setUpdatingMatchId(matchId);
    setError("");
    setSuccess("");

    try {
        await updateDonationStatus(matchId, "Donated");

        setSuccess("Donation recorded successfully.");

        const result = await getRequestDonors(
        selectedRequest.request_id
        );

        setMatchedDonors(result.donors || []);

        await loadDashboard();
    } catch (err) {
        setError(
        err.response?.data?.message ||
        "Failed to confirm donation."
        );
    } finally {
        setUpdatingMatchId(null);
    }
    };

    const renderRequestTable = (data, showDonorButton = true) => (
    <div className="table-responsive">
      <table className="table table-hover align-middle mb-0">
        <thead className="table-light">
          <tr>
            <th>Request ID</th>
            <th>Blood Group</th>
            <th>Urgency</th>
            <th>Matches</th>
            <th>Accepted</th>
            <th>Status</th>
            <th>Created</th>
            <th>Action</th>
          </tr>
        </thead>

        <tbody>
          {data.length === 0 ? (
            <tr>
              <td colSpan="8" className="text-center py-4 text-secondary">
                No emergency requests found.
              </td>
            </tr>
          ) : (
            data.map((item) => (
              <tr key={item.request_id}>
                <td>#{item.request_id}</td>

                <td>
                  <strong>{item.blood_group}</strong>
                </td>

                <td>{getUrgencyBadge(item.urgency)}</td>

                <td>{item.total_matches}</td>
                <td>{item.accepted}</td>

                <td>{getStatusBadge(item.request_status)}</td>

                <td className="small">
                  {formatDate(item.created_at)}
                </td>

                <td>
                  {item.request_status === "Open" ? (
                    <div className="d-flex gap-2">
                      <button
                        className="btn btn-sm btn-outline-success"
                        disabled={busyId === item.request_id}
                        onClick={() =>
                          handleStatusUpdate(
                            item.request_id,
                            "Fulfilled"
                          )
                        }
                      >
                        Fulfill
                      </button>

                      <button
                        className="btn btn-sm btn-outline-danger"
                        disabled={busyId === item.request_id}
                        onClick={() =>
                          handleStatusUpdate(
                            item.request_id,
                            "Cancelled"
                          )
                        }
                      >
                        Cancel
                      </button>
                      {showDonorButton && (
                        <button
                            type="button"
                            className="btn btn-outline-primary btn-sm"
                            onClick={() => handleViewDonors(item)}
                        >
                            View Donors
                        </button>
                        )}
                    </div>
                  ) : (
                    <span className="text-secondary">Closed</span>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );

  const stats = [
    {
      title: "Total Requests",
      value: totalRequests,
      icon: "bi-clipboard2-pulse",
      color: "#c8102e",
    },
    {
      title: "Active Requests",
      value: activeRequests,
      icon: "bi-activity",
      color: "#008f8b",
    },
    {
      title: "Matched Donors",
      value: totalMatchedDonors,
      icon: "bi-people",
      color: "#2563eb",
    },
    {
      title: "Fulfilled Requests",
      value: fulfilledRequests,
      icon: "bi-check-circle",
      color: "#16a34a",
    },
  ];

  const menu = [
    { id: "overview", label: "Overview", icon: "bi-grid" },
    { id: "create", label: "Create Request", icon: "bi-plus-circle" },
    { id: "requests", label: "Emergency Requests", icon: "bi-heart-pulse" },
    { id: "donors", label: "Donor Management", icon: "bi-people" },
    { id: "notifications", label: "Notifications", icon: "bi-bell" },
  ];

  const handleLogout = () => {
    sessionStorage.removeItem("raktasahay_session");
    navigate("/login", { replace: true });
  };

  const session = getSession();

  return (
    <div className="min-vh-100 bg-light">
      {/* Header */}
      <nav className="navbar bg-white border-bottom shadow-sm px-3 px-md-4">
        <div className="d-flex align-items-center gap-2">
          <img
            src="/raktasahay-logo.png"
            alt="RaktaSahay"
            width="42"
          />

          <div>
            <h5
              className="fw-bold mb-0"
              style={{ color: "#c8102e" }}
            >
              RaktaSahay
            </h5>

            <small className="text-secondary">
              Hospital Dashboard
            </small>
          </div>
        </div>

        <button
          className="btn btn-outline-danger btn-sm"
          onClick={handleLogout}
        >
          <i className="bi bi-box-arrow-right me-2"></i>
          Logout
        </button>
      </nav>

      <div className="container-fluid">
        <div className="row">
          {/* Sidebar */}
          <aside className="col-lg-2 bg-white border-end p-3">
            <div className="mb-4">
              <small className="text-secondary">
                Hospital Portal
              </small>
              <div className="fw-semibold mt-1">
                {session?.full_name ||
                  session?.name ||
                  "Hospital"}
              </div>
            </div>

            <div className="nav flex-column gap-2">
              {menu.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActivePage(item.id);
                    setError("");
                    setSuccess("");
                  }}
                  className={`btn text-start ${
                    activePage === item.id
                      ? "text-white"
                      : "btn-light"
                  }`}
                  style={
                    activePage === item.id
                      ? { backgroundColor: "#c8102e" }
                      : {}
                  }
                >
                  <i className={`bi ${item.icon} me-2`}></i>
                  {item.label}

                  {item.id === "notifications" &&
                    unreadNotifications > 0 && (
                      <span className="badge bg-danger ms-2">
                        {unreadNotifications}
                      </span>
                    )}
                </button>
              ))}
            </div>
          </aside>

          {/* Main content */}
          <main className="col-lg-10 p-3 p-md-4">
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

            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-danger"></div>
                <p className="mt-3">Loading dashboard...</p>
              </div>
            ) : (
              <>
                {/* Overview */}
                {activePage === "overview" && (
                  <>
                    <div className="d-flex justify-content-between align-items-center mb-4">
                      <div>
                        <h3 className="fw-bold">
                          Hospital Overview
                        </h3>
                        <p className="text-secondary mb-0">
                          Monitor emergency blood requests and donor responses.
                        </p>
                      </div>

                      <button
                        className="btn text-white"
                        style={{ backgroundColor: "#c8102e" }}
                        onClick={() => setActivePage("create")}
                      >
                        <i className="bi bi-plus-lg me-2"></i>
                        New Request
                      </button>
                    </div>

                    <div className="row g-3 mb-4">
                      {stats.map((stat) => (
                        <div
                          className="col-md-6 col-xl-3"
                          key={stat.title}
                        >
                          <div className="card border-0 shadow-sm h-100">
                            <div className="card-body">
                              <i
                                className={`bi ${stat.icon} fs-3`}
                                style={{ color: stat.color }}
                              ></i>

                              <p className="text-secondary mt-3 mb-1">
                                {stat.title}
                              </p>

                              <h2 className="fw-bold mb-0">
                                {stat.value}
                              </h2>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="card border-0 shadow-sm">
                      <div className="card-header bg-white py-3">
                        <h5 className="mb-0 fw-semibold">
                          Recent Emergency Requests
                        </h5>
                      </div>

                      <div className="card-body p-0">
                        {renderRequestTable(requests.slice(0, 5), false)}
                      </div>
                    </div>
                  </>
                )}

                {/* Create emergency request */}
                {activePage === "create" && (
                  <>
                    <h3 className="fw-bold mb-2">
                      Create Emergency Request
                    </h3>

                    <p className="text-secondary mb-4">
                      Find eligible blood donors near your registered hospital.
                    </p>

                    <div
                      className="card border-0 shadow-sm"
                      style={{ maxWidth: "650px" }}
                    >
                      <div className="card-body p-4">

                      <form ref={formRef} onSubmit={handleCreateRequest} noValidate>
                        {/* Blood Group */}
                        <div className="mb-3">
                          <label className="form-label fw-semibold">
                            Required Blood Group
                          </label>

                          <select
                            className={`form-select ${fieldErrors.bloodGroup ? "is-invalid" : ""}`}
                            data-field="bloodGroup"
                            value={bloodGroup}
                            onChange={(e) => setBloodGroup(e.target.value)}
                          >
                            {fieldErrors.bloodGroup && (
                              <div className="text-danger small mt-1">
                                {fieldErrors.bloodGroup}
                              </div>
                            )}
                            <option value="">Select blood group</option>
                            {bloodGroups.map((group) => (
                              <option key={group} value={group}>
                                {group}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Urgency */}
                        <div className="mb-4">
                          <label className="form-label fw-semibold">
                            Urgency Level
                          </label>

                          <select
                            className={`form-select ${fieldErrors.urgency ? "is-invalid" : ""}`}
                            data-field="urgency"
                            value={urgency}
                            onChange={(e) => setUrgency(e.target.value)}
                          >
                            {fieldErrors.urgency && (
                              <div className="text-danger small mt-1">
                                {fieldErrors.urgency}
                              </div>
                            )}

                            {urgencyLevels.map((level) => (
                              <option key={level} value={level}>
                                {level}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Patient Details */}
                        <h5 className="fw-bold mb-3">Patient Details</h5>

                        <div className="mb-3">
                          <label className="form-label">Patient Name *</label>
                          <input
                            className={`form-control ${fieldErrors.patientName ? "is-invalid" : ""}`}
                            data-field="patientName"
                            type="text"
                            placeholder="Enter patient name"
                            value={patientName}
                            onChange={(e) => setPatientName(e.target.value)}
                          />

                          {fieldErrors.patientName && (
                            <div className="text-danger small mt-1">
                              {fieldErrors.patientName}
                            </div>
                          )}
                        </div>

                        <div className="row">
                          <div className="col-md-6 mb-3">
                            <label className="form-label">Patient Age *</label>
                            <input
                              className={`form-control ${fieldErrors.patientAge ? "is-invalid" : ""}`}
                              data-field="patientAge"
                              type="number"
                              min="0"
                              max="120"
                              placeholder="Age"
                              value={patientAge}
                              onChange={(e) => setPatientAge(e.target.value)}
                            />

                            {fieldErrors.patientAge && (
                              <div className="text-danger small mt-1">
                                {fieldErrors.patientAge}
                              </div>
                            )}
                          </div>

                          <div className="col-md-6 mb-3">
                            <label className="form-label">Gender *</label>
                            <select
                              className={`form-select ${fieldErrors.patientGender ? "is-invalid" : ""}`}
                              data-field="patientGender"
                              value={patientGender}
                              onChange={(e) => setPatientGender(e.target.value)}
                            >
                              {fieldErrors.patientGender && (
                                <div className="text-danger small mt-1">
                                  {fieldErrors.patientGender}
                                </div>
                              )}
                              <option value="">Select Gender</option>
                              <option value="Male">Male</option>
                              <option value="Female">Female</option>
                              <option value="Other">Other</option>
                            </select>
                          </div>
                        </div>

                        <div className="mb-3">
                          <label className="form-label">Department</label>
                          <input
                            className="form-control"
                            type="text"
                            placeholder="Enter department"
                            value={department}
                            onChange={(e) => setDepartment(e.target.value)}
                          />
                        </div>

                        <div className="mb-3">
                          <label className="form-label">Doctor Name *</label>
                          <input
                            className={`form-control ${fieldErrors.doctorName ? "is-invalid" : ""}`}
                            data-field="doctorName"
                            type="text"
                            placeholder="Enter doctor name"
                            value={doctorName}
                            onChange={(e) => setDoctorName(e.target.value)}
                          />
                          {fieldErrors.doctorName && (
                            <div className="text-danger small mt-1">
                              {fieldErrors.doctorName}
                            </div>
                          )}
                        </div>

                        <div className="mb-3">
                          <label className="form-label">Units Required *</label>
                          <input
                            className={`form-control ${fieldErrors.unitsRequired ? "is-invalid" : ""}`}
                            data-field="unitsRequired"
                            type="number"
                            min="1"
                            step="1"
                            placeholder="Number of units"
                            value={unitsRequired}
                            onChange={(e) => setUnitsRequired(e.target.value)}
                          />
                          {fieldErrors.unitsRequired && (
                            <div className="text-danger small mt-1">
                              {fieldErrors.unitsRequired}
                            </div>
                          )}
                        </div>

                        <div className="mb-4">
                          <label className="form-label">Emergency Reason *</label>
                          <textarea
                            className={`form-control ${fieldErrors.emergencyReason ? "is-invalid" : ""}`}
                            data-field="emergencyReason"
                            rows={3}
                            placeholder="Explain the emergency blood requirement"
                            value={emergencyReason}
                            onChange={(e) => setEmergencyReason(e.target.value)}
                          />
                          {fieldErrors.emergencyReason && (
                            <div className="text-danger small mt-1">
                              {fieldErrors.emergencyReason}
                            </div>
                          )}
                        </div>

                        {/* Requester Details */}
                        <h5 className="fw-bold mb-3">
                          Requesting Person Details
                        </h5>

                        <div className="mb-3">
                          <label className="form-label">Requester Name</label>
                          <input
                            className="form-control"
                            type="text"
                            placeholder="Enter requester name"
                            value={requesterName}
                            onChange={(e) => setRequesterName(e.target.value)}
                          />
                        </div>

                        <div className="mb-3">
                          <label className="form-label">Requester Designation</label>
                          <input
                            className="form-control"
                            type="text"
                            placeholder="Enter designation"
                            value={requesterDesignation}
                            onChange={(e) => setRequesterDesignation(e.target.value)}
                          />
                        </div>

                        <div className="mb-4">
                          <label className="form-label">Requester Phone</label>
                          <input
                            className={`form-control ${fieldErrors.requesterPhone ? "is-invalid" : ""}`}
                            data-field="requesterPhone"
                            type="tel"
                            placeholder="Enter phone number"
                            value={requesterPhone}
                            onChange={(e) => setRequesterPhone(e.target.value)}
                          />
                          {fieldErrors.requesterPhone && (
                            <div className="text-danger small mt-1">
                              {fieldErrors.requesterPhone}
                            </div>
                          )}
                        </div>

                        {/* Prescription */}
                        <h5 className="fw-bold mb-3">Doctor Prescription</h5>

                        <div className="mb-4">
                          <label className="form-label">
                            Upload Doctor Prescription (Required)
                          </label>
                          <input
                            className={`form-control ${fieldErrors.prescription ? "is-invalid" : ""}`}
                            data-field="prescription"
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            onChange={(e) => setPrescription(e.target.files[0] || null)}
                          />
                          {fieldErrors.prescription && (
                            <div className="text-danger small mt-1">
                              {fieldErrors.prescription}
                            </div>
                          )}
                          <small className="text-secondary">
                            PDF, JPG or PNG. Maximum size: 5 MB.
                          </small>
                        </div>

                        {/* Optional Description */}
                        <div className="mb-3">
                          <label className="form-label fw-semibold">
                            Emergency Description (Optional)
                          </label>

                          <textarea
                            className="form-control"
                            rows={3}
                            maxLength={500}
                            placeholder="Additional information about the blood requirement..."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                          />

                          <div className="d-flex justify-content-between mt-1">
                            <small className="text-secondary">
                              Avoid unnecessary sensitive patient information.
                            </small>
                            <small className="text-secondary">
                              {description.length}/500
                            </small>
                          </div>
                        </div>

                        {/* Information */}
                        <div className="alert alert-info">
                          <i className="bi bi-info-circle me-2"></i>
                          Hospital location is taken automatically from your
                          registered profile. Eligible donors within 5 km
                          will be matched.
                        </div>

                        {/* Submit */}
                        <button
                          type="submit"
                          className="btn text-white w-100 py-2"
                          style={{ backgroundColor: "#c8102e" }}
                          disabled={submitting}
                        >
                          {submitting
                            ? "Creating Request..."
                            : "Create Emergency Request"}
                        </button>
                      </form>

                      </div>
                    </div>
                  </>
                )}

                {/* Emergency request history */}
                {activePage === "requests" && (
                  <>
                    <div className="d-flex justify-content-between align-items-center mb-4">
                      <h3 className="fw-bold mb-0">
                        Emergency Requests
                      </h3>

                      <button
                        className="btn btn-outline-primary"
                        onClick={loadDashboard}
                      >
                        <i className="bi bi-arrow-clockwise me-2"></i>
                        Refresh
                      </button>
                    </div>

                    <div className="card border-0 shadow-sm">
                      <div className="card-body p-0">
                        {renderRequestTable(requests)}
                      </div>
                    </div>

                    {selectedRequest && (
                    <div className="card shadow-sm mt-4">
                        <div className="card-header bg-white d-flex justify-content-between align-items-center">
                        <h5 className="mb-0">
                            Matched Donors — Request #{selectedRequest.request_id}
                        </h5>

                        <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() => {
                            setSelectedRequest(null);
                            setMatchedDonors([]);
                            }}
                        >
                            Close
                        </button>
                        </div>

                        <div className="card-body">
                        {loadingDonors ? (
                            <p>Loading matched donors...</p>
                        ) : matchedDonors.length === 0 ? (
                            <div className="alert alert-info mb-0">
                            No matched donors found for this request.
                            </div>
                        ) : (
                            <div className="table-responsive">
                            <table className="table table-bordered align-middle">
                                <thead className="table-light">
                                <tr>
                                    <th>Donor</th>
                                    <th>Blood Group</th>
                                    <th>Distance</th>
                                    <th>Response</th>
                                    <th>Phone</th>
                                    <th>Donation</th>
                                    <th>Action</th>
                                </tr>
                                </thead>

                                <tbody>
                                {matchedDonors.map((donor) => (
                                    <tr key={donor.match_id}>
                                    <td>
                                        {donor.donor_response === "Accepted"
                                        ? donor.donor_name
                                        : `Donor #${donor.donor_id}`}
                                    </td>

                                    <td>{donor.blood_group}</td>
                                    <td>{donor.distance_km} km</td>

                                    <td>
                                        <span className={`badge ${
                                        donor.donor_response === "Accepted"
                                            ? "bg-success"
                                            : donor.donor_response === "Rejected"
                                            ? "bg-danger"
                                            : "bg-warning text-dark"
                                        }`}>
                                        {donor.donor_response}
                                        </span>
                                    </td>

                                    <td>
                                        {donor.donor_response === "Accepted"
                                        ? donor.donor_phone
                                        : "Hidden"}
                                    </td>

                                    <td>{donor.donation_status}</td>

                                    <td>
                                        {donor.donor_response === "Accepted" &&
                                        donor.donation_status === "Pending" &&
                                        selectedRequest.request_status === "Open" ? (
                                        <button
                                            className="btn btn-success btn-sm"
                                            disabled={updatingMatchId !== null}
                                            onClick={() =>
                                            handleConfirmDonation(donor.match_id)
                                            }
                                        >
                                            {updatingMatchId === donor.match_id
                                            ? "Updating..."
                                            : "Confirm Donation"}
                                        </button>
                                        ) : donor.donation_status === "Donated" ? (
                                        <span className="text-success fw-bold">
                                            Donation Completed
                                        </span>
                                        ) : (
                                        <span className="text-muted">
                                            Not available
                                        </span>
                                        )}
                                    </td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                            </div>
                        )}
                        </div>
                    </div>
                    )}

                    </>
                )}

                {/* Donor Management */}
                {activePage === "donors" && (
                <DonorManagement />
                )}

                {/* Hospital notifications */}
                {activePage === "notifications" && (
                  <>
                    <h3 className="fw-bold mb-4">
                      Hospital Notifications
                    </h3>

                    <div className="card border-0 shadow-sm">
                      <div className="card-body">
                        {notifications.length === 0 ? (
                          <p className="text-secondary mb-0">
                            No notifications available.
                          </p>
                        ) : (
                          notifications.map((item) => (
                            <div
                              key={item.notification_id}
                              className="border-bottom py-3"
                            >
                              <div className="d-flex justify-content-between gap-3">
                                <div>
                                  <strong>
                                    {item.notification_type}
                                  </strong>

                                  <p className="mb-1">
                                    {item.message}
                                  </p>

                                  <small className="text-secondary">
                                    {formatDate(item.created_at)}
                                  </small>
                                </div>

                                {!item.is_read && (
                                  <button
                                    className="btn btn-sm btn-outline-primary align-self-start"
                                    onClick={() =>
                                      handleNotificationRead(
                                        item.notification_id
                                      )
                                    }
                                  >
                                    Mark Read
                                  </button>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
