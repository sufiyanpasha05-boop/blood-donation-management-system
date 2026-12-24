
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../services/api";

function DonorResubmit() {
  const { token } = useParams();

  const [documentInfo, setDocumentInfo] = useState(null);
  const [documentType, setDocumentType] = useState("");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const documentTypes = {
    Identity: ["Aadhaar", "Driving Licence", "PAN Card"],
    "Blood Group": ["Blood Group Certificate"],
  };

  useEffect(() => {
    const validateLink = async () => {
      try {
        const response = await api.get(
          `/donor-documents/resubmit/${encodeURIComponent(token)}`
        );

        const data = response.data;
        setDocumentInfo(data);
        setDocumentType(data.document_type || "");
      } catch (err) {
        setError(
          err.response?.data?.message ||
          "This link is invalid, expired or already used."
        );
      } finally {
        setLoading(false);
      }
    };

    validateLink();
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!file) {
      setError("Please select a document.");
      return;
    }

    const formData = new FormData();
    formData.append("document", file);
    formData.append("document_type", documentType);

    setSubmitting(true);
    setError("");
    setMessage("");

    try {
      const response = await api.post(
        `/donor-documents/resubmit/${encodeURIComponent(token)}`,
        formData
      );

      setMessage(
        "Document resubmitted successfully. Your document is now Pending verification."
      );

      setDocumentInfo(null);
      setFile(null);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to resubmit your document. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="container py-5 text-center">
        Validating your resubmission link...
      </div>
    );
  }

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-7 col-lg-6">
          <div className="card shadow-sm border-0">
            <div className="card-body p-4">
              <h3 className="text-danger fw-bold mb-3">
                Donor Document Resubmission
              </h3>

              {error && (
                <div className="alert alert-danger">
                  {error}
                </div>
              )}

              {message && (
                <div className="alert alert-success">
                  {message}
                </div>
              )}

              {documentInfo && (
                <>
                  <p className="text-secondary">
                    Your previously submitted document was rejected.
                    Please upload a corrected document.
                  </p>

                  <div className="alert alert-warning">
                    <strong>Document category:</strong>{" "}
                    {documentInfo.document_category}
                    <br />
                    <strong>Rejection reason:</strong>{" "}
                    {documentInfo.rejection_reason || "Please upload a valid document."}
                  </div>

                  <form onSubmit={handleSubmit}>
                    <div className="mb-3">
                      <label className="form-label fw-semibold">
                        Document Type
                      </label>

                      <select
                        className="form-select"
                        value={documentType}
                        onChange={(e) => setDocumentType(e.target.value)}
                        required
                      >
                        {(
                          documentTypes[documentInfo.document_category] || []
                        ).map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="mb-3">
                      <label className="form-label fw-semibold">
                        Upload Replacement Document
                      </label>

                      <input
                        type="file"
                        className="form-control"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={(e) => setFile(e.target.files[0] || null)}
                        required
                      />

                      <small className="text-secondary">
                        Accepted formats: PDF, JPG, JPEG, PNG. Maximum size: 5 MB.
                      </small>
                    </div>

                    <button
                      type="submit"
                      className="btn btn-danger w-100"
                      disabled={submitting}
                    >
                      {submitting
                        ? "Submitting..."
                        : "Resubmit Document"}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DonorResubmit;
