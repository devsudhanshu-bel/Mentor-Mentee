import ApiError from "../utils/ApiError.js";

export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, "Authentication required"));
    }

    const userRole = req.user.role;

    // SYSTEM_ADMIN inherits all ADMIN permissions.
    const effectiveRoles =
      userRole === "SYSTEM_ADMIN"
        ? ["SYSTEM_ADMIN", "ADMIN"]
        : [userRole];

    const hasPermission = roles.some((role) =>
      effectiveRoles.includes(role)
    );

    if (!hasPermission) {
      return next(
        new ApiError(
          403,
          "You do not have permission to access this resource"
        )
      );
    }

    next();
  };
};
