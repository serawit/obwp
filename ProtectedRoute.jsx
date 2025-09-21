import React, { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { CircularProgress, Box, Typography } from "@mui/material";
import logger from "../utils/logger";
import { normalizeRole } from "../constants/roles";

const ProtectedRoute = ({
  children,
  allowedRoles = [],
  allowedPermissions = [],
}) => {
  const { user, loading, hasPermission } = useAuth();
  const location = useLocation();
  const currentPath = location.pathname;
  const [isTimeout, setIsTimeout] = useState(false);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (loading) {
        logger.warn("ProtectedRoute.jsx: Loading state timeout", {
          path: currentPath,
          timestamp: new Date().toISOString(),
        });
        setIsTimeout(true);
      }
    }, 5000);

    return () => clearTimeout(timeoutId);
  }, [loading, currentPath]);

  logger.debug("ProtectedRoute.jsx: Rendering", {
    path: currentPath,
    loading,
    isTimeout,
    user: user
      ? {
          role: user.role,
          userId: user._id,
          permissions: user.permissions,
        }
      : null,
    allowedRoles: allowedRoles.length ? allowedRoles.join(",") : "Any",
    allowedPermissions: allowedPermissions.length
      ? allowedPermissions.join(",")
      : "Any",
    timestamp: new Date().toISOString(),
  });

  if (loading && !isTimeout) {
    logger.debug("ProtectedRoute.jsx: Loading state, rendering loader", {
      path: currentPath,
      timestamp: new Date().toISOString(),
    });
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
        }}
      >
        <CircularProgress />
        <Typography sx={{ ml: 2, color: "grey.600" }}>Loading...</Typography>
      </Box>
    );
  }

  if (isTimeout) {
    logger.error(
      "ProtectedRoute.jsx: Loading timed out, redirecting to /login",
      {
        path: currentPath,
        timestamp: new Date().toISOString(),
      }
    );
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!user) {
    logger.debug("ProtectedRoute.jsx: No user, redirecting to /login", {
      path: currentPath,
      timestamp: new Date().toISOString(),
    });
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const normalizedRole = normalizeRole(user.role);

  if (normalizedRole === "system_admin") {
    logger.debug("ProtectedRoute.jsx: System admin role, access granted", {
      path: currentPath,
      timestamp: new Date().toISOString(),
    });
    return children;
  }

  const hasRoleAccess = allowedRoles.length
    ? allowedRoles.includes(normalizedRole)
    : true;

  const hasPermissionAccess = allowedPermissions.length
    ? allowedPermissions.some((perm) => {
        const hasPerm = hasPermission(perm);
        logger.debug("ProtectedRoute.jsx: Permission check", {
          path: currentPath,
          permission: perm,
          hasPermission: hasPerm,
          timestamp: new Date().toISOString(),
        });
        return hasPerm;
      })
    : true;

  if (!hasRoleAccess && !hasPermissionAccess) {
    logger.debug(
      "ProtectedRoute.jsx: Access denied, redirecting to /dashboard",
      {
        path: currentPath,
        role: normalizedRole,
        permissions: user.permissions?.join(",") || "None",
        timestamp: new Date().toISOString(),
      }
    );
    return <Navigate to="/dashboard" replace />;
  }

  logger.debug("ProtectedRoute.jsx: Access granted", {
    path: currentPath,
    role: normalizedRole,
    permissions: user.permissions?.join(",") || "None",
    timestamp: new Date().toISOString(),
  });
  return children;
};

export default ProtectedRoute;
