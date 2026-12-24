
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getSession, logoutUser } from "../services/auth";

import {
  getPendingRegistrations,
  verifyOrganization,
  getOrganizations,
  getAllDonors,
  getAllEmergencyRequests,
  getOrganizationDocuments,
  viewOrganizationDocument,
  downloadOrganizationDocument,
  getDonorDocumentHistory,
  verifyDonorDocument,
  resendDonorResubmissionLink,
  viewDonorDocument,
  getHospitalDetails,
  getBloodBankDetails,
  getEmergencyRequestDetails,
  viewEmergencyPrescription,
  downloadEmergencyPrescription,
} from "../services/adminService";

const menu = [
  { id: "overview", label: "Overview", icon: "bi-grid-1x2" },
  { id: "hospitals", label: "Hospitals", icon: "bi-hospital" },
  { id: "bloodbanks", label: "Blood Banks", icon: "bi-droplet-half" },
  { id: "donors", label: "Donors", icon: "bi-people" },
  { id: "requests", label: "Emergency Requests", icon: "bi-heart-pulse" },
];

const cards = [
  { title: "Hospitals", icon: "bi-hospital", color: "#c8102e" },
  { title: "Blood Banks", icon: "bi-droplet-half", color: "#008f8b" },
  { title: "Registered Donors", icon: "bi-people", color: "#c8102e" },
  { title: "Pending Approvals", icon: "bi-clock-history", color: "#008f8b" },
  { title: "Total Requests", icon: "bi-heart-pulse", color: "#c8102e" },
  { title: "Open Requests", icon: "bi-exclamation-circle", color: "#dc3545" },
  { title: "Fulfilled Requests", icon: "bi-check-circle", color: "#198754" },
  { title: "Verified Organizations", icon: "bi-shield-check", color: "#008f8b" },
];

function AdminDashboard() {
  const [active, setActive] = useState("overview");
  const navigate = useNavigate();
  const session = getSession();

  const [hospitals, setHospitals] = useState([]);
  const [bloodBanks, setBloodBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(null);

  const [selectedOrganization, setSelectedOrganization] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [allHospitals, setAllHospitals] = useState([]);
  const [allBloodBanks, setAllBloodBanks] = useState([]);
  const [allDonors, setAllDonors] = useState([]);
  const [allRequests, setAllRequests] = useState([]);
  // Admin search and status filters
  const [hospitalSearch, setHospitalSearch] = useState("");
  const [hospitalStatusFilter, setHospitalStatusFilter] = useState("All");

  const [bloodBankSearch, setBloodBankSearch] = useState("");
  const [bloodBankStatusFilter, setBloodBankStatusFilter] = useState("All");

  const [donorSearch, setDonorSearch] = useState("");
  const [donorStatusFilter, setDonorStatusFilter] = useState("All");
  // Donor document verification states
  const [selectedDonor, setSelectedDonor] = useState(null);
  const [donorDocuments, setDonorDocuments] = useState([]);
  const [donorLoading, setDonorLoading] = useState(false);
  const [donorProcessing, setDonorProcessing] = useState(false);
  const [donorRejectionReason, setDonorRejectionReason] = useState("");
  const [donorPreviewUrl, setDonorPreviewUrl] = useState("");
  const [donorPreviewDocument, setDonorPreviewDocument] = useState(null);
  const [donorMessage, setDonorMessage] = useState("");
  const [donorError, setDonorError] = useState("");

  // Organization document states
  const [organizationDocuments, setOrganizationDocuments] = useState([]);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewDocument, setPreviewDocument] = useState(null);
  const [documentLoading, setDocumentLoading] = useState(null);
  const [documentError, setDocumentError] = useState("");
  const [requestSearch, setRequestSearch] = useState("");
  const [requestStatusFilter, setRequestStatusFilter] = useState("All");

  // Admin details modal states
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [detailsType, setDetailsType] = useState("");
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [detailsPreviewUrl, setDetailsPreviewUrl] = useState("");
  const [detailsPreviewDocument, setDetailsPreviewDocument] = useState(null);

  const handleLogout = () => {
    logoutUser();
    navigate("/login", { replace: true });
  };

  const loadPending = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getPendingRegistrations();

      setHospitals(data.hospitals || []);
      setBloodBanks(data.blood_banks || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "Unable to load pending registrations."
      );
    } finally {
      setLoading(false);
    }
  };

  const loadOrganizations = async () => {
    try {
      const data = await getOrganizations();

      setAllHospitals(data.hospitals || []);
      setAllBloodBanks(data.blood_banks || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "Unable to load organizations."
      );
    }
  };

  const loadDonors = async () => {
    try {
      const data = await getAllDonors();
      setAllDonors(data.donors || []);
    } catch (err) {
      console.error("Failed to load donors:", err);
    }
  };


  const handleOpenDonor = async (donor) => {
    setSelectedDonor(donor);
    setDonorDocuments([]);
    setDonorPreviewDocument(null);
    setDonorError("");
    setDonorMessage("");
    setDonorRejectionReason("");
    setDonorLoading(true);

    try {
      const data = await getDonorDocumentHistory(donor.id);
      setDonorDocuments(data.documents || []);
    } catch (err) {
      setDonorError(
        err.response?.data?.message ||
        "Unable to load donor document history."
      );
    } finally {
      setDonorLoading(false);
    }
  };

  const closeDonorModal = () => {
    setSelectedDonor(null);
    setDonorDocuments([]);
    setDonorPreviewDocument(null);
    setDonorError("");
    setDonorMessage("");

    if (donorPreviewUrl) {
      URL.revokeObjectURL(donorPreviewUrl);
      setDonorPreviewUrl("");
    }
  };

  const handleDonorPreview = async (document) => {
    setDonorLoading(true);
    setDonorError("");

    try {
      const blob = await viewDonorDocument(
        selectedDonor.id,
        document.document_id
      );

      if (donorPreviewUrl) {
        URL.revokeObjectURL(donorPreviewUrl);
      }

      setDonorPreviewUrl(URL.createObjectURL(blob));
      setDonorPreviewDocument(document);
    } catch (err) {
      setDonorError(
        err.response?.data?.message ||
        "Unable to preview this donor document."
      );
    } finally {
      setDonorLoading(false);
    }
  };

  const handleDonorVerification = async (
    documentCategory,
    decision
  ) => {
    if (!selectedDonor) return;

    if (
      decision === "Rejected" &&
      !donorRejectionReason.trim()
    ) {
      setDonorError("Please enter a rejection reason.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to ${decision.toLowerCase()} the ${documentCategory} document?`
    );

    if (!confirmed) return;

    setDonorProcessing(true);
    setDonorError("");
    setDonorMessage("");

    try {
      const response = await verifyDonorDocument(
        selectedDonor.id,
        decision,
        documentCategory,
        decision === "Rejected" ? donorRejectionReason.trim() : ""
      );

      setDonorMessage(
        response.message || `${documentCategory} document ${decision.toLowerCase()} successfully.`
      );

      setDonorRejectionReason("");

      const history = await getDonorDocumentHistory(
        selectedDonor.id
      );

      setDonorDocuments(history.documents || []);
      await loadDonors();
    } catch (err) {
      setDonorError(
        err.response?.data?.message ||
        err.message ||
        "Donor document verification failed."
      );
    } finally {
      setDonorProcessing(false);
    }
  };

  const handleResendDonorLink = async (document) => {
    if (!selectedDonor) return;

    setDonorProcessing(true);
    setDonorError("");
    setDonorMessage("");

    try {
      const response = await resendDonorResubmissionLink(
        selectedDonor.id,
        document.document_id
      );

      setDonorMessage(
        response.message || "Resubmission link sent successfully."
      );
    } catch (err) {
      setDonorError(
        err.response?.data?.message ||
        err.message ||
        "Unable to send the resubmission link."
      );
    } finally {
      setDonorProcessing(false);
    }
  };

  const loadEmergencyRequests = async () => {
    try {
      const data = await getAllEmergencyRequests();
      setAllRequests(data.requests || []);
    } catch (err) {
      console.error("Failed to load emergency requests:", err);
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "Unable to load emergency requests."
      );
    }
  };

  const handleOpenDetails = async (type, id) => {
      setDetailsType(type);
      setSelectedDetails(null);
      setDetailsError("");
      setDetailsPreviewDocument(null);

      if (detailsPreviewUrl) {
        URL.revokeObjectURL(detailsPreviewUrl);
        setDetailsPreviewUrl("");
      }

      setDetailsLoading(true);

      try {
        let data;

        if (type === "hospital") {
          data = await getHospitalDetails(id);
        } else if (type === "bloodbank") {
          data = await getBloodBankDetails(id);
        } else if (type === "request") {
          data = await getEmergencyRequestDetails(id);
        }

        setSelectedDetails(data);
      } catch (err) {
        setDetailsError(
          err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          "Unable to load details."
        );
      } finally {
        setDetailsLoading(false);
      }
    };

    const closeDetailsModal = () => {
      setSelectedDetails(null);
      setDetailsType("");
      setDetailsError("");
      setDetailsPreviewDocument(null);

      if (detailsPreviewUrl) {
        URL.revokeObjectURL(detailsPreviewUrl);
        setDetailsPreviewUrl("");
      }
    };

    const handleDetailsDocumentPreview = async (document, kind = "organization") => {
      setDetailsError("");

      try {
        let blob;

        if (kind === "prescription") {
          const requestId =
            selectedDetails?.request?.request_id ||
            selectedDetails?.request?.id;

          blob = await viewEmergencyPrescription(requestId);
        } else {
          blob = await viewOrganizationDocument(document.document_id);
        }

        if (detailsPreviewUrl) {
          URL.revokeObjectURL(detailsPreviewUrl);
        }

        const previewUrl = URL.createObjectURL(blob);

        setDetailsPreviewUrl(previewUrl);
        setDetailsPreviewDocument(document);
      } catch (err) {
        setDetailsError(
          err.response?.data?.message ||
          err.message ||
          "Unable to preview document."
        );
      }
    };


  const handleDetailsDocumentDownload = async (
    doc,
    kind = "organization"
  ) => {
    setDetailsError("");

    let url = "";

    try {
      let blob;

      if (kind === "prescription") {
        const requestId =
          selectedDetails?.request?.request_id ||
          selectedDetails?.request?.id;

        blob = await downloadEmergencyPrescription(requestId);
      } else {
        const response = await downloadOrganizationDocument(
          doc.document_id
        );

        blob = response.data;
      }

      if (!(blob instanceof Blob)) {
        blob = new Blob([blob], {
          type: doc.mime_type || "application/octet-stream",
        });
      }

      url = URL.createObjectURL(blob);

      const link = window.document.createElement("a");
      link.href = url;
      link.download = doc.original_filename || "document";
      window.document.body.appendChild(link);
      link.click();
      link.remove();

    } catch (err) {
      setDetailsError(
        err.response?.data?.message ||
        err.message ||
        "Unable to download document."
      );
    } finally {
      if (url) {
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    }
  };

  const loadOrganizationDocuments = async () => {
    try {
      const data = await getOrganizationDocuments();
      setOrganizationDocuments(data.documents || []);
    } catch (err) {
      console.error("Failed to load organization documents:", err);
    }
  };

  useEffect(() => {
    loadPending();
    loadOrganizations();
    loadDonors();
    loadEmergencyRequests();
    loadOrganizationDocuments();
  }, []);

  // Release preview URL when the component is removed.
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const closeOrganizationModal = () => {
    setSelectedOrganization(null);
    setPreviewDocument(null);
    setDocumentError("");

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl("");
    }
  };

  const handlePreviewDocument = async (document) => {
    setDocumentLoading(document.document_id);
    setDocumentError("");

    try {
      const blob = await viewOrganizationDocument(document.document_id);

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }

      const url = URL.createObjectURL(blob);

      setPreviewUrl(url);
      setPreviewDocument(document);
    } catch (err) {
      console.error("Document preview failed:", err);
      setDocumentError(
        "Unable to preview this document. Please try downloading it."
      );
    } finally {
      setDocumentLoading(null);
    }
  };


const handleDownloadDocument = async (docRecord) => {
  setDocumentLoading(docRecord.document_id);
  setDocumentError("");

  try {
    const response = await downloadOrganizationDocument(
      docRecord.document_id
    );

    const blob = response.data;
    const url = URL.createObjectURL(blob);

    const link = window.document.createElement("a");
    link.href = url;
    link.download =
      docRecord.original_filename || "organization-document";

    window.document.body.appendChild(link);
    link.click();
    window.document.body.removeChild(link);

    URL.revokeObjectURL(url);
  } catch (err) {
    console.error("Document download failed:", err);
    setDocumentError(
      err.response?.data?.message ||
      "Unable to download this document."
    );
  } finally {
    setDocumentLoading(null);
  }
};


  const handleVerification = async (
    role,
    id,
    decision,
    reason = ""
  ) => {
    const organization =
      role === "hospital" ? "hospital" : "blood bank";

    const confirmed = window.confirm(
      `Are you sure you want to ${decision.toLowerCase()} this ${organization}?`
    );

    if (!confirmed) return false;

    setProcessing(`${role}-${id}`);
    setError("");
    setSuccess("");

    try {
      await verifyOrganization(
        role,
        id,
        decision,
        reason.trim()
      );

      setSuccess(
        `${organization} registration ${decision.toLowerCase()} successfully.`
      );

      await loadPending();
      await loadOrganizations();
      await loadOrganizationDocuments();

      return true;
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        "Verification failed."
      );

      return false;
    } finally {
      setProcessing(null);
    }
  };

  const totalRequests = allRequests.length;

  const openRequests = allRequests.filter(
    (item) => item.request_status === "Open"
  ).length;

  const fulfilledRequests = allRequests.filter(
    (item) => item.request_status === "Fulfilled"
  ).length;

  const verifiedHospitals = allHospitals.filter(
    (item) => item.verification_status === "Verified"
  ).length;

  const verifiedBloodBanks = allBloodBanks.filter(
    (item) => item.verification_status === "Verified"
  ).length;

  const current = menu.find((item) => item.id === active);
  const filterOrganizations = (items, search, status) => {
    return items.filter((item) => {
      const matchesSearch = [
        item.id,
        item.name,
        item.email,
        item.phone,
        item.registration_no,
      ]
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(search.toLowerCase())
        );

      const matchesStatus =
        status === "All" ||
        item.verification_status?.toLowerCase() === status.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  };

  const filteredHospitals = filterOrganizations(
    allHospitals,
    hospitalSearch,
    hospitalStatusFilter
  );

  const filteredBloodBanks = filterOrganizations(
    allBloodBanks,
    bloodBankSearch,
    bloodBankStatusFilter
  );

  const filteredDonors = allDonors.filter((donor) => {
    const matchesSearch = [
      donor.id,
      donor.name,
      donor.email,
      donor.phone,
      donor.blood_group,
    ]
      .filter(Boolean)
      .some((value) =>
        String(value).toLowerCase().includes(donorSearch.toLowerCase())
      );

    const matchesStatus =
      donorStatusFilter === "All" ||
      donor.verification_status?.toLowerCase() === donorStatusFilter.toLowerCase();

    return matchesSearch && matchesStatus;
  });

  const filteredRequests = allRequests.filter((item) => {
  const matchesSearch = [
      item.id,
      item.hospital_name,
      item.blood_group,
      item.urgency,
    ]
      .filter(Boolean)
      .some((value) =>
        String(value).toLowerCase().includes(requestSearch.toLowerCase())
      );

    const matchesStatus =
      requestStatusFilter === "All" ||
      item.request_status?.toLowerCase() ===
        requestStatusFilter.toLowerCase();

    return matchesSearch && matchesStatus;
  });

  // Pagination
  const RECORDS_PER_PAGE = 10;

  const [hospitalPage, setHospitalPage] = useState(1);
  const [bloodBankPage, setBloodBankPage] = useState(1);
  const [donorPage, setDonorPage] = useState(1);
  const [requestPage, setRequestPage] = useState(1);

  const paginate = (items, page) => {
    const startIndex = (page - 1) * RECORDS_PER_PAGE;

    return items.slice(
      startIndex,
      startIndex + RECORDS_PER_PAGE
    );
  };

  const totalPages = (items) =>
    Math.max(1, Math.ceil(items.length / RECORDS_PER_PAGE));

  const paginatedHospitals = paginate(filteredHospitals, hospitalPage);
  const paginatedBloodBanks = paginate(filteredBloodBanks, bloodBankPage);
  const paginatedDonors = paginate(filteredDonors, donorPage);
  const paginatedRequests = paginate(
    [...filteredRequests].sort(
      (a, b) =>
        new Date(b.created_at) - new Date(a.created_at)
    ),
    requestPage
  );
  // Get documents belonging only to the selected organization.
  const selectedOrganizationDocuments = selectedOrganization
    ? organizationDocuments.filter((document) => {
        if (selectedOrganization.role === "hospital") {
          return (
            Number(document.hospital_id) ===
            Number(selectedOrganization.id)
          );
        }

        return (
          Number(document.blood_bank_id) ===
          Number(selectedOrganization.id)
        );
      })
    : [];

  const sortedOrganizationDocuments = [
    ...selectedOrganizationDocuments,
  ].sort((a, b) => {
    return (
      Number(b.version_number) - Number(a.version_number) ||
      Number(b.document_id) - Number(a.document_id)
    );
  });

  const getDocumentStatusClass = (status) => {
    if (status === "Verified") return "text-bg-success";
    if (status === "Rejected") return "text-bg-danger";
    return "text-bg-warning";
  };

  const isImageDocument = (mimeType = "") =>
    mimeType.startsWith("image/");

  const isPdfDocument = (mimeType = "") =>
    mimeType === "application/pdf";

  return (
    <div className="admin-layout">
      <style>{`
        .admin-layout {
          display: flex;
          min-height: 100vh;
          background: #f5f7fa;
          color: #263648;
        }

        .admin-sidebar {
          width: 245px;
          background: #243448;
          color: white;
          padding: 24px 14px;
          flex-shrink: 0;
        }

        .admin-brand {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 21px;
          font-weight: 800;
          padding: 5px 10px 35px;
        }

        .admin-brand img {
          width: 42px;
          height: 42px;
          object-fit: contain;
        }

        .admin-nav {
          width: 100%;
          background: transparent;
          border: 0;
          color: #c9d3df;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 13px 15px;
          margin-bottom: 6px;
          border-radius: 11px;
          text-align: left;
          font-size: 14px;
        }

        .admin-nav:hover,
        .admin-nav.active {
          background: #c8102e;
          color: white;
        }

        .admin-main {
          flex: 1;
          min-width: 0;
        }

        .admin-header {
          background: white;
          padding: 17px 30px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 1px solid #e9edf1;
        }

        .admin-content {
          padding: 30px;
        }

        .admin-stat {
          background: white;
          border-radius: 17px;
          padding: 23px;
          border: 1px solid #edf0f4;
          height: 100%;
        }

        .admin-stat-icon {
          width: 46px;
          height: 46px;
          display: grid;
          place-items: center;
          border-radius: 12px;
          font-size: 22px;
          background: #f7f8fa;
        }

        .admin-panel {
          background: white;
          border: 1px solid #edf0f4;
          border-radius: 17px;
          padding: 24px;
        }

        .document-preview {
          width: 100%;
          height: 480px;
          border: 1px solid #dee2e6;
          border-radius: 8px;
          background: #f8f9fa;
        }

        .document-image-preview {
          display: block;
          max-width: 100%;
          max-height: 480px;
          margin: auto;
          object-fit: contain;
        }

        @media (max-width: 768px) {
          .admin-layout {
            flex-direction: column;
          }

          .admin-sidebar {
            width: 100%;
            padding: 12px;
          }

          .admin-brand {
            padding-bottom: 12px;
          }

          .admin-menu {
            display: flex;
            overflow-x: auto;
            gap: 6px;
          }

          .admin-nav {
            width: auto;
            white-space: nowrap;
          }

          .admin-header,
          .admin-content {
            padding: 18px;
          }
        }
      `}</style>

      <aside className="admin-sidebar">
        <div className="admin-brand">
          <img src="/raktasahay-logo.png" alt="RaktaSahay" />
          <span>RaktaSahay</span>
        </div>

        <div className="small text-uppercase text-white-50 px-3 mb-3">
          Administration
        </div>

        <nav className="admin-menu" aria-label="Admin navigation">
          {menu.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`admin-nav ${
                active === item.id ? "active" : ""
              }`}
              onClick={() => setActive(item.id)}
            >
              <i className={`bi ${item.icon}`}></i>
              {item.label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="admin-main">
        <header className="admin-header">
          <div>
            <h5 className="fw-bold mb-1">Admin Dashboard</h5>
            <span className="text-secondary small">
              RaktaSahay Management Portal
            </span>
          </div>

          <div className="d-flex align-items-center gap-3">
            <span className="badge text-bg-success">Admin</span>

            <button
              className="btn btn-outline-danger btn-sm"
              onClick={handleLogout}
            >
              <i className="bi bi-box-arrow-right me-1"></i>
              Logout
            </button>
          </div>
        </header>

        <div className="admin-content">
          <h3 className="fw-bold mb-1">
            {active === "overview"
              ? "Dashboard Overview"
              : current.label}
          </h3>

          <p className="text-secondary mb-4">
            {active === "overview"
              ? "Manage organizations and monitor platform activity."
              : `Manage ${current.label.toLowerCase()} on RaktaSahay.`}
          </p>

          {active === "overview" ? (
            <>
              <div className="row g-3 mb-4">
                {cards.map((card) => (
                  <div className="col-sm-6 col-xl-3" key={card.title}>
                    <div className="admin-stat">
                      <div className="d-flex justify-content-between align-items-center">
                        <div>
                          <div className="text-secondary small mb-2">
                            {card.title}
                          </div>

                          <h2 className="fw-bold mb-0">
                            {card.title === "Hospitals"
                              ? allHospitals.length
                              : card.title === "Blood Banks"
                              ? allBloodBanks.length
                              : card.title === "Registered Donors"
                              ? allDonors.length
                              : card.title === "Pending Approvals"
                              ? hospitals.length + bloodBanks.length
                              : card.title === "Total Requests"
                              ? totalRequests
                              : card.title === "Open Requests"
                              ? openRequests
                              : card.title === "Fulfilled Requests"
                              ? fulfilledRequests
                              : card.title === "Verified Organizations"
                              ? verifiedHospitals + verifiedBloodBanks
                              : "—"}
                          </h2>
                        </div>

                        <div
                          className="admin-stat-icon"
                          style={{ color: card.color }}
                        >
                          <i className={`bi ${card.icon}`}></i>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="admin-panel mb-4">
                <h5 className="fw-bold mb-3">
                  <i className="bi bi-heart-pulse text-danger me-2"></i>
                  Recent Emergency Requests
                </h5>

                <div className="table-responsive">
                  <table className="table table-hover align-middle">
                    <thead>
                      <tr>
                        <th>Request ID</th>
                        <th>Hospital</th>
                        <th>Blood Group</th>
                        <th>Urgency</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {[...allRequests]
                        .sort(
                          (a, b) =>
                            new Date(b.created_at) -
                            new Date(a.created_at)
                        )
                        .slice(0, 5)
                        .map((item) => (
                          <tr key={item.id}>
                            <td>#{item.id}</td>
                            <td>
                              {item.hospital_name || "Unknown Hospital"}
                            </td>
                            <td>{item.blood_group}</td>
                            <td>{item.urgency}</td>
                            <td>
                              <span
                                className={`badge ${
                                  item.request_status === "Open"
                                    ? "text-bg-primary"
                                    : item.request_status === "Fulfilled"
                                    ? "text-bg-success"
                                    : "text-bg-secondary"
                                }`}
                              >
                                {item.request_status}
                              </span>

                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-outline-primary btn-sm"
                                onClick={() => handleOpenDetails("request", item.id)}
                              >
                                <i className="bi bi-eye me-1"></i>
                                View
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>

                  {allRequests.length === 0 && (
                    <p className="text-secondary text-center py-3">
                      No emergency requests found.
                    </p>
                  )}
                </div>
              </div>

              <div className="admin-panel">
                <h5 className="fw-bold mb-3">
                  <i className="bi bi-shield-check text-danger me-2"></i>
                  Pending Verifications
                </h5>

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

                {loading ? (
                  <p className="text-secondary">
                    Loading registrations...
                  </p>
                ) : hospitals.length + bloodBanks.length === 0 ? (
                  <p className="text-secondary mb-0">
                    No pending organization registrations.
                  </p>
                ) : (
                  <div className="table-responsive">
                    <table className="table align-middle">
                      <thead>
                        <tr>
                          <th>Organization</th>
                          <th>Type</th>
                          <th>Email</th>
                          <th>Registration No.</th>
                          <th>Actions</th>
                        </tr>
                      </thead>

                      <tbody>
                        {[
                          ...hospitals.map((item) => ({
                            ...item,
                            role: "hospital",
                          })),
                          ...bloodBanks.map((item) => ({
                            ...item,
                            role: "blood_bank",
                          })),
                        ].map((item) => (
                          <tr key={`${item.role}-${item.id}`}>
                            <td className="fw-semibold">{item.name}</td>

                            <td>
                              {item.role === "hospital"
                                ? "Hospital"
                                : "Blood Bank"}
                            </td>

                            <td>{item.email}</td>

                            <td>{item.registration_no || "—"}</td>

                            <td>
                              <button
                                type="button"
                                className="btn btn-outline-primary btn-sm"
                                onClick={() => {
                                  setRejectionReason("");
                                  setDocumentError("");
                                  setPreviewDocument(null);

                                  if (previewUrl) {
                                    URL.revokeObjectURL(previewUrl);
                                    setPreviewUrl("");
                                  }

                                  setSelectedOrganization(item);
                                }}
                              >
                                <i className="bi bi-eye me-1"></i>
                                View Details
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="admin-panel">
              <h5 className="fw-bold mb-3">{current.label}</h5>

              {error && (
                <div className="alert alert-danger" role="alert">
                  {error}
                </div>
              )}

              {active === "hospitals" || active === "bloodbanks" ? (
               <div>
                <div className="row g-2 mb-3">
                  <div className="col-md-8">
                    <input
                      type="text"
                      className="form-control"
                      placeholder={
                        active === "hospitals"
                          ? "Search hospitals by name, email, phone or ID..."
                          : "Search blood banks by name, email, phone or ID..."
                      }
                      value={
                        active === "hospitals"
                          ? hospitalSearch
                          : bloodBankSearch
                      }
                      onChange={(e) => {
                        if (active === "hospitals") {
                          setHospitalSearch(e.target.value);
                          setHospitalPage(1);
                        } else {
                          setBloodBankSearch(e.target.value);
                          setBloodBankPage(1);
                        }
                      }}
                    />
                  </div>

                  <div className="col-md-4">
                    <select
                      className="form-select"
                      value={
                        active === "hospitals"
                          ? hospitalStatusFilter
                          : bloodBankStatusFilter
                      }
                      onChange={(e) => {
                        if (active === "hospitals") {
                          setHospitalStatusFilter(e.target.value);
                          setHospitalPage(1);
                        } else {
                          setBloodBankStatusFilter(e.target.value);
                          setBloodBankPage(1);
                        }
                      }}
                    >
                      <option value="All">All Statuses</option>
                      <option value="Pending">Pending</option>
                      <option value="Verified">Verified</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                  </div>
                </div>
                <div className="table-responsive">
                  <table className="table table-hover align-middle">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Organization</th>
                        <th>Email</th>
                        <th>Registration No.</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {(active === "hospitals"
                        ? paginatedHospitals
                        : paginatedBloodBanks
                      ).map((item) => (
                        <tr key={item.id}>
                          <td>{item.id}</td>
                          <td className="fw-semibold">{item.name}</td>
                          <td>{item.email}</td>
                          <td>{item.registration_no || "—"}</td>
                          <td>
                            <span
                              className={`badge ${
                                item.verification_status?.toLowerCase() ===
                                "verified"
                                  ? "text-bg-success"
                                  : item.verification_status?.toLowerCase() ===
                                    "pending"
                                  ? "text-bg-warning"
                                  : "text-bg-danger"
                              }`}
                            >
                              {item.verification_status}
                            </span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-outline-primary btn-sm"
                              onClick={() =>
                                handleOpenDetails(
                                  active === "hospitals" ? "hospital" : "bloodbank",
                                  item.id
                                )
                              }
                            >
                              <i className="bi bi-eye me-1"></i>
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {(active === "hospitals"
                    ? allHospitals
                    : allBloodBanks
                  ).length === 0 && (
                    <p className="text-secondary text-center py-3">
                      No organizations found.
                    </p>
                  )}

                  <div className="d-flex justify-content-between align-items-center mt-3">
                  <small className="text-secondary">
                    Page {active === "hospitals" ? hospitalPage : bloodBankPage}
                    {" "}of{" "}
                    {totalPages(
                      active === "hospitals" ? filteredHospitals : filteredBloodBanks
                    )}
                    {" "}(
                    {active === "hospitals"
                      ? filteredHospitals.length
                      : filteredBloodBanks.length} records)
                  </small>

                  <div className="d-flex gap-2">
                    <button
                      className="btn btn-outline-secondary btn-sm"
                      disabled={
                        (active === "hospitals" ? hospitalPage : bloodBankPage) === 1
                      }
                      onClick={() => {
                        if (active === "hospitals") {
                          setHospitalPage((p) => Math.max(1, p - 1));
                        } else {
                          setBloodBankPage((p) => Math.max(1, p - 1));
                        }
                      }}
                    >
                      Previous
                    </button>

                    <button
                      className="btn btn-outline-secondary btn-sm"
                      disabled={
                        (active === "hospitals" ? hospitalPage : bloodBankPage) >=
                        totalPages(
                          active === "hospitals" ? filteredHospitals : filteredBloodBanks
                        )
                      }
                      onClick={() => {
                        if (active === "hospitals") {
                          setHospitalPage((p) =>
                            Math.min(totalPages(filteredHospitals), p + 1)
                          );
                        } else {
                          setBloodBankPage((p) =>
                            Math.min(totalPages(filteredBloodBanks), p + 1)
                          );
                        }
                      }}
                    >
                      Next
                    </button>
                  </div>
                </div>
                </div>
                </div>
              ) : active === "donors" ? (
                <div>
                <div className="row g-2 mb-3">
                <div className="col-md-8">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Search donors by ID, name, email, phone or blood group..."
                    value={donorSearch}
                    onChange={(e) => {
                      setDonorSearch(e.target.value);
                      setDonorPage(1);
                    }}
                  />
                </div>

                <div className="col-md-4">
                  <select
                    className="form-select"
                    value={donorStatusFilter}
                    onChange={(e) => {
                      setDonorStatusFilter(e.target.value);
                      setDonorPage(1);
                    }}
                  >
                    <option value="All">All Verification Statuses</option>
                    <option value="Pending">Pending</option>
                    <option value="Verified">Verified</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
              </div>

                <div className="table-responsive">
                  <table className="table table-hover align-middle">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Blood Group</th>
                        <th>Verification</th>
                        <th>Availability</th>
                        <th>Documents</th>
                      </tr>
                    </thead>

                    <tbody>
                      {paginatedDonors.map((donor) => (
                        <tr key={donor.id}>
                          <td>{donor.id}</td>
                          <td>{donor.name}</td>
                          <td>{donor.email}</td>
                          <td>{donor.blood_group}</td>
                          <td>{donor.verification_status}</td>
                          <td>{donor.availability}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-outline-primary btn-sm"
                              onClick={() => handleOpenDonor(donor)}
                            >
                              <i className="bi bi-file-earmark-check me-1"></i>
                              View Documents
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {allDonors.length === 0 && (
                    <p className="text-secondary text-center py-3">
                      No registered donors found.
                    </p>
                  )}
                </div>
                <div className="d-flex justify-content-between align-items-center mt-3">
                  <small className="text-secondary">
                    Page {donorPage} of {totalPages(filteredDonors)}
                    {" "}({filteredDonors.length} records)
                  </small>

                  <div className="d-flex gap-2">
                    <button
                      className="btn btn-outline-secondary btn-sm"
                      disabled={donorPage === 1}
                      onClick={() =>
                        setDonorPage((p) => Math.max(1, p - 1))
                      }
                    >
                      Previous
                    </button>

                    <button
                      className="btn btn-outline-secondary btn-sm"
                      disabled={donorPage >= totalPages(filteredDonors)}
                      onClick={() =>
                        setDonorPage((p) =>
                          Math.min(totalPages(filteredDonors), p + 1)
                        )
                      }
                    >
                      Next
                    </button>
                  </div>
                </div>
                </div>
              ) : active === "requests" ? (
                          <div>
                            <div className="row g-2 mb-3">
                              <div className="col-md-8">
                                <input
                                  type="text"
                                  className="form-control"
                                  placeholder="Search by request ID, hospital, blood group or urgency..."
                                  value={requestSearch}
                                  onChange={(e) => {
                                    setRequestSearch(e.target.value);
                                    setRequestPage(1);
                                  }}
                                />
                              </div>

                              <div className="col-md-4">
                                <select
                                  className="form-select"
                                  value={requestStatusFilter}
                                  onChange={(e) => {
                                    setRequestStatusFilter(e.target.value);
                                    setRequestPage(1);
                                  }}
                                >
                                  <option value="All">All Statuses</option>
                                  <option value="Open">Open</option>
                                  <option value="Fulfilled">Fulfilled</option>
                                  <option value="Cancelled">Cancelled</option>
                                  <option value="Closed">Closed</option>
                                </select>
                              </div>
                            </div>

                <div className="table-responsive">
                  <table className="table table-hover align-middle">
                    <thead>
                      <tr>
                        <th>Request ID</th>
                        <th>Hospital</th>
                        <th>Blood Group</th>
                        <th>Urgency</th>
                        <th>Status</th>
                        <th>Created At</th>
                        <th>Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {paginatedRequests.map((item) => (
                        <tr key={item.id}>
                          <td>#{item.id}</td>
                          <td className="fw-semibold">
                            {item.hospital_name || "Unknown Hospital"}
                          </td>
                          <td>{item.blood_group}</td>
                          <td>
                            <span
                              className={`badge ${
                                item.urgency === "Critical"
                                  ? "text-bg-danger"
                                  : "text-bg-warning"
                              }`}
                            >
                              {item.urgency}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                item.request_status === "Open"
                                  ? "text-bg-primary"
                                  : item.request_status === "Fulfilled"
                                  ? "text-bg-success"
                                  : "text-bg-secondary"
                              }`}
                            >
                              {item.request_status}
                            </span>
                          </td>
                          <td>
                            {item.created_at
                              ? new Date(item.created_at).toLocaleString()
                              : "—"}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-outline-primary btn-sm"
                              onClick={() => handleOpenDetails("request", item.id)}
                            >
                              <i className="bi bi-eye me-1"></i>
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {allRequests.length === 0 && (
                    <p className="text-secondary text-center py-3">
                      No emergency requests found.
                    </p>
                  )}
                </div>
                <div className="d-flex justify-content-between align-items-center mt-3">
                  <small className="text-secondary">
                    Showing {filteredRequests.length === 0 ? 0 : (requestPage - 1) * RECORDS_PER_PAGE + 1}
                    {" - "}
                    {Math.min(requestPage * RECORDS_PER_PAGE, filteredRequests.length)}
                    {" of "}
                    {filteredRequests.length} requests
                  </small>

                  <div className="d-flex gap-2">
                    <button
                      className="btn btn-outline-dark btn-sm"
                      disabled={requestPage === 1}
                      onClick={() => setRequestPage((prev) => prev - 1)}
                    >
                      Previous
                    </button>

                    <span className="align-self-center small">
                      Page {requestPage} of {totalPages(filteredRequests)}
                    </span>

                    <button
                      className="btn btn-outline-dark btn-sm"
                      disabled={requestPage >= totalPages(filteredRequests)}
                      onClick={() => setRequestPage((prev) => prev + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
              ) : (
                <p className="text-secondary mb-0">
                  This section will be connected to the backend next.
                </p>
              )}
            </div>
          )}

          <p className="text-secondary small mt-4">
            Signed in as: {session?.role || "admin"}
          </p>
        </div>
      </main>

      {/* Donor document verification modal */}
      {selectedDonor && (
        <div
          className="modal d-block"
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: "rgba(0,0,0,0.55)" }}
        >
          <div className="modal-dialog modal-dialog-centered modal-xl modal-dialog-scrollable">
            <div className="modal-content border-0 shadow">
              <div className="modal-header">
                <div>
                  <h5 className="modal-title fw-bold">
                    Donor Document Verification
                  </h5>
                  <small className="text-secondary">
                    {selectedDonor.name} | Donor ID: {selectedDonor.id}
                  </small>
                </div>

                <button
                  type="button"
                  className="btn-close"
                  onClick={closeDonorModal}
                  aria-label="Close"
                />
              </div>

              <div className="modal-body p-4">
                <div className="row g-3 mb-4">
                  <div className="col-md-4">
                    <div className="border rounded p-3">
                      <small className="text-secondary">Blood Group</small>
                      <h5 className="fw-bold mb-0">
                        {selectedDonor.blood_group || "—"}
                      </h5>
                    </div>
                  </div>

                  <div className="col-md-4">
                    <div className="border rounded p-3">
                      <small className="text-secondary">
                        Overall Verification
                      </small>
                      <h6 className="fw-bold mb-0">
                        {selectedDonor.verification_status || "Pending"}
                      </h6>
                    </div>
                  </div>

                  <div className="col-md-4">
                    <div className="border rounded p-3">
                      <small className="text-secondary">
                        Availability
                      </small>
                      <h6 className="fw-bold mb-0">
                        {selectedDonor.availability || "Unavailable"}
                      </h6>
                    </div>
                  </div>
                </div>

                {donorError && (
                  <div className="alert alert-danger">
                    {donorError}
                  </div>
                )}

                {donorMessage && (
                  <div className="alert alert-success">
                    {donorMessage}
                  </div>
                )}

                <h6 className="fw-bold mb-3">
                  Uploaded Documents and Version History
                </h6>

                {donorLoading ? (
                  <p className="text-secondary">
                    Loading donor documents...
                  </p>
                ) : donorDocuments.length === 0 ? (
                  <div className="alert alert-warning">
                    No donor documents found for this donor.
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-bordered table-hover align-middle">
                      <thead className="table-light">
                        <tr>
                          <th>Category</th>
                          <th>Document</th>
                          <th>Version</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>

                      <tbody>
                        {[...donorDocuments]
                          .sort(
                            (a, b) =>
                              Number(b.version_number) -
                                Number(a.version_number) ||
                              Number(b.document_id) -
                                Number(a.document_id)
                          )
                          .map((document) => (
                            <tr key={document.document_id}>
                              <td>{document.document_category}</td>

                              <td>
                                <div className="fw-semibold">
                                  {document.document_type}
                                </div>
                                <small className="text-secondary text-break">
                                  {document.original_filename}
                                </small>

                                {document.is_current && (
                                  <div className="mt-1">
                                    <span className="badge text-bg-primary">
                                      Current Version
                                    </span>
                                  </div>
                                )}
                              </td>

                              <td>v{document.version_number}</td>

                              <td>
                                <span
                                  className={`badge ${getDocumentStatusClass(
                                    document.verification_status
                                  )}`}
                                >
                                  {document.verification_status}
                                </span>

                                {document.rejection_reason && (
                                  <div className="small text-danger mt-1">
                                    {document.rejection_reason}
                                  </div>
                                )}
                              </td>

                              <td>
                                <div className="d-flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    className="btn btn-outline-primary btn-sm"
                                    disabled={donorLoading || donorProcessing}
                                    onClick={() =>
                                      handleDonorPreview(document)
                                    }
                                  >
                                    <i className="bi bi-eye me-1"></i>
                                    Preview
                                  </button>

                                  {document.is_current &&
                                    document.verification_status === "Pending" && (
                                      <>
                                        <button
                                          type="button"
                                          className="btn btn-success btn-sm"
                                          disabled={donorProcessing}
                                          onClick={() =>
                                            handleDonorVerification(
                                              document.document_category,
                                              "Verified"
                                            )
                                          }
                                        >
                                          Approve
                                        </button>

                                        <button
                                          type="button"
                                          className="btn btn-danger btn-sm"
                                          disabled={donorProcessing}
                                          onClick={() =>
                                            handleDonorVerification(
                                              document.document_category,
                                              "Rejected"
                                            )
                                          }
                                        >
                                          Reject
                                        </button>
                                      </>
                                    )}

                                  {document.is_current &&
                                    document.verification_status === "Rejected" && (
                                      <button
                                        type="button"
                                        className="btn btn-outline-warning btn-sm"
                                        disabled={donorProcessing}
                                        onClick={() =>
                                          handleResendDonorLink(document)
                                        }
                                      >
                                        <i className="bi bi-envelope me-1"></i>
                                        Resend Link
                                      </button>
                                    )}
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="mt-4">
                  <label className="form-label fw-semibold">
                    Rejection Reason
                  </label>

                  <textarea
                    className="form-control"
                    rows="3"
                    maxLength={1000}
                    placeholder="Enter the reason before rejecting a document..."
                    value={donorRejectionReason}
                    onChange={(e) =>
                      setDonorRejectionReason(e.target.value)
                    }
                  />
                </div>

                {donorPreviewDocument && donorPreviewUrl && (
                  <div className="mt-4">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <h6 className="fw-bold">
                        Preview: {donorPreviewDocument.original_filename}
                      </h6>

                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => {
                          URL.revokeObjectURL(donorPreviewUrl);
                          setDonorPreviewUrl("");
                          setDonorPreviewDocument(null);
                        }}
                      >
                        Close Preview
                      </button>
                    </div>

                    <div className="border rounded p-2 bg-light">
                      {isPdfDocument(donorPreviewDocument.mime_type) ? (
                        <iframe
                          title="Donor document preview"
                          src={donorPreviewUrl}
                          className="document-preview"
                        />
                      ) : isImageDocument(donorPreviewDocument.mime_type) ? (
                        <img
                          src={donorPreviewUrl}
                          alt="Donor document"
                          className="document-image-preview"
                        />
                      ) : (
                        <p className="text-secondary text-center p-4">
                          Preview is not supported for this file type.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={closeDonorModal}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}


      {/* Organization details and document modal */}
      {selectedOrganization && (
        <div
          className="modal d-block"
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
          aria-label="Organization verification details"
          style={{ backgroundColor: "rgba(0,0,0,0.55)" }}
        >
          <div className="modal-dialog modal-dialog-centered modal-lg modal-dialog-scrollable">
            <div className="modal-content border-0 shadow">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  Organization Verification Details
                </h5>

                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  onClick={closeOrganizationModal}
                />
              </div>

              <div className="modal-body p-4">
                <h6 className="fw-bold mb-3">Organization Information</h6>

                <div className="row g-3">
                  {[
                    ["Organization Name", selectedOrganization.name],
                    [
                      "Organization Type",
                      selectedOrganization.role === "hospital"
                        ? "Hospital"
                        : "Blood Bank",
                    ],
                    [
                      "Registration Number",
                      selectedOrganization.registration_no,
                    ],
                    ["Email", selectedOrganization.email],
                    ["Phone Number", selectedOrganization.phone],
                    ["Registered Address", selectedOrganization.address],
                    ["Latitude", selectedOrganization.latitude],
                    ["Longitude", selectedOrganization.longitude],
                    [
                      "Registration Date",
                      selectedOrganization.created_at
                        ? new Date(
                            selectedOrganization.created_at
                          ).toLocaleString()
                        : null,
                    ],
                    [
                      "Verification Status",
                      selectedOrganization.verification_status,
                    ],
                  ].map(([label, value]) => (
                    <div className="col-md-6" key={label}>
                      <div className="text-secondary small mb-1">
                        {label}
                      </div>

                      <div className="fw-semibold text-break">
                        {value ?? "Not provided"}
                      </div>
                    </div>
                  ))}
                </div>

                <hr className="my-4" />

                {/* Uploaded organization documents */}
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="fw-bold mb-0">
                    <i className="bi bi-file-earmark-check me-2"></i>
                    Uploaded Documents and History
                  </h6>

                  <span className="badge text-bg-secondary">
                    {sortedOrganizationDocuments.length} version(s)
                  </span>
                </div>

                {sortedOrganizationDocuments.length === 0 ? (
                  <div className="alert alert-warning">
                    No organization documents were found for this
                    registration.
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-bordered table-hover align-middle">
                      <thead className="table-light">
                        <tr>
                          <th>Document</th>
                          <th>Version</th>
                          <th>Status</th>
                          <th>Uploaded</th>
                          <th>Actions</th>
                        </tr>
                      </thead>

                      <tbody>
                        {sortedOrganizationDocuments.map((document) => (
                          <tr key={document.document_id}>
                            <td>
                              <div className="fw-semibold">
                                {document.document_type}
                              </div>

                              <small className="text-secondary text-break">
                                {document.original_filename}
                              </small>

                              {document.is_current && (
                                <div className="mt-1">
                                  <span className="badge text-bg-primary">
                                    Current Version
                                  </span>
                                </div>
                              )}
                            </td>

                            <td>v{document.version_number}</td>

                            <td>
                              <span
                                className={`badge ${getDocumentStatusClass(
                                  document.document_status
                                )}`}
                              >
                                {document.document_status}
                              </span>

                              {document.rejection_reason && (
                                <div
                                  className="small text-danger mt-1"
                                  style={{ maxWidth: "180px" }}
                                >
                                  {document.rejection_reason}
                                </div>
                              )}
                            </td>

                            <td>
                              {document.uploaded_at
                                ? new Date(
                                    document.uploaded_at
                                  ).toLocaleDateString()
                                : "—"}
                            </td>

                            <td>
                              <div className="d-flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  className="btn btn-outline-primary btn-sm"
                                  disabled={
                                    documentLoading === document.document_id
                                  }
                                  onClick={() =>
                                    handlePreviewDocument(document)
                                  }
                                >
                                  <i className="bi bi-eye me-1"></i>
                                  {documentLoading === document.document_id
                                    ? "Loading..."
                                    : "Preview"}
                                </button>

                                <button
                                  type="button"
                                  className="btn btn-outline-success btn-sm"
                                  disabled={
                                    documentLoading === document.document_id
                                  }
                                  onClick={() =>
                                    handleDownloadDocument(document)
                                  }
                                >
                                  <i className="bi bi-download me-1"></i>
                                  Download
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {documentError && (
                  <div className="alert alert-danger mt-3">
                    {documentError}
                  </div>
                )}

                {/* Document preview */}
                {previewDocument && previewUrl && (
                  <div className="mt-4">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <h6 className="fw-bold mb-0">
                        Document Preview:{" "}
                        {previewDocument.original_filename}
                      </h6>

                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => {
                          URL.revokeObjectURL(previewUrl);
                          setPreviewUrl("");
                          setPreviewDocument(null);
                        }}
                      >
                        Close Preview
                      </button>
                    </div>

                    <div className="border rounded p-2 bg-light">
                      {isPdfDocument(previewDocument.mime_type) ? (
                        <iframe
                          title="Organization document preview"
                          src={previewUrl}
                          className="document-preview"
                        />
                      ) : isImageDocument(previewDocument.mime_type) ? (
                        <img
                          src={previewUrl}
                          alt="Organization document"
                          className="document-image-preview"
                        />
                      ) : (
                        <div className="text-center p-4">
                          <i className="bi bi-file-earmark fs-1"></i>
                          <p className="mt-2">
                            Preview is not supported for this file type.
                          </p>
                          <p className="small text-secondary">
                            Please use the Download button.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="alert alert-info mt-4 mb-0">
                  <i className="bi bi-info-circle me-2"></i>
                  Review the organization details and uploaded documents
                  before approving or rejecting this organization.
                </div>
              </div>

              <div className="px-4">
                <label className="form-label fw-semibold">
                  Rejection Reason
                </label>

                <textarea
                  className="form-control"
                  rows="3"
                  placeholder="Explain why this document is rejected..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                />
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={closeOrganizationModal}
                >
                  Close
                </button>

                <button
                  type="button"
                  className="btn btn-outline-danger"
                  disabled={processing !== null}
                  onClick={async () => {
                    const item = selectedOrganization;

                    if (!rejectionReason.trim()) {
                      setError("Please enter a rejection reason.");
                      return;
                    }

                    const updated = await handleVerification(
                      item.role,
                      item.id,
                      "Rejected",
                      rejectionReason
                    );

                    if (updated) {
                      closeOrganizationModal();
                    }
                  }}
                >
                  Reject
                </button>

                <button
                  type="button"
                  className="btn btn-success"
                  disabled={processing !== null}
                  onClick={async () => {
                    const item = selectedOrganization;

                    const updated = await handleVerification(
                      item.role,
                      item.id,
                      "Verified"
                    );

                    if (updated) {
                      closeOrganizationModal();
                    }
                  }}
                >
                  Approve Registration
                </button>
              </div>
            </div>
          </div>
        </div>
      )}




      {(detailsLoading || selectedDetails || detailsError) && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
        >
          <div className="modal-dialog modal-xl modal-dialog-scrollable">
            <div className="modal-content">

              <div className="modal-header">
                <h5 className="modal-title">
                  {detailsType === "hospital" && "Hospital Details"}
                  {detailsType === "bloodbank" && "Blood Bank Details"}
                  {detailsType === "request" && "Emergency Request Details"}
                </h5>

                <button
                  type="button"
                  className="btn-close"
                  onClick={closeDetailsModal}
                ></button>
              </div>

              <div className="modal-body">

                {detailsLoading && (
                  <div className="text-center py-4">
                    <div className="spinner-border"></div>
                    <p className="mt-2">Loading details...</p>
                  </div>
                )}

                {detailsError && (
                  <div className="alert alert-danger">
                    {detailsError}
                  </div>
                )}

                {selectedDetails && (
                  <div>
                    {/* HOSPITAL DETAILS */}
                    {detailsType === "hospital" && selectedDetails.hospital && (
                      <>
                        <h6 className="fw-bold mb-3">Hospital Information</h6>

                        <div className="row g-3">
                          {[
                            ["Hospital ID", selectedDetails.hospital.hospital_id],
                            ["Hospital Name", selectedDetails.hospital.name],
                            ["Email", selectedDetails.hospital.email],
                            ["Phone", selectedDetails.hospital.phone],
                            ["Registration Number", selectedDetails.hospital.registration_no],
                            ["Address", selectedDetails.hospital.address],
                            ["Latitude", selectedDetails.hospital.latitude],
                            ["Longitude", selectedDetails.hospital.longitude],
                            ["Verification Status", selectedDetails.hospital.verification_status],
                            ["Verified By", selectedDetails.hospital.verified_by],
                            [
                              "Created At",
                              selectedDetails.hospital.created_at
                                ? new Date(selectedDetails.hospital.created_at).toLocaleString()
                                : "—",
                            ],
                          ].map(([label, value]) => (
                            <div className="col-md-6" key={label}>
                              <small className="text-secondary">{label}</small>
                              <div className="fw-semibold text-break">
                                {value ?? "—"}
                              </div>
                            </div>
                          ))}
                        </div>

                        <hr />

                        <h6 className="fw-bold mb-3">
                          Hospital Supporting Documents
                        </h6>

                        {(selectedDetails.documents || []).length === 0 ? (
                          <div className="alert alert-warning">
                            No supporting documents found.
                          </div>
                        ) : (
                          <div className="table-responsive">
                            <table className="table table-bordered align-middle">
                              <thead className="table-light">
                                <tr>
                                  <th>Document</th>
                                  <th>Version</th>
                                  <th>Status</th>
                                  <th>Uploaded</th>
                                  <th>Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {selectedDetails.documents.map((doc) => (
                                  <tr key={doc.document_id}>
                                    <td>
                                      <div className="fw-semibold">
                                        {doc.document_type}
                                      </div>
                                      <small className="text-secondary text-break">
                                        {doc.original_filename}
                                      </small>
                                      {doc.is_current && (
                                        <div>
                                          <span className="badge text-bg-primary">
                                            Current
                                          </span>
                                        </div>
                                      )}
                                    </td>
                                    <td>v{doc.version_number}</td>
                                    <td>
                                      <span className={`badge ${getDocumentStatusClass(doc.verification_status)}`}>
                                        {doc.verification_status}
                                      </span>
                                      {doc.rejection_reason && (
                                        <div className="small text-danger mt-1">
                                          {doc.rejection_reason}
                                        </div>
                                      )}
                                    </td>
                                    <td>
                                      {doc.uploaded_at
                                        ? new Date(doc.uploaded_at).toLocaleString()
                                        : "—"}
                                    </td>
                                    <td>
                                      <div className="d-flex flex-wrap gap-2">
                                        <button
                                          className="btn btn-outline-primary btn-sm"
                                          onClick={() =>
                                            handleDetailsDocumentPreview(doc)
                                          }
                                        >
                                          <i className="bi bi-eye me-1"></i>
                                          Preview
                                        </button>
                                        <button
                                          className="btn btn-outline-success btn-sm"
                                          onClick={() =>
                                            handleDetailsDocumentDownload(doc)
                                          }
                                        >
                                          <i className="bi bi-download me-1"></i>
                                          Download
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </>
                    )}

                    {/* BLOOD BANK DETAILS */}
                    {detailsType === "bloodbank" && selectedDetails.blood_bank && (
                      <>
                        <h6 className="fw-bold mb-3">Blood Bank Information</h6>

                        <div className="row g-3">
                          {[
                            ["Blood Bank ID", selectedDetails.blood_bank.blood_bank_id],
                            ["Blood Bank Name", selectedDetails.blood_bank.name],
                            ["Email", selectedDetails.blood_bank.email],
                            ["Phone", selectedDetails.blood_bank.phone],
                            ["License Number", selectedDetails.blood_bank.license_no],
                            ["Address", selectedDetails.blood_bank.address],
                            ["Latitude", selectedDetails.blood_bank.latitude],
                            ["Longitude", selectedDetails.blood_bank.longitude],
                            ["Verification Status", selectedDetails.blood_bank.verification_status],
                            ["Verified By", selectedDetails.blood_bank.verified_by],
                            [
                              "Created At",
                              selectedDetails.blood_bank.created_at
                                ? new Date(selectedDetails.blood_bank.created_at).toLocaleString()
                                : "—",
                            ],
                          ].map(([label, value]) => (
                            <div className="col-md-6" key={label}>
                              <small className="text-secondary">{label}</small>
                              <div className="fw-semibold text-break">
                                {value ?? "—"}
                              </div>
                            </div>
                          ))}
                        </div>

                        <hr />

                        <h6 className="fw-bold mb-3">
                          Blood Bank Supporting Documents
                        </h6>

                        {(selectedDetails.documents || []).length === 0 ? (
                          <div className="alert alert-warning">
                            No supporting documents found.
                          </div>
                        ) : (
                          <div className="table-responsive">
                            <table className="table table-bordered align-middle">
                              <thead className="table-light">
                                <tr>
                                  <th>Document</th>
                                  <th>Version</th>
                                  <th>Status</th>
                                  <th>Uploaded</th>
                                  <th>Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {selectedDetails.documents.map((doc) => (
                                  <tr key={doc.document_id}>
                                    <td>
                                      <div className="fw-semibold">
                                        {doc.document_type}
                                      </div>
                                      <small className="text-secondary text-break">
                                        {doc.original_filename}
                                      </small>
                                      {doc.is_current && (
                                        <div>
                                          <span className="badge text-bg-primary">
                                            Current
                                          </span>
                                        </div>
                                      )}
                                    </td>
                                    <td>v{doc.version_number}</td>
                                    <td>
                                      <span className={`badge ${getDocumentStatusClass(doc.verification_status)}`}>
                                        {doc.verification_status}
                                      </span>
                                      {doc.rejection_reason && (
                                        <div className="small text-danger mt-1">
                                          {doc.rejection_reason}
                                        </div>
                                      )}
                                    </td>
                                    <td>
                                      {doc.uploaded_at
                                        ? new Date(doc.uploaded_at).toLocaleString()
                                        : "—"}
                                    </td>
                                    <td>
                                      <div className="d-flex flex-wrap gap-2">
                                        <button
                                          className="btn btn-outline-primary btn-sm"
                                          onClick={() =>
                                            handleDetailsDocumentPreview(doc)
                                          }
                                        >
                                          <i className="bi bi-eye me-1"></i>
                                          Preview
                                        </button>
                                        <button
                                          className="btn btn-outline-success btn-sm"
                                          onClick={() =>
                                            handleDetailsDocumentDownload(doc)
                                          }
                                        >
                                          <i className="bi bi-download me-1"></i>
                                          Download
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </>
                    )}

                    {/* EMERGENCY REQUEST DETAILS */}
                    {detailsType === "request" && selectedDetails.request && (
                      <>
                        <h6 className="fw-bold mb-3">Request Information</h6>

                        <div className="row g-3">
                          {[
                            ["Request ID", selectedDetails.request.request_id],
                            ["Hospital", selectedDetails.request.hospital_name],
                            ["Hospital Email", selectedDetails.request.hospital_email],
                            ["Hospital Phone", selectedDetails.request.hospital_phone],
                            ["Hospital Address", selectedDetails.request.hospital_address],
                            ["Hospital Registration No.", selectedDetails.request.hospital_registration_no],
                            ["Blood Group", selectedDetails.request.blood_group],
                            ["Urgency", selectedDetails.request.urgency],
                            ["Request Status", selectedDetails.request.request_status],
                            ["Units Required", selectedDetails.request.units_required],
                            ["Patient Name", selectedDetails.request.patient_name],
                            ["Patient Age", selectedDetails.request.patient_age],
                            ["Patient Gender", selectedDetails.request.patient_gender],
                            ["Department", selectedDetails.request.department],
                            ["Doctor Name", selectedDetails.request.doctor_name],
                            ["Requester Name", selectedDetails.request.requester_name],
                            ["Requester Designation", selectedDetails.request.requester_designation],
                            ["Requester Phone", selectedDetails.request.requester_phone],
                            ["Emergency Reason", selectedDetails.request.emergency_reason],
                            ["Description", selectedDetails.request.description],
                            [
                              "Created At",
                              selectedDetails.request.created_at
                                ? new Date(selectedDetails.request.created_at).toLocaleString()
                                : "—",
                            ],
                          ].map(([label, value]) => (
                            <div className="col-md-6" key={label}>
                              <small className="text-secondary">{label}</small>
                              <div className="fw-semibold text-break">
                                {value ?? "—"}
                              </div>
                            </div>
                          ))}
                        </div>

                        <hr />

                        {/* ACCEPTED DONORS */}
                        <h6 className="fw-bold mb-3">
                          Accepted Donors
                          <span className="badge text-bg-success ms-2">
                            {(selectedDetails.accepted_donors || []).length}
                          </span>
                        </h6>

                        {(selectedDetails.accepted_donors || []).length === 0 ? (
                          <div className="alert alert-warning">
                            No donors have accepted this emergency request yet.
                          </div>
                        ) : (
                          <div className="table-responsive">
                            <table className="table table-bordered table-hover align-middle">
                              <thead className="table-light">
                                <tr>
                                  <th>Donor ID</th>
                                  <th>Name</th>
                                  <th>Phone</th>
                                  <th>Email</th>
                                  <th>Blood Group</th>
                                  <th>Distance</th>
                                  <th>Response</th>
                                  <th>Response Time</th>
                                  <th>Donation Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {selectedDetails.accepted_donors.map((donor) => (
                                  <tr key={donor.match_id}>
                                    <td>{donor.donor_id}</td>
                                    <td>{donor.donor_name}</td>
                                    <td>{donor.donor_phone}</td>
                                    <td>{donor.donor_email}</td>
                                    <td>{donor.blood_group}</td>
                                    <td>
                                      {donor.distance_km != null
                                        ? `${donor.distance_km} km`
                                        : "—"}
                                    </td>
                                    <td>
                                      <span className="badge text-bg-success">
                                        {donor.donor_response}
                                      </span>
                                    </td>
                                    <td>
                                      {donor.response_at
                                        ? new Date(donor.response_at).toLocaleString()
                                        : "—"}
                                    </td>
                                    <td>{donor.donation_status || "Pending"}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        <hr />

                        {/* PRESCRIPTION */}
                        <h6 className="fw-bold mb-3">Prescription Document</h6>

                        {selectedDetails.prescription ? (
                          <div className="border rounded p-3">
                            <div className="fw-semibold">
                              {selectedDetails.prescription.original_filename}
                            </div>
                            <small className="text-secondary">
                              {selectedDetails.prescription.mime_type}
                            </small>

                            <div className="d-flex gap-2 mt-3">
                              <button
                                className="btn btn-outline-primary btn-sm"
                                onClick={() =>
                                  handleDetailsDocumentPreview(
                                    selectedDetails.prescription,
                                    "prescription"
                                  )
                                }
                              >
                                <i className="bi bi-eye me-1"></i>
                                Preview Prescription
                              </button>

                              <button
                                className="btn btn-outline-success btn-sm"
                                onClick={() =>
                                  handleDetailsDocumentDownload(
                                    selectedDetails.prescription,
                                    "prescription"
                                  )
                                }
                              >
                                <i className="bi bi-download me-1"></i>
                                Download Prescription
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="alert alert-warning">
                            No prescription document uploaded.
                          </div>
                        )}
                      </>
                    )}

                    {/* DOCUMENT PREVIEW */}
                    {detailsPreviewUrl && detailsPreviewDocument && (
                      <div className="mt-4">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <h6 className="fw-bold">
                            Preview: {detailsPreviewDocument.original_filename}
                          </h6>

                          <button
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() => {
                              URL.revokeObjectURL(detailsPreviewUrl);
                              setDetailsPreviewUrl("");
                              setDetailsPreviewDocument(null);
                            }}
                          >
                            Close Preview
                          </button>
                        </div>

                        <div className="border rounded p-2 bg-light">
                          {isPdfDocument(detailsPreviewDocument.mime_type) ? (
                            <iframe
                              title="Supporting document preview"
                              src={detailsPreviewUrl}
                              className="document-preview"
                            />
                          ) : isImageDocument(detailsPreviewDocument.mime_type) ? (
                            <img
                              src={detailsPreviewUrl}
                              alt="Supporting document"
                              className="document-image-preview"
                            />
                          ) : (
                            <div className="text-center p-4">
                              Preview is not supported for this file type.
                              Please download the document.
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

              </div>

              <div className="modal-footer">
                <button
                  className="btn btn-secondary"
                  onClick={closeDetailsModal}
                >
                  Close
                </button>
              </div>

            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboard;
