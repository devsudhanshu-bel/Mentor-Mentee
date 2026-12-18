import api from "../api/axios";

const resolvePrivateFileUrl = (fileUrl) => {
  if (!fileUrl) throw new Error("File is not available.");

  const apiBase = new URL(api.defaults.baseURL, window.location.origin);
  const privateRoute = `${apiBase.pathname.replace(/\/$/, "")}/files/private`;
  const resolvedUrl = new URL(fileUrl, apiBase);

  // Never attach the user's bearer token to an arbitrary external URL.
  if (
    resolvedUrl.origin !== apiBase.origin ||
    resolvedUrl.pathname !== privateRoute
  ) {
    throw new Error("This is not a valid private-file link.");
  }

  if (!resolvedUrl.searchParams.get("token")) {
    throw new Error("This private-file link is missing its access token.");
  }

  const apiPrefix = apiBase.pathname.replace(/\/$/, "");
  return `${resolvedUrl.pathname.slice(apiPrefix.length)}${resolvedUrl.search}`;
};

const fetchPrivateFile = async (fileUrl) => {
  const response = await api.get(resolvePrivateFileUrl(fileUrl), {
    responseType: "blob",
  });
  return response.data;
};

export const downloadPrivateFile = async (fileUrl, filename = "download") => {
  const blob = await fetchPrivateFile(fileUrl);
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = String(filename).replace(/[\\/:*?"<>|]/g, "_");
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
};

export const openPrivateFile = async (fileUrl) => {
  const tab = window.open("about:blank", "_blank");
  if (!tab) throw new Error("Allow pop-ups to open this file.");
  tab.opener = null;

  try {
    const blob = await fetchPrivateFile(fileUrl);
    const objectUrl = URL.createObjectURL(blob);
    tab.location.replace(objectUrl);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 5 * 60_000);
  } catch (error) {
    tab.close();
    throw error;
  }
};
