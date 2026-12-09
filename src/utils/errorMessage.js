// Turn an API error into a message that is safe to show to staff.
// Server faults (5xx, "Internal Server Error", timeouts) and network failures
// get a plain-language message instead of the raw server text.

const RAW_SERVER_TEXT = /internal server error|prisma|timeout exceeded|ECONN|stack/i;

export const getFriendlyErrorMessage = (
  error,
  fallback = "Something went wrong while loading this. Please try again.",
) => {
  if (!error) return fallback;

  if (!error.response) {
    if (error.code === "ECONNABORTED" || /timeout/i.test(error.message || "")) {
      return "The server is taking too long to respond. Please try again.";
    }
    return "Can't reach the server right now. Check your connection and try again.";
  }

  const status = Number(error.response.status) || 0;
  const message = error.response.data?.message;

  if (status >= 500 || !message || RAW_SERVER_TEXT.test(String(message))) {
    return fallback;
  }

  return message;
};

export default getFriendlyErrorMessage;
