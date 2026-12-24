
import api from "./api";
import { getSession } from "./auth";

function adminHeaders() {
  const session = getSession();

  if (!session?.token) {
    throw new Error("Admin session not found. Please log in.");
  }

  return {
    Authorization: `Bearer ${session.token}`,
  };
}

export async function getPendingRegistrations() {
  const response = await api.get("/admin/pending", {
    headers: adminHeaders(),
  });

  return response.data;
}

export async function verifyOrganization(
  role,
  id,
  decision,
  rejection_reason = ""
) {
  const response = await api.put(
    `/admin/verify/${role}/${id}`,
    {
      decision,
      rejection_reason,
    },
    { headers: adminHeaders() }
  );

  return response.data;
}

export async function getOrganizations() {
  const response = await api.get("/admin/organizations", {
    headers: adminHeaders(),
  });

  return response.data;
}

export async function getAllDonors() {
  const response = await api.get("/admin/donors", {
    headers: adminHeaders(),
  });

  return response.data;
}

export async function getAllEmergencyRequests() {
  const response = await api.get("/admin/emergency-requests", {
    headers: adminHeaders(),
  });

  return response.data;
}
// Get all organization documents and their versions
export async function getOrganizationDocuments() {
  const response = await api.get("/organization-documents/", {
    headers: adminHeaders(),
  });

  return response.data;
}

// View an organization document
export async function viewOrganizationDocument(documentId) {
  const response = await api.get(
    `/organization-documents/${documentId}/view`,
    {
      headers: adminHeaders(),
      responseType: "blob",
    }
  );

  return response.data;
}

// Download an organization document
export async function downloadOrganizationDocument(documentId) {
  const response = await api.get(
    `/organization-documents/${documentId}/download`,
    {
      headers: adminHeaders(),
      responseType: "blob",
    }
  );

  return response;
}

// Get donor document history
export async function getDonorDocumentHistory(donorId) {
  const response = await api.get(
    `/donor-documents/donor/${donorId}/history`,
    {
      headers: adminHeaders(),
    }
  );

  return response.data;
}

// Verify or reject a specific donor document
export async function verifyDonorDocument(
  donorId,
  decision,
  documentCategory,
  rejectionReason = ""
) {
  const response = await api.put(
    `/donors/verify/${donorId}`,
    {
      decision,
      document_category: documentCategory,
      rejection_reason: rejectionReason,
    },
    {
      headers: adminHeaders(),
    }
  );

  return response.data;
}

// Resend a resubmission link for a specific rejected document
export async function resendDonorResubmissionLink(
  donorId,
  documentId
) {
  const response = await api.post(
    `/donor-documents/donor/${donorId}/resend-link`,
    {
      document_id: documentId,
    },
    {
      headers: adminHeaders(),
    }
  );

  return response.data;
}

export async function viewDonorDocument(donorId, documentId) {
  const response = await api.get(
    `/donor-documents/donor/${donorId}/history/${documentId}`,
    {
      headers: adminHeaders(),
      responseType: "blob",
    }
  );

  return response.data;
}

// Get complete hospital details and document history
export async function getHospitalDetails(hospitalId) {
  const response = await api.get(
    `/admin/hospitals/${hospitalId}`,
    {
      headers: adminHeaders(),
    }
  );

  return response.data;
}

// Get complete blood bank details and document history
export async function getBloodBankDetails(bloodBankId) {
  const response = await api.get(
    `/admin/blood-banks/${bloodBankId}`,
    {
      headers: adminHeaders(),
    }
  );

  return response.data;
}

// Get emergency request details and accepted donors
export async function getEmergencyRequestDetails(requestId) {
  const response = await api.get(
    `/admin/emergency-requests/${requestId}`,
    {
      headers: adminHeaders(),
    }
  );

  return response.data;
}

// View emergency request prescription
export async function viewEmergencyPrescription(requestId) {
  const response = await api.get(
    `/admin/emergency-requests/${requestId}/prescription`,
    {
      headers: adminHeaders(),
      responseType: "blob",
    }
  );

  return response.data;
}

// Download emergency request prescription
export async function downloadEmergencyPrescription(requestId) {
  const response = await api.get(
    `/admin/emergency-requests/${requestId}/prescription?download=1`,
    {
      headers: adminHeaders(),
      responseType: "blob",
    }
  );

  return response.data;
}
