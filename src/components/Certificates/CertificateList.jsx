import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  FileSearch,
} from "lucide-react";

import CertificateFilter from "./CertificateFilter";
import CertificateCard from "./CertificateCard";
import EditCertificateModal from "./EditCertificateModal";

import CertificatesDocumentViewerModal from "./CertificatesDocumentViewerModal";
import CertificatesDeleteModal from "./CertificatesDeleteModal";

import {
  getDocumentsDashboard,
  updateDocument,
  deleteDocument,
} from "../../api/document.api";
import { downloadPrivateFile } from "../../utils/privateFileAccess";

const CertificateList = ({
  refreshKey = 0,
  onRefresh,
}) => {
  // ==========================================================
  // STATE
  // ==========================================================

  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);

  // ==========================================================
  // FILTER
  // ==========================================================

  const [filter, setFilter] = useState("ALL");

  // ==========================================================
  // VIEWER
  // ==========================================================

  const [selectedCertificate, setSelectedCertificate] =
    useState(null);

  const [isViewerOpen, setIsViewerOpen] = useState(false);

  // ==========================================================
  // EDIT / RESUBMIT
  // ==========================================================

  const [certificateToEdit, setCertificateToEdit] =
    useState(null);

  const [isEditModalOpen, setIsEditModalOpen] =
    useState(false);

  // ==========================================================
  // DELETE MODAL
  // ==========================================================

  const [isDeleteModalOpen, setIsDeleteModalOpen] =
    useState(false);

  const [certificateToDelete, setCertificateToDelete] =
    useState(null);

  // ==========================================================
  // FETCH CERTIFICATES
  // ==========================================================

  const fetchCertificates = useCallback(async () => {
    try {
      setLoading(true);

      const data = await getDocumentsDashboard(
        "CERTIFICATES"
      );

      const documents = Array.isArray(data?.documents)
        ? data.documents
        : Array.isArray(data)
          ? data
          : [];

      const certificateDocuments = documents.filter(
        (document) =>
          document?.category === "CERTIFICATES"
      );

      setCertificates(certificateDocuments);
    } catch (error) {
      console.error(
        "CertificateList.fetchCertificates error:",
        error
      );

      setCertificates([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // ==========================================================
  // INITIAL LOAD + EXTERNAL REFRESH
  // ==========================================================

  useEffect(() => {
    fetchCertificates();
  }, [fetchCertificates, refreshKey]);

  // ==========================================================
  // REFRESH LIST AND PARENT STATS
  // ==========================================================

  const refreshAfterChange = useCallback(async () => {
    await fetchCertificates();
    onRefresh?.();
  }, [fetchCertificates, onRefresh]);

  // ==========================================================
  // FILTERED CERTIFICATES
  // ==========================================================

  const filteredCertificates = useMemo(() => {
    if (filter === "ALL") {
      return certificates;
    }

    return certificates.filter((certificate) => {
      const status = String(
        certificate?.certificateReviewStatus ??
          certificate?.researchReviewStatus ??
          certificate?.reviewStatus ??
          certificate?.verificationStatus ??
          certificate?.approvalStatus ??
          certificate?.status ??
          "NOT_REVIEWED"
      )
        .trim()
        .toUpperCase()
        .replace(/[\s-]+/g, "_");

      if (filter === "VERIFIED") {
        return ["VERIFIED", "APPROVED"].includes(status);
      }

      if (filter === "ACTION_REQUIRED") {
        return ["CORRECTIONS_REQUESTED", "CORRECTION_REQUESTED", "REJECTED"].includes(status);
      }

      if (filter === "DRAFT") {
        return status === "DRAFT";
      }

      return [
        "NOT_REVIEWED",
        "PENDING",
        "PENDING_REVIEW",
        "UNDER_REVIEW",
        "IN_REVIEW",
        "SUBMITTED",
        "AWAITING_REVIEW",
      ].includes(status);
    });
  }, [certificates, filter]);

  // ==========================================================
  // VIEW CERTIFICATE
  // ==========================================================

  const handleView = (certificate) => {
    if (!certificate) {
      return;
    }

    setSelectedCertificate(certificate);
    setIsViewerOpen(true);
  };

  // ==========================================================
  // CLOSE VIEWER
  // ==========================================================

  const handleCloseViewer = () => {
    setIsViewerOpen(false);
    setSelectedCertificate(null);
  };

  // ==========================================================
  // DOWNLOAD CERTIFICATE
  // ==========================================================

  const handleDownload = async (certificate) => {
    if (!certificate?.fileUrl) {
      alert("File URL is not available.");
      return;
    }

    try {
      await downloadPrivateFile(
        certificate.fileUrl,
        certificate.documentName || "certificate"
      );
    } catch (error) {
      console.error("Certificate download failed:", error);
      alert(error?.response?.data?.message || "Unable to download this certificate.");
    }
  };

  // ==========================================================
  // OPEN EDIT / REPLACE / RESUBMIT
  // ==========================================================

  const handleEdit = (certificate) => {
    if (!certificate?.id) {
      return;
    }

    const status = String(
      certificate.certificateReviewStatus ??
        certificate.researchReviewStatus ??
        certificate.reviewStatus ??
        certificate.verificationStatus ??
        certificate.approvalStatus ??
        certificate.status ??
        "NOT_REVIEWED"
    )
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, "_");

    if (["VERIFIED", "APPROVED"].includes(status)) {
      alert("Verified certificates cannot be edited.");
      return;
    }

    setCertificateToEdit(certificate);
    setIsEditModalOpen(true);
  };

  // ==========================================================
  // CLOSE EDIT MODAL
  // ==========================================================

  const handleCloseEditModal = () => {
    setIsEditModalOpen(false);
    setCertificateToEdit(null);
  };

  // ==========================================================
  // SAVE EDIT / RESUBMISSION
  // ==========================================================

  const handleSaveEdit = async ({
    id,
    documentName,
    description,
    file,
  }) => {
    if (!id) {
      throw new Error("Certificate ID is missing.");
    }

    if (!file) {
      throw new Error(
        "Please select the replacement certificate file."
      );
    }

    try {
      await updateDocument({
        documentId: id,
        documentName: documentName.trim(),
        category: "CERTIFICATES",
        description: description?.trim() || "",
        file,
      });

      // Refresh the list immediately after a successful save.
      await refreshAfterChange();

      // Close the viewer if it contains the edited certificate.
      if (selectedCertificate?.id === id) {
        setIsViewerOpen(false);
        setSelectedCertificate(null);
      }

      return true;
    } catch (error) {
      console.error(
        "CertificateList.handleSaveEdit error:",
        error
      );

      throw error;
    }
  };

  // ==========================================================
  // OPEN DELETE MODAL
  // ==========================================================

  const handleDelete = (certificate) => {
    if (!certificate?.id) {
      return;
    }

    const status = String(
      certificate.certificateReviewStatus ??
        certificate.researchReviewStatus ??
        certificate.reviewStatus ??
        certificate.verificationStatus ??
        certificate.approvalStatus ??
        certificate.status ??
        "NOT_REVIEWED"
    )
      .trim()
      .toUpperCase()
      .replace(/[\s-]+/g, "_");

    if (["VERIFIED", "APPROVED"].includes(status)) {
      alert("Verified certificates cannot be deleted.");
      return;
    }

    setCertificateToDelete(certificate);
    setIsDeleteModalOpen(true);
  };

  // ==========================================================
  // CANCEL DELETE
  // ==========================================================

  const handleCancelDelete = () => {
    if (deleting) {
      return;
    }

    setIsDeleteModalOpen(false);
    setCertificateToDelete(null);
  };

  // ==========================================================
  // CONFIRM DELETE
  // ==========================================================

  const handleConfirmDelete = async () => {
    if (!certificateToDelete?.id || deleting) {
      return;
    }

    try {
      setDeleting(true);

      await deleteDocument(certificateToDelete.id);

      setCertificates((previous) =>
        previous.filter(
          (item) => item.id !== certificateToDelete.id
        )
      );

      if (
        selectedCertificate?.id === certificateToDelete.id
      ) {
        setIsViewerOpen(false);
        setSelectedCertificate(null);
      }

      setIsDeleteModalOpen(false);
      setCertificateToDelete(null);

      onRefresh?.();
    } catch (error) {
      console.error(
        "CertificateList.handleConfirmDelete error:",
        error
      );

      alert(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to delete the certificate."
      );
    } finally {
      setDeleting(false);
    }
  };

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <>
      <div className="w-full min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4 lg:p-5">
        {/* HEADER */}

        <div className="mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-slate-800 sm:text-lg">
            Your Certificates
          </h2>

          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <CertificateFilter
              value={filter}
              onChange={setFilter}
            />

          </div>
        </div>

        {/* LOADING */}

        {loading ? (
          <div className="border border-slate-200 rounded-lg px-4 py-12 flex flex-col items-center justify-center">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-3" />

            <p className="text-sm text-slate-500">
              Loading certificates...
            </p>
          </div>
        ) : filteredCertificates.length === 0 ? (
          /* EMPTY STATE */

          <div className="border-2 border-dashed border-slate-200 rounded-lg px-6 py-12 flex flex-col items-center justify-center text-center">
            <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center mb-3">
              <FileSearch
                size={23}
                className="text-blue-600"
              />
            </div>

            <h3 className="text-sm font-semibold text-slate-700">
              {filter === "ALL"
                ? "No certificates yet"
                : "No certificates found"}
            </h3>

            <p className="text-xs text-slate-400 mt-1 max-w-md">
              {filter === "ALL"
                ? "Upload your first course, professional, or learning certificate."
                : "Try another review status or select All certificates."}
            </p>

          </div>
        ) : (
          /* CERTIFICATE LIST */

          <div className="space-y-2.5">
            {filteredCertificates.map((certificate) => (
              <CertificateCard
                key={certificate.id}
                certificate={certificate}
                onView={handleView}
                onDownload={handleDownload}
                onDelete={handleDelete}
                onEdit={handleEdit}
                onResubmit={handleEdit}
                deleting={deleting}
              />
            ))}
          </div>
        )}
      </div>

      {/* EDIT / REPLACE / RESUBMIT MODAL */}

      <EditCertificateModal
        isOpen={isEditModalOpen}
        certificate={certificateToEdit}
        onClose={handleCloseEditModal}
        onSave={handleSaveEdit}
        onSuccess={refreshAfterChange}
      />

      {/* DOCUMENT VIEWER */}

      <CertificatesDocumentViewerModal
        isOpen={isViewerOpen}
        onClose={handleCloseViewer}
        document={selectedCertificate}
      />

      {/* DELETE CONFIRMATION */}

      <CertificatesDeleteModal
        isOpen={isDeleteModalOpen}
        document={certificateToDelete}
        onCancel={handleCancelDelete}
        onConfirm={handleConfirmDelete}
        isDeleting={deleting}
      />
    </>
  );
};

export default CertificateList;
