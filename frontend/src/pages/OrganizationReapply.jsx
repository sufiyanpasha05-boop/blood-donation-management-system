
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  validateOrganizationReapplication,
  submitOrganizationReapplication,
} from "../services/api";

function OrganizationReapply() {
  const { token } = useParams();

  const [loading, setLoading] = useState(true);
  const [valid, setValid] = useState(false);
  const [documentType, setDocumentType] = useState("");
  const [error, setError] = useState("");
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState("");

  // Submit replacement document
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!file) {
      setError("Please select a replacement document.");
      return;
    }

    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const formData = new FormData();
      formData.append("registration_document", file);

      const response = await submitOrganizationReapplication(
        token,
        formData
      );

      setSuccess(response.message);
      setValid(false);
      setFile(null);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to submit replacement document."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Validate secure link
  useEffect(() => {
    const validateLink = async () => {
      try {
        const response =
          await validateOrganizationReapplication(token);

        setValid(response.valid);
        setDocumentType(response.document_type);
      } catch (err) {
        setError(
          err.response?.data?.message ||
          "This reapplication link is invalid or expired."
        );
      } finally {
        setLoading(false);
      }
    };

    validateLink();
  }, [token]);

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-danger"></div>
        <p className="mt-3">Validating your secure link...</p>
      </div>
    );
  }

  if (success) {
    return (
      <div className="container py-5">
        <div
          className="alert alert-success mx-auto"
          style={{ maxWidth: "650px" }}
        >
          <h4>Document Submitted Successfully</h4>
          <p className="mb-0">{success}</p>
        </div>
      </div>
    );
  }

  if (!valid) {
    return (
      <div className="container py-5">
        <div className="alert alert-danger">
          <h4>Reapplication Link Invalid</h4>
          <p className="mb-0">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-5">
      <div className="card shadow-sm mx-auto" style={{ maxWidth: "650px" }}>
        <div className="card-body p-4">
          <h2 className="text-danger mb-3">
            Organization Document Reapplication
          </h2>

          <div className="alert alert-success">
            Your secure reapplication link is valid.
          </div>

          <p>
            Document requiring replacement:
            <strong> {documentType}</strong>
          </p>

          {error && (
            <div className="alert alert-danger">{error}</div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label className="form-label">
                Upload Replacement Document
              </label>

              <input
                type="file"
                className="form-control"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => {
                  setFile(e.target.files[0] || null);
                  setError("");
                }}
                required
              />

              <small className="text-secondary">
                Accepted formats: PDF, JPG, JPEG, PNG. Maximum size: 5 MB.
              </small>
            </div>

            <button
              type="submit"
              className="btn btn-danger w-100"
              disabled={submitting || !file}
            >
              {submitting
                ? "Submitting..."
                : "Submit Replacement Document"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default OrganizationReapply;
