import React from "react";
import { Redirect, useLocation } from "react-router-dom"; // Changed for v5

const PrivateRoute = ({ children, roles }) => {
  const token = localStorage.getItem("token");
  const userRole = localStorage.getItem("role");
  const location = useLocation(); // Added to get current location for redirect state

  // Check if the user is authenticated and has the required role
  if (!token) {
    // If not authenticated, redirect to login page
    // Pass the current location so we can redirect back after login
    return (
      <Redirect
        to={{
          pathname: "/login",
          state: { from: location },
        }}
      />
    );
  }

  if (roles && !roles.includes(userRole)) {
    // If authenticated but role is not allowed, redirect to dashboard
    // Consider an "/unauthorized" page for a more specific message
    return <Redirect to="/dashboard" />;
  }

  return children;
};
export default PrivateRoute;
