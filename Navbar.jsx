import React, { useState, useEffect, useMemo } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Divider,
  Tooltip,
  Box,
  Drawer,
  List,
  ListItemButton,
  Collapse,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  useTheme,
  useMediaQuery,
} from "@mui/material";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import logo from "../assets/logoIcon.png";
import DashboardIcon from "@mui/icons-material/Dashboard";
import RateReviewIcon from "@mui/icons-material/RateReview";
import VisibilityIcon from "@mui/icons-material/Visibility";
import PostAddIcon from "@mui/icons-material/PostAdd";
import PeopleIcon from "@mui/icons-material/People";
import SettingsIcon from "@mui/icons-material/Settings";
import SupervisorAccountIcon from "@mui/icons-material/SupervisorAccount";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import LogoutIcon from "@mui/icons-material/Logout";
import LoginIcon from "@mui/icons-material/Login";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import SourceIcon from "@mui/icons-material/Source";
import HistoryIcon from "@mui/icons-material/History";
import BusinessIcon from "@mui/icons-material/Business";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import AccountCircle from "@mui/icons-material/AccountCircle";
import ReceiptIcon from "@mui/icons-material/Receipt";
import { useAuth } from "../context/AuthContext";
import { ROLES, ROLE_MAPPING } from "../constants/roles";
import logger from "../utils/logger";

const LOGO_MAIN_COLOR = "#00adef";
const drawerWidth = 240;

// Updated navigation link configurations
const groupedLinks = [
  {
    label: "Reports",
    icon: <VisibilityIcon />,
    allowedRoles: [
      ROLES.SYSTEM_ADMIN,
      ROLES.HEAD_OFFICE_EXPERT,
      ROLES.OPERATION_MANAGER,
      ROLES.CUSTOMER_RELATION_MANAGER,
      ROLES.DISTRICT_MANAGER,
      ROLES.BRANCH_AUDITOR,
      ROLES.DISTRICT_EXPERT,
    ].map((role) => ROLE_MAPPING[role]),
    allowedPermissions: [
      "view_branch_cash_reports",
      "submit_branch_cash_reports",
      "review_reports",
    ],
    children: [
      {
        to: "/reports/submit",
        label: "Submit Cash Report",
        icon: <PostAddIcon />,
        allowedPermissions: ["submit_branch_cash_reports"],
      },
      {
        to: "/reports/view",
        label: "View Cash Reports",
        icon: <VisibilityIcon />,
        allowedPermissions: ["view_branch_cash_reports"],
      },
      {
        to: "/reports/my-reports",
        label: "My Cash Reports",
        icon: <VisibilityIcon />,
        allowedPermissions: ["view_branch_cash_reports"],
      },
      {
        to: "/reports/review",
        label: "Review Cash Reports",
        icon: <RateReviewIcon />,
        allowedPermissions: ["review_reports"],
      },
    ],
  },
  {
    label: "Admin",
    icon: <AdminPanelSettingsIcon />,
    allowedRoles: [ROLES.SYSTEM_ADMIN].map((role) => ROLE_MAPPING[role]),
    allowedPermissions: [
      "manage_users",
      "manage_roles",
      "manage_settings",
      "manage_resources",
      "manage_structure_units",
      "view_audit_log",
      "access_settings",
    ],
    children: [
      {
        to: "/admin/manage-users",
        label: "Manage Users",
        icon: <PeopleIcon />,
        allowedPermissions: ["manage_users"],
      },
      {
        to: "/admin/manage-roles",
        label: "Manage Roles",
        icon: <SupervisorAccountIcon />,
        allowedPermissions: ["manage_roles"],
      },
      {
        to: "/admin/system-settings",
        label: "System Settings",
        icon: <SettingsIcon />,
        allowedPermissions: ["manage_settings"],
      },
      {
        to: "/admin/manage-resources",
        label: "Manage Resources",
        icon: <SourceIcon />,
        allowedPermissions: ["manage_resources"],
      },
      {
        to: "/admin/manage-structure-units",
        label: "Manage Units",
        icon: <BusinessIcon />,
        allowedPermissions: ["manage_structure_units"],
      },
      {
        to: "/admin/user-audit-trail",
        label: "User Audit Trail",
        icon: <HistoryIcon />,
        allowedPermissions: ["view_audit_log"],
      },
      {
        to: "/admin/manage-role-permissions",
        label: "Role Permissions",
        icon: <ManageAccountsIcon />,
        allowedPermissions: ["manage_roles"],
      },
      {
        to: "/admin/admin-panel",
        label: "Admin Panel",
        icon: <AdminPanelSettingsIcon />,
        allowedPermissions: ["access_settings"],
      },
    ],
  },
];

const topLevelLinks = [
  {
    to: "/dashboard",
    label: "Dashboard",
    icon: <DashboardIcon />,
    allowedRoles: [
      ROLES.SYSTEM_ADMIN,
      ROLES.BRANCH_AUDITOR,
      ROLES.DISTRICT_EXPERT,
      ROLES.DISTRICT_MANAGER,
      ROLES.OPERATION_MANAGER,
      ROLES.CUSTOMER_RELATION_MANAGER,
      ROLES.HEAD_OFFICE_EXPERT,
    ].map((role) => ROLE_MAPPING[role]),
  },
  {
    to: "/resources",
    label: "Resources",
    icon: <SourceIcon />,
    allowedRoles: [
      ROLES.SYSTEM_ADMIN,
      ROLES.DISTRICT_EXPERT,
      ROLES.DISTRICT_MANAGER,
      ROLES.HEAD_OFFICE_EXPERT,
      ROLES.OPERATION_MANAGER,
      ROLES.CUSTOMER_RELATION_MANAGER,
    ].map((role) => ROLE_MAPPING[role]),
    allowedPermissions: ["access_resources"],
  },
];

const Navbar = ({ handleLogout }) => {
  const { user, hasPermission } = useAuth();
  const navigate = useNavigate();
  const theme = useTheme();
  const isSmallScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const [anchorEl, setAnchorEl] = useState(null);
  const [openGroups, setOpenGroups] = useState({
    Reports:
      user?.permissions?.some((perm) =>
        [
          "view_branch_cash_reports",
          "submit_branch_cash_reports",
          "review_reports",
        ].includes(perm)
      ) || false,
    Admin: user?.role === ROLE_MAPPING[ROLES.SYSTEM_ADMIN] || false,
  });
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [logoSrc, setLogoSrc] = useState(logo);
  const [logoError, setLogoError] = useState(false);
  const open = Boolean(anchorEl);

  // Access control functions with logging
  const canAccessGroup = (group) => {
    if (!user) return false;
    if (!group.allowedRoles && !group.allowedPermissions) return true;
    const roleAccess = group.allowedRoles
      ? group.allowedRoles === "authenticated" ||
        group.allowedRoles.includes(user.role)
      : true;
    const permissionAccess = group.allowedPermissions
      ? group.allowedPermissions.some((perm) => hasPermission(perm))
      : true;
    const canAccess = roleAccess && permissionAccess;
    logger.debug("Navbar.jsx: Checking group access", {
      group: group.label,
      userRole: user.role,
      userPermissions: user.permissions,
      roleAccess,
      permissionAccess,
      canAccess,
    });
    return canAccess;
  };

  const canAccessItem = (item) => {
    if (!user) return false;
    if (item.allowedRoles === "authenticated") return true;
    const roleAccess = item.allowedRoles
      ? item.allowedRoles.includes(user.role)
      : true;
    const permissionAccess = item.allowedPermissions
      ? item.allowedPermissions.some((perm) => hasPermission(perm))
      : true;
    const canAccess = roleAccess && permissionAccess;
    logger.debug("Navbar.jsx: Checking item access", {
      item: item.label,
      userRole: user.role,
      userPermissions: user.permissions,
      roleAccess,
      permissionAccess,
      canAccess,
    });
    return canAccess;
  };

  // Memoized filtered links
  const visibleTopLevelLinks = useMemo(
    () => topLevelLinks.filter((item) => canAccessItem(item)),
    [user, hasPermission]
  );

  const visibleGroupedLinks = useMemo(
    () =>
      groupedLinks
        .filter((group) => canAccessGroup(group))
        .map((group) => ({
          ...group,
          children: group.children.filter((item) => canAccessItem(item)),
        })),
    [user, hasPermission]
  );

  // Log user data and visible links
  useEffect(() => {
    if (user) {
      logger.debug("Navbar.jsx: User data", {
        userId: user._id || "N/A",
        email: user.email || "N/A",
        role: user.role || "N/A",
        displayRole: user.displayRole || "N/A",
        structureUnit: user.structureUnit
          ? { _id: user.structureUnit._id, name: user.structureUnit.name }
          : "N/A",
        businessUnit: user.businessUnit
          ? {
              _id: user.businessUnit._id,
              name: user.businessUnit.name,
              cashHoldingLimit: user.businessUnit.cashHoldingLimit || "N/A",
              grade: user.businessUnit.grade || "N/A",
            }
          : "N/A",
        permissions: user.permissions || [],
        visibleLinks: [
          ...visibleTopLevelLinks.map((item) => item.label),
          ...visibleGroupedLinks.map((group) => ({
            label: group.label,
            items: group.children.map((item) => item.label),
          })),
        ],
      });
    } else {
      logger.debug("Navbar.jsx: No user data");
    }
  }, [user, visibleTopLevelLinks, visibleGroupedLinks]);

  const handleMenu = (event) => setAnchorEl(event.currentTarget);
  const handleClose = () => setAnchorEl(null);

  const handleGroupClick = (label) => {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const handleLogoutClick = () => {
    setLogoutDialogOpen(true);
    handleClose();
  };

  const confirmLogout = () => {
    setLogoutDialogOpen(false);
    handleLogout();
    navigate("/login");
  };

  const cancelLogout = () => {
    setLogoutDialogOpen(false);
  };

  const handleLogoError = () => {
    if (!logoError) {
      logger.error("Navbar.jsx: Failed to load logo image");
      setLogoError(true);
      setLogoSrc("https://placehold.co/40?text=Logo");
    }
  };

  return (
    <Box sx={{ display: "flex" }}>
      <Drawer
        variant="permanent"
        anchor="left"
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          [`& .MuiDrawer-paper`]: {
            width: { xs: 70, sm: drawerWidth },
            boxSizing: "border-box",
            bgcolor: LOGO_MAIN_COLOR,
            color: theme.palette.common.white,
            transition: theme.transitions.create("width", {
              easing: theme.transitions.easing.sharp,
              duration: theme.transitions.duration.enteringScreen,
            }),
          },
        }}
      >
        <Toolbar />
        <Box sx={{ overflow: "auto" }}>
          <List>
            {user ? (
              <>
                {visibleTopLevelLinks.map((item) => (
                  <ListItemButton
                    key={item.to}
                    component={NavLink}
                    to={item.to}
                    sx={{
                      "&.active": {
                        backgroundColor: "rgba(255,255,255,0.15)",
                      },
                      color: theme.palette.common.white,
                      "& .MuiListItemIcon-root": {
                        color: theme.palette.common.white,
                      },
                      justifyContent: { xs: "center", sm: "flex-start" },
                      px: { xs: 1, sm: 2 },
                    }}
                    aria-label={`Navigate to ${item.label}`}
                  >
                    <Tooltip
                      title={item.label}
                      disableHoverListener={isSmallScreen ? false : true}
                    >
                      <ListItemIcon sx={{ minWidth: { xs: "auto", sm: 56 } }}>
                        {item.icon}
                      </ListItemIcon>
                    </Tooltip>
                    <ListItemText
                      primary={item.label}
                      sx={{ display: { xs: "none", sm: "block" } }}
                    />
                  </ListItemButton>
                ))}
                {visibleGroupedLinks.map((group) => (
                  <React.Fragment key={group.label}>
                    <ListItemButton
                      onClick={() => handleGroupClick(group.label)}
                      aria-expanded={openGroups[group.label]}
                      aria-controls={`group-${group.label}`}
                      sx={{
                        color: theme.palette.common.white,
                        "& .MuiListItemIcon-root": {
                          color: theme.palette.common.white,
                        },
                        justifyContent: { xs: "center", sm: "flex-start" },
                        px: { xs: 1, sm: 2 },
                      }}
                    >
                      <Tooltip
                        title={group.label}
                        disableHoverListener={isSmallScreen ? false : true}
                      >
                        <ListItemIcon sx={{ minWidth: { xs: "auto", sm: 56 } }}>
                          {group.icon}
                        </ListItemIcon>
                      </Tooltip>
                      <ListItemText
                        primary={group.label}
                        sx={{ display: { xs: "none", sm: "block" } }}
                      />
                      <Box sx={{ display: { xs: "none", sm: "block" } }}>
                        {openGroups[group.label] ? (
                          <ExpandLess />
                        ) : (
                          <ExpandMore />
                        )}
                      </Box>
                    </ListItemButton>
                    <Collapse
                      in={openGroups[group.label]}
                      timeout="auto"
                      unmountOnExit
                      id={`group-${group.label}`}
                    >
                      <List component="div" disablePadding>
                        {group.children.map((item) => (
                          <ListItemButton
                            key={item.to}
                            component={NavLink}
                            to={item.to}
                            sx={{
                              pl: { xs: 2, sm: 4 },
                              "&.active": {
                                backgroundColor: "rgba(255,255,255,0.15)",
                              },
                              color: theme.palette.common.white,
                              "& .MuiListItemIcon-root": {
                                color: theme.palette.common.white,
                              },
                              justifyContent: {
                                xs: "center",
                                sm: "flex-start",
                              },
                            }}
                            aria-label={`Navigate to ${item.label}`}
                          >
                            <Tooltip
                              title={item.label}
                              disableHoverListener={
                                isSmallScreen ? false : true
                              }
                            >
                              <ListItemIcon
                                sx={{ minWidth: { xs: "auto", sm: 40 } }}
                              >
                                {item.icon}
                              </ListItemIcon>
                            </Tooltip>
                            <ListItemText
                              primary={item.label}
                              sx={{ display: { xs: "none", sm: "block" } }}
                            />
                          </ListItemButton>
                        ))}
                      </List>
                    </Collapse>
                  </React.Fragment>
                ))}
                <ListItemButton
                  onClick={handleLogoutClick}
                  sx={{
                    color: theme.palette.common.white,
                    "& .MuiListItemIcon-root": {
                      color: theme.palette.common.white,
                    },
                    justifyContent: { xs: "center", sm: "flex-start" },
                    px: { xs: 1, sm: 2 },
                    mt: 2,
                  }}
                  aria-label="Logout"
                >
                  <Tooltip
                    title="Logout"
                    disableHoverListener={isSmallScreen ? false : true}
                  >
                    <ListItemIcon sx={{ minWidth: { xs: "auto", sm: 56 } }}>
                      <LogoutIcon />
                    </ListItemIcon>
                  </Tooltip>
                  <ListItemText
                    primary="Logout"
                    sx={{ display: { xs: "none", sm: "block" } }}
                  />
                </ListItemButton>
              </>
            ) : (
              <>
                <ListItemButton
                  component={NavLink}
                  to="/login"
                  sx={{
                    color: theme.palette.common.white,
                    "& .MuiListItemIcon-root": {
                      color: theme.palette.common.white,
                    },
                    justifyContent: { xs: "center", sm: "flex-start" },
                    px: { xs: 1, sm: 2 },
                  }}
                  aria-label="Navigate to Login"
                >
                  <Tooltip
                    title="Login"
                    disableHoverListener={isSmallScreen ? false : true}
                  >
                    <ListItemIcon sx={{ minWidth: { xs: "auto", sm: 56 } }}>
                      <LoginIcon />
                    </ListItemIcon>
                  </Tooltip>
                  <ListItemText
                    primary="Login"
                    sx={{ display: { xs: "none", sm: "block" } }}
                  />
                </ListItemButton>
                <ListItemButton
                  component={NavLink}
                  to="/register"
                  sx={{
                    color: theme.palette.common.white,
                    "& .MuiListItemIcon-root": {
                      color: theme.palette.common.white,
                    },
                    justifyContent: { xs: "center", sm: "flex-start" },
                    px: { xs: 1, sm: 2 },
                  }}
                  aria-label="Navigate to Register"
                >
                  <Tooltip
                    title="Register"
                    disableHoverListener={isSmallScreen ? false : true}
                  >
                    <ListItemIcon sx={{ minWidth: { xs: "auto", sm: 56 } }}>
                      <PersonAddIcon />
                    </ListItemIcon>
                  </Tooltip>
                  <ListItemText
                    primary="Register"
                    sx={{ display: { xs: "none", sm: "block" } }}
                  />
                </ListItemButton>
              </>
            )}
          </List>
        </Box>
      </Drawer>
      <Box sx={{ flexGrow: 1 }}>
        <AppBar
          position="fixed"
          color="default"
          elevation={1}
          sx={{
            bgcolor: LOGO_MAIN_COLOR,
            color: theme.palette.common.white,
            zIndex: theme.zIndex.drawer + 1,
          }}
        >
          <Toolbar>
            <Tooltip title="Go to Homepage">
              <Box
                component="img"
                sx={{ height: 40, mr: 2, cursor: "pointer" }}
                alt="OmoBank Logo"
                src={logoSrc}
                onClick={() => navigate("/")}
                onError={handleLogoError}
                tabIndex={0}
                role="button"
                aria-label="Go to Homepage"
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    navigate("/");
                  }
                }}
              />
            </Tooltip>
            <Typography
              variant="h6"
              component={NavLink}
              to={user ? "/dashboard" : "/"}
              sx={{
                flexGrow: 1,
                color: theme.palette.common.white,
                textDecoration: "none",
                fontWeight: theme.typography.fontWeightMedium,
              }}
              aria-label="OmoBank Hierarchical-Reporting System"
            >
              OmoBank Hierarchical-Reporting System
            </Typography>
            {user && (
              <>
                <Tooltip title="Account settings">
                  <IconButton
                    size="large"
                    aria-label="Account settings"
                    aria-controls="menu-appbar"
                    aria-haspopup="true"
                    onClick={handleMenu}
                    color="inherit"
                  >
                    <AccountCircle />
                  </IconButton>
                </Tooltip>
                <Menu
                  id="menu-appbar"
                  anchorEl={anchorEl}
                  anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                  keepMounted
                  transformOrigin={{ vertical: "top", horizontal: "right" }}
                  open={open}
                  onClose={handleClose}
                >
                  <Box sx={{ px: 2, py: 1, minWidth: 200 }}>
                    <Typography
                      variant="subtitle1"
                      noWrap
                      sx={{ fontWeight: theme.typography.fontWeightMedium }}
                    >
                      {user.name || "Unknown User"}
                    </Typography>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      noWrap
                      sx={{ mb: 0.5 }}
                    >
                      {user.displayRole || user.role || "No Role Assigned"}
                    </Typography>
                    {user?.structureUnit && (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        display="block"
                        noWrap
                      >
                        Unit: {user.structureUnit.name || "N/A"}
                      </Typography>
                    )}
                    {user?.businessUnit && (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        display="block"
                        noWrap
                      >
                        Branch: {user.businessUnit.name || "N/A"}
                      </Typography>
                    )}
                  </Box>
                  <Divider />
                  <MenuItem onClick={handleLogoutClick}>
                    <ListItemIcon>
                      <LogoutIcon fontSize="small" />
                    </ListItemIcon>
                    <ListItemText>Logout</ListItemText>
                  </MenuItem>
                </Menu>
              </>
            )}
          </Toolbar>
        </AppBar>
        <Box component="main" sx={{ mt: 8, p: { xs: 1, sm: 2 } }} />
      </Box>
      <Dialog
        open={logoutDialogOpen}
        onClose={cancelLogout}
        aria-labelledby="logout-dialog-title"
        aria-describedby="logout-dialog-description"
      >
        <DialogTitle id="logout-dialog-title">Confirm Logout</DialogTitle>
        <DialogContent id="logout-dialog-description">
          Are you sure you want to log out?
        </DialogContent>
        <DialogActions>
          <Button onClick={cancelLogout} color="primary">
            Cancel
          </Button>
          <Button onClick={confirmLogout} color="primary" autoFocus>
            Logout
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default React.memo(Navbar);
