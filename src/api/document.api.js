import api from "./axios";

// Awards / certificates details stored with the document (G3-04).
const METADATA_FIELDS = [
  "achievementLevel",
  "achievementDate",
  "organization",
  "certificateType",
  "issueDate",
  "issuedBy",
];

const appendMetadata = (formData, metadata) => {
  if (!metadata) return;
  for (const field of METADATA_FIELDS) {
    const value = metadata[field];
    if (value !== undefined && value !== null) {
      formData.append(field, String(value).trim());
    }
  }
};

// ==========================================================
// UPLOAD DOCUMENT
// ==========================================================

export const uploadDocument = async ({
  documentName,
  category,
  description,
  metadata,
  file,
  signal,
}) => {
  if (!documentName) {
    throw new Error("Document name is required.");
  }

  if (!category) {
    throw new Error("Document category is required.");
  }

  if (!file) {
    throw new Error("File is required.");
  }

  const formData = new FormData();

  formData.append("documentName", documentName);
  formData.append("category", category);

  if (description) {
    formData.append("description", description);
  }

  appendMetadata(formData, metadata);

  formData.append("document", file);

  const response = await api.post(
    "/mentee/documents",
    formData,
    { signal }
  );

  return response.data;
};

// ==========================================================
// GET DOCUMENT DASHBOARD
// ==========================================================

export const getDocumentsDashboard = async (category = null) => {
  const params = {};

  if (category) {
    params.category = category;
  }

  const response = await api.get(
    "/mentee/documents/dashboard",
    { params }
  );

  return response.data?.data;
};

// ==========================================================
// GET RESEARCH DOCUMENTS
// ==========================================================

export const getResearchDocuments = async () => {
  return getDocumentsDashboard("RESEARCH");
};

// ==========================================================
// GET CO-CURRICULAR DOCUMENTS
// ==========================================================

export const getCoCurricularDocuments = async () => {
  return getDocumentsDashboard("CO_CURRICULAR");
};

// ==========================================================
// GET SINGLE DOCUMENT
// ==========================================================

export const getDocumentById = async (documentId) => {
  if (!documentId) {
    throw new Error("Document ID is required.");
  }

  const response = await api.get(
    `/mentee/documents/${documentId}`
  );

  return response.data?.data;
};

// ==========================================================
// UPDATE DOCUMENT
// ==========================================================

export const updateDocument = async ({
  documentId,
  documentName,
  category,
  description,
  metadata,
  file,
}) => {
  if (!documentId) {
    throw new Error("Document ID is required.");
  }

  const formData = new FormData();

  if (documentName !== undefined) {
    formData.append("documentName", documentName);
  }

  if (category !== undefined) {
    formData.append("category", category);
  }

  if (description !== undefined) {
    formData.append("description", description);
  }

  appendMetadata(formData, metadata);

  if (file) {
    formData.append("document", file);
  }

  const response = await api.put(
    `/mentee/documents/${documentId}`,
    formData
  );

  return response.data;
};

// ==========================================================
// DELETE DOCUMENT
// ==========================================================

export const deleteDocument = async (documentId) => {
  if (!documentId) {
    throw new Error("Document ID is required.");
  }

  try {
    const response = await api.delete(
      `/mentee/documents/${documentId}`
    );

    return response.data;
  } catch (error) {
    console.error(
      "DELETE DOCUMENT FAILED:",
      error?.response?.data || error.message
    );

    throw error;
  }
};
