
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api from "../services/api";

export default function CampResponse() {
  const { token } = useParams();

  const [campData, setCampData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");

  useEffect(() => {
    api.get(`/camps/respond/${token}`)
      .then((res) => setCampData(res.data))
      .catch((err) =>
        setError(
          err.response?.data?.message ||
          "Unable to open camp invitation"
        )
      )
      .finally(() => setLoading(false));
  }, [token]);

  const respond = async (decision) => {
    setSubmitting(true);
    setError("");

    try {
      await api.post(`/camps/respond/${token}`, {
        response: decision,
      });

      setResult(decision);
      setCampData(null);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to submit response"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5"
         style={{ maxWidth: 600 }}>

      <h2 className="text-danger fw-bold mb-4">
        RaktaSahay — Blood Donation Camp
      </h2>

      {loading && <p>Loading camp details...</p>}

      {error && (
        <div className="alert alert-danger">
          {error}
        </div>
      )}

      {result && (
        <div className="alert alert-success">
          <h5>Response Recorded Successfully!</h5>

          <p>Your response: {result}</p>

          {result === "Interested" ? (
            <p>
              Thank you for showing interest in the
              blood donation camp. We look forward
              to seeing you!
            </p>
          ) : (
            <p>
              Thank you for responding. We hope you
              can participate in future donation camps.
            </p>
          )}

          <strong>Donate Blood. Save Lives.</strong>
        </div>
      )}

      {campData && !result && (
        <div className="card shadow-sm">
          <div className="card-body">

            <h4 className="mb-3">
              {campData.camp_name}
            </h4>

            <p>
              <strong>Organized by:</strong>{" "}
              {campData.blood_bank}
            </p>

            <p>
              <strong>Date:</strong>{" "}
              {campData.camp_date}
            </p>

            <p>
              <strong>Start Time:</strong>{" "}
              {campData.start_time}
            </p>

            <p>
              <strong>End Time:</strong>{" "}
              {campData.end_time}
            </p>

            <p>
              <strong>Venue:</strong>{" "}
              {campData.venue}
            </p>

            <p>
              <strong>Description:</strong>{" "}
              {campData.description}
            </p>

            <hr />

            <p className="fw-semibold">
              Are you interested in participating
              in this blood donation camp?
            </p>

            <div className="d-flex gap-3 flex-wrap">

              <button
                className="btn btn-success"
                disabled={submitting}
                onClick={() => respond("Interested")}
              >
                Interested
              </button>

              <button
                className="btn btn-outline-danger"
                disabled={submitting}
                onClick={() => respond("Not Interested")}
              >
                Not Interested
              </button>

            </div>

            {submitting && (
              <p className="text-muted mt-3">
                Submitting your response...
              </p>
            )}

          </div>
        </div>
      )}

      <p className="text-center text-muted mt-4">
        RaktaSahay — Donate Blood. Save Lives.
      </p>

    </div>
  );
}
